import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/hooks/use-auth';
import { getHousehold, listItems, listOutfits, listPeople, signPhotos } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Household, Item, Outfit, Person } from '@/lib/wardrobe';

interface WardrobeState {
  household: Household | null;
  people: Person[];
  items: Item[];
  outfits: Outfit[];
  loading: boolean;
  error: string | null;
  /** Re-reads everything (pull to refresh, after a save). */
  refresh: () => Promise<void>;
  /** Signed URL for a stored photo path, or null while it's being fetched. */
  photoUrl: (path: string | null) => string | null;
  item: (id: string) => Item | undefined;
  personName: (id: string | null) => string;
  /** The signed-in user's own person, the default owner for new items. */
  me: Person | null;
}

interface Loaded {
  household: Household | null;
  people: Person[];
  items: Item[];
  outfits: Outfit[];
}

async function loadAll(): Promise<Loaded> {
  const [household, people, items, outfits] = await Promise.all([getHousehold(), listPeople(), listItems(), listOutfits()]);
  return { household, people, items, outfits };
}

const WardrobeContext = createContext<WardrobeState | null>(null);

const SIGN_SECONDS = 6 * 60 * 60;
const RESIGN_AFTER_MS = 5 * 60 * 60 * 1000;

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [household, setHousehold] = useState<Household | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const signedAt = useRef<Record<string, number>>({});

  const apply = useCallback((d: Loaded) => {
    setHousehold(d.household);
    setPeople(d.people);
    setItems(d.items);
    setOutfits(d.outfits);
    setError(null);
    setLoading(false);
  }, []);
  const fail = useCallback((e: unknown) => {
    setError(e instanceof Error ? e.message : 'Couldn’t load the wardrobe.');
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    await loadAll().then(apply, fail);
  }, [userId, apply, fail]);

  // First load. (The provider is keyed on the account, so signing out starts it afresh.)
  useEffect(() => {
    if (userId) loadAll().then(apply, fail);
  }, [userId, apply, fail]);

  // Live: when anyone in the household changes something, re-read (batched).
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 400);
    };
    const channel = supabase
      .channel(`wardrobe-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'outfits' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'people' }, soon)
      .subscribe();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') soon();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  // Sign photo URLs that are new or about to expire.
  useEffect(() => {
    const now = Date.now();
    const need = new Set<string>();
    for (const i of items) {
      for (const p of [i.thumb_path, i.photo_path]) {
        if (p && (!signedAt.current[p] || now - signedAt.current[p] > RESIGN_AFTER_MS)) need.add(p);
      }
    }
    if (!need.size) return;
    const list = [...need];
    for (const p of list) signedAt.current[p] = now;
    signPhotos(list, SIGN_SECONDS)
      .then((fresh) => setUrls((u) => ({ ...u, ...fresh })))
      .catch(() => {
        for (const p of list) delete signedAt.current[p];
      });
  }, [items]);

  const value = useMemo<WardrobeState>(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    const names = new Map(people.map((p) => [p.id, p.name]));
    return {
      household,
      people,
      items,
      outfits,
      loading,
      error,
      refresh,
      photoUrl: (path) => (path ? (urls[path] ?? null) : null),
      item: (id) => byId.get(id),
      personName: (id) => (id ? (names.get(id) ?? 'Unassigned') : 'Unassigned'),
      me: people.find((p) => p.user_id === userId) ?? people[0] ?? null,
    };
  }, [household, people, items, outfits, loading, error, refresh, urls, userId]);

  return <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>;
}

export function useWardrobe(): WardrobeState {
  const ctx = useContext(WardrobeContext);
  if (!ctx) throw new Error('useWardrobe must be used inside WardrobeProvider');
  return ctx;
}
