import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ItemForm } from '@/components/item-form';
import { FOOTER_SPACE, SheetFooter } from '@/components/sheet';
import { Button, Card, Chip, ErrorText, ProgressBar, Row, Screen, T } from '@/components/ui';
import { ChipRow, Glyph, personColour } from '@/components/wardrobe-ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { createItem, tagPhoto } from '@/lib/api';
import { pickPhotos, preparePhoto, type PhotoSource, type PreparedPhoto } from '@/lib/photos';
import { applyTags, emptyItem, type ItemFields } from '@/lib/wardrobe';

type Stage =
  | { kind: 'start' }
  | { kind: 'review'; photo: PreparedPhoto | null; tagging: boolean; note: string | null }
  | { kind: 'batch'; total: number; done: number; failed: number; finished: boolean };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Add() {
  const c = useTheme();
  const { household, people, me, refresh } = useWardrobe();
  const [owner, setOwner] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'start' });
  const [fields, setFields] = useState<ItemFields>(() => emptyItem(null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const who = owner ?? me?.id ?? null;

  async function choose(source: PhotoSource) {
    setError(null);
    let uris: string[];
    try {
      uris = await pickPhotos(source, source === 'library');
    } catch (e) {
      setError(message(e));
      return;
    }
    if (!uris.length) return;
    if (uris.length === 1) await single(uris[0]);
    else await batch(uris);
  }

  /** One photo: tag it, then let the person check the details before saving. */
  async function single(uri: string) {
    const base = emptyItem(who);
    setFields(base);
    setStage({ kind: 'review', photo: null, tagging: true, note: null });
    let photo: PreparedPhoto;
    try {
      photo = await preparePhoto(uri);
    } catch (e) {
      setStage({ kind: 'start' });
      setError(message(e));
      return;
    }
    setStage({ kind: 'review', photo, tagging: true, note: null });
    try {
      const tags = await tagPhoto(photo.thumb);
      // Keep anything typed while Claude was looking; fill in only what's still blank.
      setFields((f) => {
        const tagged = applyTags(base, tags);
        return f === base ? tagged : { ...tagged, ...Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== base[k as keyof ItemFields])) };
      });
      setStage({
        kind: 'review',
        photo,
        tagging: false,
        note: tags.is_clothing ? null : 'This doesn’t look like clothing to Claude. Save it anyway if it belongs here.',
      });
    } catch (e) {
      setStage({ kind: 'review', photo, tagging: false, note: `${message(e)} Fill in the details yourself.` });
    }
  }

  /** Several photos: tag and save each one, no review. Details can be edited afterwards. */
  async function batch(uris: string[]) {
    if (!household) return;
    let done = 0;
    let failed = 0;
    setStage({ kind: 'batch', total: uris.length, done, failed, finished: false });
    for (const uri of uris) {
      try {
        const photo = await preparePhoto(uri);
        let item = { ...emptyItem(who), name: 'New item' };
        try {
          item = applyTags(item, await tagPhoto(photo.thumb));
        } catch {
          // Saved untagged; it can be filled in later.
        }
        await createItem(household.id, item, photo);
        done += 1;
      } catch {
        failed += 1;
      }
      setStage({ kind: 'batch', total: uris.length, done, failed, finished: false });
    }
    setStage({ kind: 'batch', total: uris.length, done, failed, finished: true });
    Haptics.notificationAsync(failed ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {});
    refresh();
  }

  async function save(another: boolean) {
    if (!household || stage.kind !== 'review') return;
    setSaving(true);
    setError(null);
    try {
      await createItem(household.id, { ...fields, name: fields.name.trim() || fields.type || fields.category }, stage.photo);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      refresh();
      if (another) {
        setStage({ kind: 'start' });
        setFields(emptyItem(who));
      } else router.back();
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }

  if (stage.kind === 'batch') {
    const pct = stage.total ? (stage.done + stage.failed) / stage.total : 0;
    return (
      <Screen padTop={false}>
        <Card hero style={{ gap: Spacing.md, marginTop: Spacing.xl }}>
          <T variant="title">{stage.finished ? 'All done' : `Adding ${stage.total} items…`}</T>
          <ProgressBar value={pct} max={1} height={8} />
          <T variant="muted">
            {stage.finished
              ? `${stage.done} added${stage.failed ? `, ${stage.failed} couldn’t be saved` : ''}. Tap any item in your wardrobe to check its details.`
              : `${stage.done + stage.failed} of ${stage.total}. Claude is tagging each one. Keep the app open.`}
          </T>
          {stage.finished ? <Button title="Done" size="L" onPress={() => router.back()} /> : null}
        </Card>
      </Screen>
    );
  }

  if (stage.kind === 'review') {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Screen padTop={false} padBottom={FOOTER_SPACE + Spacing.xl}>
          <View style={{ aspectRatio: 1, borderRadius: Radius.card, overflow: 'hidden', backgroundColor: c.photoBg, alignItems: 'center', justifyContent: 'center' }}>
            {stage.photo ? (
              <Image source={{ uri: stage.photo.previewUri }} style={{ position: 'absolute', inset: 0 }} contentFit="contain" />
            ) : (
              <Glyph name="tshirt" size={56} color={c.text3} />
            )}
          </View>
          {stage.tagging ? (
            <Row>
              <Glyph name="sparkles" size={16} color={c.accentText} />
              <T variant="footnote" color={c.accentText}>
                Claude is filling in the details…
              </T>
            </Row>
          ) : null}
          {stage.note ? <T variant="footnote">{stage.note}</T> : null}
          <ItemForm value={fields} onChange={setFields} />
          <ErrorText message={error} />
        </Screen>
        <SheetFooter>
          <Row>
            <Button title="Save & add another" variant="secondary" size="L" style={{ flex: 1 }} onPress={() => save(true)} disabled={saving || stage.tagging} />
            <Button title="Save" size="L" style={{ flex: 1 }} onPress={() => save(false)} loading={saving} disabled={stage.tagging} />
          </Row>
        </SheetFooter>
      </View>
    );
  }

  return (
    <Screen padTop={false}>
      {people.length > 1 ? (
        <View style={{ gap: Spacing.sm }}>
          <T variant="overline">Whose clothes?</T>
          <ChipRow>
            {people.map((p) => (
              <Chip key={p.id} label={p.name} active={who === p.id} color={personColour(people, p.id)} onPress={() => setOwner(p.id)} />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <Card hero style={{ gap: Spacing.md }}>
        <Glyph name="camera" size={32} color={c.accentText} />
        <T variant="title">Photograph it</T>
        <T variant="muted">Lay it flat or hang it up against a plain background, in good light. Claude works out the category, colour, material and more.</T>
        <Button title="Take a photo" size="L" onPress={() => choose('camera')} disabled={!household} />
        <Button title="Choose from photos" variant="secondary" size="L" onPress={() => choose('library')} disabled={!household} />
        <T variant="footnote">Pick up to 30 photos at once to add a whole drawer. They’re saved straight away and you can tidy the details later.</T>
      </Card>

      <Button
        title="Add without a photo"
        variant="ghost"
        onPress={() => {
          setFields(emptyItem(who));
          setStage({ kind: 'review', photo: null, tagging: false, note: null });
        }}
      />
      <ErrorText message={error} />
    </Screen>
  );
}
