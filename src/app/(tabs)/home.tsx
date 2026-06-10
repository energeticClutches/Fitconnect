import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  Image, 
  TouchableOpacity,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../../core/store';
import { Colors, Rounded, Typography, Spacing } from '../../constants/theme';
import { GlassCard } from '../../shared/GlassCard';
import { toDisplayWeight } from '../../utils/unitConversion';
import { StatsCollectionModal } from '../../components/StatsCollectionModal';

export default function HomeDashboard() {
  const router = useRouter();
  const user = useStore(state => state.user);
  const startWorkout = useStore(state => state.startWorkout);
  const needsStatsUpdate = useStore(state => state.needsStatsUpdate);
  const getHeatmapData = useStore(state => state.getHeatmapData);
  const getHistory = useStore(state => state.getHistory);
  const getPersonalRecords = useStore(state => state.getPersonalRecords);
  
  const [heatmap, setHeatmap] = useState<number[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [weeklyVolume, setWeeklyVolume] = useState('12k');
  const [weeklyHours, setWeeklyHours] = useState('0.0');
  const [topPr, setTopPr] = useState<{ exercise_name: string, weight: number } | null>(null);

  useEffect(() => {
    if (!user) {
      router.replace('/auth');
      return;
    }
    // Load local SQLite aggregates
    const heatmapData = getHeatmapData();
    setHeatmap(heatmapData);
    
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
  }, [user]);

  const handleStartWorkout = () => {
    // Start an empty workout session
    startWorkout('Quick Workout', null);
    router.push('/active-session');
  };

  const getHeatmapCellColor = (level: number) => {
    switch (level) {
      case 1: return 'rgba(202, 243, 0, 0.2)';
      case 2: return 'rgba(202, 243, 0, 0.5)';
      case 3: return 'rgba(202, 243, 0, 0.8)';
      case 4: return Colors.primary;
      default: return '#353534'; // surface-container-highest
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
        
        {/* Heatmap Consistency Card */}
        <GlassCard style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Consistency</Text>
            <Text style={styles.cardSubtitle}>Last 30 Days</Text>
          </View>
          
          <View style={styles.heatmapGrid}>
            {heatmap.length > 0 ? (
              heatmap.map((level, idx) => (
                <View 
                  key={idx} 
                  style={[
                    styles.heatmapCell, 
                    { backgroundColor: getHeatmapCellColor(level) },
                    level === 4 && styles.heatmapGlow
                  ]} 
                />
              ))
            ) : (
              Array(30).fill(0).map((_, idx) => (
                <View key={idx} style={[styles.heatmapCell, { backgroundColor: '#353534' }]} />
              ))
            )}
          </View>
        </GlassCard>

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
            <MaterialIcons name="timer" size={20} color={Colors.textSecondary} style={styles.bentoIcon} />
            <Text style={styles.bentoValue}>{weeklyHours}</Text>
            <Text style={styles.bentoLabel}>Hours</Text>
          </GlassCard>
          
          {/* Bento Item 2 */}
          <GlassCard style={styles.bentoItem}>
            <MaterialIcons name="fitness-center" size={20} color={Colors.textSecondary} style={styles.bentoIcon} />
            <Text style={styles.bentoValue}>{weeklyVolume}</Text>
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
          <MaterialIcons name="play-arrow" size={24} color={Colors.textFixedDark} />
          <Text style={styles.fabText}>Start Workout</Text>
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
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  heatmapCell: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  heatmapGlow: {
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
      },
    }),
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  bentoDouble: {
    minWidth: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: Spacing.md,
  },
  bentoIcon: {
    marginBottom: -4,
  },
  bentoValue: {
    ...Typography.headlineMd,
    color: '#ffffff',
    fontWeight: '700',
  },
  bentoLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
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
