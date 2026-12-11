import { Archivo_700Bold, Archivo_800ExtraBold, useFonts } from '@expo-google-fonts/archivo';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SheetClose } from '@/components/sheet';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { AppThemeProvider, useTheme, useThemeMode } from '@/hooks/use-theme';
import { WardrobeProvider } from '@/hooks/use-wardrobe';

SplashScreen.preventAutoHideAsync();

/** Sheets: page-sheet modal, ✕ on the left, centred title. */
const sheet = { presentation: 'modal', headerLeft: () => <SheetClose /> } as const;

function RootNavigator() {
  const { session, initialising } = useAuth();
  const [fontsLoaded, fontError] = useFonts({ Archivo_700Bold, Archivo_800ExtraBold });
  const ready = !initialising && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  const signedIn = !!session;
  return (
    // Keyed on the account so signing out clears everything that was loaded.
    <WardrobeProvider key={session?.user.id ?? 'signed-out'}>
      <Stack screenOptions={{ headerBackTitle: 'Back', headerShadowVisible: false, headerTitleAlign: 'center' }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="add" options={{ ...sheet, title: 'Add clothes' }} />
          <Stack.Screen name="item" options={{ ...sheet, title: 'Item' }} />
          <Stack.Screen name="outfit-new" options={{ ...sheet, title: 'New outfit' }} />
          <Stack.Screen name="household" options={{ ...sheet, title: 'Household' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </WardrobeProvider>
  );
}

/** Navigation chrome (headers, modal backgrounds) in the app's palette. */
function ThemedNavigation() {
  const { scheme } = useThemeMode();
  const c = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.accentText, background: c.bg, card: c.surface, text: c.text, border: c.line, notification: c.alert },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppThemeProvider>
        <ThemedNavigation />
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}
