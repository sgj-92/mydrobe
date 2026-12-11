import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Row, Screen, T } from '@/components/ui';
import { ChipRow, Empty, Glyph, OutfitStrip, Wordmark, personColour } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { deleteOutfit, logWear, saveOutfit, suggestOutfits, type Suggestion } from '@/lib/api';
import { localDate, wornAgo, type Item, type Outfit } from '@/lib/wardrobe';

const OCCASIONS = ['Everyday', 'Work', 'Weekend', 'Dinner out', 'Date night', 'Wedding guest', 'Holiday', 'Gym'];

export default function Outfits() {
  const c = useTheme();
  const { people, me, items, outfits, item, personName, refresh } = useWardrobe();
  const [personId, setPersonId] = useState<string | null>(null);
  const [occasion, setOccasion] = useState('Everyday');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [saved, setSaved] = useState<Set<number>>(new Set());

  const who = personId ?? me?.id ?? null;
  const theirs = items.filter((i) => i.person_id === who);
  const piecesOf = (ids: string[]) => ids.map(item).filter((i): i is Item => !!i);
  const today = localDate();

  async function suggest() {
    if (!who) return;
    setBusy(true);
    setError(null);
    setSuggestions([]);
    setSaved(new Set());
    try {
      const res = await suggestOutfits(who, custom.trim() || occasion);
      setSuggestions(res.outfits);
      if (!res.outfits.length) setError('Claude couldn’t put an outfit together from these pieces. Add a few more items and try again.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function keep(s: Suggestion, index: number) {
    try {
      await saveOutfit({ person_id: who, name: s.title, occasion: custom.trim() || occasion, item_ids: s.item_ids, source: 'ai', reason: s.why });
      setSaved((prev) => new Set(prev).add(index));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function wear(ids: string[], outfitId: string | null) {
    try {
      await logWear(ids, outfitId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function remove(o: Outfit) {
    Alert.alert(`Delete “${o.name}”?`, 'The clothes stay in your wardrobe.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteOutfit(o.id).catch((e) => setError(e instanceof Error ? e.message : String(e)));
          await refresh();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Wordmark size={28} />
      <T variant="largeTitle">Outfits</T>

      <Card hero style={{ gap: Spacing.md }}>
        <Row>
          <Glyph name="sparkles" size={18} color={c.accentText} />
          <T variant="headline">What should {people.length > 1 && who ? personName(who) : 'I'} wear?</T>
        </Row>
        {people.length > 1 ? (
          <ChipRow>
            {people.map((p) => (
              <Chip key={p.id} label={p.name} active={who === p.id} color={personColour(people, p.id)} onPress={() => setPersonId(p.id)} />
            ))}
          </ChipRow>
        ) : null}
        <ChipRow>
          {OCCASIONS.map((o) => (
            <Chip
              key={o}
              label={o}
              active={!custom.trim() && occasion === o}
              onPress={() => {
                setOccasion(o);
                setCustom('');
              }}
            />
          ))}
        </ChipRow>
        <Field label="Or describe it" value={custom} onChangeText={setCustom} placeholder="Garden party, 24°C, might rain" returnKeyType="go" onSubmitEditing={suggest} />
        <Button
          title={theirs.length < 3 ? 'Add a few more items first' : 'Suggest outfits'}
          icon="✦"
          onPress={suggest}
          loading={busy}
          disabled={theirs.length < 3 || !who}
        />
        {busy ? <T variant="footnote">Claude is looking through {theirs.length} items…</T> : null}
        <ErrorText message={error} />
      </Card>

      {suggestions.map((s, k) => {
        const pieces = piecesOf(s.item_ids);
        return (
          <Card key={`${s.title}-${k}`}>
            <T variant="headline">{s.title}</T>
            <OutfitStrip items={pieces} />
            <T variant="muted">{s.why}</T>
            <T variant="footnote">{pieces.map((p) => p.name).join(' · ')}</T>
            <Row>
              <Button title={saved.has(k) ? 'Saved' : 'Save'} variant="secondary" size="S" disabled={saved.has(k)} onPress={() => keep(s, k)} />
              <Button title="Wearing it today" size="S" onPress={() => wear(s.item_ids, null)} />
            </Row>
          </Card>
        );
      })}

      <Row style={{ justifyContent: 'space-between', marginTop: Spacing.md }}>
        <T variant="title">Saved outfits</T>
        <Button title="Build one" variant="ghost" size="S" icon="+" onPress={() => router.push('/outfit-new')} />
      </Row>

      {!outfits.length ? (
        <Empty symbol="square.grid.2x2" title="No outfits saved" body="Save one of Claude’s ideas, or build your own from what you have." />
      ) : null}

      {outfits.map((o) => {
        const pieces = piecesOf(o.item_ids);
        const woreToday = o.last_worn_on === today;
        return (
          <Card key={o.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="headline" numberOfLines={1}>
                  {o.name}
                </T>
                <T variant="footnote">
                  {[people.length > 1 ? personName(o.person_id) : null, o.occasion, o.wear_count ? `Worn ${o.wear_count}× · ${wornAgo(o.last_worn_on)}` : 'Not worn yet']
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </View>
              {o.source === 'ai' ? <Glyph name="sparkles" size={16} color={c.text3} /> : null}
            </Row>
            <OutfitStrip items={pieces} />
            {pieces.length < o.item_ids.length ? <T variant="footnote">{o.item_ids.length - pieces.length} piece(s) no longer in the wardrobe.</T> : null}
            {o.reason ? <T variant="muted">{o.reason}</T> : null}
            <Row>
              <Button
                title={woreToday ? 'Worn today ✓' : 'Wearing it today'}
                size="S"
                variant={woreToday ? 'secondary' : 'primary'}
                disabled={woreToday || !pieces.length}
                onPress={() => wear(pieces.map((p) => p.id), o.id)}
              />
              <Button title="Delete" variant="ghost" size="S" onPress={() => remove(o)} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
