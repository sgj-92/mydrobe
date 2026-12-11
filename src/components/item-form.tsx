/** The fields of an item, for adding and editing. */

import { Pressable, View } from 'react-native';

import { Chip, Field, Row, T } from '@/components/ui';
import { ChipRow, Swatch, personColour } from '@/components/wardrobe-ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWardrobe } from '@/hooks/use-wardrobe';
import { VOCAB } from '@/lib/vocab';
import type { ItemFields } from '@/lib/wardrobe';

const orNull = (s: string) => (s.trim() ? s : null);

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: Spacing.sm }}>
      <T variant="overline">{label}</T>
      {children}
    </View>
  );
}

export function ItemForm({ value, onChange }: { value: ItemFields; onChange: (v: ItemFields) => void }) {
  const c = useTheme();
  const { people } = useWardrobe();
  const set = (patch: Partial<ItemFields>) => onChange({ ...value, ...patch });

  return (
    <View style={{ gap: Spacing.lg }}>
      <Field label="Name" value={value.name} onChangeText={(name) => set({ name })} placeholder="Navy linen shirt" returnKeyType="done" />

      {people.length > 1 ? (
        <Section label="Whose is it?">
          <ChipRow>
            {people.map((p) => (
              <Chip key={p.id} label={p.name} active={value.person_id === p.id} color={personColour(people, p.id)} onPress={() => set({ person_id: p.id })} />
            ))}
          </ChipRow>
        </Section>
      ) : null}

      <Section label="Category">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
          {VOCAB.categories.map((k) => (
            <Chip key={k} label={k} active={value.category === k} onPress={() => set({ category: k })} />
          ))}
        </View>
      </Section>

      <Section label={value.colour ? `Colour · ${value.colour}` : 'Colour'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {VOCAB.colours.map((k) => {
            const active = value.colour === k;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={k}
                accessibilityState={{ selected: active }}
                hitSlop={4}
                // A manual pick replaces Claude's exact shade.
                onPress={() => set({ colour: active ? null : k, colour_hex: null })}
                style={{ padding: 3, borderRadius: 20, borderWidth: 2, borderColor: active ? c.accentLine : 'transparent' }}>
                <Swatch colour={k} hex={active ? value.colour_hex : null} size={28} />
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Row gap={Spacing.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Type" value={value.type ?? ''} onChangeText={(t) => set({ type: orNull(t) })} placeholder="Oxford shirt" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Material" value={value.material ?? ''} onChangeText={(t) => set({ material: orNull(t) })} placeholder="Linen" />
        </View>
      </Row>
      <Row gap={Spacing.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Size" value={value.size ?? ''} onChangeText={(t) => set({ size: orNull(t) })} placeholder="M, 32R, UK 9" autoCapitalize="characters" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Brand" value={value.brand ?? ''} onChangeText={(t) => set({ brand: orNull(t) })} placeholder="Uniqlo" />
        </View>
      </Row>

      <Section label="Pattern">
        <ChipRow>
          {VOCAB.patterns.map((k) => (
            <Chip key={k} label={k} active={value.pattern === k} onPress={() => set({ pattern: k })} />
          ))}
        </ChipRow>
      </Section>

      <Section label="Dress code">
        <ChipRow>
          {VOCAB.formality.map((k) => (
            <Chip key={k} label={k} active={value.formality === k} onPress={() => set({ formality: k })} />
          ))}
        </ChipRow>
      </Section>

      <Section label="Seasons">
        <ChipRow>
          {VOCAB.seasons.map((k) => {
            const on = value.seasons.includes(k);
            return (
              <Chip
                key={k}
                label={k}
                active={on}
                onPress={() => set({ seasons: on ? value.seasons.filter((s) => s !== k) : VOCAB.seasons.filter((s) => s === k || value.seasons.includes(s)) })}
              />
            );
          })}
        </ChipRow>
      </Section>

      <Field label="Notes" value={value.notes ?? ''} onChangeText={(t) => set({ notes: orNull(t) })} placeholder="Needs a button sewn on" multiline />
    </View>
  );
}
