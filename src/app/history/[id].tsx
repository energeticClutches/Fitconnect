import React, { useMemo } from 'react';
import { Touchable } from '../../shared';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../../core/store';
import { Colors, Spacing, Typography, Rounded, Overlay } from '../../constants/theme';
import { GlassCard } from '../../shared/GlassCard';
import { toDisplayWeight } from '../../utils/unitConversion';

export default function HistoryDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const getWorkoutDetails = useStore(state => state.getWorkoutDetails);
  const user = useStore(state => state.user);
  
  // A completed workout is immutable, so this is a pure lookup keyed by id. Deriving
  // it avoids mirroring the query result into state from an effect.
  const details = useMemo(
    () => (id ? getWorkoutDetails(Number(id)) : null),
    [id, getWorkoutDetails]
  );

  if (!details) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Touchable style={styles.backBtn} onPress={() => router.back()}>
            <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
          </Touchable>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const date = new Date(details.completed_at);
  const dateString = date.toLocaleDateString(undefined, { 
    weekday: 'long', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
  const mins = Math.floor((details.duration_seconds || 0) / 60);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Touchable style={styles.backBtn} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </Touchable>
        <Text style={styles.title}>Workout Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Session Summary */}
        <View style={styles.headerSection}>
          <Text style={styles.workoutName}>{details.name}</Text>
          <Text style={styles.workoutDate}>{dateString}</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <MaterialIcons name="timer" size={20} color={Colors.primary} />
              <View style={styles.statTextGroup}>
                <Text style={styles.statValue}>{mins}m</Text>
                <Text style={styles.statLabel}>Time</Text>
              </View>
            </View>
            <View style={styles.statBox}>
              <MaterialIcons name="fitness-center" size={20} color={Colors.primary} />
              <View style={styles.statTextGroup}>
                <Text style={styles.statValue}>{toDisplayWeight(details.volume, user?.weightUnit)} {user?.weightUnit}</Text>
                <Text style={styles.statLabel}>Volume</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Exercises */}
        <Text style={styles.sectionTitle}>Exercises</Text>
        
        {details.exercises?.map((exercise: any) => (
          <GlassCard key={exercise.workout_exercise_id} style={styles.exerciseCard}>
            {/* The exercise name is the way into its progression chart. A logged
                session is the moment the user is most likely to wonder how this
                lift is trending, so the entry point belongs here. */}
            <Touchable
              haptic="selection"
              onPress={() =>
                router.push({
                  pathname: '/exercise/[id]',
                  params: { id: String(exercise.exercise_id) },
                })
              }
              style={styles.exerciseHeader}
              accessibilityLabel={`View progress for ${exercise.name}`}
            >
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <MaterialIcons name="show-chart" size={18} color={Colors.primary} />
            </Touchable>

            {/* Sets Header */}
            <View style={styles.setHeaderRow}>
              <Text style={styles.setColHeader}>Set</Text>
              <Text style={styles.setColHeaderWeight}>{user?.weightUnit || 'kg'}</Text>
              <Text style={styles.setColHeaderReps}>Reps</Text>
              <View style={styles.setColHeaderIcon} />
            </View>

            {/* Sets List */}
            {exercise.sets?.map((set: any, idx: number) => (
              <View key={set.id} style={[styles.setRow, set.is_completed ? styles.setRowCompleted : {}]}>
                {/* Warm-ups are marked because they are excluded from the volume
                    figure above; without the marker that total looks wrong. */}
                <View style={styles.setColIndex}>
                  <Text style={[styles.setText, set.is_warmup ? styles.setTextWarmup : null]}>
                    {set.is_warmup ? 'W' : idx + 1}
                  </Text>
                </View>
                <View style={styles.setColWeight}>
                  <Text style={styles.setText}>{toDisplayWeight(set.weight, user?.weightUnit)}</Text>
                </View>
                <View style={styles.setColReps}>
                  <Text style={styles.setText}>{set.reps}</Text>
                </View>
                <View style={styles.setColIcon}>
                  {set.is_completed ? (
                    <MaterialIcons name="check" size={16} color={Colors.primary} />
                  ) : null}
                </View>
              </View>
            ))}
          </GlassCard>
        ))}
        
        <View style={{height: 40}}/>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    paddingVertical: Spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Overlay.fill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.headlineMd,
    color: Colors.text,
  },
  scrollContent: {
    padding: Spacing.marginMobile,
    paddingBottom: Spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    ...Typography.bodyLg,
    color: Colors.textSecondary,
  },
  headerSection: {
    marginBottom: Spacing.xl,
    alignItems: 'center',
  },
  workoutName: {
    ...Typography.displayLg,
    fontSize: 32,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  workoutDate: {
    ...Typography.bodyLg,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Overlay.fill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Rounded.md,
    gap: Spacing.sm,
    minWidth: 120,
  },
  statTextGroup: {
    flexDirection: 'column',
  },
  statValue: {
    ...Typography.titleLg,
    color: Colors.text,
  },
  statLabel: {
    ...Typography.labelMd,
    color: Colors.textSecondary,
  },
  sectionTitle: {
    ...Typography.titleLg,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  exerciseCard: {
    padding: 0,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Overlay.fill,
    borderBottomWidth: 1,
    borderBottomColor: Overlay.fill,
  },
  setTextWarmup: {
    color: Colors.warning,
  },
  exerciseName: {
    ...Typography.titleMd,
    color: Colors.text,
  },
  setHeaderRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Overlay.fill,
  },
  setColHeader: {
    flex: 1,
    ...Typography.labelMd,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  setColHeaderWeight: {
    flex: 2,
    ...Typography.labelMd,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  setColHeaderReps: {
    flex: 2,
    ...Typography.labelMd,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  setColHeaderIcon: {
    flex: 1,
  },
  setRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  setRowCompleted: {
    backgroundColor: Overlay.primaryFaint,
  },
  setColIndex: {
    flex: 1,
    alignItems: 'center',
  },
  setColWeight: {
    flex: 2,
    alignItems: 'center',
  },
  setColReps: {
    flex: 2,
    alignItems: 'center',
  },
  setColIcon: {
    flex: 1,
    alignItems: 'center',
  },
  setText: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
});
