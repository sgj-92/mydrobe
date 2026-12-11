# my’drobe

Everything in your wardrobe, in your pocket. A household app for iPhone:

- **Add clothes** by photo (one at a time, or up to 30 from your camera roll). Claude fills in the category, colour, material, pattern, dress code, seasons, brand and size; you can change anything.
- **Browse and filter** by person, category, colour, season; search; sort by newest, most or least worn.
- **Log what you wear** (“Wore it today”), per item or a whole outfit.
- **Outfits**: build your own, or ask Claude for three ideas for an occasion.
- **Before you buy**: photograph something in a shop; Claude says whether it’s a good buy given what you already own, what’s similar and what it would go with.
- **Insights**: what’s not been worn lately, favourites, and the split by category and colour.
- **Household**: everyone shares one wardrobe; each person has their own clothes. Kids can be added without an account.

Built with Expo (SDK 58, Expo Router), Supabase (Postgres, Auth, Storage, Edge Functions) and Claude. Builds run in the cloud on EAS, so no Mac is needed.

## One-time setup

### 1. Supabase

1. Create a project at supabase.com.
2. Install the Supabase CLI, then from this folder:
   ```bash
   supabase link --project-ref YOUR-PROJECT-REF
   supabase db push
   supabase functions deploy
   ```
3. Add the Anthropic API key as a secret (it only ever lives on the server):
   ```bash
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
   ```
   Optional: `CLAUDE_MODEL` (to use a different Claude model) and `DAILY_AI_LIMIT` (Claude calls per person per day, default 150).
4. Create a sign-up code in the SQL editor. Whoever uses it starts a new household; everyone else joins with that household’s code, shown on the Household screen.
   ```sql
   insert into public.signup_codes (code, max_uses) values ('PICK-A-CODE', 2);
   ```
5. Copy `.env.example` to `.env` and fill in the project URL and publishable key (Project Settings → API Keys).

### 2. Expo and the App Store

1. `npx eas-cli@latest init`: links the project to your Expo account and adds its id to `app.json`. Then `npx eas-cli@latest update:configure` to add the updates URL.
2. Add the two Supabase values to the Expo **production** environment (expo.dev → project → Environment variables): `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Create the app in App Store Connect with the bundle id `com.sgj92.mydrobe`, and put its Apple ID in `eas.json` under `submit.production.ios.ascAppId`.
4. Run the first build yourself so EAS can set up signing: `npx eas-cli@latest build --platform ios --profile production --auto-submit`.

### 3. GitHub (automatic deploys)

Repository secrets: `EXPO_TOKEN` (expo.dev → Access tokens), `SUPABASE_ACCESS_TOKEN` (supabase.com → Account → Access tokens), `SUPABASE_DB_PASSWORD`.
Repository variable: `SUPABASE_PROJECT_REF`.

Every push to `main` then runs the checks, applies database migrations, deploys the functions, and either publishes an over-the-air update or (when native code changed) starts a new TestFlight build. Steps whose secrets aren’t set are skipped with a warning.

## Working on it

```bash
npm install
npx expo start        # then open in a development build on your phone
npm run typecheck
npm run lint
npm test
```

See `AGENTS.md` for how the code is laid out.
