import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, TextInput, View, useWindowDimensions } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Button, Chip, ErrorText, Loading, Row, Screen, T } from '@/components/ui';
import { ChipRow, Empty, Glyph, Grid, ItemTile, Swatch, SymbolButton, Wordmark, personColour } from '@/components/wardrobe-ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { VOCAB, type Season } from '@/lib/vocab';
import { DEFAULT_FILTER, countBy, filterItems, type Filter, type SortKey } from '@/lib/wardrobe';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'new', label: 'Newest' },
  { value: 'most', label: 'Most worn' },
  { value: 'least', label: 'Least worn' },
  { value: 'name', label: 'A–Z' },
];

export default function Wardrobe() {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { items, people, loading, error, refresh } = useWardrobe();
  const [filter, setFilter] = useState<Filter>(DEFAULT_FILTER);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);

  const set = (patch: Partial<Filter>) => setFilter((f) => ({ ...f, ...patch }));
  // Category and colour chips only list values that exist for the chosen person.
  const scoped = useMemo(() => (filter.person === 'all' ? items : items.filter((i) => i.person_id === filter.person)), [items, filter.person]);
  const categories = useMemo(() => countBy(scoped, 'category', VOCAB.categories), [scoped]);
  const colours = useMemo(() => countBy(scoped, 'colour', VOCAB.colours), [scoped]);
  const shown = useMemo(() => filterItems(items, filter), [items, filter]);
  const filtered = JSON.stringify({ ...filter, sort: 'new' }) !== JSON.stringify(DEFAULT_FILTER);
  const columns = width >= 700 ? 4 : width >= 500 ? 3 : 2;

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Wordmark />
        <Row gap={Spacing.sm}>
          <SymbolButton name="person.2" label="Household" onPress={() => router.push("/household")} />
          <SymbolButton name="plus" label="Add clothes" onPress={() => router.push("/add")} background={c.accent} color={c.onAccent} />
        </Row>
      </Row>

      {loading && !items.length ? <Loading /> : null}
      <ErrorText message={error} />

      {!loading && !items.length ? (
        <Empty symbol="hanger" title="Nothing here yet" body="Photograph your clothes, shoes and accessories. Claude fills in the details for you.">
          <Button title="Add clothes" icon="+" onPress={() => router.push('/add')} />
        </Empty>
      ) : null}

      {items.length ? (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.sm,
              backgroundColor: c.raised,
              borderRadius: Radius.md,
              paddingHorizontal: Spacing.md,
              height: 44,
            }}>
            <Glyph name="magnifyingglass" size={16} color={c.text3} />
            <TextInput
              value={filter.query}
              onChangeText={(query) => set({ query })}
              placeholder="Search: linen, Uniqlo, navy…"
              placeholderTextColor={c.text3}
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
              style={{ flex: 1, color: c.text, fontSize: 16 }}
              accessibilityLabel="Search your wardrobe"
            />
          </View>

          {people.length > 1 ? (
            <ChipRow>
              <Chip label="Everyone" active={filter.person === 'all'} onPress={() => set({ person: 'all', category: 'all', colour: 'all' })} />
              {people.map((p) => (
                <Chip
                  key={p.id}
                  label={p.name}
                  active={filter.person === p.id}
                  color={personColour(people, p.id)}
                  onPress={() => set({ person: filter.person === p.id ? 'all' : p.id, category: 'all', colour: 'all' })}
                />
              ))}
            </ChipRow>
          ) : null}

          <ChipRow>
            <Chip label="All" active={filter.category === 'all'} onPress={() => set({ category: 'all' })} />
            {categories.map((k) => (
              <Chip
                key={k.value}
                label={`${k.value} ${k.count}`}
                active={filter.category === k.value}
                onPress={() => set({ category: filter.category === k.value ? 'all' : k.value })}
              />
            ))}
          </ChipRow>

          <ChipRow>
            {colours.map((k) => {
              const active = filter.colour === k.value;
              return (
                <PressableScale
                  key={k.value}
                  accessibilityRole="button"
                  accessibilityLabel={`${k.value}, ${k.count}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => set({ colour: active ? 'all' : k.value })}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    height: 36,
                    paddingHorizontal: 12,
                    borderRadius: 18,
                    backgroundColor: c.raised,
                    borderWidth: 2,
                    borderColor: active ? c.accentLine : 'transparent',
                  }}>
                  <Swatch colour={k.value} size={16} />
                  <T variant="footnote" style={{ color: c.text, fontWeight: active ? '700' : '500' }}>
                    {k.value}
                  </T>
                </PressableScale>
              );
            })}
          </ChipRow>

          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="footnote">
              {shown.length === items.length ? `${items.length} items` : `${shown.length} of ${items.length} items`}
            </T>
            <Row gap={Spacing.md}>
              {filtered ? <Button title="Clear" variant="ghost" size="S" onPress={() => setFilter((f) => ({ ...DEFAULT_FILTER, sort: f.sort }))} /> : null}
              <Button title={more ? 'Fewer options' : 'Season & sort'} variant="ghost" size="S" onPress={() => setMore((m) => !m)} />
            </Row>
          </Row>

          {more ? (
            <View style={{ gap: Spacing.sm }}>
              <ChipRow>
                <Chip label="Any season" active={filter.season === 'all'} onPress={() => set({ season: 'all' })} />
                {VOCAB.seasons.map((s) => (
                  <Chip key={s} label={s} active={filter.season === s} onPress={() => set({ season: filter.season === s ? 'all' : (s as Season) })} />
                ))}
              </ChipRow>
              <ChipRow>
                {SORTS.map((s) => (
                  <Chip key={s.value} label={s.label} active={filter.sort === s.value} onPress={() => set({ sort: s.value })} />
                ))}
              </ChipRow>
            </View>
          ) : null}

          {shown.length ? (
            <Grid
              data={shown}
              columns={columns}
              keyOf={(i) => i.id}
              render={(i) => (
                <ItemTile item={i} showOwner={people.length > 1} onPress={() => router.push({ pathname: '/item', params: { id: i.id } })} />
              )}
            />
          ) : (
            <Empty symbol="line.3.horizontal.decrease.circle" title="No matches" body="Nothing fits those filters. Try clearing one." />
          )}
        </>
      ) : null}
    </Screen>
  );
}
