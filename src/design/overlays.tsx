import React, { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { Btn, IconBtn, Tap, Txt } from './primitives';
import { useStyles } from './theme';
import { motion, radius, space } from './tokens';
import type { Palette } from './tokens';

/** A bottom sheet: for a choice or a short edit made without losing your place. */
export function Sheet({ visible, onClose, title, children, footer, tall }: {
  visible: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; tall?: boolean;
}) {
  const s = useStyles(sheet);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, tall && s.tall, { paddingBottom: Math.max(space.md, insets.bottom + space.xs) }]} accessibilityViewIsModal>
          <View style={s.head}>
            <Txt v="heading" style={s.fill} accessibilityRole="header" numberOfLines={2}>{title}</Txt>
            <IconBtn name="close" label="Close" onPress={onClose} color="textMuted" />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={tall ? s.fill : s.shrink} contentContainerStyle={s.body}>
            {children}
          </ScrollView>
          {footer ? <View style={s.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface Question {
  title: string;
  body: string;
  confirm: string;
  cancel?: string;
  danger?: boolean;
}

interface Message {
  id: number;
  text: string;
  action?: string;
  onAction?: () => void;
}

const useOverlay = create<{ question: (Question & { answer: (yes: boolean) => void }) | null; message: Message | null }>(() => ({ question: null, message: null }));

/** Asks before anything that cannot be undone. Resolves false if dismissed. */
export const confirm = (q: Question): Promise<boolean> =>
  new Promise((resolve) => {
    useOverlay.setState({
      question: { ...q, answer: (yes) => { useOverlay.setState({ question: null }); resolve(yes); } },
    });
  });

let nextId = 1;
/** A short confirmation at the foot of the screen, optionally with a way back. */
export const toast = (text: string, action?: string, onAction?: () => void) =>
  useOverlay.setState({ message: { id: nextId++, text, action, onAction } });

/** Turns a thrown error into words for a toast. */
export const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Mounted once, above every screen. */
export function OverlayHost() {
  const s = useStyles(sheet);
  const question = useOverlay((x) => x.question);
  const message = useOverlay((x) => x.message);
  return (
    <>
      <Modal visible={!!question} transparent animationType="fade" onRequestClose={() => question?.answer(false)} statusBarTranslucent navigationBarTranslucent>
        <View style={s.dialogWrap}>
          <Pressable style={[s.scrim, s.absolute]} onPress={() => question?.answer(false)} accessibilityLabel="Close" />
          {question ? (
            <View style={s.dialog} accessibilityViewIsModal accessibilityRole="alert">
              <Txt v="heading">{question.title}</Txt>
              <Txt c="textMuted">{question.body}</Txt>
              <View style={s.dialogActions}>
                <Btn title={question.confirm} kind={question.danger ? 'danger' : 'primary'} onPress={() => question.answer(true)} />
                <Btn title={question.cancel ?? 'Cancel'} kind="quiet" onPress={() => question.answer(false)} />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
      {message ? <Toast key={message.id} message={message} /> : null}
    </>
  );
}

function Toast({ message }: { message: Message }) {
  const s = useStyles(sheet);
  const insets = useSafeAreaInsets();
  const [show] = useState(() => new Animated.Value(0));
  const close = () => useOverlay.setState((x) => (x.message?.id === message.id ? { message: null } : x));

  useEffect(() => {
    Animated.timing(show, { toValue: 1, duration: motion.base, useNativeDriver: true }).start();
    const id = setTimeout(close, message.action ? 6000 : 3200);
    return () => clearTimeout(id);
    // Each toast is mounted fresh, keyed by its id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View pointerEvents="box-none" style={[s.toastWrap, { top: insets.top + space.xs, opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}>
      <View style={s.toast} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <Txt v="small" style={s.toastText}>{message.text}</Txt>
        {message.action ? (
          <Tap onPress={() => { message.onAction?.(); close(); }} hitSlop={12} label={message.action}>
            <Txt v="smallStrong" c="primary">{message.action}</Txt>
          </Tap>
        ) : null}
      </View>
    </Animated.View>
  );
}

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  absolute: { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 },
  scrim: { flex: 1, backgroundColor: c.scrim, minHeight: 60 },
  sheet: {
    backgroundColor: c.surface, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, borderTopWidth: 1, borderColor: c.lineStrong,
    maxHeight: '86%' as const, width: '100%' as const, maxWidth: 680, alignSelf: 'center' as const,
  },
  tall: { height: '86%' as const },
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, paddingLeft: space.md, paddingRight: space.xxs, paddingTop: space.xs, minHeight: 56 },
  body: { paddingHorizontal: space.md, paddingBottom: space.sm, gap: space.md },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm, gap: space.xs },
  dialogWrap: { flex: 1, justifyContent: 'center' as const, padding: space.lg },
  dialog: { backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.lineStrong, padding: space.lg, gap: space.sm, width: '100%' as const, maxWidth: 440, alignSelf: 'center' as const },
  dialogActions: { gap: space.xxs, marginTop: space.xs },
  toastWrap: { position: 'absolute' as const, left: space.md, right: space.md, alignItems: 'center' as const },
  toast: {
    flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md, backgroundColor: c.raised, borderWidth: 1, borderColor: c.lineStrong,
    borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.sm, maxWidth: 560,
  },
  toastText: { flexShrink: 1 },
});
