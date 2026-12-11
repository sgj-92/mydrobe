/** my'drobe pieces: photos, item tiles, swatches, owner badges, the wordmark. */

import { Image } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { CATEGORY_SYMBOL, COLOUR_SWATCH, type Category } from '@/lib/vocab';
import { isColour, metaLine, wornAgo, type Item } from '@/lib/wardrobe';

const PERSON_COLOURS = ['#D63B23', '#3F7BD8', '#2F8A57', '#B5539C', '#C98410', '#6B5BD2'];

export function personColour(people: { id: string }[], id: string | null): string {
  const i = people.findIndex((p) => p.id === id);
  return i < 0 ? '#8790AB' : PERSON_COLOURS[i % PERSON_COLOURS.length];
}

export function Glyph({ name, size = 20, color }: { name: string; size?: number; color: string }) {
  return (
    <SymbolView
      name={name as SymbolViewProps['name']}
      size={size}
      tintColor={color}
      fallback={<View style={{ width: size, height: size }} />}
    />
  );
}

/** A stored photo (cached by its path, so re-signed URLs don't re-download), or a category glyph. */
export function ItemPhoto({ item, full, style }: { item: Item; full?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const { photoUrl } = useWardrobe();
  const path = full ? (item.photo_path ?? item.thumb_path) : (item.thumb_path ?? item.photo_path);
  const uri = photoUrl(path);
  return (
    <View style={[{ backgroundColor: c.photoBg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {uri && path ? (
        <Image
          source={{ uri, cacheKey: path }}
          style={{ position: 'absolute', inset: 0 }}
          contentFit={full ? 'contain' : 'cover'}
          transition={150}
          recyclingKey={item.id}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Glyph name={CATEGORY_SYMBOL[item.category as Category] ?? 'hanger'} size={34} color={swatch(item)} />
      )}
    </View>
  );
}

export function swatch(i: Pick<Item, 'colour' | 'colour_hex'>): string {
  return i.colour_hex ?? (isColour(i.colour) ? COLOUR_SWATCH[i.colour] : '#9A9CA3');
}

export function Swatch({ colour, hex, size = 14 }: { colour: string | null; hex?: string | null; size?: number }) {
  const fill = hex ?? (isColour(colour) ? COLOUR_SWATCH[colour] : '#9A9CA3');
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: fill,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.18)',
        overflow: 'hidden',
      }}>
      {colour === 'Multi' && !hex ? (
        <>
          <View style={{ position: 'absolute', left: 0, top: 0, width: size / 2, height: size / 2, backgroundColor: '#C8352B' }} />
          <View style={{ position: 'absolute', right: 0, top: 0, width: size / 2, height: size / 2, backgroundColor: '#EFC63B' }} />
          <View style={{ position: 'absolute', left: 0, bottom: 0, width: size / 2, height: size / 2, backgroundColor: '#3F7BD8' }} />
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: size / 2, height: size / 2, backgroundColor: '#3F8F5A' }} />
        </>
      ) : null}
    </View>
  );
}

