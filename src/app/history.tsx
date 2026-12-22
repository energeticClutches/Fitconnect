import React, { useCallback, useState } from 'react';
import { EmptyState, Reveal, SkeletonCard, Touchable } from '../shared';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Spacing, Typography, Rounded, Overlay } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { toDisplayWeight } from '../utils/unitConversion';

export default function HistoryScreen() {
  const router = useRouter();
  const getHistory = useStore(state => state.getHistory);
  const user = useStore(state => state.user);
  
  const [history, setHistory] = useState<any[]>([]);
  // The list starts empty and is filled by the focus effect, so without this the
  // first frame renders the "no workouts yet" state to users who do have
  // workouts: a flash of the wrong answer before the right one.
  const [loaded, setLoaded] = useState(false);

  // Reload on focus so returning from a workout detail (or from finishing a workout)
  // shows current data, rather than whatever was read once on mount.
  useFocusEffect(
    useCallback(() => {
      setHistory(getHistory());
      setLoaded(true);
    }, [getHistory])
  );

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const date = new Date(item.completed_at);
    const dateString = date.toLocaleDateString(undefined, { 
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    
    const mins = Math.floor((item.duration_seconds || 0) / 60);
    const dispVol = toDisplayWeight(item.volume, user?.weightUnit);
    const volumeString = dispVol >= 1000 ? `${(dispVol / 1000).toFixed(1)}k` : `${dispVol}`;

    return (
      <Reveal index={index}>
      <Touchable onPress={() => router.push(`/history/${item.id}`)}>
        <GlassCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.workoutName}>{item.name}</Text>
              <Text style={styles.workoutDate}>{dateString}</Text>
            </View>
            <View style={styles.iconContainer}>
              <MaterialIcons name="check-circle" size={24} color={Colors.primary} />
            </View>
          </View>
          
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <MaterialIcons name="timer" size={16} color={Colors.textSecondary} />
              <Text style={styles.statText}>{mins} min</Text>
            </View>
            <View style={styles.statBox}>
              <MaterialIcons name="fitness-center" size={16} color={Colors.textSecondary} />
              <Text style={styles.statText}>{volumeString} {user?.weightUnit}</Text>
            </View>
          </View>
        </GlassCard>
      </Touchable>
      </Reveal>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Touchable style={styles.backBtn} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </Touchable>
        <Text style={styles.title}>Workout History</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={history}
        keyExtractor={item => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              icon="history"
              title="No workouts logged yet"
              body="Finish a session and it will show up here with your volume, duration and any records you set."
              actionLabel="Browse templates"
              onAction={() => router.push('/(tabs)/workouts')}
            />
          ) : (
            <View style={styles.loadingList}>
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </View>
          )
        }
      />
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
  listContent: {
    padding: Spacing.marginMobile,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  card: {
    padding: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  workoutName: {
    ...Typography.titleLg,
    color: Colors.text,
    marginBottom: 4,
  },
  workoutDate: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Overlay.fill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Rounded.sm,
    gap: 6,
  },
  statText: {
    ...Typography.labelLg,
    color: Colors.text,
  },
  loadingList: {
    gap: Spacing.sm,
  },
});
