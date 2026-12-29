import { router } from 'expo-router';
import { Children, cloneElement, type ComponentRef, Fragment, isValidElement, type ReactElement, type ReactNode, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFit } from '@/device/fit';

import { Icon, IconDisc, type IconName } from './icons';
import { type Colors, FONT, useColors } from './theme';

/** Rows of a label and a value stand one under the other from this text size on. */
export const useLargeText = () => useWindowDimensions().fontScale > 1.4;

/** `footer`: the screen's main button; it stays in sight at the bottom, and above the keyboard while typing. */
export function Screen({ children, footer, edges = ['top'] }: { children: ReactNode; footer?: ReactNode; edges?: ('top' | 'bottom')[] }) {
  const c = useColors();
  // From the window's known insets, so a screen never starts under the clock and jumps down.
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: edges.includes('top') ? insets.top : 0 }}>
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.screen, styles.column]}
        keyboardShouldPersistTaps="handled"
        // The field being typed in stays above the keyboard and the button on it.
        bottomOffset={footer ? footerHeight : 16}
        // Room for the iPhone's floating tab bar, which covered the last lines.
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer ? (
        <KeyboardStickyView offset={{ opened: insets.bottom }}>
          <View
            onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
            style={[styles.footer, { backgroundColor: c.bg, borderTopColor: c.line, paddingBottom: insets.bottom + 10 }]}
          >
            <View style={styles.column}>{footer}</View>
          </View>
        </KeyboardStickyView>
      ) : null}
    </View>
  );
}

/** Every text in the app: the app's typeface, its colours by name, and figures of equal width where they line up in columns. */
export function Txt({
  size = 15,
  w = '500',
  color = 'text',
  style,
  ...props
}: { size?: number; w?: '500' | '600' | '700' | '800'; color?: keyof Colors } & TextProps) {
  const c = useColors();
  const fit = useFit(props.adjustsFontSizeToFit, size);
  return <Text {...props} ref={fit} style={[{ fontFamily: FONT, fontSize: size, fontWeight: w, color: c[color], fontVariant: size < 24 ? ['tabular-nums'] : undefined }, style]} />;
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ paddingTop: 4, paddingHorizontal: 4 }}>
      <Txt accessibilityRole="header" size={28} w="800">
        {children}
      </Txt>
      {sub ? (
        <Txt color="muted" style={{ marginTop: 2 }}>
          {sub}
        </Txt>
      ) : null}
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

/** Rows that draw a divider above themselves; the first row of a card has nothing to divide from. */
const hasDivider = (type: unknown) => type === Field || type === PasswordField || type === Line || type === ListRow || type === SwitchRow;

export function Card({ children, style, title }: { children: ReactNode; style?: ViewStyle; title?: string }) {
  const c = useColors();
  const rows = flatten(children);
  const first = rows[0];
  if (isValidElement(first) && hasDivider(first.type)) {
    rows[0] = cloneElement(first as ReactElement<{ divider?: boolean }>, { divider: false });
  }
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, style]}>
      {title ? (
        <Txt accessibilityRole="header" size={17} w="700" style={{ paddingBottom: 4 }}>
          {title}
        </Txt>
      ) : null}
      {rows}
    </View>
  );
}

/** In a browser the switch's button turns green unless told otherwise. */
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null;

const TOOTH = 12;

/** The orange receipt with a torn lower edge, as on the app icon. It carries the one figure a screen is about. */
export function Receipt({ children, paper }: { children: ReactNode; /** The colour behind it, when it is not the screen's. */ paper?: string }) {
  const c = useColors();
  return (
    <View style={[styles.receipt, { backgroundColor: c.hero }]}>
      {children}
      <View style={styles.teeth} accessible={false} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 60 }, (_, i) => (
          <View key={i} style={[styles.tooth, { backgroundColor: paper ?? c.bg }]} />
        ))}
      </View>
    </View>
  );
}

/** A label and its figure inside the receipt. */
export function ReceiptLine({ left, right, strong, onPress }: { left: string; right: string; strong?: boolean; onPress?: () => void }) {
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 }}>
      <Txt color={strong ? 'heroText' : 'heroMuted'} w={strong ? '700' : '500'} style={{ flex: 1 }}>
        {left}
      </Txt>
      <Txt color="heroText" w={strong ? '800' : '600'}>
        {right}
      </Txt>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {row}
    </Pressable>
  ) : (
    row
  );
}

