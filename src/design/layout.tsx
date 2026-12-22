import React from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Btn, IconBtn, Tap, Txt } from './primitives';
import { useStyles } from './theme';
import { radius, space, TOUCH } from './tokens';
import type { ColorName, Palette } from './tokens';

interface ScreenProps {
  title?: string;
  /** Small line above the title: a date, a parent, a count. */
  over?: string;
  back?: boolean;
  /** Replaces the default back behaviour. */
  onBack?: () => void;
  /** A cross instead of a chevron, for screens that slide up over another. */
  modal?: boolean;
  actions?: React.ReactNode;
  /** Pinned under the scroll area. */
  footer?: React.ReactNode;
  /** For screens that bring their own list. */
  noScroll?: boolean;
  children: React.ReactNode;
}

/** The frame every screen shares: safe areas, title block, scroll, pinned action. */
export function Screen({ title, over, back, onBack, modal, actions, footer, noScroll, children }: ScreenProps) {
  const s = useStyles(sheet);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/today')));

  const head = (
    <View style={s.head}>
      {back || modal ? <View style={s.backSlot}><IconBtn name={modal ? 'close' : 'back'} label={modal ? 'Close' : 'Back'} onPress={goBack} /></View> : null}
      <View style={s.fill}>
        {over ? <Txt v="smallStrong" c="textMuted" numberOfLines={1}>{over}</Txt> : null}
        {title ? <Txt v={back || modal ? 'heading' : 'title'} accessibilityRole="header" numberOfLines={2}>{title}</Txt> : null}
      </View>
      {actions}
    </View>
  );

  return (
    <View style={[s.page, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <View style={s.column}>
          {title || actions || back || modal ? head : null}
          {noScroll ? <View style={s.fill}>{children}</View> : (
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, { paddingBottom: space.xl + (footer ? 0 : insets.bottom) }]}>
              {children}
            </ScrollView>
          )}
          {footer ? <View style={[s.footer, { paddingBottom: Math.max(space.sm, insets.bottom) }]}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** A titled group. Its rows sit on one panel, divided by hairlines rather than boxed one by one. */
export function Section({ title, action, onAction, children, bare, note }: {
  title?: string; action?: string; onAction?: () => void; children: React.ReactNode; bare?: boolean; note?: string;
}) {
  const s = useStyles(sheet);
  const rows = React.Children.toArray(children).filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <View style={s.section}>
      {title ? (
        <View style={s.sectionHead}>
          <Txt v="bodyStrong" accessibilityRole="header" style={s.fill}>{title}</Txt>
          {action && onAction ? <Tap onPress={onAction} hitSlop={12} label={`${action}, ${title}`}><Txt v="smallStrong" c="primary">{action}</Txt></Tap> : null}
        </View>
      ) : null}
      {bare ? rows : (
        <View style={s.panel}>
          {rows.map((row, i) => (
            <View key={i} style={i > 0 && s.divided}>{row}</View>
          ))}
        </View>
      )}
      {note ? <Txt v="small" c="textMuted" style={s.note}>{note}</Txt> : null}
    </View>
  );
}

/** Free content inside a Section panel. */
export function Block({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStyles(sheet);
  return <View style={[s.block, style]}>{children}</View>;
}

interface RowProps {
  title: string;
  detail?: string;
  detailColor?: ColorName;
  lead?: React.ReactNode;
  icon?: IconName;
  /** Right-hand figure. */
  value?: string;
  valueColor?: ColorName;
  unit?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  danger?: boolean;
  detailLines?: number;
  selected?: boolean;
  label?: string;
}

/** The ledger row: what it is on the left, its number on the right. */
export function Row({ title, detail, detailColor = 'textMuted', lead, icon, value, valueColor = 'text', unit, right, onPress, onLongPress, danger, detailLines = 2, selected, label }: RowProps) {
  const s = useStyles(sheet);
  const body = (
    <>
      {lead ?? (icon ? <Icon name={icon} color={danger ? 'danger' : 'textMuted'} /> : null)}
      <View style={s.fill}>
        <Txt v="bodyStrong" c={danger ? 'danger' : 'text'} numberOfLines={2}>{title}</Txt>
        {detail ? <Txt v="small" c={detailColor} numberOfLines={detailLines}>{detail}</Txt> : null}
      </View>
      {value !== undefined ? (
        <View style={s.value}>
          <Txt v="figure" c={valueColor}>{value}</Txt>
          {unit ? <Txt v="caption" c="textMuted">{unit}</Txt> : null}
        </View>
      ) : null}
      {right ?? (onPress && !danger && selected === undefined ? <Icon name="next" size={18} color="textFaint" /> : null)}
      {selected ? <Icon name="check" color="primary" /> : null}
    </>
  );
  if (!onPress) return <View style={s.row} accessible={!right} accessibilityLabel={label}>{body}</View>;
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} style={[s.row, selected && s.rowSelected]} state={selected === undefined ? undefined : { selected }}
      label={label ?? [title, detail, value && `${value} ${unit ?? ''}`].filter(Boolean).join(', ')}>
      {body}
    </Tap>
  );
}

/** What belongs here, and the one thing to do about it. */
export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  const s = useStyles(sheet);
  return (
    <View style={s.empty}>
      <Icon name={icon} size={28} color="textFaint" />
      <Txt v="bodyStrong">{title}</Txt>
      <Txt v="body" c="textMuted">{body}</Txt>
      {action && onAction ? <Btn title={action} onPress={onAction} small kind="plain" style={s.emptyAction} /> : null}
    </View>
  );
}

