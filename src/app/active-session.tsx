import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  TextInput,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../shared/Button';
import { Input } from '../shared/Input';

export default function ActiveSession() {
  const router = useRouter();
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

  // Selector Modal state
  const [exerciseSelectorVisible, setExerciseSelectorVisible] = useState(false);
  const [exercisesList, setExercisesList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Finish Confirmation Modal state
  const [finishModalVisible, setFinishModalVisible] = useState(false);
  const [intensity, setIntensity] = useState(5); // 1-10 scale
  const [notes, setNotes] = useState('');

  // Rest Timer state
  const [restTimeLeft, setRestTimeLeft] = useState(0);
  const [isResting, setIsResting] = useState(false);
  const [activeRestSet, setActiveRestSet] = useState<{exIdx: number, setIdx: number} | null>(null);
  const REST_DURATION = 60;

  useEffect(() => {
    let interval: any;
    if (isResting && restTimeLeft > 0) {
      interval = setInterval(() => {
        setRestTimeLeft(prev => {
          if (prev <= 1) {
            setIsResting(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (restTimeLeft <= 0) {
      setIsResting(false);
    }
    return () => clearInterval(interval);
  }, [isResting, restTimeLeft]);

  useEffect(() => {
    if (!activeSession) {
      router.replace('/(tabs)/home');
      return;
    }
    // Fetch exercise list for selection
    const list = getExercises();
    setExercisesList(list);
  }, [activeSession]);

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
    setIsResting(false);
    setActiveRestSet(null);
    finishWorkout(intensity, notes);
    setFinishModalVisible(false);
    router.replace('/completion');
  };

  const handleMinimize = () => {
    router.replace('/(tabs)/home');
  };

  const handleCancelWorkout = () => {
    setIsResting(false);
    setActiveRestSet(null);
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
          <TouchableOpacity onPress={handleMinimize} style={styles.backArrowBtn}>
            <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.timerContainer}>
            <Text style={styles.sessionName}>{activeSession?.name || 'Workout'}</Text>
            <Text style={styles.timer}>{formatTimer(elapsedSeconds)}</Text>
          </View>
          <TouchableOpacity 
            onPress={() => setFinishModalVisible(true)} 
            style={styles.finishPillBtn}
          >
            <Text style={styles.finishPillText}>Finish</Text>
          </TouchableOpacity>
        </View>

        {/* Exercises Scroll area */}
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          {activeSession?.exercises.map((ex, exIdx) => (
            <GlassCard key={exIdx} style={styles.exerciseCard}>
              {/* Exercise Card Title Header */}
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseTitleCol}>
                  <Text style={styles.exerciseName}>{ex.name}</Text>
                  <View style={styles.historyRow}>
                    <MaterialIcons name="history" size={12} color="#888" />
                    <Text style={styles.historyText}>Last: 140 lbs x 10, 10, 8</Text>
                  </View>
                </View>
                
                {/* Exercise Actions */}
                <View style={styles.exerciseActions}>
                  <TouchableOpacity 
                    onPress={() => removeExerciseFromSession(exIdx)}
                    style={styles.moreBtn}
                  >
                    <MaterialIcons name="more-horiz" size={24} color="#888" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Set Headers */}
              <View style={styles.setRowHeader}>
                <Text style={[styles.setHeaderText, { width: 40 }]}>Set</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>LBS</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>Reps</Text>
                <Text style={[styles.setHeaderText, { width: 50, textAlign: 'center' }]}>
                  <MaterialIcons name="check" size={14} color="#888" />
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
                    <TouchableOpacity 
                      onPress={() => updateSet(exIdx, setIdx, { isWarmup: !set.isWarmup })}
                      style={[styles.setIndexBtn, set.isWarmup && styles.setWarmupBadge]}
                    >
                      <Text style={[
                        styles.setIndexText, 
                        set.isWarmup ? styles.setWarmupText : (!set.isCompleted && activeRestSet?.setIdx !== setIdx ? styles.setIndexInactive : null)
                      ]}>
                        {set.isWarmup ? 'W' : setIdx + 1}
                      </Text>
                    </TouchableOpacity>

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
                      <TouchableOpacity 
                        onLongPress={() => removeSetFromExercise(exIdx, setIdx)}
                        onPress={() => {
                          const newCompletedStatus = !set.isCompleted;
                          updateSet(exIdx, setIdx, { isCompleted: newCompletedStatus });
                          if (newCompletedStatus) {
                            setRestTimeLeft(REST_DURATION);
                            setIsResting(true);
                            setActiveRestSet({ exIdx, setIdx });
                          } else {
                            if (activeRestSet?.exIdx === exIdx && activeRestSet?.setIdx === setIdx) {
                              setIsResting(false);
                              setRestTimeLeft(0);
                              setActiveRestSet(null);
                            }
                          }
                        }}
                        style={[
                          styles.checkSquare,
                          set.isCompleted && styles.checkSquareChecked
                        ]}
                        activeOpacity={0.7}
                      >
                        {set.isCompleted && <MaterialIcons name="done" size={16} color="#ffffff" />}
                      </TouchableOpacity>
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
                          <TouchableOpacity 
                            style={styles.restAddBtn}
                            onPress={() => setRestTimeLeft(prev => prev + 30)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.restAddBtnText}>+ 30s</Text>
                          </TouchableOpacity>
                          <TouchableOpacity 
                            style={styles.restSkipBtn}
                            onPress={() => {
                              setIsResting(false);
                              setRestTimeLeft(0);
                              setActiveRestSet(null);
                            }}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.restSkipBtnText}>Skip</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.restProgressTrack}>
                        <View 
                          style={[
                            styles.restBarProgress, 
                            { width: `${(restTimeLeft / REST_DURATION) * 100}%` }
                          ]} 
                        />
                      </View>
                    </View>
                  )}
                </View>
              ))}

              {/* Add Set button */}
              <TouchableOpacity 
                style={styles.addSetBtn}
                onPress={() => addSetToExercise(exIdx)}
                activeOpacity={0.7}
              >
                <MaterialIcons name="add" size={16} color="#888" />
                <Text style={styles.addSetText}>Add Set</Text>
              </TouchableOpacity>

            </GlassCard>
          ))}

        </ScrollView>

        {/* Floating Add Exercise Button */}
        <TouchableOpacity 
          style={styles.fabBtn} 
          onPress={() => setExerciseSelectorVisible(true)}
          activeOpacity={0.8}
        >
          <MaterialIcons name="add" size={20} color="#000000" />
          <Text style={styles.fabText}>Add Exercise</Text>
        </TouchableOpacity>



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
              <TouchableOpacity onPress={() => setExerciseSelectorVisible(false)} style={styles.closeBtn}>
                <MaterialIcons name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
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
                <TouchableOpacity 
                  style={styles.exerciseSelectItem} 
                  onPress={() => handleAddExercise(item.id)}
                  activeOpacity={0.7}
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
                </TouchableOpacity>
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
                    <TouchableOpacity
                      key={lvl}
                      onPress={() => setIntensity(lvl)}
                      style={[
                        styles.ratingBar,
                        isSelected && styles.ratingBarSelected
                      ]}
                      activeOpacity={0.7}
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
                <TouchableOpacity 
                  onPress={handleCancelWorkout}
                  style={{
                    marginTop: Spacing.sm,
                    paddingVertical: Spacing.sm,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: 'rgba(255, 60, 60, 0.3)',
                    backgroundColor: 'rgba(255, 60, 60, 0.1)',
                    borderRadius: Rounded.sm,
                  }}
                >
                  <Text style={{ color: '#ff3c3c', fontFamily: 'Inter-Medium', fontSize: 14 }}>
                    Cancel Workout
                  </Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    backgroundColor: '#000000',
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
    color: '#ffffff',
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
    color: '#000000',
    fontWeight: '700',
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
    backgroundColor: '#1C1C1E',
    borderColor: '#2C2C2E',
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
    color: '#ffffff',
    fontWeight: '800',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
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
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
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
    fontWeight: '800',
  },
  setIndexInactive: {
    color: '#555555',
  },
  setWarmupText: {
    color: Colors.primary,
  },
  inputWrapper: {
    flex: 1,
    height: 40,
  },
  setInput: {
    backgroundColor: '#121212',
    borderRadius: 6,
    flex: 1,
    color: '#ffffff',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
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
    borderColor: '#555555',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#121212',
  },
  checkSquareChecked: {
    backgroundColor: '#3a82f6',
    borderColor: '#3a82f6',
  },
  restTimerWrapper: {
    marginVertical: Spacing.sm,
    backgroundColor: '#121212',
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
    fontWeight: '800',
    letterSpacing: 1,
  },
  restTimerTime: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: '900',
    marginTop: -4,
  },
  restTimerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  restAddBtn: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Rounded.full,
  },
  restAddBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  restSkipBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Rounded.full,
  },
  restSkipBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  restProgressTrack: {
    height: 4,
    backgroundColor: '#2A2A2A',
    width: '100%',
  },
  restBarProgress: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderWidth: 1.5,
    borderColor: '#333333',
    borderStyle: 'dashed',
    borderRadius: 8,
    marginTop: Spacing.md,
    gap: 8,
  },
  addSetText: {
    fontSize: 14,
    color: '#888888',
    fontWeight: '600',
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
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  modalHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...Typography.headlineMd,
    color: '#ffffff',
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
    borderBottomColor: 'rgba(255,255,255,0.05)',
    borderBottomWidth: 1,
  },
  modalExName: {
    ...Typography.labelMd,
    color: '#ffffff',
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
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
  },
  badgeContainer: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  badgeText: {
    color: Colors.textSecondary,
    fontSize: 9,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
  overlayBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.marginMobile,
  },
  intensityCard: {
    gap: Spacing.md,
    alignItems: 'center',
  },
  intensityTitle: {
    ...Typography.headlineMd,
    color: '#ffffff',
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
    backgroundColor: '#353534',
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
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
    padding: Spacing.sm,
    color: Colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  intensityActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    marginTop: Spacing.xs,
  },
});
