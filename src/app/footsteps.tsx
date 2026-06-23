import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../core/store';

const { width } = Dimensions.get('window');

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

export default function FootstepsScreen() {
  const router = useRouter();
  const getDailyStepMetrics = useStore(state => state.getDailyStepMetrics);
  const stepMetrics = getDailyStepMetrics();
  
  const progressPercent = Math.min(100, (stepMetrics.steps / stepMetrics.daily_step_goal) * 100);
  const progressPercentDisplay = Math.floor(progressPercent);
  const stepsRemaining = Math.max(0, stepMetrics.daily_step_goal - stepMetrics.steps);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>FitConnect</Text>
        <View style={styles.headerRight}>
          <MaterialIcons name="notifications-none" size={24} color="#fff" />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Large Progress Ring */}
        <View style={styles.heroContainer}>
          <ProgressRing 
            size={240} 
            strokeWidth={16} 
            progress={progressPercent} 
            color="#eaff00" 
            backgroundColor="#1a1a1a"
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
            colors={['rgba(234, 255, 0, 0.05)', 'rgba(234, 255, 0, 0.15)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.streakCard}
          >
            <View style={styles.streakHeader}>
              <MaterialIcons name="local-fire-department" size={20} color="#ff6b00" />
              <Text style={styles.streakTitle}>12 Day Streak</Text>
              <MaterialIcons name="trending-up" size={40} color="rgba(255,255,255,0.05)" style={styles.streakBgIcon} />
            </View>
            <Text style={styles.streakText}>
              You're only <Text style={styles.streakHighlight}>{stepsRemaining.toLocaleString()}</Text> steps away from goal.
            </Text>
          </LinearGradient>
        </View>

        {/* 4-Grid Metrics */}
        <View style={styles.metricsGrid}>
          {/* Steps */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="directions-walk" size={20} color="#eaff00" />
              <Text style={styles.metricLabel}>STEPS</Text>
            </View>
            <Text style={styles.metricValue}>{stepMetrics.steps.toLocaleString()}</Text>
            <Text style={styles.metricSubtext}>Daily Total</Text>
          </View>
          
          {/* Distance */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="map" size={20} color="#eaff00" />
              <Text style={styles.metricLabel}>DISTANCE</Text>
            </View>
            <Text style={styles.metricValue}>{(stepMetrics.distance / 1000).toFixed(1)} <Text style={{fontSize: 16}}>km</Text></Text>
            <Text style={styles.metricSubtext}>Calculated via stride</Text>
          </View>

          {/* Calories */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="local-fire-department" size={20} color="#eaff00" />
              <Text style={styles.metricLabel}>CALORIES</Text>
            </View>
            <Text style={styles.metricValue}>{Math.floor(stepMetrics.calories).toLocaleString()} <Text style={{fontSize: 16}}>kcal</Text></Text>
            <Text style={styles.metricSubtext}>Burned while active</Text>
          </View>

          {/* Active Min */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialIcons name="timer" size={20} color="#eaff00" />
              <Text style={styles.metricLabel}>ACTIVE MIN</Text>
            </View>
            <Text style={styles.metricValue}>{stepMetrics.active_minutes} <Text style={{fontSize: 16}}>m</Text></Text>
            <Text style={styles.metricSubtext}>In motion today</Text>
          </View>
        </View>

        {/* Today's Activity */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Activity</Text>
          <Text style={styles.liveUpdate}>Live Update</Text>
        </View>
        <View style={styles.activityCard}>
          <View style={styles.chartContainer}>
            {/* Mock Chart Bars */}
            {[2, 3, 2, 4, 6, 12, 10, 6, 5, 3, 2, 1].map((val, i) => {
              const currentHour = new Date().getHours();
              const currentBarIndex = Math.floor(currentHour / 2); // 12 bars for 24 hours
              const isPeak = i === Math.min(11, currentBarIndex);
              const height = val * 10;
              return (
                <View key={i} style={styles.barWrapper}>
                  {isPeak && (
                    <LinearGradient
                      colors={['rgba(234, 255, 0, 0.4)', 'transparent']}
                      style={[StyleSheet.absoluteFill, { bottom: 0, height: height + 20, width: 24, borderRadius: 12, marginLeft: -6 }]}
                    />
                  )}
                  <View style={[styles.bar, { height, backgroundColor: isPeak ? '#eaff00' : '#222' }]} />
                </View>
              );
            })}
          </View>
          <View style={styles.chartLabels}>
            <Text style={styles.chartLabelText}>8 AM</Text>
            <Text style={styles.chartLabelText}>1 PM</Text>
            <Text style={styles.chartLabelText}>6 PM</Text>
            <Text style={styles.chartLabelText}>11 PM</Text>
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
            return (
              <View key={i} style={styles.weeklyDayItem}>
                {isToday && (
                  <MaterialIcons name="star" size={14} color="#eaff00" style={styles.weeklyStar} />
                )}
                <View style={[styles.dayCircle, isToday && styles.dayCircleActive]}>
                  <Text style={[styles.dayText, isToday && styles.dayTextActive]}>{day}</Text>
                </View>
                <View style={styles.dayLineContainer}>
                  {isToday ? (
                    <LinearGradient colors={['#eaff00', 'transparent']} style={styles.dayLineActive} />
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
          <View style={styles.achievementCard}>
            <View style={[styles.achievementIconBg, { backgroundColor: '#8892b0' }]}>
              <MaterialIcons name="military-tech" size={32} color="#eaff00" />
            </View>
            <Text style={styles.achievementTitle}>First 5K</Text>
            <Text style={styles.achievementDate}>UNLOCKED JAN 12</Text>
          </View>

          <View style={styles.achievementCard}>
            <View style={[styles.achievementIconBg, { backgroundColor: '#f59e0b' }]}>
              <MaterialIcons name="emoji-events" size={32} color="#fff" />
            </View>
            <Text style={styles.achievementTitle}>10K Champ</Text>
            <Text style={styles.achievementDate}>UNLOCKED FEB 02</Text>
          </View>

          <View style={[styles.achievementCard, { opacity: 0.5 }]}>
            <View style={[styles.achievementIconBg, { backgroundColor: '#3b82f6' }]} />
            <Text style={styles.achievementTitle}>Half Marathon</Text>
            <Text style={styles.achievementDate}>LOCKED</Text>
          </View>
        </ScrollView>

        {/* Widget Preview */}
        <Text style={[styles.sectionTitle, { marginTop: 30, marginBottom: 15 }]}>Widget Preview</Text>
        <View style={styles.widgetPreviewWrapper}>
          <View style={styles.widgetBox}>
            <ProgressRing size={90} strokeWidth={8} progress={progressPercent} color="#eaff00" backgroundColor="#222">
              <MaterialIcons name="directions-walk" size={24} color="#eaff00" />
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
    backgroundColor: '#000000',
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
    color: '#fff',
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
    color: '#fff',
    fontFamily: 'Inter-Black',
    fontSize: 36,
    letterSpacing: -1,
  },
  heroLabel: {
    color: '#a0a0a0',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    letterSpacing: 2,
    marginTop: -2,
    marginBottom: 8,
  },
  heroBadge: {
    backgroundColor: 'rgba(234, 255, 0, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(234, 255, 0, 0.3)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  heroBadgeText: {
    color: '#eaff00',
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
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  streakTitle: {
    color: '#fff',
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
    color: '#a0a0a0',
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  streakHighlight: {
    color: '#eaff00',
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
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricLabel: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 1,
    marginLeft: 6,
  },
  metricValue: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 24,
    marginBottom: 4,
  },
  metricSubtext: {
    color: '#888',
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
    color: '#fff',
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  liveUpdate: {
    color: '#eaff00',
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  activityCard: {
    backgroundColor: '#111',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#222',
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
    color: '#888',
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
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    zIndex: 2,
  },
  dayCircleActive: {
    borderColor: '#eaff00',
    borderWidth: 1.5,
  },
  dayText: {
    color: '#888',
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  dayTextActive: {
    color: '#fff',
  },
  dayLineContainer: {
    height: 30,
    width: 20,
    alignItems: 'center',
  },
  dayLine: {
    width: 4,
    height: 20,
    backgroundColor: '#222',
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
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#222',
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
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  achievementDate: {
    color: '#888',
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
    backgroundColor: '#111',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#222',
  },
  widgetValue: {
    color: '#fff',
    fontFamily: 'Inter-Black',
    fontSize: 22,
    marginTop: 8,
  },
  widgetLabel: {
    color: '#888',
    fontFamily: 'Inter-Medium',
    fontSize: 10,
    letterSpacing: 1,
  }
});
