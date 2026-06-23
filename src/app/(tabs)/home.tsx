import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  Image, 
  TouchableOpacity,
  Platform,
  Alert
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../../core/store';
import { Colors, Rounded, Typography, Spacing } from '../../constants/theme';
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
  const startWorkout = useStore(state => state.startWorkout);
  const needsStatsUpdate = useStore(state => state.needsStatsUpdate);
  const getHistory = useStore(state => state.getHistory);
  const getPersonalRecords = useStore(state => state.getPersonalRecords);
  const getDailyStepMetrics = useStore(state => state.getDailyStepMetrics);
  

  const [historyCount, setHistoryCount] = useState(0);
  const [weeklyVolume, setWeeklyVolume] = useState('0');
  const [weeklyHours, setWeeklyHours] = useState('0.0');
  const [topPr, setTopPr] = useState<{ exercise_name: string, weight: number } | null>(null);
  const [stepMetrics, setStepMetrics] = useState({ steps: 0, distance: 0, calories: 0, active_minutes: 0, daily_step_goal: 10000 });

  useEffect(() => {
    if (!user) {
      router.replace('/auth');
      return;
    }
    // Load local SQLite aggregates

    
    const history = getHistory();
    setHistoryCount(history.length);
    
    // Sum last week's volume and time
    let volSum = 0;
    let timeSum = 0;
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    history.forEach(h => {
      if (new Date(h.completed_at).getTime() >= oneWeekAgo) {
        volSum += h.volume;
        timeSum += h.duration_seconds || 0;
      }
    });
    
    if (volSum > 0) {
      const convertedVol = toDisplayWeight(volSum, user.weightUnit);
      setWeeklyVolume(convertedVol >= 1000 ? `${(convertedVol / 1000).toFixed(1)}k` : `${convertedVol}`);
    } else {
      setWeeklyVolume('0');
    }
    setWeeklyHours((timeSum / 3600).toFixed(1));

    // Get max PR
    const prs = getPersonalRecords();
    if (prs && prs.length > 0) {
      const maxPr = prs.reduce((prev, current) => (prev.weight > current.weight) ? prev : current);
      setTopPr({ ...maxPr, weight: toDisplayWeight(maxPr.weight, user.weightUnit) });
    } else {
      setTopPr(null);
    }

    // Load step metrics
    const metrics = getDailyStepMetrics();
    setStepMetrics(metrics);
  }, [user]);

  const handleStartWorkout = () => {
    if (activeSession) {
      router.push('/active-session');
    } else {
      startWorkout('Quick Workout', null);
      router.push('/active-session');
    }
  };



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
          <Image 
            source={{ uri: user?.avatarUri || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=100' }} 
            style={styles.avatar} 
          />
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.username}>{user?.username || 'Alex'}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Daily Footsteps Widget */}
        <TouchableOpacity 
          onPress={() => router.push('/footsteps')}
          activeOpacity={0.9}
        >
          <GlassCard style={{ flexDirection: 'row', alignItems: 'center', padding: Spacing.md, backgroundColor: '#1a1a1a', borderColor: '#222' }}>
            <SmallProgressRing size={64} strokeWidth={6} progress={Math.min(100, (stepMetrics.steps / stepMetrics.daily_step_goal) * 100)} color="#eaff00" backgroundColor="#333">
              <MaterialIcons name="directions-walk" size={20} color="#eaff00" />
            </SmallProgressRing>
            <View style={{ marginLeft: Spacing.md, flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 20, fontFamily: 'Inter-Black' }}>{stepMetrics.steps.toLocaleString()} <Text style={{ fontSize: 12, color: '#888', fontFamily: 'Inter-Medium' }}>/ {stepMetrics.daily_step_goal.toLocaleString()}</Text></Text>
              <Text style={{ color: '#a0a0a0', fontSize: 12, fontFamily: 'Inter-Bold', marginTop: 2, letterSpacing: 1 }}>STEPS TODAY</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ backgroundColor: 'rgba(234, 255, 0, 0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(234, 255, 0, 0.3)', marginBottom: 6 }}>
                <Text style={{ color: '#eaff00', fontSize: 10, fontFamily: 'Inter-Bold', textAlign: 'center' }}>{Math.floor((stepMetrics.steps / stepMetrics.daily_step_goal) * 100)}%</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialIcons name="local-fire-department" size={12} color="#ff6b00" />
                <Text style={{ color: '#a0a0a0', fontSize: 11, fontFamily: 'Inter-SemiBold', marginLeft: 2 }}>
                  {Math.floor(stepMetrics.calories).toLocaleString()} kcal
                </Text>
              </View>
            </View>
          </GlassCard>
        </TouchableOpacity>

        <WorkoutQualityDashboard />

        {/* Smart Workout Builder Entry */}
        <TouchableOpacity 
          onPress={() => {
            if (activeSession) {
              Alert.alert(
                "Workout in Progress",
                "You already have a workout running. Please finish or cancel it before building a new one.",
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Resume Workout", onPress: () => router.push('/active-session') }
                ]
              );
            } else {
              router.push('/workout-builder');
            }
          }} 
          style={styles.prClickWrapper}
          activeOpacity={0.95}
        >
          <GlassCard style={[styles.sectionCard, { backgroundColor: '#1a1a1a', borderColor: '#eaff00' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#eaff00', alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                <MaterialIcons name="auto-awesome" size={32} color="#000" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 4 }}>Smart Workout Builder</Text>
                <Text style={{ color: '#a0a0a0', fontSize: 14, fontFamily: 'Inter-Medium' }}>Create a workout in seconds</Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color="#eaff00" />
            </View>
          </GlassCard>
        </TouchableOpacity>

        {/* PR Widget */}
        {topPr && (
          <TouchableOpacity 
            onPress={() => router.push('/workouts')} 
            style={styles.prClickWrapper}
            activeOpacity={0.95}
          >
            <GlassCard style={styles.prCard} glow>
              <View style={styles.trophyIconContainer}>
                <MaterialIcons name="emoji-events" size={100} color="rgba(202, 243, 0, 0.08)" style={styles.trophyBg} />
              </View>
              <View style={styles.prLabelRow}>
                <MaterialIcons name="star" size={16} color={Colors.primary} />
                <Text style={styles.prLabel}>Top Personal Record</Text>
              </View>
              <Text style={styles.prTitle}>{topPr.exercise_name}</Text>
              <Text style={styles.prWeight}>{topPr.weight} <Text style={styles.prUnit}>{user?.weightUnit || 'kgs'}</Text></Text>
            </GlassCard>
          </TouchableOpacity>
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
          <TouchableOpacity 
            style={[styles.bentoItem, styles.bentoDouble]} 
            activeOpacity={0.8}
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
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* Monthly Stats Update Prompt */}
      <StatsCollectionModal 
        visible={needsStatsUpdate && user !== null}
        onComplete={() => {}} // Store action handles state dismissal
      />

      {/* Floating Action Button (FAB) */}
      <View style={styles.fabContainer}>
        <TouchableOpacity 
          style={styles.fab} 
          onPress={handleStartWorkout}
          activeOpacity={0.88}
        >
          <MaterialIcons name={activeSession ? "play-circle-filled" : "play-arrow"} size={24} color={Colors.textFixedDark} />
          <Text style={styles.fabText}>{activeSession ? "Resume Workout" : "Start Workout"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topAppBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomWidth: 1,
    backgroundColor: '#131313',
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
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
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
    color: '#ffffff',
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
    borderColor: 'rgba(202, 243, 0, 0.3)',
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
    color: '#ffffff',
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
    color: '#ffffff',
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
    backgroundColor: '#353534',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoRowValue: {
    ...Typography.headlineMd,
    color: '#ffffff',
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
