import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Spacing, Typography, Rounded } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { toDisplayWeight } from '../utils/unitConversion';

export default function HistoryScreen() {
  const router = useRouter();
  const getHistory = useStore(state => state.getHistory);
  const user = useStore(state => state.user);
  
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    setHistory(getHistory());
  }, [getHistory]);

  const renderItem = ({ item }: { item: any }) => {
    const date = new Date(item.completed_at);
    const dateString = date.toLocaleDateString(undefined, { 
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    
    const mins = Math.floor((item.duration_seconds || 0) / 60);
    const dispVol = toDisplayWeight(item.volume, user?.weightUnit);
    const volumeString = dispVol >= 1000 ? `${(dispVol / 1000).toFixed(1)}k` : `${dispVol}`;

    return (
      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push(`/history/${item.id}`)}>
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
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Workout History</Text>
        <View style={{ width: 40 }} /> {/* spacer */}
      </View>

      <FlatList
        data={history}
        keyExtractor={item => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="history" size={64} color={Colors.textSecondary} style={{ opacity: 0.5 }} />
            <Text style={styles.emptyText}>No completed workouts yet.</Text>
          </View>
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
    backgroundColor: 'rgba(255,255,255,0.05)',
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
    backgroundColor: 'rgba(202, 243, 0, 0.1)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Rounded.sm,
    gap: 6,
  },
  statText: {
    ...Typography.labelLg,
    color: Colors.text,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xl * 2,
  },
  emptyText: {
    ...Typography.bodyLg,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
});
