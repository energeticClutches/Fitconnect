import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { EmptyState, GlassCard, Touchable } from '../../shared';
import { useStore } from '../../core/store';
import { getDatabase } from '../../database/database';
import { ProgressChart } from '../../components/ui/ProgressChart';
import { toDisplayWeight } from '../../utils/unitConversion';
import { Colors, Overlay, Rounded, Spacing, TabularNums, Typography } from '../../constants/theme';

type Metric = 'e1rm' | 'topWeight' | 'volume';

const METRICS: { key: Metric; label: string; help: string }[] = [
  { key: 'e1rm', label: 'Est. 1RM', help: 'Estimated one-rep max from your best set each session' },
  { key: 'topWeight', label: 'Top set', help: 'Heaviest working set each session' },
  { key: 'volume', label: 'Volume', help: 'Total load moved each session' },
];

/**
 * Progression for a single exercise.
 *
 * The app had no chart of any kind: history was a list of numbers, so the one
 * question a training log exists to answer -- am I getting stronger -- could
 * only be answered by opening old sessions and comparing them by eye.
 *
 * Estimated 1RM leads because it is the only one of the three that is
 * comparable across rep ranges; a user who moves from fives to tens sees top-set
 * weight fall while actually getting stronger.
 */
export default function ExerciseProgressScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const exerciseId = Number(id);

  const user = useStore(state => state.user);
  const getExerciseProgress = useStore(state => state.getExerciseProgress);
  const weightUnit = user?.weightUnit || 'kgs';

  const [metric, setMetric] = useState<Metric>('e1rm');

  const exercise = useMemo(
    () =>
      Number.isFinite(exerciseId)
        ? getDatabase().getFirstSync<any>('SELECT name, category FROM Exercise WHERE id = ?;', [exerciseId])
        : null,
    [exerciseId],
  );

  const history = useMemo(
    () => (Number.isFinite(exerciseId) ? getExerciseProgress(exerciseId) : []),
    [exerciseId, getExerciseProgress],
  );

  // Converted for display once, here, rather than inside the chart: the chart
  // should not need to know what a weight unit is.
  const values = useMemo(
    () => history.map(p => toDisplayWeight(p[metric], weightUnit)),
    [history, metric, weightUnit],
  );

  const labels = useMemo(
    () =>
      history.map(p =>
        new Date(p.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      ),
    [history],
  );

  const best = useMemo(() => (values.length ? Math.max(...values) : 0), [values]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Touchable style={styles.backBtn} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </Touchable>
        <Text style={styles.title} numberOfLines={1}>
          {exercise?.name || 'Exercise'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {history.length === 0 ? (
          <EmptyState
            icon="show-chart"
            title="No sessions yet"
            body="Log this exercise in a workout and your progression will be charted here."
          />
        ) : (
          <>
            <View style={styles.segmented}>
              {METRICS.map(m => (
                <Touchable
                  key={m.key}
                  haptic="selection"
                  onPress={() => setMetric(m.key)}
                  style={[styles.segment, metric === m.key && styles.segmentActive]}
                  accessibilityLabel={m.label}
                >
                  <Text style={[styles.segmentText, metric === m.key && styles.segmentTextActive]}>
                    {m.label}
                  </Text>
                </Touchable>
              ))}
            </View>

            <GlassCard style={styles.chartCard}>
              <ProgressChart values={values} labels={labels} unit={weightUnit} />
              <Text style={styles.help}>{METRICS.find(m => m.key === metric)?.help}</Text>
            </GlassCard>

            <View style={styles.statRow}>
              <GlassCard style={styles.statCard}>
                <Text style={styles.statValue}>{history.length}</Text>
                <Text style={styles.statLabel}>Sessions</Text>
              </GlassCard>
              <GlassCard style={styles.statCard}>
                <Text style={styles.statValue}>{Math.round(best * 10) / 10}</Text>
                <Text style={styles.statLabel}>Best ({weightUnit})</Text>
              </GlassCard>
            </View>

            <Text style={styles.sectionTitle}>Sessions</Text>
            {[...history].reverse().map((point, i) => (
              <GlassCard key={`${point.date}-${i}`} style={styles.sessionRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionDate}>
                    {new Date(point.date).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                  <Text style={styles.sessionMeta}>
                    Top {toDisplayWeight(point.topWeight, weightUnit)} {weightUnit} · Volume{' '}
                    {Math.round(toDisplayWeight(point.volume, weightUnit))} {weightUnit}
                  </Text>
                </View>
                <View style={styles.e1rmPill}>
                  <Text style={styles.e1rmText}>
                    {Math.round(toDisplayWeight(point.e1rm, weightUnit))}
                  </Text>
                </View>
              </GlassCard>
            ))}
          </>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    height: 56,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.titleLg, color: Colors.text, flex: 1, textAlign: 'center' },
  scroll: { paddingHorizontal: Spacing.marginMobile, paddingTop: Spacing.xs },
  segmented: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Rounded.full,
    padding: 4,
    marginBottom: Spacing.sm,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.xs,
    borderRadius: Rounded.full,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: Overlay.primarySoft },
  segmentText: { ...Typography.labelLg, color: Colors.textTertiary },
  segmentTextActive: { color: Colors.primary },
  chartCard: { padding: Spacing.sm },
  help: { ...Typography.labelSm, color: Colors.textTertiary, marginTop: Spacing.xs },
  statRow: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.sm },
  statCard: { flex: 1, padding: Spacing.sm, alignItems: 'center' },
  statValue: { ...Typography.headlineLgMobile, ...TabularNums, color: Colors.text },
  statLabel: { ...Typography.labelSm, color: Colors.textTertiary },
  sectionTitle: {
    ...Typography.titleLg,
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sessionDate: { ...Typography.labelLg, color: Colors.text },
  sessionMeta: { ...Typography.labelSm, color: Colors.textTertiary, marginTop: 2 },
  e1rmPill: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primarySoft,
  },
  e1rmText: { ...Typography.labelLg, ...TabularNums, color: Colors.primary },
});
