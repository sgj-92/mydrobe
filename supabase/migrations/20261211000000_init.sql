-- my'drobe: initial schema
--
-- Everything belongs to a household. Everyone who signs in to the household
-- (e.g. a couple) sees and edits the same wardrobe. "People" are whose clothes
-- an item is: a person can have a login (a partner) or not (a child).
--
-- Sign-up is invite-only: a new account needs either a code from
-- public.signup_codes (to start a new household) or a household's own
-- invite code (to join it). Add the first code in the SQL editor, e.g.
--   insert into public.signup_codes (code, max_uses, note) values ('HANGERS', 2, 'Us');

-- ───────────────────────── households ─────────────────────────
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our wardrobe' check (char_length(name) between 1 and 60),
  -- Shared with whoever should join. Six characters without look-alikes (no 0/O, 1/I).
  invite_code text not null unique default upper(translate(substr(md5(gen_random_uuid()::text), 1, 6), '01', 'XY')),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user on public.household_members (user_id);

-- Is the signed-in user a member of this household? (security definer so policies can use it
-- without recursing through household_members' own policies.)
create function public.is_member(hh uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hh and m.user_id = (select auth.uid())
  );
$$;

-- The signed-in user's household (their first, if they somehow have several). Used as the
-- default household_id on every row, so the app never has to send it.
create function public.my_household()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id from public.household_members m
  where m.user_id = (select auth.uid())
  order by m.joined_at
  limit 1;
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;

create policy "households: members read" on public.households
  for select to authenticated using (public.is_member(id));
create policy "households: owner renames" on public.households
  for update to authenticated
  using (exists (select 1 from public.household_members m where m.household_id = id and m.user_id = (select auth.uid()) and m.role = 'owner'))
  with check (true);

create policy "members: household reads" on public.household_members
  for select to authenticated using (public.is_member(household_id));

-- ───────────────────────── people ─────────────────────────
create table public.people (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  -- Linked login, if this person signs in themselves.
  user_id uuid references auth.users (id) on delete set null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index people_household on public.people (household_id);

-- ───────────────────────── items ─────────────────────────
create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households (id) on delete cascade,
  person_id uuid references public.people (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'Other',
  type text,
  colour text,
  colour_hex text check (colour_hex is null or colour_hex ~ '^#[0-9A-Fa-f]{6}$'),
  material text,
  pattern text,
  formality text,
  seasons text[] not null default '{}',
  size text,
  brand text,
  notes text check (notes is null or char_length(notes) <= 500),
  -- Storage paths in the "wardrobe" bucket: <household_id>/<item_id>/full.jpg and thumb.jpg
  photo_path text,
  thumb_path text,
  -- Kept up to date from wear_log by a trigger; never written by the app.
  wear_count integer not null default 0,
  last_worn_on date,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_household on public.items (household_id);

-- ───────────────────────── outfits ─────────────────────────
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households (id) on delete cascade,
  person_id uuid references public.people (id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  occasion text,
  item_ids uuid[] not null check (cardinality(item_ids) between 1 and 12),
  -- 'ai' when Claude suggested it, with its reason.
  source text not null default 'manual' check (source in ('manual', 'ai')),
  reason text,
  wear_count integer not null default 0,
  last_worn_on date,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index outfits_household on public.outfits (household_id);

-- ───────────────────────── wear log ─────────────────────────
-- One row per item per day worn. Counts on items and outfits follow from it.
create table public.wear_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  outfit_id uuid references public.outfits (id) on delete set null,
  worn_on date not null default current_date,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (item_id, worn_on)
);
create index wear_log_household on public.wear_log (household_id, worn_on);
create index wear_log_outfit on public.wear_log (outfit_id);

create function public.refresh_wear_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if tg_op = 'DELETE' then
    r := old;
  else
    r := new;
  end if;
  update public.items i
     set wear_count = (select count(*) from public.wear_log w where w.item_id = r.item_id),
         last_worn_on = (select max(w.worn_on) from public.wear_log w where w.item_id = r.item_id)
   where i.id = r.item_id;
  if r.outfit_id is not null then
    update public.outfits o
       set wear_count = (select count(distinct w.worn_on) from public.wear_log w where w.outfit_id = r.outfit_id),
           last_worn_on = (select max(w.worn_on) from public.wear_log w where w.outfit_id = r.outfit_id)
     where o.id = r.outfit_id;
  end if;
  return null;
end;
$$;

create trigger wear_log_counts
  after insert or delete on public.wear_log
  for each row execute function public.refresh_wear_counts();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();

-- ───────────────────────── AI usage ─────────────────────────
-- One row per Claude call, for the daily cap and to see what it costs.
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  model text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
create index ai_usage_user on public.ai_usage (user_id, created_at);

-- ───────────────────────── row level security ─────────────────────────
alter table public.people enable row level security;
alter table public.items enable row level security;
alter table public.outfits enable row level security;
alter table public.wear_log enable row level security;
alter table public.ai_usage enable row level security;

create policy "people: household" on public.people
  for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "items: household" on public.items
  for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "outfits: household" on public.outfits
  for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "wear_log: household" on public.wear_log
  for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "ai_usage: read own" on public.ai_usage
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ai_usage: insert own" on public.ai_usage
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Live updates in the app when the other person adds or changes something.
alter publication supabase_realtime add table public.items, public.outfits, public.people;

-- ───────────────────────── photos ─────────────────────────
-- Private bucket; the first folder of every path is the household id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

create policy "wardrobe photos: household reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'wardrobe' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "wardrobe photos: household adds" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wardrobe' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "wardrobe photos: household replaces" on storage.objects
  for update to authenticated
  using (bucket_id = 'wardrobe' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "wardrobe photos: household deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wardrobe' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ───────────────────────── invite-only sign-up ─────────────────────────
create table public.signup_codes (
  code text primary key check (btrim(code) <> ''),
  note text,
  max_uses integer check (max_uses is null or max_uses >= 0),
  uses integer not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
-- RLS on with no policies: the app can't list or read codes, only check one.
alter table public.signup_codes enable row level security;

-- 'new' = starts a new household, 'join' = joins the household with that invite code, null = not valid.
create function public.check_signup_code(code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.households h where h.invite_code = upper(btrim(check_signup_code.code))) then 'join'
    when exists (
      select 1 from public.signup_codes s
      where upper(btrim(s.code)) = upper(btrim(check_signup_code.code))
        and (s.max_uses is null or s.uses < s.max_uses)
        and (s.expires_at is null or s.expires_at > now())
    ) then 'new'
    else null
  end;
$$;
revoke all on function public.check_signup_code(text) from public;
grant execute on function public.check_signup_code(text) to anon, authenticated;

-- Before the account is created: a missing, used-up or expired code stops it.
create function public.require_signup_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  given text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
begin
  if new.invited_at is not null then
    return new; -- invited from the Supabase dashboard
  end if;
  if exists (select 1 from public.households h where h.invite_code = given) then
    return new;
  end if;
  update public.signup_codes s
     set uses = s.uses + 1
   where upper(btrim(s.code)) = given
     and (s.max_uses is null or s.uses < s.max_uses)
     and (s.expires_at is null or s.expires_at > now());
  if not found then
    raise exception 'invalid invite code' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger require_signup_code
  before insert on auth.users
  for each row execute function public.require_signup_code();

-- After the account is created: join the household whose code was used, or start a new one.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  given text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  display text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  hh uuid;
  next_pos integer;
begin
  display := left(coalesce(display, split_part(new.email, '@', 1), 'Me'), 40);
  select h.id into hh from public.households h where h.invite_code = given;
  if hh is not null then
    insert into public.household_members (household_id, user_id, role) values (hh, new.id, 'member')
    on conflict do nothing;
  else
    insert into public.households default values returning id into hh;
    insert into public.household_members (household_id, user_id, role) values (hh, new.id, 'owner');
  end if;
  -- Someone already added by name (without an account) takes over that person and their clothes.
  update public.people p set user_id = new.id
   where p.id = (
     select p2.id from public.people p2
      where p2.household_id = hh and p2.user_id is null and lower(p2.name) = lower(display)
      order by p2.position limit 1
   );
  if not found then
    select coalesce(max(p.position) + 1, 0) into next_pos from public.people p where p.household_id = hh;
    insert into public.people (household_id, name, user_id, position) values (hh, display, new.id, next_pos);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
