import React, { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useStore } from '../core/store';
import { ConfirmSheet } from './ConfirmSheet';

/**
 * Blocks starting a second workout while one is already running.
 *
 * Home, Workouts and Generated-Workout each reimplemented this check with an
 * identically worded `Alert.alert`, so the copy and the button order could drift
 * independently. Centralising it also means the interruption is rendered in the
 * app's own surface rather than a system dialog.
 *
 * Usage:
 *   const { guard, sheet } = useActiveSessionGuard();
 *   <Touchable onPress={() => guard(() => router.push('/workout-builder'))} />
 *   {sheet}
 */
export function useActiveSessionGuard() {
  const router = useRouter();
  const activeSession = useStore((state) => state.activeSession);
  const [visible, setVisible] = useState(false);

  /** Runs `action` only when no workout is in progress; otherwise prompts. */
  const guard = useCallback(
    (action: () => void) => {
      if (activeSession) {
        setVisible(true);
        return;
      }
      action();
    },
    [activeSession],
  );

  const sheet = (
    <ConfirmSheet
      visible={visible}
      onDismiss={() => setVisible(false)}
      icon="fitness-center"
      title="Workout in progress"
      message="You already have a session running. Finish or cancel it before starting another."
      actions={[
        {
          label: 'Resume workout',
          onPress: () => {
            setVisible(false);
            router.push('/active-session');
          },
        },
        { label: 'Not now', variant: 'secondary', onPress: () => setVisible(false) },
      ]}
    />
  );

  return { guard, sheet, hasActiveSession: !!activeSession };
}
