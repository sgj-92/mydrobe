import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/pressable-scale';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Height of the keyboard while it is open (0 when closed). */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** Space a sheet's scroll content needs at the bottom so the pinned footer never covers it. */
export const FOOTER_SPACE = 56 + Spacing.md * 2 + 34;

/** Primary action pinned to the bottom of a sheet, above the home indicator; rides up with the keyboard. */
export function SheetFooter({ children }: { children: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: keyboard,
        paddingHorizontal: Spacing.lg,
        paddingTop: Spacing.md,
        paddingBottom: keyboard > 0 ? Spacing.md : Math.max(insets.bottom, Spacing.md),
        backgroundColor: c.bg,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.line,
        gap: Spacing.sm,
      }}>
      {children}
    </View>
  );
}

/** ✕ on the left of a sheet's native header. */
export function SheetClose() {
  const c = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: pressed ? c.pressed : c.raised,
        alignItems: 'center',
        justifyContent: 'center',
      })}>
      <SymbolView name="xmark" size={14} weight="bold" tintColor={c.text2} fallback={<View />} />
    </PressableScale>
  );
}