export function ReceiptDivider() {
  const c = useColors();
  // The iPhone garbles a dashed border on one side only, so this shows the top edge of a box dashed all around.
  return (
    <View style={{ height: 1.5, overflow: 'hidden', marginVertical: 8 }}>
      <View style={{ height: 20, marginHorizontal: -4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.heroLine }} />
    </View>
  );
}

/** Small figures side by side; with large text they move to the next line. */
export function Stats({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, style]}>{children}</View>;
}

/** A small figure under its label. */
export function Stat({ label, value, onHero }: { label: string; value: string; onHero?: boolean }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 84 * fontScale, gap: 1 }}>
      <Txt size={12} color={onHero ? 'heroMuted' : 'muted'}>
        {label}
      </Txt>
      <Txt size={17} w="700" color={onHero ? 'heroText' : 'text'} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <Txt size={13} color="muted" style={{ lineHeight: 19 }}>
      {children}
    </Txt>
  );
}

export function Body({ children, muted, bold }: { children: ReactNode; muted?: boolean; bold?: boolean }) {
  return (
    <Txt color={muted ? 'muted' : 'text'} w={bold ? '700' : '500'} style={{ lineHeight: 22 }}>
      {children}
    </Txt>
  );
}

/** Something to look at before going on: a problem, or a check that came out right. */
export function Notice({ children, tone = 'uyari' }: { children: ReactNode; tone?: 'uyari' | 'tamam' | 'bilgi' }) {
  const c = useColors();
  const color = tone === 'uyari' ? c.bad : tone === 'tamam' ? c.good : c.muted;
  return (
    <View style={[styles.notice, { backgroundColor: tone === 'uyari' ? c.badSoft : c.input }]}>
      <Icon name={tone} size={18} color={color} />
      <Txt size={13} style={{ flex: 1, lineHeight: 19 }}>
        {children}
      </Txt>
    </View>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  testID,
}: {
  title: string;
  onPress: () => void;
  /** `dark` is the main action right under the orange receipt, where a second orange block would compete with it. */
  kind?: 'primary' | 'dark' | 'secondary' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
}) {
  const c = useColors();
  const fg = kind === 'primary' ? 'accentText' : kind === 'dark' ? 'bg' : kind === 'danger' ? 'bad' : 'text';
  const bg = kind === 'primary' ? c.accent : kind === 'dark' ? c.text : c.card;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: bg === c.card ? c.edge : bg,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={c[fg]} /> : null}
      <Txt size={16} w="700" color={fg} style={{ textAlign: 'center', flexShrink: 1 }}>
        {title}
      </Txt>
    </Pressable>
  );
}

/** A square button with an icon over its words; three stand side by side. */
export function ActionTile({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) {
  const c = useColors();
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { flexBasis: 90 * fontScale, backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <IconDisc name={icon} />
      <Txt size={13} w="700" style={{ textAlign: 'center' }}>
        {title}
      </Txt>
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
  const large = useLargeText();
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    // The whole row is the field: a gloved thumb need not hit the box.
    <Pressable
      accessible={false}
      onPress={() => box.current?.focus()}
      style={[styles.row, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }, large && styles.stacked]}
    >
      <View style={large ? undefined : { flex: 1 }}>
        <Txt>{label}</Txt>
        {hint ? (
          <Txt size={12} color={suggested ? 'accent' : 'muted'} w={suggested ? '700' : '500'}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <TextInput
        ref={box}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        style={[styles.input, { backgroundColor: c.input, borderColor: c.edge, color: c.text }, large && { width: '100%' }]}
        {...input}
      />
    </Pressable>
  );
}

/** A password: hidden while it is typed, with a button that shows it. */
export function PasswordField(props: { label: string; hint?: string; divider?: boolean } & Pick<TextInputProps, 'value' | 'onChangeText' | 'autoFocus' | 'returnKeyType' | 'onSubmitEditing'>) {
  const c = useColors();
  const [shown, setShown] = useState(false);
  return (
    <View>
      <Field {...props} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} autoComplete="off" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown ? 'Parolayı gizle' : 'Parolayı göster'}
        onPress={() => setShown(!shown)}
        style={{ alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 4 }}
      >
        <Icon name={shown ? 'gizle' : 'goster'} size={18} color={c.muted} />
        <Txt size={13} w="700" color="muted">
          {shown ? 'Gizle' : 'Göster'}
        </Txt>
      </Pressable>
    </View>
  );
}

