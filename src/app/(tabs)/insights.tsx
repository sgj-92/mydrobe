import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Card, Chip, Num, ProgressBar, Row, Screen, T } from '@/components/ui';
import { ChipRow, Empty, Swatch, ThumbRow, Wordmark, personColour } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { insights, wornAgo, type Item } from '@/lib/wardrobe';

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Card style={{ flex: 1, gap: 2 }}>
      <Num size="l">{value}</Num>
      <T variant="footnote">{label}</T>
    </Card>
  );
}

function Bars({ rows, colour }: { rows: { value: string; count: number }[]; colour?: boolean }) {
  const c = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <View style={{ gap: Spacing.md }}>
      {rows.map((r) => (
        <View key={r.value} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              {colour ? <Swatch colour={r.value} size={14} /> : null}
              <T>{r.value}</T>
            </Row>
            <Num size="xs" color={c.text2}>
              {r.count}
            </Num>
          </Row>
          <ProgressBar value={r.count} max={max} />
        </View>
      ))}
    </View>
  );
}

export default function Insights() {
  const { items, people } = useWardrobe();
  const [personId, setPersonId] = useState<string | 'all'>('all');
  const scoped = useMemo(() => (personId === 'all' ? items : items.filter((i) => i.person_id === personId)), [items, personId]);
  const s = useMemo(() => insights(scoped), [scoped]);
  const open = (i: Item) => router.push({ pathname: '/item', params: { id: i.id } });

  return (
    <Screen>
      <Wordmark size={28} />
      <T variant="largeTitle">Insights</T>

      {people.length > 1 ? (
        <ChipRow>
          <Chip label="Everyone" active={personId === 'all'} onPress={() => setPersonId('all')} />
          {people.map((p) => (
            <Chip key={p.id} label={p.name} active={personId === p.id} color={personColour(people, p.id)} onPress={() => setPersonId(p.id)} />
          ))}
        </ChipRow>
      ) : null}

      {!s.total ? (
        <Empty symbol="chart.bar" title="Nothing to count yet" body="Add some clothes and log what you wear. This fills up as you go." />
      ) : (
        <>
          <Row gap={Spacing.md}>
            <Stat value={String(s.total)} label="items" />
            <Stat value={s.wornLast30Pct == null ? '–' : `${s.wornLast30Pct}%`} label="worn in 30 days" />
            <Stat value={String(s.wearsLogged)} label="wears logged" />
          </Row>

          {s.idle.length ? (
            <View style={{ gap: Spacing.sm }}>
              <T variant="title">Not worn lately</T>
              <T variant="footnote">Nothing for 90 days, or never worn since it was added. Keep, style or donate?</T>
              <ThumbRow items={s.idle} caption={(i) => (i.last_worn_on ? `Last worn ${wornAgo(i.last_worn_on)}` : 'Never worn')} onPress={open} />
            </View>
          ) : null}

          {s.mostWorn.length ? (
            <View style={{ gap: Spacing.sm }}>
              <T variant="title">Favourites</T>
              <ThumbRow items={s.mostWorn} caption={(i) => `Worn ${i.wear_count}×`} onPress={open} />
            </View>
          ) : null}

          <Card>
            <T variant="title" style={{ marginBottom: Spacing.sm }}>
              By category
            </T>
            <Bars rows={s.categories} />
          </Card>

          <Card>
            <T variant="title" style={{ marginBottom: Spacing.sm }}>
              By colour
            </T>
            <Bars rows={s.colours} colour />
          </Card>
        </>
      )}
    </Screen>
  );
}
