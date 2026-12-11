import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';

import { Button, Card, Divider, ErrorText, Field, Row, Screen, Segmented, T } from '@/components/ui';
import { OwnerBadge } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { addPerson, deletePerson, renameHousehold, renamePerson } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Person } from '@/lib/wardrobe';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Household() {
  const c = useTheme();
  const { session } = useAuth();
  const { mode, setMode } = useThemeMode();
  const { household, people, items, refresh } = useWardrobe();
  const [name, setName] = useState<string | null>(null);
  const [newPerson, setNewPerson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  function share() {
    if (!household) return;
    Share.share({
      message: `Join our wardrobe on my’drobe. When you create your account, use the household code ${household.invite_code}.`,
    }).catch(() => {});
  }

  function rename(p: Person) {
    Alert.prompt(
      'Rename',
      undefined,
      (v) => {
        if (v?.trim()) run(() => renamePerson(p.id, v));
      },
      'plain-text',
      p.name,
    );
  }

  function remove(p: Person) {
    const count = items.filter((i) => i.person_id === p.id).length;
    Alert.alert(
      `Remove ${p.name}?`,
      count ? `Their ${count} item${count === 1 ? '' : 's'} stay in the wardrobe as Unassigned.` : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => run(() => deletePerson(p.id)) },
      ],
    );
  }

  function signOut() {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  return (
    <Screen padTop={false}>
      <Card hero style={{ gap: Spacing.md }}>
        <Field
          label="Household name"
          value={name ?? household?.name ?? ''}
          onChangeText={setName}
          returnKeyType="done"
          onEndEditing={() => {
            if (household && name != null && name.trim() && name.trim() !== household.name) run(() => renameHousehold(household.id, name));
          }}
        />
        <View style={{ gap: Spacing.xs }}>
          <T variant="overline">Household code</T>
          <T style={{ fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: 6, color: c.text }}>
            {household?.invite_code ?? '······'}
          </T>
          <T variant="footnote">Someone joining your wardrobe enters this code when they create their account.</T>
        </View>
        <Button title="Share the code" variant="secondary" onPress={share} disabled={!household} />
      </Card>

      <Card>
        <T variant="title">People</T>
        <T variant="footnote">Each person has their own clothes. Add the kids here: they don’t need an account.</T>
        {people.map((p, k) => (
          <View key={p.id}>
            {k ? <Divider /> : null}
            <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
              <Row style={{ flex: 1 }}>
                <OwnerBadge personId={p.id} size={28} />
                <View style={{ flex: 1 }}>
                  <T variant="headline" numberOfLines={1}>
                    {p.name}
                  </T>
                  <T variant="footnote">
                    {p.user_id ? (p.user_id === session?.user.id ? 'You' : 'Has an account') : 'No account'} · {items.filter((i) => i.person_id === p.id).length} items
                  </T>
                </View>
              </Row>
              <Row gap={0}>
                <Button title="Rename" variant="ghost" size="S" onPress={() => rename(p)} />
                {!p.user_id ? <Button title="Remove" variant="ghost" size="S" onPress={() => remove(p)} /> : null}
              </Row>
            </Row>
          </View>
        ))}
        <Row style={{ marginTop: Spacing.sm, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label="Add a person" value={newPerson} onChangeText={setNewPerson} placeholder="Name" returnKeyType="done" />
          </View>
          <Button
            title="Add"
            disabled={!newPerson.trim() || busy}
            onPress={() =>
              run(async () => {
                await addPerson(newPerson, people.length);
                setNewPerson('');
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              })
            }
          />
        </Row>
        <ErrorText message={error} />
      </Card>

      <Card>
        <T variant="title">Appearance</T>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { label: 'System', value: 'system' },
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
          ]}
        />
      </Card>

      <Card>
        <T variant="footnote">Signed in as {session?.user.email}</T>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </Card>
      <T variant="footnote" style={{ textAlign: 'center' }}>
        my’drobe {Constants.expoConfig?.version ?? ''}
      </T>
    </Screen>
  );
}
