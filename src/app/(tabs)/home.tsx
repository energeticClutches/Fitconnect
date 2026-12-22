import React, { useCallback, useRef, useState } from 'react';
import { AnimatedNumber, Reveal, Toast, Touchable, useActiveSessionGuard } from '../../shared';
import { StyleSheet, Text, View, ScrollView, Image, Platform } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../../core/store';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../../constants/theme';
import { GlassCard } from '../../shared/GlassCard';
import { toDisplayWeight } from '../../utils/unitConversion';
import { StatsCollectionModal } from '../../components/StatsCollectionModal';
import { WorkoutQualityDashboard } from '../../components/ui/WorkoutQualityDashboard';

// Small Progress Ring Component
const SmallProgressRing = ({ size, strokeWidth, progress, color, backgroundColor, children }: any) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          stroke={backgroundColor}
          fill="none"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <Circle
          stroke={color}
          fill="none"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
};

export default function HomeDashboard() {
  const router = useRouter();
  const user = useStore(state => state.user);
  const activeSession = useStore(state => state.activeSession);
  // A workout closed for inactivity while the app was away. See core/staleSession.ts.
  const abandonedNotice = useStore(state => state.abandonedSessionNotice);
  const dismissAbandonedNotice = useStore(state => state.dismissAbandonedSessionNotice);
  const { guard, sheet } = useActiveSessionGuard();
  const startWorkout = useStore(state => state.startWorkout);
  const needsStatsUpdate = useStore(state => state.needsStatsUpdate);
  // Remounts the stats form when a newer reading arrives, so its initialisers re-run.
  const latestStatsKey = useStore(state => state.latestStats?.loggedAt ?? 'new');
  const getPersonalRecords = useStore(state => state.getPersonalRecords);
  const getHomeSummary = useStore(state => state.getHomeSummary);
  const getDataToken = useStore(state => state.getDataToken);
  const getDailyStepMetrics = useStore(state => state.getDailyStepMetrics);
  

  // The data token these figures were loaded at, so returning to this tab
  // without anything having changed costs nothing.
  const loadedToken = useRef<string | null>(null);

  const [historyCount, setHistoryCount] = useState(0);
  const [weeklyVolume, setWeeklyVolume] = useState('0');
  const [weeklyHours, setWeeklyHours] = useState('0.0');
  const [topPr, setTopPr] = useState<{ exercise_name: string, weight: number } | null>(null);
  const [stepMetrics, setStepMetrics] = useState({ steps: 0, distance: 0, calories: 0, active_minutes: 0, daily_step_goal: 10000 });

  // Refresh on focus, not just when `user` changes: finishing a workout writes to
  // SQLite from another screen, and with a [user] dependency these aggregates stayed
  // frozen at their launch values until the app was restarted.
  useFocusEffect(
    useCallback(() => {
    if (!user) {
      router.replace('/auth');
      return;
    }
    // Nothing has been written since these figures were computed, so the
    // existing ones are still correct. The token comes from SQLite's own change
    // counters, so this cannot go stale behind a new write path.
    const token = getDataToken();
    if (loadedToken.current === token) return;
    loadedToken.current = token;

    const summary = getHomeSummary();
    setHistoryCount(summary.totalSessions);

    const convertedVol = toDisplayWeight(summary.weekVolumeKg, user.weightUnit);
    setWeeklyVolume(
      convertedVol >= 1000 ? `${(convertedVol / 1000).toFixed(1)}k` : `${convertedVol}`
    );
    setWeeklyHours((summary.weekSeconds / 3600).toFixed(1));

    // Get max PR
    const prs = getPersonalRecords();
    if (prs && prs.length > 0) {
      // Ranked by estimated 1RM, matching how records are judged everywhere else
      // now. Older rows predate the column and fall back to raw weight.
      const strengthOf = (pr: any) => pr.e1rm || pr.weight;
      const maxPr = prs.reduce((prev, current) =>
        strengthOf(prev) > strengthOf(current) ? prev : current
      );
      setTopPr({ ...maxPr, weight: toDisplayWeight(maxPr.weight, user.weightUnit) });
    } else {
      setTopPr(null);
    }

    // Load step metrics
    const metrics = getDailyStepMetrics();
    setStepMetrics(metrics);
    }, [user, router, getHomeSummary, getDataToken, getPersonalRecords, getDailyStepMetrics])
  );

  const handleStartWorkout = () => {
    if (activeSession) {
      router.push('/active-session');
    } else {
      startWorkout('Quick Workout', null);
      router.push('/active-session');
    }
  };



  // Preset avatars are local identifiers ("preset:N"), not loadable image URIs.
  const isPhotoAvatar = !!user?.avatarUri && !user.avatarUri.startsWith('preset:');

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning,';
    if (hour < 17) return 'Good afternoon,';
    return 'Good evening,';
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top App Bar */}
      <View style={styles.topAppBar}>
        <View style={styles.profileRow}>
          {isPhotoAvatar ? (
            <Image source={{ uri: user!.avatarUri! }} style={styles.avatar} />
          ) : (
            // No network fallback: render the user's initial locally.
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>
                {(user?.username || 'A').trim().charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.username}>{user?.username || 'Alex'}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Daily Footsteps Widget */}
        <Reveal index={0}>
        <Touchable 
          onPress={() => router.push('/footsteps')}
        >
          <GlassCard style={{ flexDirection: 'row', alignItems: 'center', padding: Spacing.md, backgroundColor: Colors.surface, borderColor: Colors.surfaceContainer }}>
            <SmallProgressRing size={64} strokeWidth={6} progress={Math.min(100, (stepMetrics.steps / stepMetrics.daily_step_goal) * 100)} color={Colors.primary} backgroundColor={Colors.surfaceContainerHighest}>
              <MaterialIcons name="directions-walk" size={20} color={Colors.primary} />
            </SmallProgressRing>
            <View style={{ marginLeft: Spacing.md, flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <AnimatedNumber
                  value={stepMetrics.steps}
                  style={{ color: Colors.text, fontSize: 20, fontFamily: 'Inter-Black' }}
                />
                <Text style={{ fontSize: 12, color: Colors.textTertiary, fontFamily: 'Inter-Medium' }}> / {stepMetrics.daily_step_goal.toLocaleString()}</Text>
              </View>
              <Text style={{ color: Colors.textSecondary, fontSize: 12, fontFamily: 'Inter-Bold', marginTop: 2, letterSpacing: 1 }}>STEPS TODAY</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ backgroundColor: Overlay.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: Overlay.primaryBorder, marginBottom: 6 }}>
                <Text style={{ color: Colors.primary, fontSize: 10, fontFamily: 'Inter-Bold', textAlign: 'center' }}>{Math.floor((stepMetrics.steps / stepMetrics.daily_step_goal) * 100)}%</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialIcons name="local-fire-department" size={12} color={Colors.streak} />
                <Text style={{ color: Colors.textSecondary, fontSize: 11, fontFamily: 'Inter-SemiBold', marginLeft: 2 }}>
                  {Math.floor(stepMetrics.calories).toLocaleString()} kcal
                </Text>
              </View>
            </View>
          </GlassCard>
        </Touchable>
        </Reveal>

        <Reveal index={1}>
          <WorkoutQualityDashboard />
        </Reveal>

        {/* Smart Workout Builder Entry */}
        <Reveal index={2}>
        <Touchable 
          onPress={() => guard(() => router.push('/workout-builder'))} 
          style={styles.prClickWrapper}
        >
          <GlassCard style={[styles.sectionCard, { backgroundColor: Colors.surface, borderColor: Colors.primary }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                <MaterialIcons name="auto-awesome" size={32} color={Colors.background} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Colors.text, fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 4 }}>Smart Workout Builder</Text>
                <Text style={{ color: Colors.textSecondary, fontSize: 14, fontFamily: 'Inter-Medium' }}>Create a workout in seconds</Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color={Colors.primary} />
            </View>
          </GlassCard>
        </Touchable>
        </Reveal>

        {/* PR Widget */}
        {topPr && (
          <Touchable 
            onPress={() => router.push('/workouts')} 
            style={styles.prClickWrapper}
          >
            <GlassCard style={styles.prCard} glow>
              <View style={styles.trophyIconContainer}>
                <MaterialIcons name="emoji-events" size={100} color={Overlay.primaryFaint} style={styles.trophyBg} />
              </View>
              <View style={styles.prLabelRow}>
                <MaterialIcons name="star" size={16} color={Colors.primary} />
                <Text style={styles.prLabel}>Top Personal Record</Text>
              </View>
              <Text style={styles.prTitle}>{topPr.exercise_name}</Text>
              <Text style={styles.prWeight}>{topPr.weight} <Text style={styles.prUnit}>{user?.weightUnit || 'kgs'}</Text></Text>
            </GlassCard>
          </Touchable>
        )}

        {/* Bento stats grid */}
        <View style={styles.bentoGrid}>
          {/* Bento Item 1 */}
          <GlassCard style={styles.bentoItem}>
            <View style={styles.bentoInnerRow}>
              <MaterialIcons name="timer" size={18} color={Colors.textSecondary} style={styles.bentoIcon} />
              <Text style={styles.bentoValue}>{weeklyHours}</Text>
            </View>
            <Text style={styles.bentoLabel}>Hours</Text>
          </GlassCard>
          
          {/* Bento Item 2 */}
          <GlassCard style={styles.bentoItem}>
            <View style={styles.bentoInnerRow}>
              <MaterialIcons name="fitness-center" size={18} color={Colors.textSecondary} style={styles.bentoIcon} />
              <Text style={styles.bentoValue}>{weeklyVolume}</Text>
            </View>
            <Text style={styles.bentoLabel}>Vol ({user?.weightUnit})</Text>
          </GlassCard>
          
          {/* Bento Item 3 (Double width) */}
          <Touchable 
            style={[styles.bentoItem, styles.bentoDouble]}
            onPress={() => router.push('/history')}
          >
            <GlassCard style={{ flex: 1, padding: 0 }}>
              <View style={[styles.bentoRow, { padding: Spacing.marginMobile }]}>
                <View style={styles.fireIconBg}>
                  <MaterialIcons name="local-fire-department" size={24} color={Colors.primary} />
                </View>
                <View>
                  <Text style={styles.bentoRowValue}>{historyCount} Workouts</Text>
                  <Text style={styles.bentoRowLabel}>Total Completed</Text>
                </View>
              </View>
            </GlassCard>
          </Touchable>
        </View>

      </ScrollView>

      {/* Monthly Stats Update Prompt */}
      <StatsCollectionModal 
        key={latestStatsKey}
        visible={needsStatsUpdate && user !== null}
        onComplete={() => {}} // Store action handles state dismissal
      />

      {/* Floating Action Button (FAB) */}
      <View style={styles.fabContainer}>
        <Touchable 
          style={styles.fab} 
          onPress={handleStartWorkout}
        >
          <MaterialIcons name={activeSession ? "play-circle-filled" : "play-arrow"} size={24} color={Colors.textFixedDark} />
          <Text style={styles.fabText}>{activeSession ? "Resume Workout" : "Start Workout"}</Text>
        </Touchable>
      </View>

      {sheet}

      <Toast
        visible={abandonedNotice !== null}
        icon={abandonedNotice?.outcome === 'save' ? 'history' : 'timer-off'}
        message={
          abandonedNotice?.outcome === 'save'
            ? `${abandonedNotice.name} was left open, so it was saved at your last logged set.`
            : `${abandonedNotice?.name ?? 'Your workout'} was left open with nothing logged, so it was closed.`
        }
        onHide={dismissAbandonedNotice}
        duration={6000}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topAppBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    borderBottomColor: Overlay.hairline,
    borderBottomWidth: 1,
    backgroundColor: Colors.surfaceDim,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: Rounded.full,
    borderColor: Overlay.fillStrong,
    borderWidth: 1,
  },
  avatarFallback: {
    backgroundColor: Colors.surfaceDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '700', fontFamily: 'Inter-Bold',
  },
  greeting: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
  },
  username: {
    ...Typography.labelMd,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: -2,
  },
  iconBtn: {
    width: Spacing.touchTarget,
    height: Spacing.touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 110, // Avoid overlapping with FAB
    gap: Spacing.md,
  },
  sectionCard: {
    padding: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  cardTitle: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  cardSubtitle: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  prClickWrapper: {
    width: '100%',
  },
  prCard: {
    borderColor: Overlay.primaryBorder,
    position: 'relative',
    overflow: 'hidden',
  },
  trophyIconContainer: {
    position: 'absolute',
    right: -10,
    top: -10,
  },
  trophyBg: {
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
      },
    }),
  },
  prLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.base,
  },
  prLabel: {
    ...Typography.labelSm,
    color: Colors.primary,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  prTitle: {
    ...Typography.headlineLgMobile,
    color: Colors.text,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  prWeight: {
    ...Typography.displayLg,
    color: Colors.primary,
    fontWeight: '800',
    marginTop: Spacing.xs,
  },
  prUnit: {
    ...Typography.headlineMd,
    color: Colors.textSecondary,
    fontWeight: '400',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.gutter,
  },
  bentoItem: {
    flex: 1,
    minWidth: '45%',
    height: 85, // Fixed half-height
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    gap: 4,
  },
  bentoInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bentoDouble: {
    minWidth: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: Spacing.md,
  },
  bentoIcon: {
    marginBottom: 0,
  },
  bentoValue: {
    ...Typography.headlineMd,
    fontSize: 20,
    lineHeight: 24,
    color: Colors.text,
    fontWeight: '700',
  },
  bentoLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  fireIconBg: {
    width: 48,
    height: 48,
    borderRadius: Rounded.full,
    backgroundColor: Colors.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoRowValue: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  bentoRowLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.marginMobile,
  },
  fab: {
    width: '100%',
    maxWidth: 360,
    height: Spacing.touchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Rounded.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  fabText: {
    ...Typography.labelMd,
    color: Colors.textFixedDark,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.0,
  },
});