export function OwnerBadge({ personId, size = 22 }: { personId: string | null; size?: number }) {
  const { people, personName } = useWardrobe();
  const name = personName(personId);
  return (
    <View
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: personColour(people, personId),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color: '#fff', fontSize: size * 0.5, fontWeight: '700' }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

/** The swing-tag card used in grids: photo, name, colour · material · size, worn count, owner. */
export function ItemTile({
  item,
  onPress,
  selected,
  compact,
  showOwner = true,
}: {
  item: Item;
  onPress: () => void;
  selected?: boolean;
  compact?: boolean;
  showOwner?: boolean;
}) {
  const c = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={item.name}
      accessibilityState={selected != null ? { selected } : undefined}
      onPress={onPress}
      style={{
        flex: 1,
        backgroundColor: c.surface,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 3,
        borderColor: selected ? c.accent : 'transparent',
        boxShadow: c.e1 === 'none' ? undefined : c.e1,
      }}>
      <ItemPhoto item={item} style={{ aspectRatio: compact ? 1 : 4 / 5, width: '100%' }} />
      {/* The swing tag's hole. */}
      {!compact ? (
        <View style={{ position: 'absolute', top: 8, left: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: c.bg, opacity: 0.9 }} />
      ) : null}
      <View style={{ padding: compact ? 6 : 10, gap: 2 }}>
        <T variant={compact ? 'footnote' : 'headline'} numberOfLines={1} style={compact ? { color: c.text, fontWeight: '600' } : { fontSize: 15 }}>
          {item.name}
        </T>
        {!compact ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Swatch colour={item.colour} hex={item.colour_hex} size={11} />
              <T variant="footnote" numberOfLines={1} style={{ flex: 1 }}>
                {metaLine(item) || item.category}
              </T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <T variant="footnote" numberOfLines={1} style={{ flex: 1 }}>
                {item.wear_count ? `Worn ${item.wear_count}× · ${wornAgo(item.last_worn_on)}` : 'Not worn yet'}
              </T>
              {showOwner ? <OwnerBadge personId={item.person_id} /> : null}
            </View>
          </>
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Items in rows of `columns`, without a virtualised list (wardrobes are hundreds, not thousands). */
export function Grid<T>({
  data,
  columns,
  gap = Spacing.md,
  render,
  keyOf,
}: {
  data: T[];
  columns: number;
  gap?: number;
  render: (item: T) => React.ReactNode;
  keyOf: (item: T) => string;
}) {
  const rows: T[][] = [];
  for (let i = 0; i < data.length; i += columns) rows.push(data.slice(i, i + columns));
  return (
    <View style={{ gap }}>
      {rows.map((row) => (
        <View key={keyOf(row[0])} style={{ flexDirection: 'row', gap }}>
          {row.map((d) => (
            <View key={keyOf(d)} style={{ flex: 1 }}>
              {render(d)}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, k) => (
            <View key={`pad${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Horizontal row of small square thumbnails with captions (insights, shopping check). */
export function ThumbRow({ items, caption, onPress }: { items: Item[]; caption?: (i: Item) => string; onPress: (i: Item) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingVertical: 4 }}>
      {items.map((i) => (
        <PressableScale key={i.id} onPress={() => onPress(i)} accessibilityRole="button" accessibilityLabel={i.name} style={{ width: 104, gap: 4 }}>
          <ItemPhoto item={i} style={{ width: 104, height: 104, borderRadius: Radius.md }} />
          <T variant="footnote" numberOfLines={2} style={{ fontWeight: '600' }}>
            {i.name}
          </T>
          {caption ? (
            <T variant="footnote" numberOfLines={2}>
              {caption(i)}
            </T>
          ) : null}
        </PressableScale>
      ))}
    </ScrollView>
  );
}

/** Horizontal chip row that scrolls. */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm, paddingRight: Spacing.lg }} style={{ marginRight: -Spacing.lg }}>
      {children}
    </ScrollView>
  );
}

/** my'drobe in Archivo: the apostrophe in tag red. */
export function Wordmark({ size = 34, color }: { size?: number; color?: string }) {
  const c = useTheme();
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="my'drobe"
      maxFontSizeMultiplier={1.2}
      style={{ fontFamily: 'Archivo_800ExtraBold', fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.03, color: color ?? c.text }}>
      my<Text style={{ color: c.accentLine }}>’</Text>drobe
    </Text>
  );
}

/** Empty states: an icon, a line and an action. */
export function Empty({ symbol, title, body, children }: { symbol: string; title: string; body: string; children?: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.huge, paddingHorizontal: Spacing.lg }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.raised, alignItems: 'center', justifyContent: 'center' }}>
        <Glyph name={symbol} size={34} color={c.text2} />
      </View>
      <T variant="headline" style={{ fontSize: 20, textAlign: 'center' }}>
        {title}
      </T>
      <T variant="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
        {body}
      </T>
      {children}
    </View>
  );
}

/** A 44 pt round button showing an SF Symbol. */
export function SymbolButton({
  name,
  label,
  onPress,
  background,
  color,
  size = 44,
}: {
  name: string;
  label: string;
  onPress: () => void;
  background?: string;
  color?: string;
  size?: number;
}) {
  const c = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={Math.max(0, (44 - size) / 2)}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: background ?? (pressed ? c.pressed : c.raised),
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed && background ? 0.85 : 1,
      })}>
      <Glyph name={name} size={size * 0.42} color={color ?? c.text} />
    </PressableScale>
  );
}

/** An outfit's pieces side by side: up to four photos, then "+n". */
export function OutfitStrip({ items, size = 76 }: { items: Item[]; size?: number }) {
  const c = useTheme();
  const shown = items.slice(0, 4);
  const extra = items.length - shown.length;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {shown.map((i) => (
        <ItemPhoto key={i.id} item={i} style={{ width: size, height: size, borderRadius: Radius.sm }} />
      ))}
      {extra > 0 ? (
        <View style={{ width: size, height: size, borderRadius: Radius.sm, backgroundColor: c.raised, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="headline">+{extra}</T>
        </View>
      ) : null}
    </View>
  );
}
