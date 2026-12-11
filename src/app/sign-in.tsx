import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { View } from 'react-native';

import { useKeyboardHeight } from '@/components/sheet';
import { Button, Card, ErrorText, Field, Screen, Segmented, T } from '@/components/ui';
import { Glyph, Wordmark } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type Mode = 'sign-in' | 'sign-up';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Plain-words versions of the auth errors people actually hit. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Wrong email or password.';
  if (m.includes('already registered') || m.includes('already exists')) return 'That email already has an account. Sign in instead.';
  if (m.includes('email not confirmed')) return 'Confirm your email first: check your inbox for the link.';
  if (m.includes('invite code') || m.includes('database error saving new user'))
    return 'That code isn’t valid. Check it with whoever shared my’drobe with you.';
  return message;
}

export default function SignIn() {
  const c = useTheme();
  const keyboard = useKeyboardHeight();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<'confirm' | 'reset' | null>(null);

  const emailOk = EMAIL.test(email.trim());
  const cleanCode = code.trim().toUpperCase();
  const canSubmit =
    isSupabaseConfigured &&
    emailOk &&
    password.length >= (mode === 'sign-up' ? 8 : 6) &&
    (mode === 'sign-in' || (!!cleanCode && !!name.trim()));

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        // The server enforces the code too; this gives a clear message before the account is made.
        const check = await supabase.rpc('check_signup_code', { code: cleanCode });
        if (check.error) throw check.error;
        if (!check.data) throw new Error('invalid invite code');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { invite_code: cleanCode, display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) setSent('confirm');
      }
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : String(e)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!emailOk) {
      setError('Enter your email above first.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) setError(friendly(error.message));
    else setSent('reset');
  }

  if (sent) {
    return (
      <Screen>
        <View style={{ marginTop: Spacing.huge, gap: Spacing.lg, paddingHorizontal: Spacing.sm }}>
          <Glyph name="envelope.badge" size={48} color={c.accentText} />
          <T variant="largeTitle">Check your email</T>
          <T variant="muted">
            {sent === 'confirm'
              ? `We sent a link to ${email.trim()}. Tap it to confirm your account, then come back and sign in.`
              : `We sent a password reset link to ${email.trim()}.`}
          </T>
          <Button title="Back to sign in" variant="secondary" size="L" onPress={() => { setSent(null); setMode('sign-in'); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ paddingHorizontal: Spacing.sm, gap: Spacing.lg }}>
        <View style={{ marginTop: keyboard > 0 ? Spacing.md : Spacing.huge, gap: Spacing.sm }}>
          <Wordmark size={keyboard > 0 ? 30 : 48} />
          {keyboard > 0 ? null : (
            <T color={c.text2} style={{ fontSize: 16, lineHeight: 22 }}>
              Everything in your wardrobe, in your pocket.
            </T>
          )}
        </View>

        {!isSupabaseConfigured ? (
          <Card>
            <T variant="headline">Supabase isn’t configured</T>
            <T variant="footnote">Copy .env.example to .env, fill in the two values, then restart the dev server.</T>
          </Card>
        ) : null}

        <Segmented
          height={44}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            { label: 'Sign in', value: 'sign-in' },
            { label: 'Create account', value: 'sign-up' },
          ]}
        />
        {mode === 'sign-up' ? (
          <Field label="Your first name" value={name} onChangeText={setName} autoComplete="given-name" textContentType="givenName" returnKeyType="next" />
        ) : null}
        <Field
          label="Email"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setError(null);
          }}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError(null);
          }}
          secureTextEntry
          autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
          textContentType={mode === 'sign-in' ? 'password' : 'newPassword'}
          returnKeyType="go"
          onSubmitEditing={submit}
          hint={mode === 'sign-up' ? 'At least 8 characters.' : undefined}
        />
        {mode === 'sign-up' ? (
          <Field
            label="Invite or household code"
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setError(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={submit}
            hint="Joining someone’s wardrobe? Use the household code from their Household screen."
          />
        ) : null}
        <ErrorText message={error} />
        <Button title={mode === 'sign-in' ? 'Sign in' : 'Create account'} size="L" onPress={submit} loading={busy} disabled={!canSubmit} />
        {mode === 'sign-in' ? <Button title="Forgot password?" variant="ghost" onPress={forgot} style={{ alignSelf: 'center' }} /> : null}
      </View>
    </Screen>
  );
}
