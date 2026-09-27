import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { ConfirmSheet, EmptyState, RestProgressBar, Touchable } from '../shared';
import { StyleSheet, Text, View, ScrollView, TextInput, Modal, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { toDisplayWeight } from '../utils/unitConversion';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../shared/Button';
import { Input } from '../shared/Input';

export default function ActiveSession() {
  const router = useRouter();
  // Which exercise the user has asked to remove, pending confirmation.
  const [pendingRemoval, setPendingRemoval] = useState<{ exIdx: number; name: string } | null>(null);
  const activeSession = useStore(state => state.activeSession);
  const user = useStore(state => state.user);
  const weightUnit = user?.weightUnit || 'kgs';
  const elapsedSeconds = useStore(state => state.elapsedSeconds);
  const addExerciseToSession = useStore(state => state.addExerciseToSession);
  const removeExerciseFromSession = useStore(state => state.removeExerciseFromSession);
  const addSetToExercise = useStore(state => state.addSetToExercise);
  const removeSetFromExercise = useStore(state => state.removeSetFromExercise);
  const updateSet = useStore(state => state.updateSet);
  const cancelWorkout = useStore(state => state.cancelWorkout);
  const finishWorkout = useStore(state => state.finishWorkout);
  const getExercises = useStore(state => state.getExercises);
  const getLastPerformance = useStore(state => state.getLastPerformance);
  const restDuration = useStore(state => state.restTimerSeconds);

  // Selector Modal state
  const [exerciseSelectorVisible, setExerciseSelectorVisible] = useState(false);
  const [exercisesList, setExercisesList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Finish Confirmation Modal state
  const [finishModalVisible, setFinishModalVisible] = useState(false);
  const [intensity, setIntensity] = useState(5); // 1-10 scale
  const [notes, setNotes] = useState('');

  // Rest Timer state.
  // Driven by an absolute deadline (Date.now() + duration) rather than a per-tick
  // decrement: setInterval is throttled while the app is backgrounded, so a
  // counting-down timer silently overran its rest period. `restTotal` is captured
  // per rest so the progress bar stays correct after "+ 30s".
  const [restDeadline, setRestDeadline] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(restDuration);
  const [restTimeLeft, setRestTimeLeft] = useState(0);
  const [activeRestSet, setActiveRestSet] = useState<{exIdx: number, setIdx: number} | null>(null);
  const isResting = restDeadline !== null;

  const stopResting = useCallback(() => {
    setRestDeadline(null);
    setRestTimeLeft(0);
    setActiveRestSet(null);
  }, []);

  // useCallback keeps the Date.now() read out of the render path.
  const startResting = useCallback((exIdx: number, setIdx: number) => {
    setRestTotal(restDuration);
    setRestDeadline(Date.now() + restDuration * 1000);
    setRestTimeLeft(restDuration);
    setActiveRestSet({ exIdx, setIdx });
  }, [restDuration]);

  useEffect(() => {
    if (restDeadline === null) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((restDeadline - Date.now()) / 1000));
      setRestTimeLeft(remaining);
      if (remaining === 0) {
        setRestDeadline(null);
        setActiveRestSet(null);
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
          // A device without a haptic motor still ends the rest period.
        }
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [restDeadline]);

  // Set when the user finishes/cancels deliberately, so the guard below does not
  // race the navigation to /completion. Without it, clearing activeSession in
  // finishWorkout() re-ran this effect and bounced the user to Home instead.
  const isLeavingIntentionally = useRef(false);

  useEffect(() => {
    if (!activeSession && !isLeavingIntentionally.current) {
      router.replace('/(tabs)/home');
    }
  }, [activeSession, router]);

  const openExerciseSelector = useCallback(() => {
    setExercisesList(getExercises());
    setExerciseSelectorVisible(true);
  }, [getExercises]);

  // Real "last time you did this" summaries, keyed by exercise id.
  const lastPerformances = useMemo(() => {
    const map: Record<number, string> = {};
    activeSession?.exercises.forEach(ex => {
      const last = getLastPerformance(ex.exerciseId);
      if (!last) return;
      const displayWeight = toDisplayWeight(last.weight, weightUnit);
      map[ex.exerciseId] = `Last: ${displayWeight} ${weightUnit} x ${last.reps.join(', ')}`;
    });
    return map;
  }, [activeSession?.exercises, weightUnit, getLastPerformance]);

  const formatTimer = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    
    const mStr = mins < 10 ? `0${mins}` : `${mins}`;
    const sStr = secs < 10 ? `0${secs}` : `${secs}`;
    
    if (hrs > 0) {
      const hStr = hrs < 10 ? `0${hrs}` : `${hrs}`;
      return `${hStr}:${mStr}:${sStr}`;
    }
    return `${mStr}:${sStr}`;
  };

  const handleAddExercise = (exerciseId: number) => {
    addExerciseToSession(exerciseId);
    setExerciseSelectorVisible(false);
    setSearchQuery('');
  };

  const handleFinish = () => {
    isLeavingIntentionally.current = true;
    stopResting();
    finishWorkout(intensity, notes);
    setFinishModalVisible(false);
    router.replace('/completion');
  };

  const handleMinimize = () => {
    router.replace('/(tabs)/home');
  };

  const handleCancelWorkout = () => {
    isLeavingIntentionally.current = true;
    stopResting();
    cancelWorkout();
    setFinishModalVisible(false);
    router.replace('/(tabs)/home');
  };

  // Filter exercises
  const filteredExercises = exercisesList.filter(e => 
    e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header Bar */}
        <View style={styles.header}>
          <Touchable onPress={handleMinimize} style={styles.backArrowBtn}>
            <MaterialIcons name="arrow-back" size={24} color={Colors.text} />
          </Touchable>
          <View style={styles.timerContainer}>
            <Text style={styles.sessionName}>{activeSession?.name || 'Workout'}</Text>
            <Text style={styles.timer}>{formatTimer(elapsedSeconds)}</Text>
          </View>
          <Touchable 
            onPress={() => setFinishModalVisible(true)} 
            style={styles.finishPillBtn}
          >
            <Text style={styles.finishPillText}>Finish</Text>
          </Touchable>
        </View>

        {/* Exercises Scroll area */}
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          {/* A session with nothing in it rendered as a black void with a
              floating button, which gives a first-time user no idea what the
              screen is for. */}
          {activeSession && activeSession.exercises.length === 0 ? (
            <EmptyState
              icon="add-circle-outline"
              title="Nothing logged yet"
              body="Tap Add Exercise below and your sets, reps and weight will be tracked from here."
            />
          ) : null}

          {activeSession?.exercises.map((ex, exIdx) => (
            <GlassCard key={exIdx} style={styles.exerciseCard}>
              {/* Exercise Card Title Header */}
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseTitleCol}>
                  <Text style={styles.exerciseName}>{ex.name}</Text>
                  {lastPerformances[ex.exerciseId] && (
                    <View style={styles.historyRow}>
                      <MaterialIcons name="history" size={12} color={Colors.textTertiary} />
                      <Text style={styles.historyText}>{lastPerformances[ex.exerciseId]}</Text>
                    </View>
                  )}
                </View>
                
                {/* Exercise Actions */}
                <View style={styles.exerciseActions}>
                  <Touchable
                    haptic="heavy"
                    // Removing an exercise discards every set logged against it, so
                    // it confirms rather than firing on a single tap of a "..." icon.
                    onPress={() => setPendingRemoval({ exIdx, name: ex.name })}
                    style={styles.moreBtn}
                    accessibilityLabel={`Remove ${ex.name}`}
                  >
                    <MaterialIcons name="delete-outline" size={22} color={Colors.textTertiary} />
                  </Touchable>
                </View>
              </View>

              {/* Set Headers */}
              <View style={styles.setRowHeader}>
                <Text style={[styles.setHeaderText, { width: 40 }]}>Set</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>{weightUnit.toUpperCase()}</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>Reps</Text>
                <Text style={[styles.setHeaderText, { width: 50, textAlign: 'center' }]}>
                  <MaterialIcons name="check" size={14} color={Colors.textTertiary} />
                </Text>
              </View>

              {/* Sets List */}
              {ex.sets.map((set, setIdx) => (
                <View key={setIdx}>
                  <View style={[
                    styles.setRow,
                    set.isCompleted && styles.setRowCompleted
                  ]}>
                    {/* Index/Label */}
                    <Touchable 
                      haptic="selection"
                      onPress={() => updateSet(exIdx, setIdx, { isWarmup: !set.isWarmup })}
                      style={[styles.setIndexBtn, set.isWarmup && styles.setWarmupBadge]}
                    >
                      <Text style={[
                        styles.setIndexText, 
                        set.isWarmup ? styles.setWarmupText : (!set.isCompleted && activeRestSet?.setIdx !== setIdx ? styles.setIndexInactive : null)
                      ]}>
                        {set.isWarmup ? 'W' : setIdx + 1}
                      </Text>
                    </Touchable>

                    {/* Weight Input */}
                    <View style={styles.inputWrapper}>
                      <TextInput
                        style={styles.setInput}
                        value={set.weight.toString()}
                        onChangeText={(txt) => {
                          const val = parseFloat(txt) || 0;
                          updateSet(exIdx, setIdx, { weight: val });
                        }}
                        keyboardType="numeric"
                        placeholder="0"
                        keyboardAppearance="dark"
                      />
                    </View>

                    {/* Reps Input */}
                    <View style={styles.inputWrapper}>
                      <TextInput
                        style={styles.setInput}
                        value={set.reps.toString()}
                        onChangeText={(txt) => {
                          const val = parseInt(txt) || 0;
                          updateSet(exIdx, setIdx, { reps: val });
                        }}
                        keyboardType="numeric"
                        placeholder="0"
                        keyboardAppearance="dark"
                      />
                    </View>

                    {/* Check / Delete Controls */}
                    <View style={styles.setActionRow}>
                      <Touchable 
                        haptic="success"
                        onLongPress={() => removeSetFromExercise(exIdx, setIdx)}
                        onPress={() => {
                          const newCompletedStatus = !set.isCompleted;
                          updateSet(exIdx, setIdx, { isCompleted: newCompletedStatus });
                          if (newCompletedStatus) {
                            startResting(exIdx, setIdx);
                          } else if (activeRestSet?.exIdx === exIdx && activeRestSet?.setIdx === setIdx) {
                            stopResting();
                          }
                        }}
                        style={[
                          styles.checkSquare,
                          set.isCompleted && styles.checkSquareChecked
                        ]}
                      >
                        {set.isCompleted && <MaterialIcons name="done" size={16} color={Colors.textFixedDark} />}
                      </Touchable>
                    </View>
                  </View>

                  {/* Inline Rest Timer Bar */}
                  {isResting && activeRestSet?.exIdx === exIdx && activeRestSet?.setIdx === setIdx && (
                    <View style={styles.restTimerWrapper}>
                      <View style={styles.restTimerBox}>
                        <View style={styles.restTimerLeft}>
                          <Text style={styles.restTimerLabel}>RESTING</Text>
                          <Text style={styles.restTimerTime}>{formatTimer(restTimeLeft)}</Text>
                        </View>
                        <View style={styles.restTimerRight}>
                          <Touchable 
                            style={styles.restAddBtn}
                            onPress={() => {
                              setRestDeadline((prev: number | null) => (prev === null ? null : prev + 30000));
                              setRestTotal(prev => prev + 30);
                            }}
                          >
                            <Text style={styles.restAddBtnText}>+ 30s</Text>
                          </Touchable>
                          <Touchable 
                            style={styles.restSkipBtn}
                            onPress={stopResting}
                          >
                            <Text style={styles.restSkipBtnText}>Skip</Text>
                          </Touchable>
                        </View>
                      </View>
                      <RestProgressBar deadline={restDeadline} totalSeconds={restTotal} />
                    </View>
                  )}
                </View>
              ))}

              {/* Add Set button */}
              <Touchable 
                style={styles.addSetBtn}
                onPress={() => addSetToExercise(exIdx)}
              >
                <MaterialIcons name="add" size={16} color={Colors.textTertiary} />
                <Text style={styles.addSetText}>Add Set</Text>
              </Touchable>

            </GlassCard>
          ))}

        </ScrollView>

        {/* Floating Add Exercise Button */}
        <Touchable 
          style={styles.fabBtn} 
          onPress={openExerciseSelector}
        >
          <MaterialIcons name="add" size={20} color={Colors.background} />
          <Text style={styles.fabText}>Add Exercise</Text>
        </Touchable>



        {/* 1. EXERCISE SELECTION MODAL OVERLAY */}
        <Modal
          visible={exerciseSelectorVisible}
          animationType="slide"
          transparent={false}
          onRequestClose={() => setExerciseSelectorVisible(false)}
        >
          <SafeAreaView style={styles.modalSafeArea}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Exercise</Text>
              <Touchable onPress={() => setExerciseSelectorVisible(false)} style={styles.closeBtn}>
                <MaterialIcons name="close" size={24} color={Colors.text} />
              </Touchable>
            </View>

            <View style={styles.modalSearchContainer}>
              <Input
                placeholder="Search exercises..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                prefix="🔍"
              />
            </View>

            <FlatList
              data={filteredExercises}
              keyExtractor={item => item.id.toString()}
              contentContainerStyle={styles.modalList}
              renderItem={({ item }) => (
                <Touchable 
                  style={styles.exerciseSelectItem} 
                  onPress={() => handleAddExercise(item.id)}
                >
                  <View style={styles.iconBg}>
                    <MaterialIcons name={item.icon_name} size={20} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalExName}>{item.name}</Text>
                    <Text style={styles.modalExCat}>{item.category}</Text>
                    {(item.level || item.equipment) && (
                      <View style={styles.badgeContainer}>
                        {item.level && (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{item.level}</Text>
                          </View>
                        )}
                        {item.equipment && (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{item.equipment}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </Touchable>
              )}
            />
          </SafeAreaView>
        </Modal>

        {/* 2. FINISH WORKOUT INTENSITY MODAL */}
        <Modal
          visible={finishModalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setFinishModalVisible(false)}
        >
          <View style={styles.overlayBg}>
            <GlassCard style={styles.intensityCard}>
              <Text style={styles.intensityTitle}>Rate Workout Intensity</Text>
              <Text style={styles.intensitySubtitle}>How demanding was this session?</Text>
              
              <View style={styles.ratingRow}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
                  const isSelected = intensity >= lvl;
                  return (
                    <Touchable
                      key={lvl}
                      haptic="selection"
                      onPress={() => setIntensity(lvl)}
                      style={[
                        styles.ratingBar,
                        isSelected && styles.ratingBarSelected
                      ]}
                    />
                  );
                })}
              </View>
              
              <View style={styles.intensityLabelRow}>
                <Text style={styles.intensityLabelText}>Poor (1)</Text>
                <Text style={styles.intensityLabelText}>Elite (10)</Text>
              </View>

              <TextInput
                style={styles.notesInput}
                placeholder="Workout Notes (if available)"
                placeholderTextColor={Colors.textTertiary}
                value={notes}
                onChangeText={setNotes}
                multiline
                maxLength={200}
              />

              <View style={[styles.intensityActionRow, { flexDirection: 'column' }]}>
                <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                  <Button
                    title="Go Back"
                    variant="secondary"
                    onPress={() => setFinishModalVisible(false)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Done"
                    onPress={handleFinish}
                    hapticFeedback="success"
                    style={{ flex: 1 }}
                  />
                </View>
                <Touchable 
                  haptic="heavy"
                  onPress={handleCancelWorkout}
                  style={{
                    marginTop: Spacing.sm,
                    paddingVertical: Spacing.sm,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: Overlay.errorBorder,
                    backgroundColor: Overlay.errorSoft,
                    borderRadius: Rounded.sm,
                  }}
                >
                  <Text style={{ color: Colors.error, fontFamily: 'Inter-Medium', fontSize: 14 }}>
                    Cancel Workout
                  </Text>
                </Touchable>
              </View>
            </GlassCard>
          </View>
        </Modal>
      </KeyboardAvoidingView>

      <ConfirmSheet
        visible={pendingRemoval !== null}
        onDismiss={() => setPendingRemoval(null)}
        icon="delete-outline"
        title={`Remove ${pendingRemoval?.name ?? 'exercise'}?`}
        message="Every set logged against this exercise in this session will be discarded."
        actions={[
          {
            label: 'Remove',
            variant: 'danger',
            onPress: () => {
              if (pendingRemoval) removeExerciseFromSession(pendingRemoval.exIdx);
              setPendingRemoval(null);
            },
          },
          { label: 'Keep it', variant: 'secondary', onPress: () => setPendingRemoval(null) },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    backgroundColor: Colors.background,
  },
  backArrowBtn: {
    width: 40,
    alignItems: 'flex-start',
  },
  timerContainer: {
    alignItems: 'center',
    flex: 1,
  },
  sessionName: {
    ...Typography.headlineSm,
    color: Colors.text,
    fontWeight: '800',
  },
  timer: {
    ...Typography.labelSm,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  finishPillBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: Rounded.full,
    width: 80,
    alignItems: 'center',
  },
  finishPillText: {
    color: Colors.background,
    fontWeight: '700', fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 100,
    gap: Spacing.md,
  },
  exerciseCard: {
    padding: Spacing.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderColor: Overlay.hairline,
    borderWidth: 1,
    borderRadius: 16,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  exerciseTitleCol: {
    flex: 1,
    gap: 4,
  },
  exerciseName: {
    fontSize: 22,
    color: Colors.text,
    fontWeight: '800', fontFamily: 'Inter-Black',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyText: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: '500', fontFamily: 'Inter-Medium',
  },
  exerciseActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  moreBtn: {
    padding: 4,
  },
  setRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    marginBottom: Spacing.xs,
  },
  setHeaderText: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: '600', fontFamily: 'Inter-SemiBold',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    gap: Spacing.xs,
  },
  setRowCompleted: {
    opacity: 0.8,
  },
  setIndexBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setWarmupBadge: {
    backgroundColor: 'transparent',
  },
  setIndexText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '800', fontFamily: 'Inter-Black',
  },
  setIndexInactive: {
    color: Colors.outline,
  },
  setWarmupText: {
    color: Colors.primary,
  },
  inputWrapper: {
    flex: 1,
    height: 40,
  },
  setInput: {
    backgroundColor: Colors.surfaceDim,
    borderRadius: 6,
    flex: 1,
    color: Colors.text,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700', fontFamily: 'Inter-Bold',
  },
  setActionRow: {
    width: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSquare: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceDim,
  },
  checkSquareChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  restTimerWrapper: {
    marginVertical: Spacing.sm,
    backgroundColor: Colors.surfaceDim,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    overflow: 'hidden',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  restTimerBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  restTimerLeft: {
    gap: 0,
  },
  restTimerLabel: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '800', fontFamily: 'Inter-Black',
    letterSpacing: 1,
  },
  restTimerTime: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: '900', fontFamily: 'Inter-Black',
    marginTop: -4,
  },
  restTimerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  restAddBtn: {
    backgroundColor: Colors.surfaceContainerHigh,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Rounded.full,
  },
  restAddBtnText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600', fontFamily: 'Inter-SemiBold',
  },
  restSkipBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Rounded.full,
  },
  restSkipBtnText: {
    color: Colors.background,
    fontSize: 14,
    fontWeight: '700', fontFamily: 'Inter-Bold',
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderWidth: 1.5,
    borderColor: Colors.surfaceContainerHighest,
    borderStyle: 'dashed',
    borderRadius: 8,
    marginTop: Spacing.md,
    gap: 8,
  },
  addSetText: {
    fontSize: 14,
    color: Colors.textTertiary,
    fontWeight: '600', fontFamily: 'Inter-SemiBold',
  },
  fabBtn: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Rounded.full,
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  fabText: {
    color: Colors.background,
    fontSize: 14,
    fontWeight: '700', fontFamily: 'Inter-Bold',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    borderBottomColor: Overlay.fillStrong,
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  modalSearchContainer: {
    paddingHorizontal: Spacing.marginMobile,
    paddingVertical: Spacing.sm,
  },
  modalList: {
    paddingHorizontal: Spacing.marginMobile,
    paddingBottom: 24,
  },
  exerciseSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomColor: Overlay.fill,
    borderBottomWidth: 1,
  },
  modalExName: {
    ...Typography.labelMd,
    color: Colors.text,
    fontWeight: '600',
  },
  modalExCat: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
  },
  iconBg: {
    width: 36,
    height: 36,
    borderRadius: Rounded.full,
    backgroundColor: Colors.surfaceDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: Overlay.fill,
    borderWidth: 1,
  },
  badgeContainer: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: Overlay.fill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Overlay.fillStrong,
  },
  badgeText: {
    color: Colors.textSecondary,
    fontSize: 9,
    fontWeight: '500', fontFamily: 'Inter-Medium',
    textTransform: 'uppercase',
  },
  overlayBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Overlay.scrim,
    justifyContent: 'center',
    paddingHorizontal: Spacing.marginMobile,
  },
  intensityCard: {
    gap: Spacing.md,
    alignItems: 'center',
  },
  intensityTitle: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  intensitySubtitle: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    width: '100%',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  ratingBar: {
    height: 10,
    flex: 1,
    maxWidth: 48,
    borderRadius: Rounded.full,
    backgroundColor: Colors.surfaceContainerHighest,
  },
  ratingBarSelected: {
    backgroundColor: Colors.primary,
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 5,
      },
    }),
  },
  intensityLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.xs,
  },
  intensityLabelText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  notesInput: {
    backgroundColor: Overlay.fill,
    borderRadius: 8,
    padding: Spacing.sm,
    color: Colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Overlay.fillStrong,
  },
  intensityActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    marginTop: Spacing.xs,
  },
});
