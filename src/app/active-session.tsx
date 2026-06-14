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

  const handleCancel = () => {
    setIsResting(false);
    setActiveRestSet(null);
    cancelWorkout();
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
          <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <View style={styles.timerContainer}>
            <Text style={styles.sessionName}>{activeSession?.name || 'Workout'}</Text>
            <Text style={styles.timer}>{formatTimer(elapsedSeconds)}</Text>
          </View>
          <TouchableOpacity 
            onPress={() => setFinishModalVisible(true)} 
            style={styles.finishBtn}
          >
            <Text style={styles.finishText}>Finish</Text>
          </TouchableOpacity>
        </View>

        {/* Exercises Scroll area */}
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          {activeSession?.exercises.map((ex, exIdx) => (
            <GlassCard key={exIdx} style={styles.exerciseCard}>
              {/* Exercise Card Title Header */}
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseTitleRow}>
                  <View style={styles.iconBg}>
                    <MaterialIcons name={(ex.iconName || 'fitness-center') as any} size={20} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exerciseName}>{ex.name}</Text>
                    <Text style={styles.exerciseCategory}>{ex.category}</Text>
                    {(ex.level || ex.equipment) && (
                      <View style={styles.badgeContainer}>
                        {ex.level && (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{ex.level}</Text>
                          </View>
                        )}
                        {ex.equipment && (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{ex.equipment}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </View>
                
                {/* Exercise Actions */}
                <View style={styles.exerciseActions}>
                  {/* Plate Calculator Button */}
                  <TouchableOpacity 
                    onPress={() => router.push('/plate-calculator')}
                    style={styles.calcBtn}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="calculate" size={20} color={Colors.primary} />
                  </TouchableOpacity>
                  
                  {/* Delete Exercise Button */}
                  <TouchableOpacity 
                    onPress={() => removeExerciseFromSession(exIdx)}
                    style={styles.deleteExBtn}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="delete" size={20} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Set Headers */}
              <View style={styles.setRowHeader}>
                <Text style={[styles.setHeaderText, { width: 40 }]}>Set</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>Weight ({weightUnit})</Text>
                <Text style={[styles.setHeaderText, { flex: 1, textAlign: 'center' }]}>Reps</Text>
                <Text style={[styles.setHeaderText, { width: 50, textAlign: 'right' }]}>Log</Text>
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
                      <Text style={[styles.setIndexText, set.isWarmup && styles.setWarmupText]}>
                        {set.isWarmup ? 'W' : setIdx + 1}
                      </Text>
                    </TouchableOpacity>

                    {/* Weight Input */}
                    <TextInput
                      style={[styles.setInput, { flex: 1 }]}
                      value={set.weight.toString()}
                      onChangeText={(txt) => {
                        const val = parseFloat(txt) || 0;
                        updateSet(exIdx, setIdx, { weight: val });
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                      keyboardAppearance="dark"
                    />

                    {/* Reps Input */}
                    <TextInput
                      style={[styles.setInput, { flex: 1 }]}
                      value={set.reps.toString()}
                      onChangeText={(txt) => {
                        const val = parseInt(txt) || 0;
                        updateSet(exIdx, setIdx, { reps: val });
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                      keyboardAppearance="dark"
                    />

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
                          styles.checkCircle,
                          set.isCompleted && styles.checkCircleChecked
                        ]}
                        activeOpacity={0.7}
                      >
                        {set.isCompleted && <MaterialIcons name="done" size={14} color="#000000" />}
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Inline Rest Timer Bar */}
                  {isResting && activeRestSet?.exIdx === exIdx && activeRestSet?.setIdx === setIdx && (
                    <TouchableOpacity 
                      style={styles.restBarContainer}
                      activeOpacity={0.8}
                      onPress={() => {
                        setIsResting(false);
                        setRestTimeLeft(0);
                        setActiveRestSet(null);
                      }}
                    >
                      {/* Background Progress */}
                      <View 
                        style={[
                          styles.restBarProgress, 
                          { width: `${(restTimeLeft / REST_DURATION) * 100}%` }
                        ]} 
                      />
                      {/* Foreground Content */}
                      <View style={styles.restBarContent}>
                        <Text style={styles.restBarText}>{formatTimer(restTimeLeft)}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              ))}

              {/* Add Set button */}
              <TouchableOpacity 
                style={styles.addSetBtn}
                onPress={() => addSetToExercise(exIdx)}
                activeOpacity={0.7}
              >
                <MaterialIcons name="add" size={16} color={Colors.primary} />
                <Text style={styles.addSetText}>Add Set</Text>
              </TouchableOpacity>

            </GlassCard>
          ))}

          {/* Add Exercise Trigger Button */}
          <Button
            title="Add Exercise"
            variant="secondary"
            onPress={() => setExerciseSelectorVisible(true)}
            style={styles.mainAddExBtn}
          />

        </ScrollView>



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

              <View style={styles.intensityActionRow}>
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
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.marginMobile,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomWidth: 1,
    backgroundColor: '#131313',
  },
  cancelBtn: {
    paddingRight: Spacing.sm,
  },
  cancelText: {
    ...Typography.labelMd,
    color: Colors.error,
  },
  timerContainer: {
    alignItems: 'center',
  },
  sessionName: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  timer: {
    ...Typography.headlineMd,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: -4,
  },
  finishBtn: {
    paddingLeft: Spacing.sm,
  },
  finishText: {
    ...Typography.labelMd,
    color: Colors.primary,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 48,
    gap: Spacing.md,
  },
  exerciseCard: {
    padding: Spacing.sm,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  exerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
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
  exerciseName: {
    ...Typography.labelMd,
    color: '#ffffff',
    fontWeight: '600',
  },
  exerciseCategory: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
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
  exerciseActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  calcBtn: {
    width: 36,
    height: 36,
    borderRadius: Rounded.default,
    backgroundColor: Colors.surfaceDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteExBtn: {
    width: 36,
    height: 36,
    borderRadius: Rounded.default,
    backgroundColor: Colors.surfaceDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    borderBottomWidth: 1,
    marginBottom: Spacing.xs,
  },
  setHeaderText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderBottomColor: 'rgba(255,255,255,0.03)',
    borderBottomWidth: 1,
    gap: Spacing.xs,
  },
  setRowCompleted: {
    opacity: 0.6,
  },
  setIndexBtn: {
    width: 32,
    height: 28,
    borderRadius: Rounded.sm,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setWarmupBadge: {
    backgroundColor: 'rgba(202, 243, 0, 0.1)',
  },
  setIndexText: {
    ...Typography.labelSm,
    color: Colors.text,
    fontWeight: '700',
  },
  setWarmupText: {
    color: Colors.primary,
  },
  setInput: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderRadius: Rounded.sm,
    height: 40,
    paddingVertical: 0,
    paddingHorizontal: Spacing.xs,
    color: Colors.text,
    textAlign: 'center',
    ...Typography.bodyLg,
    fontWeight: '600',
  },
  setActionRow: {
    width: 50,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: Rounded.full,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  checkCircleChecked: {
    backgroundColor: Colors.primary,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: Rounded.default,
    marginTop: Spacing.sm,
    gap: 4,
  },
  addSetText: {
    ...Typography.labelSm,
    color: Colors.primary,
    fontWeight: '600',
  },
  mainAddExBtn: {
    marginTop: Spacing.xs,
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
  restBarContainer: {
    height: 36,
    backgroundColor: 'rgba(58, 161, 255, 0.15)', // Light blue background
    borderRadius: Rounded.sm,
    marginVertical: Spacing.xs,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    borderColor: 'rgba(58, 161, 255, 0.4)',
    borderWidth: 1,
  },
  restBarProgress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(58, 161, 255, 0.8)', // Solid blue
  },
  restBarContent: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  restBarText: {
    ...Typography.labelMd,
    color: '#ffffff',
    fontWeight: 'bold',
  },
});
