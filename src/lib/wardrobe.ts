/** Wardrobe data shapes and the pure logic on them (filtering, sorting, insights). */

import { VOCAB, type Colour, type Season } from './vocab';

export interface Household {
  id: string;
  name: string;
  invite_code: string;
}

export interface Person {
  id: string;
  name: string;
  user_id: string | null;
  position: number;
}

export interface Item {
  id: string;
  person_id: string | null;
  name: string;
  category: string;
  type: string | null;
  colour: string | null;
  colour_hex: string | null;
  material: string | null;
  pattern: string | null;
  formality: string | null;
  seasons: string[];
  size: string | null;
  brand: string | null;
  notes: string | null;
  photo_path: string | null;
  thumb_path: string | null;
  wear_count: number;
  last_worn_on: string | null;
  created_at: string;
}

export type ItemFields = Omit<Item, 'id' | 'wear_count' | 'last_worn_on' | 'created_at'>;

export interface Outfit {
  id: string;
  person_id: string | null;
  name: string;
  occasion: string | null;
  item_ids: string[];
  source: 'manual' | 'ai';
  reason: string | null;
  wear_count: number;
  last_worn_on: string | null;
  created_at: string;
}

/** Tags from the tagging function (null when Claude couldn't help). */
export interface Tags {
  is_clothing: boolean;
  name: string;
  category: string;
  type: string;
  colour: string;
  colour_hex: string | null;
  material: string;
  pattern: string;
  formality: string;
  seasons: string[];
  brand: string;
  size: string;
}

export function emptyItem(personId: string | null): ItemFields {
  return {
    person_id: personId,
    name: '',
    category: 'Tops',
    type: null,
    colour: null,
    colour_hex: null,
    material: null,
    pattern: 'Plain',
    formality: 'Casual',
    seasons: [],
    size: null,
    brand: null,
    notes: null,
    photo_path: null,
    thumb_path: null,
  };
}

const blank = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

/** Merges tags into an item's fields (tags win, except whose it is and the notes). */
export function applyTags(fields: ItemFields, t: Tags): ItemFields {
  return {
    ...fields,
    name: t.name.trim() || fields.name,
    category: (VOCAB.categories as readonly string[]).includes(t.category) ? t.category : fields.category,
    type: blank(t.type) ?? fields.type,
    colour: (VOCAB.colours as readonly string[]).includes(t.colour) ? t.colour : fields.colour,
    colour_hex: t.colour_hex ?? fields.colour_hex,
    material: blank(t.material) ?? fields.material,
    pattern: (VOCAB.patterns as readonly string[]).includes(t.pattern) ? t.pattern : fields.pattern,
    formality: (VOCAB.formality as readonly string[]).includes(t.formality) ? t.formality : fields.formality,
    seasons: t.seasons.filter((s) => (VOCAB.seasons as readonly string[]).includes(s)),
    brand: blank(t.brand) ?? fields.brand,
    size: blank(t.size) ?? fields.size,
  };
}

// ───────────── dates ─────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date as YYYY-MM-DD (never toISOString, which is UTC). */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from a YYYY-MM-DD date to today; Infinity for null. */
export function daysSince(date: string | null, today = new Date()): number {
  if (!date) return Infinity;
  const [y, m, d] = date.split('-').map(Number);
  const then = new Date(y, m - 1, d);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((now.getTime() - then.getTime()) / 86_400_000);
}

export function wornAgo(date: string | null, today = new Date()): string {
  const d = daysSince(date, today);
  if (d === Infinity) return 'never';
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  if (d < 730) return `${Math.round(d / 30)} months ago`;
  return `${Math.round(d / 365)} years ago`;
}

// ───────────── filtering ─────────────

export type SortKey = 'new' | 'most' | 'least' | 'name';

export interface Filter {
  person: string | 'all';
  category: string | 'all';
  colour: string | 'all';
  season: Season | 'all';
  query: string;
  sort: SortKey;
}

export const DEFAULT_FILTER: Filter = { person: 'all', category: 'all', colour: 'all', season: 'all', query: '', sort: 'new' };

export function filterItems(items: Item[], f: Filter, today = new Date()): Item[] {
  const q = f.query.trim().toLowerCase();
  const out = items.filter(
    (i) =>
      (f.person === 'all' || i.person_id === f.person) &&
      (f.category === 'all' || i.category === f.category) &&
      (f.colour === 'all' || i.colour === f.colour) &&
      (f.season === 'all' || i.seasons.includes(f.season)) &&
      (!q ||
        [i.name, i.type, i.brand, i.material, i.colour, i.pattern, i.category, i.size, i.notes, i.formality]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)),
  );
  const byNew = (a: Item, b: Item) => b.created_at.localeCompare(a.created_at);
  const sorters: Record<SortKey, (a: Item, b: Item) => number> = {
    new: byNew,
    most: (a, b) => b.wear_count - a.wear_count || byNew(a, b),
    // Least worn first; among equals, the one worn longest ago first.
    least: (a, b) => a.wear_count - b.wear_count || daysSince(b.last_worn_on, today) - daysSince(a.last_worn_on, today) || byNew(a, b),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return out.sort(sorters[f.sort]);
}

/** Counts per value of a field, in the vocabulary's order, only values that occur. */
export function countBy(items: Item[], key: 'category' | 'colour', order: readonly string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of items) {
    const v = i[key];
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const known = order.filter((v) => counts.has(v)).map((v) => ({ value: v, count: counts.get(v)! }));
  const other = [...counts.keys()].filter((v) => !order.includes(v)).map((v) => ({ value: v, count: counts.get(v)! }));
  return [...known, ...other];
}

// ───────────── insights ─────────────

export interface Insights {
  total: number;
  wornLast30Pct: number | null;
  wearsLogged: number;
  idle: Item[];
  mostWorn: Item[];
  categories: { value: string; count: number }[];
  colours: { value: string; count: number }[];
}

/** Not worn for 90+ days, or never worn and added 30+ days ago. */
export function isIdle(i: Item, today = new Date()): boolean {
  if (i.last_worn_on) return daysSince(i.last_worn_on, today) >= 90;
  return daysSince(i.created_at.slice(0, 10), today) >= 30;
}

export function insights(items: Item[], today = new Date()): Insights {
  const worn30 = items.filter((i) => daysSince(i.last_worn_on, today) <= 30).length;
  return {
    total: items.length,
    wornLast30Pct: items.length ? Math.round((worn30 / items.length) * 100) : null,
    wearsLogged: items.reduce((s, i) => s + i.wear_count, 0),
    idle: items
      .filter((i) => isIdle(i, today))
      .sort((a, b) => daysSince(b.last_worn_on, today) - daysSince(a.last_worn_on, today)),
    mostWorn: items
      .filter((i) => i.wear_count > 0)
      .sort((a, b) => b.wear_count - a.wear_count)
      .slice(0, 10),
    categories: countBy(items, 'category', VOCAB.categories),
    colours: countBy(items, 'colour', VOCAB.colours).sort((a, b) => b.count - a.count),
  };
}

/** Item description for meta lines: "Navy · Linen · Size M". */
export function metaLine(i: Pick<Item, 'colour' | 'material' | 'size'>): string {
  return [i.colour, i.material, i.size ? `Size ${i.size}` : null].filter(Boolean).join(' · ');
}

export function isColour(v: string | null): v is Colour {
  return !!v && (VOCAB.colours as readonly string[]).includes(v);
}
