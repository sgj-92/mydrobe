/** Everything that talks to Supabase: tables, photo storage and the Claude functions. */

import { FunctionsHttpError } from '@supabase/supabase-js';

import { base64ToBytes, type PreparedPhoto } from './photos';
import { supabase } from './supabase';
import { localDate, type Household, type Item, type ItemFields, type Outfit, type Person, type Tags } from './wardrobe';

const BUCKET = 'wardrobe';

function check<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

// ───────────── household & people ─────────────

export async function getHousehold(): Promise<Household | null> {
  const res = await supabase.from('households').select('id,name,invite_code').order('created_at').limit(1).maybeSingle();
  return check(res) as Household | null;
}

export async function renameHousehold(id: string, name: string): Promise<void> {
  check(await supabase.from('households').update({ name: name.trim().slice(0, 60) }).eq('id', id));
}

export async function listPeople(): Promise<Person[]> {
  return check(await supabase.from('people').select('id,name,user_id,position').order('position').order('created_at')) as Person[];
}

export async function addPerson(name: string, position: number): Promise<void> {
  check(await supabase.from('people').insert({ name: name.trim().slice(0, 40), position }));
}

export async function renamePerson(id: string, name: string): Promise<void> {
  check(await supabase.from('people').update({ name: name.trim().slice(0, 40) }).eq('id', id));
}

export async function deletePerson(id: string): Promise<void> {
  check(await supabase.from('people').delete().eq('id', id));
}

// ───────────── items ─────────────

const ITEM_COLUMNS =
  'id,person_id,name,category,type,colour,colour_hex,material,pattern,formality,seasons,size,brand,notes,photo_path,thumb_path,wear_count,last_worn_on,created_at';

export async function listItems(): Promise<Item[]> {
  const rows = check(await supabase.from('items').select(ITEM_COLUMNS).order('created_at', { ascending: false }).limit(2000));
  return (rows as Item[]).map((i) => ({ ...i, seasons: i.seasons ?? [] }));
}

/** Uploads both sizes of a photo under <household>/<item>/ and returns their paths. */
async function uploadPhoto(householdId: string, itemId: string, photo: PreparedPhoto) {
  const stamp = Date.now().toString(36);
  const photo_path = `${householdId}/${itemId}/full-${stamp}.jpg`;
  const thumb_path = `${householdId}/${itemId}/thumb-${stamp}.jpg`;
  const opts = { contentType: 'image/jpeg', upsert: true } as const;
  const a = await supabase.storage.from(BUCKET).upload(photo_path, base64ToBytes(photo.full), opts);
  if (a.error) throw new Error(`Photo upload failed: ${a.error.message}`);
  const b = await supabase.storage.from(BUCKET).upload(thumb_path, base64ToBytes(photo.thumb), opts);
  if (b.error) throw new Error(`Photo upload failed: ${b.error.message}`);
  return { photo_path, thumb_path };
}

async function removePhotos(paths: (string | null)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) await supabase.storage.from(BUCKET).remove(list);
}

/** Creates an item, uploading its photo first if there is one. */
export async function createItem(householdId: string, fields: ItemFields, photo?: PreparedPhoto | null): Promise<string> {
  const id = newId();
  const paths = photo ? await uploadPhoto(householdId, id, photo) : {};
  check(await supabase.from('items').insert({ ...fields, ...paths, id, household_id: householdId }));
  return id;
}

/** Saves changed fields (and a replacement photo, removing the old one). */
export async function updateItem(householdId: string, item: Item, fields: Partial<ItemFields>, photo?: PreparedPhoto | null) {
  const paths = photo ? await uploadPhoto(householdId, item.id, photo) : {};
  check(await supabase.from('items').update({ ...fields, ...paths }).eq('id', item.id));
  if (photo) await removePhotos([item.photo_path, item.thumb_path]).catch(() => {});
}

export async function deleteItem(item: Item): Promise<void> {
  check(await supabase.from('items').delete().eq('id', item.id));
  await removePhotos([item.photo_path, item.thumb_path]).catch(() => {});
}

/** Signed URLs for private photos, valid for `seconds`. Missing paths are left out. */
export async function signPhotos(paths: string[], seconds = 60 * 60 * 6): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (let i = 0; i < paths.length; i += 200) {
    const res = await supabase.storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 200), seconds);
    if (res.error) throw new Error(res.error.message);
    for (const r of res.data ?? []) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  }
  return out;
}

// ───────────── wearing ─────────────

/** Logs items as worn today (once per item per day). */
export async function logWear(itemIds: string[], outfitId: string | null = null, date = localDate()): Promise<void> {
  if (!itemIds.length) return;
  const rows = itemIds.map((item_id) => ({ item_id, outfit_id: outfitId, worn_on: date }));
  check(await supabase.from('wear_log').upsert(rows, { onConflict: 'item_id,worn_on', ignoreDuplicates: true }));
}

export async function undoWear(itemId: string, date = localDate()): Promise<void> {
  check(await supabase.from('wear_log').delete().eq('item_id', itemId).eq('worn_on', date));
}

// ───────────── outfits ─────────────

export async function listOutfits(): Promise<Outfit[]> {
  return check(
    await supabase
      .from('outfits')
      .select('id,person_id,name,occasion,item_ids,source,reason,wear_count,last_worn_on,created_at')
      .order('created_at', { ascending: false }),
  ) as Outfit[];
}

export async function saveOutfit(o: Pick<Outfit, 'person_id' | 'name' | 'occasion' | 'item_ids' | 'source' | 'reason'>): Promise<void> {
  check(await supabase.from('outfits').insert(o));
}

export async function deleteOutfit(id: string): Promise<void> {
  check(await supabase.from('outfits').delete().eq('id', id));
}

// ───────────── Claude ─────────────

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    let message: string | undefined;
    if (error instanceof FunctionsHttpError) {
      try {
        const b = await error.context.json();
        if (typeof b?.error === 'string') message = b.error;
      } catch {
        // not JSON: use the generic message
      }
    }
    throw new Error(message ?? 'Claude couldn’t help this time. Try again.');
  }
  if (!data) throw new Error('Claude sent nothing back. Try again.');
  return data;
}

export const tagPhoto = (thumbBase64: string) => invoke<Tags>('tag-item', { image: thumbBase64, mediaType: 'image/jpeg' });

export interface Suggestion {
  title: string;
  why: string;
  item_ids: string[];
}

export const suggestOutfits = (personId: string, occasion: string) =>
  invoke<{ outfits: Suggestion[] }>('stylist', { mode: 'outfits', personId, occasion, today: localDate() });

export interface ShopCheck {
  is_clothing: boolean;
  item: string;
  verdict: 'Good buy' | 'Think twice' | 'Skip it';
  summary: string;
  similar: { id: string; why: string }[];
  pairs_with: string[];
  gap: string;
}

export const shopCheck = (personId: string | null, image: string, note: string) =>
  invoke<ShopCheck>('stylist', { mode: 'shop', personId, image, mediaType: 'image/jpeg', note });