export function SwitchRow({
  label,
  hint,
  value,
  onValueChange,
  start,
  divider = true,
  testID,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (on: boolean) => void;
  /** Drawn before the label. */
  start?: ReactNode;
  divider?: boolean;
  testID?: string;
}) {
  const c = useColors();
  return (
    // A tap anywhere on the row turns the switch; screen readers go to the switch itself.
    <Pressable accessible={false} testID={testID} onPress={() => onValueChange(!value)} style={[styles.row, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }]}>
      {start}
      <View style={{ flex: 1 }}>
        <Txt>{label}</Txt>
        {hint ? (
          <Txt size={12} color="muted" style={{ lineHeight: 17 }}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: c.accent, false: c.edge }}
        thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
        {...WEB_SWITCH}
      />
    </Pressable>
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
    <View style={[styles.segmented, { backgroundColor: c.line }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.card, borderColor: c.edge }]}
          >
            <Txt size={14} w={on ? '700' : '500'} color={on ? 'text' : 'muted'}>
              {o.label}
            </Txt>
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
  /** Several when more than one can be chosen. */
  value: T | T[] | null;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = Array.isArray(value) ? value.includes(o.value) : o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={2}
            onPress={() => onChange(o.value)}
            style={[styles.chip, { borderColor: on ? c.accent : c.edge, backgroundColor: on ? c.accentSoft : c.card }]}
          >
            {o.color ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: o.color }} /> : null}
            <Txt numberOfLines={1} size={14} w={on ? '700' : '500'} style={{ flexShrink: 1 }}>
              {o.label}
            </Txt>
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
    <View style={[styles.row, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }]}>
      <Txt w={strong ? '700' : '500'} style={{ flex: 1 }}>
        {left}
      </Txt>
      <Txt w={strong ? '800' : '600'}>{right}</Txt>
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

/** A row that opens something: icon, title with a line under it, a value and an arrow. */
export function ListRow({
  start,
  title,
  sub,
  value,
  valueColor = 'muted',
  arrow = true,
  onPress,
  divider = true,
}: {
  start?: ReactNode;
  title: string;
  sub?: string;
  value?: string;
  valueColor?: keyof Colors;
  arrow?: boolean;
  onPress: () => void;
  divider?: boolean;
}) {
  const c = useColors();
  const large = useLargeText();
  const figure = value ? (
    <Txt w="700" color={valueColor}>
      {value}
    </Txt>
  ) : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider ? { borderTopColor: c.line } : { borderTopWidth: 0 }, { opacity: pressed ? 0.6 : 1 }]}
    >
      {start}
      <View style={{ flex: 1 }}>
        <Txt w="600">{title}</Txt>
        {sub ? (
          <Txt size={13} color="muted">
            {sub}
          </Txt>
        ) : null}
        {large ? figure : null}
      </View>
      {large ? null : figure}
      {arrow ? <Icon name="ileri" size={20} color={c.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 14 },
  /** On a tablet or an unfolded phone the content stays a readable column in the middle. */
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  card: { borderRadius: 20, padding: 16, gap: 6, borderWidth: StyleSheet.hairlineWidth },
  receipt: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 20 + TOOTH, overflow: 'hidden' },
  teeth: { position: 'absolute', left: -TOOTH / 2, right: 0, bottom: -TOOTH * 0.55, flexDirection: 'row', gap: TOOTH * 0.4142 },
  tooth: { width: TOOTH, height: TOOTH, transform: [{ rotate: '45deg' }] },
  notice: { flexDirection: 'row', gap: 10, borderRadius: 12, padding: 12, marginVertical: 2 },
  button: {
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tile: { flexGrow: 1, flexShrink: 1, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
  input: {
    width: 136,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
    fontFamily: FONT,
    fontWeight: '600',
    textAlign: 'right',
  },
  segmented: { flexDirection: 'row', borderRadius: 14, padding: 3 },
  segment: { flex: 1, minHeight: 48, borderRadius: 11, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, borderWidth: 1, borderRadius: 24, paddingHorizontal: 14, maxWidth: '100%' },
});
