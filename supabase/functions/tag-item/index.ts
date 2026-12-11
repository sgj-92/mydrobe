// Supabase Edge Function: look at one photo of a clothing item and return its tags
// (name, category, colour, material...) for the person to check and save.

import { z } from 'zod';

import { askClaude, authenticate, json } from '../_shared/common.ts';
import { VOCAB } from '../_shared/vocab.ts';

const MAX_IMAGE_BASE64_CHARS = 7_000_000; // ~5 MB decoded

const RequestSchema = z.object({
  image: z.string().min(100).max(MAX_IMAGE_BASE64_CHARS),
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_clothing', 'name', 'category', 'type', 'colour', 'colour_hex', 'material', 'pattern', 'formality', 'seasons', 'brand', 'size'],
  properties: {
    is_clothing: { type: 'boolean', description: 'False if the photo shows no clothing, shoes, bag or accessory.' },
    name: { type: 'string', description: 'Short natural name, e.g. "Navy linen shirt", "White leather trainers".' },
    category: { type: 'string', enum: VOCAB.categories },
    type: { type: 'string', description: 'What it is, e.g. "T-shirt", "Chinos", "Trainers", "Crossbody bag".' },
    colour: { type: 'string', enum: VOCAB.colours, description: 'Main colour.' },
    colour_hex: { type: 'string', description: 'The main colour as #RRGGBB.' },
    material: { type: 'string', description: 'Best guess, e.g. "Cotton", "Denim", "Wool", "Leather". Empty if unclear.' },
    pattern: { type: 'string', enum: VOCAB.patterns },
    formality: { type: 'string', enum: VOCAB.formality },
    seasons: { type: 'array', items: { type: 'string', enum: VOCAB.seasons } },
    brand: { type: 'string', description: 'Only if a label is clearly readable, else empty.' },
    size: { type: 'string', description: 'Only if a size label is clearly readable, else empty.' },
  },
} as const;

const ResultSchema = z.object({
  is_clothing: z.boolean(),
  name: z.string().max(120),
  category: z.enum(VOCAB.categories),
  type: z.string().max(60),
  colour: z.enum(VOCAB.colours),
  colour_hex: z.string(),
  material: z.string().max(60),
  pattern: z.enum(VOCAB.patterns),
  formality: z.enum(VOCAB.formality),
  seasons: z.array(z.enum(VOCAB.seasons)),
  brand: z.string().max(60),
  size: z.string().max(30),
});

const SYSTEM_PROMPT = `You catalogue items in a family's wardrobe app from photos. The photo usually shows one garment, pair of shoes, bag or accessory, often on a bed, a hanger, the floor or being worn. If several things are visible, describe the most prominent one.

- Name it the way a person would in conversation: colour, then a distinguishing detail if useful, then the type ("Olive cargo trousers", "Grey marl hoodie").
- Choose the category and main colour from the allowed lists. Use "Multi" only when no single colour dominates.
- Judge seasons by weight and coverage: heavy knits and coats suit Autumn and Winter; linen, shorts and sandals suit Spring and Summer; everyday basics suit all four.
- Leave brand and size empty unless a label is clearly legible. Never guess them.
- If the photo shows no clothing, shoes, bag or accessory, set is_clothing to false and fill the rest with your best neutral values.`;

Deno.serve(async (req) => {
  const auth = await authenticate(req);
  if (auth instanceof Response) return auth;

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await req.json());
  } catch {
    return json({ error: 'Invalid request: expected { image }' }, 400);
  }

  const raw = await askClaude({
    ...auth,
    kind: 'tag',
    system: SYSTEM_PROMPT,
    text: 'Tag this item.',
    images: [{ data: body.image, mediaType: body.mediaType }],
    schema: OUTPUT_SCHEMA,
    effort: 'low',
  });
  if (raw instanceof Response) return raw;
  const parsed = ResultSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('Unexpected tag output:', parsed.error.message);
    return json({ error: 'Unexpected answer from Claude. Try again.' }, 502);
  }
  const t = parsed.data;
  return json({ ...t, colour_hex: /^#[0-9A-Fa-f]{6}$/.test(t.colour_hex) ? t.colour_hex.toUpperCase() : null });
});