export function Notice({ icon = 'info', tone = 'primary', title, body, children, onDismiss }: {
  icon?: IconName; tone?: 'primary' | 'target' | 'success' | 'danger'; title: string; body?: string; children?: React.ReactNode; onDismiss?: () => void;
}) {
  const s = useStyles(sheet);
  return (
    <View style={[s.notice, s[tone]]}>
      <Icon name={icon} color={tone === 'target' ? 'targetText' : tone} />
      <View style={s.fill}>
        <Txt v="bodyStrong">{title}</Txt>
        {body ? <Txt v="small" c="textMuted">{body}</Txt> : null}
        {children ? <View style={s.noticeActions}>{children}</View> : null}
      </View>
      {onDismiss ? <Tap onPress={onDismiss} label="Dismiss" hitSlop={12}><Icon name="close" size={18} color="textMuted" /></Tap> : null}
    </View>
  );
}

/** Two or three figures side by side, split by rules. */
export function Figures({ items }: { items: { label: string; value: string; unit?: string; color?: ColorName }[] }) {
  const s = useStyles(sheet);
  return (
    <View style={s.figures}>
      {items.map((it, i) => (
        <View key={it.label} style={[s.figureCell, i > 0 && s.figureRule]} accessible accessibilityLabel={`${it.label}: ${it.value} ${it.unit ?? ''}`}>
          <View style={s.figureLine}>
            <Txt v={items.length > 3 ? 'figure' : 'figureLg'} c={it.color} numberOfLines={1} adjustsFontSizeToFit>{it.value}</Txt>
            {it.unit ? <Txt v="caption" c="textMuted">{it.unit}</Txt> : null}
          </View>
          <Txt v="caption" c="textMuted" numberOfLines={2}>{it.label}</Txt>
        </View>
      ))}
    </View>
  );
}

const sheet = (c: Palette) => ({
  page: { flex: 1, backgroundColor: c.bg },
  // Tablets and unfolded phones get a readable measure instead of stretched rows.
  column: { flex: 1, width: '100%' as const, maxWidth: 680, alignSelf: 'center' as const },
  fill: { flex: 1 },
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, minHeight: 60, paddingHorizontal: space.md, paddingVertical: space.xs, gap: space.xxs },
  backSlot: { marginLeft: -space.sm },
  content: { paddingHorizontal: space.md, gap: space.xl, paddingTop: space.xs },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg, gap: space.xs },
  section: { gap: space.xs },
  sectionHead: { flexDirection: 'row' as const, alignItems: 'center' as const, minHeight: 28 },
  panel: { backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, overflow: 'hidden' as const },
  divided: { borderTopWidth: 1, borderTopColor: c.line },
  note: { paddingHorizontal: space.xxs },
  block: { padding: space.md, gap: space.sm },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: TOUCH + 12, paddingHorizontal: space.md, paddingVertical: space.sm },
  rowSelected: { backgroundColor: c.primarySoft },
  value: { alignItems: 'flex-end' as const },
  empty: { padding: space.lg, gap: space.xs, alignItems: 'flex-start' as const },
  emptyAction: { marginTop: space.xs },
  notice: { flexDirection: 'row' as const, gap: space.sm, padding: space.md, borderRadius: radius.md },
  noticeActions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.xs, marginTop: space.sm },
  primary: { backgroundColor: c.primarySoft },
  target: { backgroundColor: c.targetSoft },
  success: { backgroundColor: c.successSoft },
  danger: { backgroundColor: c.dangerSoft },
  figures: { flexDirection: 'row' as const, paddingVertical: space.md },
  figureCell: { flex: 1, paddingHorizontal: space.md, gap: 2 },
  figureRule: { borderLeftWidth: 1, borderLeftColor: c.line },
  figureLine: { flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 3 },
});
