import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Dimensions, Animated, ScrollView } from 'react-native';
import { Colors, Rounded, Typography, Spacing } from '../../constants/theme';
import { useStore } from '../../core/store';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Button } from '../../shared/Button';

const monthNamesShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Helper to determine the color based on 1-10 rating
const getRatingColor = (rating: number) => {
  if (rating === 0) return '#2c2e33'; 
  if (rating <= 3) return '#e53935'; // Poor (Red)
  if (rating <= 6) return '#fb8c00'; // Fair (Orange)
  if (rating <= 8) return '#fdd835'; // Good (Yellow)
  if (rating <= 9) return '#7cb342'; // Great (Light Green)
  return '#388e3c'; // Elite (Dark Green)
};

const DayCell = ({ day, onPress }: { day: any, onPress: (day: any) => void }) => {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.timing(scale, { toValue: 0.95, duration: 150, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.timing(scale, { toValue: 1.0, duration: 150, useNativeDriver: true }).start();
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress(day);
  };

  const dayDate = new Date(day.date + 'T12:00:00');
  const dayNum = dayDate.getDate();
  const monthStr = monthNamesShort[dayDate.getMonth()];

  let borderStyle = {};
  let textStyle = {};
  let subTextStyle = {};
  let bgStyle = { backgroundColor: '#1e1f24' }; // Default dark

  if (day.isMuted) {
    textStyle = { color: '#444' };
    subTextStyle = { color: '#333' };
    bgStyle = { backgroundColor: '#18191c' };
  } else {
    if (day.status === 'completed' || day.status === 'makeup') {
      const color = getRatingColor(day.rating);
      borderStyle = { 
        borderColor: color, 
        borderWidth: 1,
        shadowColor: color,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
        elevation: 4
      };
      bgStyle = { backgroundColor: color + '15' }; // 15 hex = ~8% opacity
      textStyle = { color: '#fff' };
      subTextStyle = { color: color };
    } else if (day.status === 'missed') {
      borderStyle = { 
        borderColor: '#fb8c00', 
        borderWidth: 1,
        shadowColor: '#fb8c00',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 3
      };
      bgStyle = { backgroundColor: '#fb8c0010' };
      textStyle = { color: '#fff' };
      subTextStyle = { color: '#fb8c00' };
    } else {
      // Rest or default
      borderStyle = { borderColor: '#333', borderWidth: 1 };
      textStyle = { color: '#ccc' };
      subTextStyle = { color: '#666' };
    }

    if (day.isToday) {
      // Override for today
      borderStyle = { 
        borderColor: Colors.primary, 
        borderWidth: 1.5,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 10,
        elevation: 5
      };
      textStyle = { color: Colors.primary, fontFamily: 'Inter-Bold' };
      subTextStyle = { color: Colors.primary };
    }
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        activeOpacity={1}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        style={[styles.daySquare, bgStyle, borderStyle]}
      >
        <View style={styles.daySquareInner}>
          <View style={styles.dateBlock}>
            <Text 
              style={[styles.daySquareText, textStyle]} 
              adjustsFontSizeToFit 
              numberOfLines={1}
            >
              {dayNum}
            </Text>
          </View>
          <View style={styles.monthBlock}>
            <Text 
              style={[styles.daySquareSub, subTextStyle]} 
              adjustsFontSizeToFit 
              numberOfLines={1}
            >
              {monthStr}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const WorkoutQualityDashboard = () => {
  const getAdvancedCalendarData = useStore(s => s.getAdvancedCalendarData);
  
  // State for Date Range
  const [rangeType, setRangeType] = useState('Last 30 Days');
  const [daysCount, setDaysCount] = useState(30);
  
  const [endDate, setEndDate] = useState(new Date());
  
  const [data, setData] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [rangeSelectorVisible, setRangeSelectorVisible] = useState(false);
  const [selectedDayInfo, setSelectedDayInfo] = useState<any>(null);

  useEffect(() => {
    // Calculate start date based on end date and daysCount
    const start = new Date(endDate);
    start.setDate(start.getDate() - (daysCount - 1));
    
    const startStr = start.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];
    
    setData(getAdvancedCalendarData(startStr, endStr));
  }, [endDate, daysCount, getAdvancedCalendarData]);

  if (!data) return null;

  const { calendarGrid } = data;

  const shiftRange = (direction: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const newEnd = new Date(endDate);
    newEnd.setDate(newEnd.getDate() + (direction * daysCount));
    
    // Prevent going into the future
    const today = new Date();
    if (newEnd > today) {
      setEndDate(today);
    } else {
      setEndDate(newEnd);
    }
  };

  const jumpToToday = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEndDate(new Date());
  };

  const handleSelectRange = (type: string, count: number) => {
    Haptics.selectionAsync();
    setRangeType(type);
    setDaysCount(count);
    setEndDate(new Date());
    setRangeSelectorVisible(false);
  };

  const handleDayPress = (day: any) => {
    setSelectedDayInfo(day);
    setModalVisible(true);
  };

  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (daysCount - 1));
  
  const dateRangeStr = `${monthNamesShort[startDate.getMonth()]} ${startDate.getDate()} – ${monthNamesShort[endDate.getMonth()]} ${endDate.getDate()}, ${endDate.getFullYear()}`;

  return (
    <View style={styles.container}>
      {/* MAIN CALENDAR CARD */}
      <View style={styles.mainCard}>
        
        {/* TOP METRICS BANNER */}
        <View style={styles.topMetricsHeader}>
          <View style={styles.topMetricsLeft}>
            <View style={styles.topMetricsIcon}>
              <MaterialIcons name="fitness-center" size={20} color={Colors.primary} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.topMetricsTitle} numberOfLines={1} adjustsFontSizeToFit>Workout Quality</Text>
              <Text style={styles.topMetricsSubtitle} numberOfLines={1} adjustsFontSizeToFit>Based on your daily workout rating</Text>
            </View>
          </View>
          <View style={styles.topMetricsRight}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
              <Text style={styles.topMetricsScore}>{data.avgRating.toFixed(1)}</Text>
              <Text style={styles.topMetricsScoreBase}>/10</Text>
            </View>
            <Text style={styles.topMetricsRightLabel}>Avg. Rating ({rangeType})</Text>
          </View>
        </View>

        <View style={styles.topStatsBanner}>
          <View style={styles.topStatHalf}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <MaterialIcons name={data.improvement >= 0 ? "trending-up" : "trending-down"} size={18} color={data.improvement >= 0 ? Colors.primary : '#ff4d4f'} />
              <Text style={[styles.topStatValue, { color: data.improvement >= 0 ? Colors.primary : '#ff4d4f' }]}>
                {data.improvement >= 0 ? '+' : ''}{data.improvement.toFixed(0)}%
              </Text>
            </View>
            <Text style={styles.topStatLabel}>vs previous {daysCount} days</Text>
          </View>
          
          <View style={styles.topStatDivider} />
          
          <View style={styles.topStatHalf}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <MaterialIcons name="local-fire-department" size={18} color="#fb8c00" />
              <Text style={[styles.topStatValue, { color: '#fff' }]}>Best Day</Text>
            </View>
            <Text style={styles.topStatLabel}>
              {data.bestDay ? `${monthNamesShort[new Date(data.bestDay.date).getMonth()]} ${new Date(data.bestDay.date).getDate()} • ${data.bestDay.rating}/10` : 'None yet'}
            </Text>
          </View>
        </View>

        {/* Header Navigation */}
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.navButton} onPress={() => shiftRange(-1)}>
            <MaterialIcons name="chevron-left" size={24} color="#888" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.titleWrapper} onPress={() => setRangeSelectorVisible(true)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={styles.title}>{rangeType}</Text>
              <MaterialIcons name="keyboard-arrow-down" size={20} color="#888" style={{marginLeft: 4}} />
            </View>
            <Text style={styles.subtitle}>{dateRangeStr}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.navButton} onPress={() => shiftRange(1)}>
            <MaterialIcons name="chevron-right" size={24} color="#888" />
          </TouchableOpacity>
        </View>

        {/* Day Headers */}
        <View style={styles.dayLetters}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => (
            <View key={i} style={{ width: `${100/7}%`, alignItems: 'center' }}>
              <Text style={styles.dayHeaderText}>{d}</Text>
            </View>
          ))}
        </View>
        
        {/* Grid */}
        <View style={styles.heatmapGrid}>
          {calendarGrid.map((day: any, i: number) => (
            <View key={i} style={{ width: `${100/7}%`, padding: 3 }}>
              <DayCell day={day} onPress={handleDayPress} />
            </View>
          ))}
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
              <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthWorkouts}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Avg. Rating</Text>
              <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthAvgRating.toFixed(1)}</Text>
                <Text style={{fontFamily: 'Inter-Medium', fontSize: 12, color: '#b388ff'}}>/10</Text>
              </View>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Highest</Text>
              <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                <Text style={[styles.statValue, {color: '#b388ff'}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthHighestRating}</Text>
                <Text style={{fontFamily: 'Inter-Medium', fontSize: 12, color: '#b388ff'}}>/10</Text>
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
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12}}>
            <Text style={{fontFamily: 'Inter-Regular', fontSize: 13, color: '#aaa', lineHeight: 20}}>
              Your workouts were strongest on{"\n"}
              <Text style={{color: '#84ffff', fontFamily: 'Inter-Medium'}}>Tuesdays and Fridays.</Text>
            </Text>
            <MaterialIcons name="chevron-right" size={24} color="#444" />
          </View>
        </View>
      </View>

      {/* Range Selector Modal */}
      <Modal visible={rangeSelectorVisible} transparent={true} animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setRangeSelectorVisible(false)}>
          <View style={styles.rangeModalContent}>
            <Text style={styles.rangeModalTitle}>Select Range</Text>
            {[
              { label: 'Last 7 Days', count: 7 },
              { label: 'Last 14 Days', count: 14 },
              { label: 'Last 30 Days', count: 30 },
              { label: 'Last 90 Days', count: 90 },
            ].map(r => (
              <TouchableOpacity key={r.label} style={styles.rangeOption} onPress={() => handleSelectRange(r.label, r.count)}>
                <Text style={[styles.rangeOptionText, rangeType === r.label && { color: Colors.primary, fontFamily: 'Inter-Bold' }]}>
                  {r.label}
                </Text>
                {rangeType === r.label && <MaterialIcons name="check" size={20} color={Colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Day Detail Modal (Simplified for scope) */}
      <Modal visible={modalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.dayModalContent}>
            {selectedDayInfo && (
              <>
                <Text style={styles.dayModalTitle}>{selectedDayInfo.date}</Text>
                <Text style={styles.dayModalText}>Status: {selectedDayInfo.status}</Text>
                {selectedDayInfo.workoutName ? (
                  <Text style={styles.dayModalText}>Workout: {selectedDayInfo.workoutName} ({selectedDayInfo.rating}/10)</Text>
                ) : (
                  <Text style={styles.dayModalText}>No workout recorded.</Text>
                )}
                <Button title="Close" onPress={() => setModalVisible(false)} style={{marginTop: 20}} />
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
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
  },
  mainCard: {
    backgroundColor: '#0f1013', // Deep premium dark background
    borderRadius: Rounded.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: '#222',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  navButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1a1b20',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  titleWrapper: {
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: '#fff',
  },
  subtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  dayLetters: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  dayHeaderText: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daySquare: {
    width: '100%',
    aspectRatio: 1, // Perfectly square
    borderRadius: 8,
  },
  daySquareInner: {
    width: '100%',
    height: '100%',
    padding: 4, // Explicit padding guarantees text never touches the border
    alignItems: 'center',
  },
  dateBlock: {
    height: '60%',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthBlock: {
    height: '40%',
    width: '100%',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  daySquareText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 22,
    textAlign: 'center',
    includeFontPadding: false,
  },
  daySquareSub: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    textAlign: 'center',
    includeFontPadding: false,
  },
  bottomSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  bottomLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  calendarIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#888',
  },
  bottomValue: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: '#fff',
    marginTop: 2,
  },
  todayButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#222',
    borderWidth: 1,
    borderColor: '#333',
  },
  todayButtonText: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  rangeModalContent: {
    backgroundColor: '#1a1b20',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
  },
  rangeModalTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: '#fff',
    marginBottom: 16,
  },
  rangeOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  rangeOptionText: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    color: '#ccc',
  },
  dayModalContent: {
    backgroundColor: '#1a1b20',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    minHeight: 250,
  },
  dayModalTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: '#fff',
    marginBottom: 10,
  },
  dayModalText: {
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    color: '#ccc',
    marginBottom: 6,
  },
  topMetricsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  topMetricsLeft: {
    flexDirection: 'row',
    gap: 12,
    flexShrink: 1, // Allow text to shrink if screen is narrow
  },
  topMetricsIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1a1b20',
    borderWidth: 1,
    borderColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topMetricsTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: '#fff',
  },
  topMetricsSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  topMetricsRight: {
    alignItems: 'flex-end',
  },
  topMetricsScore: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.primary,
    lineHeight: 32,
  },
  topMetricsScoreBase: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    color: Colors.primary,
    marginBottom: 4,
    marginLeft: 2,
  },
  topMetricsRightLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },
  topStatsBanner: {
    flexDirection: 'row',
    backgroundColor: '#16171b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#222',
  },
  topStatHalf: {
    flex: 1,
    justifyContent: 'center',
  },
  topStatDivider: {
    width: 1,
    backgroundColor: '#333',
    marginHorizontal: 16,
  },
  topStatValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  topStatLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  bottomCardsRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 12,
  },
  bottomCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222',
  },
  monthCard: {
    backgroundColor: '#1a1829', // Slight purple tint
  },
  insightCard: {
    backgroundColor: '#131e24', // Slight cyan tint
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardIconBoxMonth: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#b388ff20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardIconBoxInsight: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#84ffff20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: '#fff',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  statCol: {
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#333',
    marginHorizontal: 8,
  },
  statLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#888',
    marginBottom: 4,
  },
  statValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
  }
});
