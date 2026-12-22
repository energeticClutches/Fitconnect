import React, { useCallback, useState } from 'react';
import { Touchable } from '../shared';
import { View, Text, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, TierColors, Overlay } from '../constants/theme';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../core/store';
import { parseLocalDateStr } from '../utils/dateUtils';

const { width } = Dimensions.get('window');

const ACHIEVEMENT_COLORS = [TierColors.bronze, TierColors.silver, TierColors.gold];

// Components
const ProgressRing = ({ size, strokeWidth, progress, color, backgroundColor, children }: any) => {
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

const EMPTY_METRICS = { steps: 0, distance: 0, calories: 0, active_minutes: 0, daily_step_goal: 10000 };

export default function FootstepsScreen() {
  const router = useRouter();
  const getDailyStepMetrics = useStore(state => state.getDailyStepMetrics);
  const getStepStreak = useStore(state => state.getStepStreak);
  const getTodayStepBuckets = useStore(state => state.getTodayStepBuckets);
  const getStepAchievements = useStore(state => state.getStepAchievements);
  const getWeeklyStepProgress = useStore(state => state.getWeeklyStepProgress);
  const enableStepTracking = useStore(state => state.enableStepTracking);
  const getDataToken = useStore(state => state.getDataToken);

  const [stepMetrics, setStepMetrics] = useState<any>(EMPTY_METRICS);
  const [streak, setStreak] = useState(0);
  const [buckets, setBuckets] = useState<number[]>(Array(12).fill(0));
  const [achievements, setAchievements] = useState<any[]>([]);
  const [weekly, setWeekly] = useState<any[]>([]);

  // The screen advertises "Live Update", so read the database on focus and poll
  // while visible -- the background service writes to it from outside React.
  useFocusEffect(
    useCallback(() => {
      // Five selectors, each hitting SQLite, were re-run every 15 seconds whether
      // or not any steps had been recorded. The token is a single scalar read and
      // moves when the native tracker commits on its own connection, so a quiet
      // period now costs one query instead of a dozen.
      let lastToken: string | null = null;
      const refresh = (force = false) => {
        const token = getDataToken();
        if (!force && token === lastToken) return;
        lastToken = token;

        setStepMetrics(getDailyStepMetrics());
        setStreak(getStepStreak());
        setBuckets(getTodayStepBuckets());
        setAchievements(getStepAchievements());
        setWeekly(getWeeklyStepProgress());
      };

      // Prompt for ACTIVITY_RECOGNITION here, in the context where steps matter.
      enableStepTracking().finally(() => refresh(true));
      refresh(true);

      const interval = setInterval(refresh, 15000);
      return () => clearInterval(interval);
    }, [getDailyStepMetrics, getStepStreak, getTodayStepBuckets, getStepAchievements, getWeeklyStepProgress, enableStepTracking, getDataToken])
  );

  const goal = stepMetrics.daily_step_goal || 10000;
  const progressPercent = Math.min(100, (stepMetrics.steps / goal) * 100);
  const progressPercentDisplay = Math.floor(progressPercent);
  const stepsRemaining = Math.max(0, goal - stepMetrics.steps);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Touchable onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.text} />
        </Touchable>
        <Text style={styles.headerTitle}>FitConnect</Text>
        <View style={styles.headerRight}>
          <MaterialIcons name="notifications-none" size={24} color={Colors.text} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Large Progress Ring */}
        <View style={styles.heroContainer}>
          <ProgressRing 
            size={240} 
            strokeWidth={16} 
            progress={progressPercent} 
            color={Colors.primary} 
            backgroundColor={Colors.surface}
          >
            <View style={styles.heroCenter}>
              <Text style={styles.heroValue}>{stepMetrics.steps.toLocaleString()}</Text>
              <Text style={styles.heroLabel}>STEPS</Text>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{progressPercentDisplay}% Complete</Text>
              </View>
            </View>
          </ProgressRing>
        </View>

        {/* 12 Day Streak */}
        <View style={styles.streakCardWrapper}>
          <LinearGradient
            colors={[Overlay.primaryFaint, Overlay.primarySoft]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.streakCard}
          >
            <View style={styles.streakHeader}>
              <MaterialIcons name="local-fire-department" size={20} color={Colors.streak} />
              <Text style={styles.streakTitle}>{streak === 1 ? '1 Day Streak' : `${streak} Day Streak`}</Text>
              <MaterialIcons name="trending-up" size={40} color={Overlay.fill} style={styles.streakBgIcon} />
            </View>
            <Text style={styles.streakText}>
              {stepsRemaining > 0 ? (
                <>
                  You&apos;re only <Text style={styles.streakHighlight}>{stepsRemaining.toLocaleString()}</Text> steps away from goal.
                </>
              ) : (
                <>
                  Goal reached — <Text style={styles.streakHighlight}>{stepMetrics.steps.toLocaleString()}</Text> steps today.
                </>
              )}
            </Text>
          </LinearGradient>
        </View>

        {/* 4-Grid Metrics */}
        <View style={styles.metricsGrid}>
          {/* Steps */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="directions-walk" size={20} color={Colors.primary} />
              <Text style={styles.metricLabel}>STEPS</Text>
            </View>
            <Text style={styles.metricValue}>{stepMetrics.steps.toLocaleString()}</Text>
            <Text style={styles.metricSubtext}>Daily Total</Text>
          </View>
          
          {/* Distance */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="map" size={20} color={Colors.primary} />
              <Text style={styles.metricLabel}>DISTANCE</Text>
            </View>
            <Text style={styles.metricValue}>{(stepMetrics.distance / 1000).toFixed(1)} <Text style={{fontSize: 16}}>km</Text></Text>
            <Text style={styles.metricSubtext}>Calculated via stride</Text>
          </View>

          {/* Calories */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="local-fire-department" size={20} color={Colors.primary} />
              <Text style={styles.metricLabel}>CALORIES</Text>
            </View>
            <Text style={styles.metricValue}>{Math.floor(stepMetrics.calories).toLocaleString()} <Text style={{fontSize: 16}}>kcal</Text></Text>
            <Text style={styles.metricSubtext}>Burned while active</Text>
          </View>

          {/* Active Min */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="timer" size={20} color={Colors.primary} />
              <Text style={styles.metricLabel}>ACTIVE MIN</Text>
            </View>
            <Text style={styles.metricValue}>{stepMetrics.active_minutes} <Text style={{fontSize: 16}}>m</Text></Text>
            <Text style={styles.metricSubtext}>In motion today</Text>
          </View>
        </View>

        {/* Today's Activity */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today&apos;s Activity</Text>
          <Text style={styles.liveUpdate}>Live Update</Text>
        </View>
        <View style={styles.activityCard}>
          <View style={styles.chartContainer}>
            {/* Steps per 2-hour slot, from today's StepEvents log */}
            {buckets.map((val, i) => {
              const currentHour = new Date().getHours();
              const currentBarIndex = Math.floor(currentHour / 2); // 12 bars for 24 hours
              const isPeak = i === Math.min(11, currentBarIndex);
              const peakValue = Math.max(...buckets, 1);
              const height = Math.round((val / peakValue) * 110);
              return (
                <View key={i} style={styles.barWrapper}>
                  {isPeak && (
                    <LinearGradient
                      colors={[Overlay.primaryBorder, 'transparent']}
                      style={[StyleSheet.absoluteFill, { bottom: 0, height: height + 20, width: 24, borderRadius: 12, marginLeft: -6 }]}
                    />
                  )}
                  <View style={[styles.bar, { height: Math.max(height, 2), backgroundColor: isPeak ? Colors.primary : Colors.surfaceContainer }]} />
                </View>
              );
            })}
          </View>
          <View style={styles.chartLabels}>
            <Text style={styles.chartLabelText}>12 AM</Text>
            <Text style={styles.chartLabelText}>6 AM</Text>
            <Text style={styles.chartLabelText}>12 PM</Text>
            <Text style={styles.chartLabelText}>6 PM</Text>
          </View>
        </View>

        {/* Weekly Progress */}
        <View style={[styles.sectionHeader, { marginTop: 30 }]}>
          <Text style={styles.sectionTitle}>Weekly Progress</Text>
          <Text style={styles.chartLabelText}>This Week</Text>
        </View>
        <View style={styles.weeklyContainer}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => {
            const todayIndex = (new Date().getDay() + 6) % 7; // Monday = 0, Sunday = 6
            const isToday = i === todayIndex;
            const dayData = weekly[i];
            const goalMet = dayData ? dayData.goalMet : false;
            return (
              <View key={i} style={styles.weeklyDayItem}>
                {isToday && (
                  <MaterialIcons name="star" size={14} color={Colors.primary} style={styles.weeklyStar} />
                )}
                <View style={[styles.dayCircle, isToday && styles.dayCircleActive, goalMet && styles.dayCircleComplete]}>
                  <Text style={[styles.dayText, (isToday || goalMet) && styles.dayTextActive]}>{day}</Text>
                </View>
                <View style={styles.dayLineContainer}>
                  {goalMet ? (
                    <LinearGradient colors={[Colors.primary, 'transparent']} style={styles.dayLineActive} />
                  ) : (
                    <View style={styles.dayLine} />
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Achievements */}
        <Text style={[styles.sectionTitle, { marginTop: 30, marginBottom: 15 }]}>Achievements</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.achievementsScroll}>
          {achievements.map((a, idx) => {
            const unlocked = !!a.unlockedAt;
            const unlockedLabel = unlocked
              ? `UNLOCKED ${parseLocalDateStr(a.unlockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()}`
              : `${a.threshold.toLocaleString()} STEPS`;
            return (
              <View key={a.id} style={[styles.achievementCard, !unlocked && { opacity: 0.5 }]}>
                <View style={[styles.achievementIconBg, { backgroundColor: unlocked ? ACHIEVEMENT_COLORS[idx % ACHIEVEMENT_COLORS.length] : Colors.textFixedDark }]}>
                  <MaterialIcons
                    name={unlocked ? 'emoji-events' : 'lock-outline'}
                    size={32}
                    color={unlocked ? Colors.text : Colors.outline}
                  />
                </View>
                <Text style={styles.achievementTitle}>{a.title}</Text>
                <Text style={styles.achievementDate}>{unlockedLabel}</Text>
              </View>
            );
          })}
        </ScrollView>

        {/* Widget Preview */}
        <Text style={[styles.sectionTitle, { marginTop: 30, marginBottom: 15 }]}>Widget Preview</Text>
        <View style={styles.widgetPreviewWrapper}>
          <View style={styles.widgetBox}>
            <ProgressRing size={90} strokeWidth={8} progress={progressPercent} color={Colors.primary} backgroundColor={Colors.surfaceContainer}>
              <MaterialIcons name="directions-walk" size={24} color={Colors.primary} />
            </ProgressRing>
            <Text style={styles.widgetValue}>{stepMetrics.steps.toLocaleString()}</Text>
            <Text style={styles.widgetLabel}>STEPS</Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    color: Colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
  },
  headerRight: {
    padding: 5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  heroContainer: {
    alignItems: 'center',
    marginVertical: 30,
  },
  heroCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroValue: {
    color: Colors.text,
    fontFamily: 'Inter-Black',
    fontSize: 36,
    letterSpacing: -1,
  },
  heroLabel: {
    color: Colors.textSecondary,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    letterSpacing: 2,
    marginTop: -2,
    marginBottom: 8,
  },
  heroBadge: {
    backgroundColor: Overlay.primarySoft,
    borderWidth: 1,
    borderColor: Overlay.primaryBorder,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  heroBadgeText: {
    color: Colors.primary,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  streakCardWrapper: {
    marginBottom: 20,
  },
  streakCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Overlay.fill,
    overflow: 'hidden',
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  streakTitle: {
    color: Colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    marginLeft: 8,
  },
  streakBgIcon: {
    position: 'absolute',
    right: -10,
    top: -10,
  },
  streakText: {
    color: Colors.textSecondary,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  streakHighlight: {
    color: Colors.primary,
    fontFamily: 'Inter-Bold',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 30,
  },
  metricCard: {
    width: (width - 40 - 12) / 2, // 2 columns with 12px gap
    backgroundColor: Colors.surfaceDim,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricLabel: {
    color: Colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 1,
    marginLeft: 6,
  },
  metricValue: {
    color: Colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 24,
    marginBottom: 4,
  },
  metricSubtext: {
    color: Colors.textTertiary,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  sectionTitle: {
    color: Colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  liveUpdate: {
    color: Colors.primary,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  activityCard: {
    backgroundColor: Colors.surfaceDim,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    marginBottom: 15,
  },
  barWrapper: {
    width: 12,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  bar: {
    width: 12,
    borderRadius: 6,
  },
  chartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  chartLabelText: {
    color: Colors.textTertiary,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  weeklyContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  weeklyDayItem: {
    alignItems: 'center',
    width: 32,
  },
  weeklyStar: {
    position: 'absolute',
    top: -18,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceDim,
    borderWidth: 1,
    borderColor: Colors.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    zIndex: 2,
  },
  dayCircleActive: {
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  dayCircleComplete: {
    backgroundColor: Overlay.primarySoft,
    borderColor: Colors.primary,
  },
  dayText: {
    color: Colors.textTertiary,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  dayTextActive: {
    color: Colors.text,
  },
  dayLineContainer: {
    height: 30,
    width: 20,
    alignItems: 'center',
  },
  dayLine: {
    width: 4,
    height: 20,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 2,
  },
  dayLineActive: {
    width: 4,
    height: 30,
    borderRadius: 2,
  },
  achievementsScroll: {
    gap: 12,
  },
  achievementCard: {
    width: 130,
    backgroundColor: Colors.surfaceDim,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  achievementIconBg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  achievementTitle: {
    color: Colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  achievementDate: {
    color: Colors.textTertiary,
    fontFamily: 'Inter-SemiBold',
    fontSize: 9,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  widgetPreviewWrapper: {
    alignItems: 'center',
    marginTop: 10,
  },
  widgetBox: {
    width: 160,
    height: 160,
    backgroundColor: Colors.surfaceDim,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  widgetValue: {
    color: Colors.text,
    fontFamily: 'Inter-Black',
    fontSize: 22,
    marginTop: 8,
  },
  widgetLabel: {
    color: Colors.textTertiary,
    fontFamily: 'Inter-Medium',
    fontSize: 10,
    letterSpacing: 1,
  }
});
