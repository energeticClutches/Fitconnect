import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Dimensions } from 'react-native';
import { Colors, Rounded, Typography, Spacing } from '../../constants/theme';
import { useStore } from '../../core/store';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from '../../shared/Button';

// Helper to determine the color based on 1-10 rating
const getRatingColor = (rating: number) => {
  if (rating === 0) return '#2c2e33'; // Empty state dark gray
  if (rating <= 3) return '#e53935'; // Poor (Red)
  if (rating <= 6) return '#fb8c00'; // Fair (Orange)
  if (rating <= 8) return '#fdd835'; // Good (Yellow)
  if (rating <= 9) return '#7cb342'; // Great (Light Green)
  return '#388e3c'; // Elite (Dark Green)
};

const getRatingLabel = (rating: number) => {
  if (rating === 0) return 'No Workout';
  if (rating <= 3) return 'Poor';
  if (rating <= 6) return 'Fair';
  if (rating <= 8) return 'Good';
  if (rating <= 9) return 'Great';
  return 'Elite';
};

const { width } = Dimensions.get('window');
// Calculate square width based on 7 columns (days of the week)
const squareWidth = (width - 40 - 32 - (6 * 4)) / 7; // padding, margins, gaps

export const WorkoutQualityDashboard = () => {
  const getDashboardData = useStore(s => s.getWorkoutQualityDashboardData);
  const [data, setData] = useState<any>(null);
  
  const [selectedDay, setSelectedDay] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    setData(getDashboardData());
  }, [getDashboardData]);

  if (!data) return null;

  const { heatmapDays, avgRating, improvement, bestDay, thisMonthWorkouts, thisMonthAvgRating, thisMonthHighestRating } = data;

  const handleDayPress = (day: any) => {
    setSelectedDay(day);
    setModalVisible(true);
  };

  const isPositive = improvement >= 0;

  // Calculate padding for the calendar grid to align with M T W T F S S
  // getDay() returns 0 for Sunday, 1 for Monday, etc.
  // We want Monday = 0, Sunday = 6
  let padCount = 0;
  if (heatmapDays && heatmapDays.length > 0) {
    const firstDay = new Date(heatmapDays[0].date);
    const startDayOfWeek = firstDay.getDay();
    padCount = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;
  }
  const paddedDays = Array(padCount).fill(null).concat(heatmapDays);

  return (
    <View style={styles.container}>
      {/* TOP DASHBOARD CARD */}
      <View style={styles.mainCard}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={styles.iconBox}>
              <MaterialIcons name="fitness-center" size={20} color={Colors.primary} />
            </View>
            <View style={styles.headerLeftText}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>Workout Quality</Text>
              <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit>Based on your daily workout rating</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.scoreRow}>
              <Text style={styles.scoreValue}>{avgRating.toFixed(1)}</Text>
              <Text style={styles.scoreMax}>/10</Text>
            </View>
            <Text style={styles.subtitleRight} numberOfLines={1} adjustsFontSizeToFit>Avg. Rating (30 Days)</Text>
          </View>
        </View>

        {/* Stats Banner */}
        <View style={styles.statsBanner}>
          <View style={styles.bannerHalf}>
            <View style={styles.trendRow}>
              <MaterialIcons name={isPositive ? "trending-up" : "trending-down"} size={18} color={isPositive ? Colors.primary : '#ff4d4f'} />
              <Text style={[styles.trendText, { color: isPositive ? Colors.primary : '#ff4d4f' }]}>
                {isPositive ? '+' : ''}{improvement.toFixed(0)}%
              </Text>
            </View>
            <Text style={styles.bannerSub}>vs previous 30 days</Text>
          </View>
          
          <View style={styles.bannerDivider} />
          
          <View style={styles.bannerHalf}>
            <View style={styles.trendRow}>
              <MaterialIcons name="local-fire-department" size={18} color="#fb8c00" />
              <Text style={styles.bestDayTitle}>Best Day</Text>
            </View>
            <Text style={styles.bannerSub}>
              {bestDay ? `${new Date(bestDay.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • ${bestDay.rating}/10` : 'None yet'}
            </Text>
          </View>
        </View>

        {/* Heatmap Section */}
        <View style={styles.heatmapWrapper}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 4 }}>
            <Text style={styles.dayHeaderTextRight}>Last 30 Days</Text>
          </View>
          {/* Day Headers */}
          <View style={[styles.dayLetters, { marginBottom: Spacing.sm }]}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <Text key={i} style={[styles.dayHeaderText, { width: squareWidth }]}>{d}</Text>
            ))}
          </View>
          
          {/* Grid */}
          <View style={styles.heatmapGrid}>
            {paddedDays.map((day: any, i: number) => {
              if (!day) {
                return <View key={`pad-${i}`} style={[styles.daySquare, { backgroundColor: 'transparent' }]} />;
              }
              return (
                <TouchableOpacity
                  key={i}
                  activeOpacity={0.7}
                  onPress={() => handleDayPress(day)}
                  style={[
                    styles.daySquare,
                    { backgroundColor: getRatingColor(day.rating) }
                  ]}
                />
              );
            })}
          </View>
          
          {/* Legend */}
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#2c2e33'}]} />
              <Text style={styles.legendText}>None</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#e53935'}]} />
              <Text style={styles.legendText}>Poor{"\n"}(1-3)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#fb8c00'}]} />
              <Text style={styles.legendText}>Fair{"\n"}(4-6)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#fdd835'}]} />
              <Text style={styles.legendText}>Good{"\n"}(7-8)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#7cb342'}]} />
              <Text style={styles.legendText}>Great{"\n"}(9)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, {backgroundColor: '#388e3c'}]} />
              <Text style={styles.legendText}>Elite{"\n"}(10)</Text>
            </View>
          </View>
        </View>
      </View>

      {/* BOTTOM CARDS */}
      <View style={styles.bottomCardsRow}>
        {/* This Month Card */}
        <View style={[styles.bottomCard, styles.monthCard]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconBoxMonth}>
              <MaterialIcons name="calendar-today" size={16} color="#b388ff" />
            </View>
            <Text style={styles.cardTitle}>This Month</Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Workouts</Text>
              <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{thisMonthWorkouts}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Avg. Rating</Text>
              <View style={styles.valueRow}>
                <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{thisMonthAvgRating.toFixed(1)}</Text>
                <Text style={[styles.statSub, {color: '#b388ff'}]}>/10</Text>
              </View>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Highest</Text>
              <View style={styles.valueRow}>
                <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{thisMonthHighestRating}</Text>
                <Text style={[styles.statSub, {color: '#b388ff'}]}>/10</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Insight Card */}
        <View style={[styles.bottomCard, styles.insightCard]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconBoxInsight}>
              <MaterialIcons name="lightbulb-outline" size={16} color="#84ffff" />
            </View>
            <Text style={styles.cardTitle}>Insight</Text>
          </View>
          <View style={styles.insightContentRow}>
            <Text style={styles.insightText}>
              Your workouts were strongest on{"\n"}
              <Text style={{color: '#84ffff'}}>Tuesdays and Fridays.</Text>
            </Text>
            <MaterialIcons name="chevron-right" size={24} color="#444" />
          </View>
        </View>
      </View>
      
      <Text style={styles.footerHint}>Tap any day to see details and notes</Text>

      {/* BOTTOM SHEET MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismissArea} onPress={() => setModalVisible(false)} />
          <View style={styles.bottomSheet}>
            {selectedDay && (
              <>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>
                    {new Date(selectedDay.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                  </Text>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <MaterialIcons name="close" size={24} color={'#8f9378'} />
                  </TouchableOpacity>
                </View>

                {selectedDay.rating > 0 ? (
                  <ScrollView style={styles.sheetContent}>
                    <View style={styles.ratingBadgeContainer}>
                      <View style={[styles.ratingBadge, { backgroundColor: getRatingColor(selectedDay.rating) }]}>
                        <Text style={styles.ratingBadgeText}>{selectedDay.rating}/10 - {getRatingLabel(selectedDay.rating)}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <MaterialIcons name="fitness-center" size={20} color={Colors.primary} />
                      <View style={styles.detailTextContainer}>
                        <Text style={styles.detailLabel}>Workout Name</Text>
                        <Text style={styles.detailValue}>{selectedDay.workoutName}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <MaterialIcons name="timer" size={20} color={Colors.primary} />
                      <View style={styles.detailTextContainer}>
                        <Text style={styles.detailLabel}>Duration</Text>
                        <Text style={styles.detailValue}>{Math.floor(selectedDay.durationSeconds / 60)} minutes</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <MaterialIcons name="accessibility-new" size={20} color={Colors.primary} />
                      <View style={styles.detailTextContainer}>
                        <Text style={styles.detailLabel}>Muscle Groups Trained</Text>
                        <Text style={styles.detailValue}>{selectedDay.muscleGroups || 'None Specified'}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <MaterialIcons name="notes" size={20} color={Colors.primary} />
                      <View style={styles.detailTextContainer}>
                        <Text style={styles.detailLabel}>Workout Notes</Text>
                        <Text style={styles.detailValue}>{selectedDay.notes || 'No notes available.'}</Text>
                      </View>
                    </View>
                  </ScrollView>
                ) : (
                  <View style={styles.noDataContainer}>
                    <MaterialIcons name="event-busy" size={48} color={'#8f9378'} />
                    <Text style={styles.noDataText}>No workout logged for this day.</Text>
                  </View>
                )}

                <Button title="Close" onPress={() => setModalVisible(false)} style={styles.closeBtn} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
    marginVertical: Spacing.md,
  },
  mainCard: {
    backgroundColor: '#17171a',
    borderRadius: Rounded.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
    width: '100%',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  headerLeftText: {
    flex: 1,
    marginRight: Spacing.xs,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: '#1c1f1c',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },
  subtitleRight: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    color: '#888',
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
    flexShrink: 1,
    maxWidth: '40%',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.primary,
  },
  scoreMax: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.primary,
    marginLeft: 2,
  },
  statsBanner: {
    flexDirection: 'row',
    backgroundColor: '#131416',
    borderRadius: Rounded.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
    marginBottom: Spacing.xl,
  },
  bannerHalf: {
    flex: 1,
  },
  bannerDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: Spacing.md,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  trendText: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  bestDayTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    color: '#fff',
  },
  bannerSub: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#888',
  },
  heatmapWrapper: {
    marginTop: Spacing.xs,
  },
  dayHeaders: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: Spacing.sm,
  },
  dayLetters: {
    flexDirection: 'row',
    gap: 4,
  },
  dayHeaderText: {
    fontFamily: 'Inter-Medium',
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  dayHeaderTextRight: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: '#888',
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  daySquare: {
    width: squareWidth,
    height: 14,
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
    paddingTop: Spacing.sm,
    flexWrap: 'wrap',
    gap: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  legendBox: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginTop: 2,
  },
  legendText: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    color: '#888',
    lineHeight: 14,
  },
  bottomCardsRow: {
    flexDirection: 'row',
    gap: Spacing.sm, // Reduced gap between cards
  },
  bottomCard: {
    flex: 1,
    backgroundColor: '#17171a',
    borderRadius: Rounded.xl,
    padding: Spacing.sm, // Reduced padding to allow more space
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  monthCard: {
    backgroundColor: '#1a1625',
    borderColor: 'rgba(179, 136, 255, 0.1)',
  },
  insightCard: {
    backgroundColor: '#141c1f',
    borderColor: 'rgba(132, 255, 255, 0.1)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardIconBoxMonth: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(179, 136, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardIconBoxInsight: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(132, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: '#fff',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    paddingHorizontal: 2,
  },
  statDivider: {
    width: 1,
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 4,
  },
  statLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    color: '#888',
    marginBottom: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  statSub: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 10,
  },
  insightContentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  insightText: {
    flex: 1,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#aaa',
    lineHeight: 16,
    paddingRight: Spacing.sm,
  },
  footerHint: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: '#555',
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalDismissArea: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Rounded.xl,
    borderTopRightRadius: Rounded.xl,
    padding: Spacing.lg,
    maxHeight: '70%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  sheetTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text,
  },
  sheetContent: {
    marginBottom: Spacing.md,
  },
  ratingBadgeContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  ratingBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Rounded.full,
  },
  ratingBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    color: '#fff',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: Spacing.md,
    borderRadius: Rounded.md,
  },
  detailTextContainer: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  detailLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: '#8f9378',
    marginBottom: 2,
  },
  detailValue: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.text,
  },
  noDataContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl * 2,
    gap: Spacing.md,
  },
  noDataText: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    color: Colors.textSecondary,
  },
  closeBtn: {
    marginTop: Spacing.sm,
  }
});
