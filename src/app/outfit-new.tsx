import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { FOOTER_SPACE, SheetFooter } from '@/components/sheet';
import { Button, Chip, ErrorText, Field, Screen, T } from '@/components/ui';
import { ChipRow, Empty, Grid, ItemTile, OutfitStrip, personColour } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { saveOutfit } from '@/lib/api';
import { VOCAB } from '@/lib/vocab';
import { countBy, type Item } from '@/lib/wardrobe';

const MAX_PIECES = 12;

export default function NewOutfit() {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { people, me, items, item, refresh } = useWardrobe();
  const [owner, setOwner] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [category, setCategory] = useState<string | 'all'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const who = owner ?? me?.id ?? null;
  const theirs = useMemo(() => items.filter((i) => i.person_id === who), [items, who]);
  const categories = useMemo(() => countBy(theirs, 'category', VOCAB.categories), [theirs]);
  const shown = category === 'all' ? theirs : theirs.filter((i) => i.category === category);
  const pieces = picked.map(item).filter((i): i is Item => !!i);
  const columns = width >= 600 ? 5 : 3;

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_PIECES ? p : [...p, id]));
    Haptics.selectionAsync().catch(() => {});
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await saveOutfit({
        person_id: who,
        name: name.trim() || pieces.map((p) => p.type || p.category).slice(0, 3).join(' + '),
        occasion: occasion.trim() || null,
        item_ids: picked,
        source: 'manual',
        reason: null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await refresh();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen padTop={false} padBottom={FOOTER_SPACE + Spacing.xl}>
        {people.length > 1 ? (
          <ChipRow>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                active={who === p.id}
                color={personColour(people, p.id)}
                onPress={() => {
                  setOwner(p.id);
                  setPicked([]);
                  setCategory('all');
                }}
              />
            ))}
          </ChipRow>
        ) : null}
        <Field label="Name (optional)" value={name} onChangeText={setName} placeholder="Friday drinks" />
        <Field label="Occasion (optional)" value={occasion} onChangeText={setOccasion} placeholder="Weekend" />

        {pieces.length ? (
          <View style={{ gap: Spacing.sm }}>
            <T variant="overline">
              {pieces.length} piece{pieces.length === 1 ? '' : 's'}
            </T>
            <OutfitStrip items={pieces} size={64} />
          </View>
        ) : (
          <T variant="muted">Tap the pieces that go together.</T>
        )}

        {!theirs.length ? (
          <Empty symbol="hanger" title="No clothes to pick from" body="Add some clothes first." />
        ) : (
          <>
            <ChipRow>
              <Chip label="All" active={category === 'all'} onPress={() => setCategory('all')} />
              {categories.map((k) => (
                <Chip key={k.value} label={k.value} active={category === k.value} onPress={() => setCategory(k.value)} />
              ))}
            </ChipRow>
            <Grid
              data={shown}
              columns={columns}
              gap={Spacing.sm}
              keyOf={(i) => i.id}
              render={(i) => <ItemTile item={i} compact selected={picked.includes(i.id)} onPress={() => toggle(i.id)} />}
            />
          </>
        )}
        <ErrorText message={error} />
      </Screen>
      <SheetFooter>
        <Button title={picked.length < 2 ? 'Pick at least 2 pieces' : 'Save outfit'} size="L" onPress={save} loading={saving} disabled={picked.length < 2} />
      </SheetFooter>
    </View>
  );
}
