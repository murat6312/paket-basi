import { router } from 'expo-router';
import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from './theme';

export function Screen({ children, edges = ['top'] }: { children: ReactNode; edges?: ('top' | 'bottom')[] }) {
  const c = useColors();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Edge-to-edge Android no longer resizes the window for the keyboard, so the screen makes room itself. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.title, { color: c.text }]}>{children}</Text>
      {sub ? <Text style={{ color: c.muted, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}

/** Back to the previous screen; a form opened from a link has none, so it goes to the home tab. */
export function closeForm() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Children with fragments opened, so the first visible row can be found; keys keep their fragment's prefix. */
function flatten(children: ReactNode, prefix = ''): ReactNode[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [child];
    if (child.type === Fragment) return flatten(child.props.children, `${prefix}${child.key}/`);
    return [prefix ? cloneElement(child, { key: `${prefix}${child.key}` }) : child];
  });
}

export function Card({ children, style, accent }: { children: ReactNode; style?: ViewStyle; accent?: boolean }) {
  const c = useColors();
  // Field and Line draw a divider above themselves; the first row of a card has nothing to divide from.
  const rows = flatten(children);
  const first = rows[0];
  if (isValidElement(first) && (first.type === Field || first.type === Line)) {
    rows[0] = cloneElement(first as ReactElement<{ divider?: boolean }>, { divider: false });
  }
  return (
    <View
      style={[styles.card, { backgroundColor: c.card, borderColor: accent ? c.accent : c.line, borderWidth: accent ? 2 : 1 }, style]}
    >
      {rows}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.muted, fontSize: 13 }}>{children}</Text>;
}

export function Body({ children, muted, bold }: { children: ReactNode; muted?: boolean; bold?: boolean }) {
  const c = useColors();
  return <Text style={{ color: muted ? c.muted : c.text, fontSize: 15, fontWeight: bold ? '600' : '400' }}>{children}</Text>;
}

export function Big({ children, negative }: { children: ReactNode; negative?: boolean }) {
  const c = useColors();
  return <Text style={{ color: negative ? c.bad : c.text, fontSize: 32, fontWeight: '700' }}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  testID,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  testID?: string;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.accent : 'transparent';
  const fg = kind === 'primary' ? c.accentText : kind === 'danger' ? c.bad : c.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'primary' ? c.accent : c.line, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

/** `suggested`: the value was filled in for the courier (from the last entry) and the hint says so, in colour. */
export function Field({
  label,
  hint,
  suggested,
  divider = true,
  ...input
}: { label: string; hint?: string; suggested?: boolean; divider?: boolean } & TextInputProps) {
  const c = useColors();
  return (
    <View style={[styles.field, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 15 }}>{label}</Text>
        {hint ? <Text style={{ color: suggested ? c.accent : c.muted, fontSize: 12, fontWeight: suggested ? '600' : '400' }}>{hint}</Text> : null}
      </View>
      <TextInput
        placeholderTextColor={c.muted}
        style={[styles.input, { backgroundColor: c.input, borderColor: c.line, color: c.text }]}
        {...input}
      />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={[styles.segmented, { borderColor: c.line, backgroundColor: c.card }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.accent }]}
          >
            <Text style={{ color: on ? c.accentText : c.text, fontWeight: on ? '600' : '400' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; color?: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, { borderColor: on ? (o.color ?? c.accent) : c.line, backgroundColor: on ? (o.color ?? c.accent) : c.card }]}
          >
            <Text numberOfLines={1} style={{ color: on ? '#FFFFFF' : c.text, fontSize: 14 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A label on the left, a value on the right. */
export function Line({
  left,
  right,
  strong,
  onPress,
  divider = true,
}: {
  left: ReactNode;
  right: ReactNode;
  strong?: boolean;
  onPress?: () => void;
  divider?: boolean;
}) {
  const c = useColors();
  const content = (
    <View style={[styles.line, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }]}>
      <Text style={{ color: c.text, flex: 1, fontWeight: strong ? '700' : '400' }}>{left}</Text>
      <Text style={{ color: c.text, fontWeight: strong ? '700' : '500' }}>{right}</Text>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  card: { borderRadius: 14, padding: 14, gap: 6 },
  button: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', borderWidth: 1 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { width: 130, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, textAlign: 'right' },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth, gap: 12 },
});
