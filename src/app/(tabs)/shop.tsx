import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Row, Screen, T } from '@/components/ui';
import { ChipRow, Glyph, ThumbRow, Wordmark, personColour } from '@/components/wardrobe-ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { shopCheck, type ShopCheck } from '@/lib/api';
import { pickPhotos, prepareForClaude, type PhotoSource } from '@/lib/photos';
import type { Item } from '@/lib/wardrobe';

export default function Shop() {
  const c = useTheme();
  const { people, me, item } = useWardrobe();
  const [personId, setPersonId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ base64: string; uri: string } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShopCheck | null>(null);
  const who = personId ?? me?.id ?? null;

  async function choose(source: PhotoSource) {
    setError(null);
    try {
      const [uri] = await pickPhotos(source, false);
      if (!uri) return;
      setPhoto(await prepareForClaude(uri));
      setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function check() {
    if (!photo) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await shopCheck(who, photo.base64, note.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const verdictColour = (v: ShopCheck['verdict']) =>
    v === 'Good buy' ? { fg: c.good, bg: c.goodBg } : v === 'Think twice' ? { fg: c.warn, bg: c.warnBg } : { fg: c.alert, bg: c.alertBg };
  const similar = (result?.similar ?? []).map((s) => ({ item: item(s.id), why: s.why })).filter((s): s is { item: Item; why: string } => !!s.item);
  const why = new Map(similar.map((s) => [s.item.id, s.why]));
  const pairs = (result?.pairs_with ?? []).map(item).filter((i): i is Item => !!i);
  const open = (i: Item) => router.push({ pathname: '/item', params: { id: i.id } });

  return (
    <Screen>
      <Wordmark size={28} />
      <T variant="largeTitle">Before you buy</T>
      <T variant="muted">Snap something in a shop or a screenshot from a website. Claude checks it against what you already own.</T>

      {people.length > 1 ? (
        <ChipRow>
          {people.map((p) => (
            <Chip key={p.id} label={`For ${p.name}`} active={who === p.id} color={personColour(people, p.id)} onPress={() => setPersonId(p.id)} />
          ))}
        </ChipRow>
      ) : null}

      <Card hero style={{ gap: Spacing.md }}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 1, borderRadius: Radius.md, backgroundColor: c.photoBg }} contentFit="contain" />
        ) : (
          <View style={{ aspectRatio: 1.6, borderRadius: Radius.md, backgroundColor: c.photoBg, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm }}>
            <Glyph name="bag" size={40} color={c.text3} />
            <T variant="footnote">No photo yet</T>
          </View>
        )}
        <Row>
          <Button title="Take photo" icon="◉" variant="secondary" style={{ flex: 1 }} onPress={() => choose('camera')} />
          <Button title="From photos" variant="secondary" style={{ flex: 1 }} onPress={() => choose('library')} />
        </Row>
        <Field label="Anything to add? (optional)" value={note} onChangeText={setNote} placeholder="£45, for summer weddings" />
        <Button title="Check it" size="L" onPress={check} loading={busy} disabled={!photo} />
        {busy ? <T variant="footnote">Comparing with your wardrobe…</T> : null}
        <ErrorText message={error} />
      </Card>

      {result && !result.is_clothing ? (
        <Card>
          <T variant="headline">That doesn’t look like clothing</T>
          <T variant="muted">{result.summary}</T>
        </Card>
      ) : null}

      {result && result.is_clothing ? (
        <>
          <Card hero style={{ gap: Spacing.md }}>
            <T variant="overline">{result.item}</T>
            <View
              style={{
                alignSelf: 'flex-start',
                paddingHorizontal: Spacing.md,
                paddingVertical: Spacing.xs,
                borderRadius: Radius.pill,
                backgroundColor: verdictColour(result.verdict).bg,
              }}>
              <T variant="title" color={verdictColour(result.verdict).fg}>
                {result.verdict}
              </T>
            </View>
            <T>{result.summary}</T>
            {result.gap ? (
              <Row style={{ alignItems: 'flex-start' }}>
                <Glyph name="lightbulb" size={16} color={c.text2} />
                <T variant="muted" style={{ flex: 1 }}>
                  {result.gap}
                </T>
              </Row>
            ) : null}
          </Card>

          {similar.length ? (
            <View style={{ gap: Spacing.sm }}>
              <T variant="title">You already have</T>
              <ThumbRow items={similar.map((s) => s.item)} caption={(i) => why.get(i.id) ?? ''} onPress={open} />
            </View>
          ) : null}

          {pairs.length ? (
            <View style={{ gap: Spacing.sm }}>
              <T variant="title">It would go with</T>
              <ThumbRow items={pairs} onPress={open} />
            </View>
          ) : null}

          <Button
            title="Start again"
            variant="ghost"
            onPress={() => {
              setPhoto(null);
              setResult(null);
              setNote('');
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
