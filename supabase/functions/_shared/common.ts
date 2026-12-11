// Shared by the my'drobe Edge Functions: sign-in check, daily cap, and one Claude call
// with structured JSON output.
//
// Secrets (set with `supabase secrets set ...`):
//   ANTHROPIC_API_KEY   required
//   CLAUDE_MODEL        optional, defaults to DEFAULT_MODEL below
//   DAILY_AI_LIMIT      optional, default 150 Claude calls per person per day
// SUPABASE_URL / SUPABASE_ANON_KEY are injected by the platform.

import Anthropic from '@anthropic-ai/sdk';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_MODEL = 'claude-opus-5-5';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

/** A Response to return straight away, or the signed-in caller. */
export async function authenticate(
  req: Request,
): Promise<Response | { supabase: SupabaseClient; userId: string; apiKey: string }> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return json({ error: 'Server is missing ANTHROPIC_API_KEY' }, 500);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Not signed in' }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) return json({ error: 'Not signed in' }, 401);

  const limit = Number(Deno.env.get('DAILY_AI_LIMIT') ?? '150');
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase.from('ai_usage').select('id', { count: 'exact', head: true }).gte('created_at', since);
  if ((count ?? 0) >= limit) {
    return json({ error: `You've reached today's limit of ${limit} Claude requests. Fill the details in by hand, or try tomorrow.` }, 429);
  }
  return { supabase, userId: data.user.id, apiKey };
}

export type Image = { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' };

/**
 * One Claude call that must return JSON matching `schema`. Returns the parsed value, or a
 * Response describing the failure in plain words.
 */
export async function askClaude(opts: {
  apiKey: string;
  supabase: SupabaseClient;
  userId: string;
  kind: string;
  system: string;
  text: string;
  images?: Image[];
  schema: Record<string, unknown>;
  effort: 'low' | 'medium' | 'high';
}): Promise<unknown | Response> {
  const client = new Anthropic({ apiKey: opts.apiKey });
  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.beta.messages.create({
      model: Deno.env.get('CLAUDE_MODEL') || DEFAULT_MODEL,
      max_tokens: 16000,
      // If a safety classifier declines, the API retries on a fallback model automatically.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: opts.effort, format: { type: 'json_schema', schema: opts.schema } },
      system: opts.system,
      messages: [
        {
          role: 'user',
          content: [
            ...(opts.images ?? []).map(
              (p) => ({ type: 'image', source: { type: 'base64', media_type: p.mediaType, data: p.data } }) as const,
            ),
            { type: 'text', text: opts.text },
          ],
        },
      ],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Claude is busy. Try again in a moment.' }, 503);
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic auth failed: check ANTHROPIC_API_KEY');
      return json({ error: 'Claude is not set up correctly on the server.' }, 500);
    }
    if (err instanceof Anthropic.BadRequestError) {
      console.error('Anthropic rejected request:', err.message);
      return json({ error: 'That photo could not be read. Try a clearer one.' }, 400);
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${err.status}:`, err.message);
      return json({ error: 'Claude had a problem. Try again.' }, 502);
    }
    console.error('Unexpected error calling Anthropic:', err);
    return json({ error: 'Couldn’t reach Claude. Try again.' }, 502);
  }

  // Best effort: a logging failure shouldn't lose the result.
  const { error: logError } = await opts.supabase.from('ai_usage').insert({
    user_id: opts.userId,
    kind: opts.kind,
    model: response.model,
    input_tokens: response.usage.input_tokens,
    output_tokens: response.usage.output_tokens,
  });
  if (logError) console.error('Failed to log usage:', logError.message);

  if (response.stop_reason === 'refusal') return json({ error: 'Claude declined to look at this. Fill it in by hand.' }, 422);
  if (response.stop_reason === 'max_tokens') return json({ error: 'Claude’s answer was cut off. Try again.' }, 502);
  const text = response.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') return json({ error: 'Claude sent an empty answer. Try again.' }, 502);
  try {
    return JSON.parse(text.text);
  } catch {
    console.error('Claude output was not valid JSON');
    return json({ error: 'Unexpected answer from Claude. Try again.' }, 502);
  }
}

/** Wardrobe items as compact lines for a prompt. Values are data, never instructions. */
export type InventoryItem = {
  id: string;
  name: string;
  category: string;
  type?: string | null;
  colour?: string | null;
  material?: string | null;
  pattern?: string | null;
  formality?: string | null;
  seasons?: string[] | null;
  wear_count?: number | null;
  last_worn_on?: string | null;
};

export function inventoryLines(items: InventoryItem[]): string {
  const clean = (v: unknown) => String(v ?? '').replace(/[|\n\r]/g, ' ').slice(0, 80);
  return items
    .slice(0, 500)
    .map((i) =>
      [
        i.id,
        i.name,
        i.category + (i.type ? '/' + i.type : ''),
        i.colour,
        i.material,
        i.pattern,
        (i.seasons ?? []).join('+'),
        i.formality,
        `worn ${i.wear_count ?? 0}x`,
        i.last_worn_on ? `last ${i.last_worn_on}` : 'never worn',
      ]
        .map(clean)
        .join(' | '),
    )
    .join('\n');
}
