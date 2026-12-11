import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ItemForm } from '@/components/item-form';
import { FOOTER_SPACE, SheetFooter } from '@/components/sheet';
import { Button, Card, Divider, ErrorText, Row, Screen, T } from '@/components/ui';
import { Empty, ItemPhoto, OwnerBadge, Swatch } from '@/components/wardrobe-ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { deleteItem, logWear, undoWear, updateItem } from '@/lib/api';
import { pickPhotos, preparePhoto, type PhotoSource, type PreparedPhoto } from '@/lib/photos';
import { localDate, wornAgo, type Item, type ItemFields } from '@/lib/wardrobe';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function fieldsOf(i: Item): ItemFields {
  const { id: _id, wear_count: _w, last_worn_on: _l, created_at: _c, ...rest } = i;
  return rest;
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
      <T variant="muted">{label}</T>
      {typeof value === 'string' ? <T style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T> : value}
    </Row>
  );
}

export default function ItemSheet() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { item, household, people, personName, refresh } = useWardrobe();
  const current = item(id);
  const [editing, setEditing] = useState<ItemFields | null>(null);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!current) {
    return (
      <Screen padTop={false}>
        <Empty symbol="questionmark.circle" title="Item not found" body="It may have been deleted on another phone." />
      </Screen>
    );
  }
  const i = current;
  const today = localDate();
  const woreToday = i.last_worn_on === today;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggleWorn() {
    const ok = await run(() => (woreToday ? undoWear(i.id, today) : logWear([i.id])));
    if (ok && !woreToday) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  async function changePhoto(source: PhotoSource) {
    try {
      const [uri] = await pickPhotos(source, false);
      if (uri) setPhoto(await preparePhoto(uri));
    } catch (e) {
      setError(message(e));
    }
  }

  async function save() {
    if (!editing || !household) return;
    const ok = await run(() => updateItem(household.id, i, { ...editing, name: editing.name.trim() || i.name }, photo));
    if (ok) {
      setEditing(null);
      setPhoto(null);
    }
  }

  function confirmDelete() {
    Alert.alert(`Delete “${i.name}”?`, 'Its photo and wear history go too. Outfits that use it keep their other pieces.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (await run(() => deleteItem(i))) router.back();
        },
      },
    ]);
  }

  if (editing) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Stack.Screen options={{ title: 'Edit item' }} />
        <Screen padTop={false} padBottom={FOOTER_SPACE + Spacing.xl}>
          <View style={{ aspectRatio: 1, borderRadius: Radius.card, overflow: 'hidden', backgroundColor: c.photoBg }}>
            {photo ? (
              <Image source={{ uri: photo.previewUri }} style={{ position: 'absolute', inset: 0 }} contentFit="contain" />
            ) : (
              <ItemPhoto item={i} full style={{ flex: 1 }} />
            )}
          </View>
          <Row>
            <Button title="New photo" variant="secondary" size="S" onPress={() => changePhoto('camera')} />
            <Button title="From photos" variant="secondary" size="S" onPress={() => changePhoto('library')} />
          </Row>
          <ItemForm value={editing} onChange={setEditing} />
          <ErrorText message={error} />
        </Screen>
        <SheetFooter>
          <Row>
            <Button
              title="Cancel"
              variant="secondary"
              size="L"
              style={{ flex: 1 }}
              onPress={() => {
                setEditing(null);
                setPhoto(null);
              }}
            />
            <Button title="Save" size="L" style={{ flex: 1 }} onPress={save} loading={busy} />
          </Row>
        </SheetFooter>
      </View>
    );
  }

  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ title: i.category }} />
      <ItemPhoto item={i} full style={{ aspectRatio: 1, borderRadius: Radius.card }} />
      <View style={{ gap: Spacing.xs }}>
        <T variant="largeTitle" style={{ fontSize: 28, lineHeight: 34 }}>
          {i.name}
        </T>
        <T variant="muted">
          {i.wear_count ? `Worn ${i.wear_count}× · last ${wornAgo(i.last_worn_on)}` : 'Not worn yet'}
        </T>
      </View>

      <Row>
        <Button title={woreToday ? 'Worn today ✓  Undo' : 'Wore it today'} variant={woreToday ? 'secondary' : 'primary'} size="L" style={{ flex: 1 }} onPress={toggleWorn} loading={busy} />
        <Button title="Edit" variant="secondary" size="L" onPress={() => setEditing(fieldsOf(i))} />
      </Row>
      <ErrorText message={error} />

      <Card>
        {people.length > 1 ? (
          <>
            <Detail
              label="Whose"
              value={
                <Row gap={6}>
                  <OwnerBadge personId={i.person_id} size={20} />
                  <T>{personName(i.person_id)}</T>
                </Row>
              }
            />
            <Divider />
          </>
        ) : null}
        <Detail label="Category" value={[i.category, i.type].filter(Boolean).join(' · ')} />
        {i.colour ? (
          <Detail
            label="Colour"
            value={
              <Row gap={6}>
                <Swatch colour={i.colour} hex={i.colour_hex} size={16} />
                <T>{i.colour}</T>
              </Row>
            }
          />
        ) : null}
        {i.material ? <Detail label="Material" value={i.material} /> : null}
        {i.pattern ? <Detail label="Pattern" value={i.pattern} /> : null}
        {i.size ? <Detail label="Size" value={i.size} /> : null}
        {i.brand ? <Detail label="Brand" value={i.brand} /> : null}
        {i.formality ? <Detail label="Dress code" value={i.formality} /> : null}
        {i.seasons.length ? <Detail label="Seasons" value={i.seasons.length === 4 ? 'All year' : i.seasons.join(', ')} /> : null}
        <Detail label="Added" value={new Date(i.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} />
      </Card>

      {i.notes ? (
        <Card>
          <T variant="overline">Notes</T>
          <T>{i.notes}</T>
        </Card>
      ) : null}

      <Button title="Delete item" variant="ghost" onPress={confirmDelete} style={{ alignSelf: 'center' }} />
    </Screen>
  );
}
