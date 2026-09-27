import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Overlay, Rounded, Spacing, Typography } from '../constants/theme';
import { Button } from './Button';
import { Reveal } from './Reveal';

interface EmptyStateProps {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  /** One sentence explaining what will fill this space, not an apology. */
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * The state a screen shows before the user has any data.
 *
 * A bare "No workouts yet" line reads as a dead end. An empty state should say
 * what belongs here and offer the single action that creates it — for a new user
 * this screen is the product, so it is worth the same care as a populated one.
 */
export function EmptyState({ icon, title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Reveal style={styles.container}>
      <View style={styles.iconRing}>
        <MaterialIcons name={icon} size={32} color={Colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} style={styles.action} />
      ) : null}
    </Reveal>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  iconRing: {
    width: 72,
    height: 72,
    borderRadius: Rounded.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Overlay.primarySoft,
    borderWidth: 1,
    borderColor: Overlay.primaryBorder,
    marginBottom: Spacing.xs,
  },
  title: {
    ...Typography.titleLg,
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  action: {
    marginTop: Spacing.sm,
    alignSelf: 'stretch',
    maxWidth: 280,
  },
});
