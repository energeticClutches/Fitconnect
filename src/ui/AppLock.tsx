import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useStore } from '../core/store';
import { Btn, Logo, Txt, space, useStyles } from '../design';
import type { Palette } from '../design';

/** Long enough to answer a message between sets without unlocking again. */
const GRACE_MS = 2 * 60 * 1000;

export const canLock = async (): Promise<boolean> => {
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
};

export const authenticate = async (promptMessage: string): Promise<boolean> => {
  try {
    return (await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel' })).success;
  } catch {
    return false;
  }
};

/**
 * Covers the app until the phone's own fingerprint, face or PIN is confirmed. If the
 * phone's screen lock has since been removed there is nothing left to check against,
 * so the app opens rather than locking its owner out of their own data.
 */
export function AppLock({ children }: { children: React.ReactNode }) {
  const s = useStyles(sheet);
  const enabled = useStore((x) => x.user?.biometricEnabled ?? false);
  const [locked, setLocked] = useState(enabled);
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (!(await canLock()) || (await authenticate('Unlock FitConnect'))) setLocked(false);
  }, []);

  useEffect(() => {
    // The system prompt can only be opened once the lock screen is up.
    const open = locked ? setTimeout(() => void unlock(), 0) : undefined;
    return () => clearTimeout(open);
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const { user, activeSession } = useStore.getState();
      if (state === 'background') leftAt.current = Date.now();
      else if (state === 'active' && leftAt.current !== null) {
        // Never between sets: a locked screen there costs the lifter their rest period.
        if (user?.biometricEnabled && !activeSession && Date.now() - leftAt.current > GRACE_MS) setLocked(true);
        leftAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  if (!enabled || !locked) return <>{children}</>;
  return (
    <View style={s.page}>
      <Logo size={64} />
      <Txt v="heading">FitConnect is locked</Txt>
      <Btn title="Unlock" icon="lock" onPress={() => void unlock()} style={s.button} />
    </View>
  );
}

const sheet = (c: Palette) => ({
  page: { flex: 1, backgroundColor: c.bg, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space.lg, padding: space.xl },
  button: { alignSelf: 'stretch' as const, maxWidth: 360 },
});
