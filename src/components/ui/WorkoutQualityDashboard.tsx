import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Modal } from 'react-native';
import { Colors, Rounded, Spacing, Overlay } from '../../constants/theme';
import { useStore } from '../../core/store';
import { StreakHero } from './StreakHero';
import type { WeekDay } from '../../core/streak';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Button } from '../../shared/Button';
import { toLocalDateStr, parseLocalDateStr } from '../../utils/dateUtils';

const monthNamesShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Window the summary figures are computed over. */
const RANGE_DAYS = 30;

/** Raw status keys are internal; the sheet shows these instead. */
const DAY_STATUS_LABEL: Record<WeekDay['status'], string> = {
  done: 'Completed',
  today: 'Scheduled for today',
  missed: 'Missed a scheduled session',
  rest: 'Rest day',
  upcoming: 'Scheduled, not yet due',
};

export const WorkoutQualityDashboard = () => {
  const getAdvancedCalendarData = useStore(s => s.getAdvancedCalendarData);
  // Subscribed to (not just read inside the query) so that editing the workout
  // schedule in Settings re-renders this component and invalidates the memo below.
  // These are inputs to getAdvancedCalendarData, so leaving them out of the
  // dependency list left the calendar showing the old rest/missed days until the
  // app was restarted.
  const scheduledWorkoutDays = useStore(s => s.user?.scheduledWorkoutDays);
  const userId = useStore(s => s.user?.id);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedDayInfo, setSelectedDayInfo] = useState<any>(null);

  // The window the summary figures are computed over. It was user-adjustable
  // while a 30-day grid was on screen; with the streak in its place there is
  // nothing for the range controls to move, so it is simply the last 30 days.
  const endDate = new Date();
  const start = new Date(endDate);
  start.setDate(start.getDate() - (RANGE_DAYS - 1));
  
  // Local calendar keys -- toISOString() would yield the UTC day and shift the
  // whole visible window (and "today") across the local-midnight boundary.
  const startStr = toLocalDateStr(start);
  const endStr = toLocalDateStr(endDate);
  
  // getAdvancedCalendarData issues three synchronous SQLite queries and rebuilds the
  // grid. Calling it straight from the render body re-ran all of that on every
  // unrelated re-render -- opening the range sheet, tapping a day, closing the modal.
  //
  // Memoise on the visible window, and invalidate on a token that only moves when
  // the database has actually changed. This used to be a counter bumped on every
  // focus, which re-ran both queries every time the tab was returned to -- and,
  // because the bump lands after the first render, twice on the way in.
  const getDataToken = useStore(s => s.getDataToken);
  const [dataToken, setDataToken] = useState(() => getDataToken());
  useFocusEffect(
    useCallback(() => {
      // Setting the same value is a no-op in React, so an unchanged database
      // costs one scalar read and no re-render.
      setDataToken(getDataToken());
    }, [getDataToken])
  );

  const data = useMemo(
    // The schedule is passed explicitly so it is a visible input to the memoised
    // call. Reading it inside the store action instead made it invisible to React
    // Compiler, which cached the previous result and left the calendar showing the
    // old rest/missed days until the app was restarted.
    () => getAdvancedCalendarData(startStr, endStr, scheduledWorkoutDays),
    // dataToken and userId are deliberate cache-busters rather than values the body
    // reads. The call hits SQLite, so finishing a workout must invalidate the memo
    // even though the date range is unchanged; dataToken moves on any write and
    // userId on profile switch. Dropping them restores the stale-calendar bug above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getAdvancedCalendarData, startStr, endStr, dataToken, scheduledWorkoutDays, userId]
  );

  const getStreakData = useStore(s => s.getStreakData);
  const streak = useMemo(
    () => getStreakData(scheduledWorkoutDays),
    // Same deliberate cache-busters as the stats memo above: the call reads
    // SQLite, so finishing a workout must invalidate it even though no argument
    // changed. dataToken moves on any write, userId on profile switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getStreakData, scheduledWorkoutDays, dataToken, userId]
  );

  if (!data) return null;

  const { calendarGrid } = data;



  /**
   * The week strip carries only status, so the detail sheet is filled from the
   * calendar rows that back the stats above. Without this the strip would open
   * an empty sheet for days that do have a session.
   */
  const handleWeekDayPress = (wd: WeekDay) => {
    // Session details come from the calendar rows that back the stats above, but
    // the *status* is the strip's. The calendar classifier has no notion of a
    // future scheduled day, so it reports a Wednesday you have yet to train as
    // "rest" -- which reads as though the plan gave you the day off.
    const fromGrid = calendarGrid.find((d: any) => d.date === wd.date);
    setSelectedDayInfo({
      ...(fromGrid ?? { workoutName: '', durationSeconds: 0 }),
      date: wd.date,
      status: wd.status,
      rating: fromGrid?.rating ?? wd.rating,
    });
    setModalVisible(true);
  };

  // Strongest weekdays, computed from the rated days actually inside the window.
  // (This was previously a hardcoded "Tuesdays and Fridays" string.)
  const weekdayNames = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const weekdayTotals = Array.from({ length: 7 }, () => ({ sum: 0, count: 0 }));
  calendarGrid.forEach((day: any) => {
    if (day.isMuted || !day.rating) return;
    const bucket = weekdayTotals[parseLocalDateStr(day.date).getDay()];
    bucket.sum += day.rating;
    bucket.count += 1;
  });
  const rankedWeekdays = weekdayTotals
    .map((b, i) => ({ name: weekdayNames[i], avg: b.count > 0 ? b.sum / b.count : 0 }))
    .filter(w => w.avg > 0)
    .sort((a, b) => b.avg - a.avg);
  const insightText =
    rankedWeekdays.length === 0
      ? null
      : rankedWeekdays.length === 1
        ? `${rankedWeekdays[0].name}.`
        : `${rankedWeekdays[0].name} and ${rankedWeekdays[1].name}.`;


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
            <Text style={styles.topMetricsRightLabel}>Avg. rating, last {RANGE_DAYS} days</Text>
          </View>
        </View>

        <View style={styles.topStatsBanner}>
          <View style={styles.topStatHalf}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <MaterialIcons name={data.improvement >= 0 ? "trending-up" : "trending-down"} size={18} color={data.improvement >= 0 ? Colors.primary : Colors.error} />
              <Text style={[styles.topStatValue, { color: data.improvement >= 0 ? Colors.primary : Colors.error }]}>
                {data.improvement >= 0 ? '+' : ''}{data.improvement.toFixed(0)}%
              </Text>
            </View>
            <Text style={styles.topStatLabel}>vs previous {RANGE_DAYS} days</Text>
          </View>
          
          <View style={styles.topStatDivider} />
          
          <View style={styles.topStatHalf}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <MaterialIcons name="local-fire-department" size={18} color={Colors.warning} />
              <Text style={[styles.topStatValue, { color: Colors.text }]}>Best Day</Text>
            </View>
            <Text style={styles.topStatLabel}>
              {data.bestDay ? `${monthNamesShort[parseLocalDateStr(data.bestDay.date).getMonth()]} ${parseLocalDateStr(data.bestDay.date).getDate()} • ${data.bestDay.rating}/10` : 'None yet'}
            </Text>
          </View>
        </View>

        {/* Streak, in place of the 30-day grid */}
        {streak ? (
          <StreakHero
            current={streak.current}
            longest={streak.longest}
            week={streak.week}
            message={streak.message}
            onDayPress={handleWeekDayPress}
          />
        ) : null}
      </View>

      {/* BOTTOM CARDS */}
      <View style={styles.bottomCardsRow}>
        {/* This Month Card */}
        <View style={[styles.bottomCard, styles.monthCard]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconBoxMonth}>
              <MaterialIcons name="calendar-today" size={16} color={Colors.accentViolet} />
            </View>
            <Text style={styles.cardTitle}>This Month</Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Workouts</Text>
              <Text style={[styles.statValue, {color: Colors.accentViolet}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthWorkouts}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Avg. Rating</Text>
              <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                <Text style={[styles.statValue, {color: Colors.accentViolet}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthAvgRating.toFixed(1)}</Text>
                <Text style={{fontFamily: 'Inter-Medium', fontSize: 12, color: Colors.accentViolet}}>/10</Text>
              </View>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Highest</Text>
              <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                <Text style={[styles.statValue, {color: Colors.accentViolet}]} numberOfLines={1} adjustsFontSizeToFit>{data.thisMonthHighestRating}</Text>
                <Text style={{fontFamily: 'Inter-Medium', fontSize: 12, color: Colors.accentViolet}}>/10</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Insight Card */}
        <View style={[styles.bottomCard, styles.insightCard]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconBoxInsight}>
              <MaterialIcons name="lightbulb-outline" size={16} color={Colors.info} />
            </View>
            <Text style={styles.cardTitle}>Insight</Text>
          </View>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12}}>
            <Text style={{fontFamily: 'Inter-Regular', fontSize: 13, color: Colors.textSecondary, lineHeight: 20}}>
              {insightText ? (
                <>
                  Your workouts were strongest on{"\n"}
                  <Text style={{color: Colors.info, fontFamily: 'Inter-Medium'}}>{insightText}</Text>
                </>
              ) : (
                'Rate a few workouts to unlock insights.'
              )}
            </Text>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outlineVariant} />
          </View>
        </View>
      </View>

      {/* Day Detail Modal (Simplified for scope) */}
      <Modal visible={modalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.dayModalContent}>
            {selectedDayInfo && (
              <>
                <Text style={styles.dayModalTitle}>{selectedDayInfo.date}</Text>
                <Text style={styles.dayModalText}>{DAY_STATUS_LABEL[selectedDayInfo.status as WeekDay['status']] ?? selectedDayInfo.status}</Text>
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
    backgroundColor: Colors.background,
    borderRadius: Rounded.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Overlay.scrim,
    justifyContent: 'flex-end',
  },
  dayModalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    minHeight: 250,
  },
  dayModalTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text,
    marginBottom: 10,
  },
  dayModalText: {
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    color: Colors.textSecondary,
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
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.surfaceContainerHighest,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topMetricsTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text,
  },
  topMetricsSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: Colors.textTertiary,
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
    color: Colors.textTertiary,
    marginTop: 2,
  },
  topStatsBanner: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.surfaceContainer,
  },
  topStatHalf: {
    flex: 1,
    justifyContent: 'center',
  },
  topStatDivider: {
    width: 1,
    backgroundColor: Colors.surfaceContainerHighest,
    marginHorizontal: 16,
  },
  topStatValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  topStatLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: Colors.textTertiary,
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
    borderColor: Colors.surfaceContainer,
  },
  monthCard: {
    backgroundColor: Overlay.violetSoft,
  },
  insightCard: {
    backgroundColor: Overlay.infoSoft,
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
    backgroundColor: Overlay.violetSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardIconBoxInsight: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Overlay.infoSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.text,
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
    backgroundColor: Colors.surfaceContainerHighest,
    marginHorizontal: 8,
  },
  statLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: Colors.textTertiary,
    marginBottom: 4,
  },
  statValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
  }
});
