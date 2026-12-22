import React, { useCallback, useState, useMemo } from 'react';
import { Touchable, useActiveSessionGuard } from '../shared';
import { Colors, Overlay } from '../constants/theme';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Modal, TextInput } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { GlassCard } from '../shared/GlassCard';
import { WorkoutBuilderEngine, BuilderConfig, GeneratedWorkout } from '../core/WorkoutBuilderEngine';
import { useStore } from '../core/store';

export default function GeneratedWorkoutScreen() {
  const router = useRouter();
  const { config } = useLocalSearchParams<{ config: string }>();
  const saveGeneratedTemplate = useStore(s => s.saveGeneratedTemplate);
  const startGeneratedWorkout = useStore(s => s.startGeneratedWorkout);
  const { guard, sheet } = useActiveSessionGuard();

  // Bumped by the regenerate button. Generation is random, so the token is what makes
  // "give me another one" a distinct input rather than a repeat of the same memo key.
  const [regenerateToken, setRegenerateToken] = useState(0);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');

  const parsedConfig = useMemo(() => {
    if (!config) return null;
    try {
      return JSON.parse(config) as BuilderConfig;
    } catch {
      return null;
    }
  }, [config]);

  // Derived from the config (plus the regenerate token) instead of being produced by
  // an effect that wrote straight back into state on mount.
  const workout = useMemo<GeneratedWorkout | null>(
    () => (parsedConfig ? WorkoutBuilderEngine.generate(parsedConfig) : null),
    // regenerateToken is a deliberate cache-buster. The generator shuffles, so the
    // same config must be able to produce a different workout on Regenerate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parsedConfig, regenerateToken]
  );

  const generate = useCallback(() => setRegenerateToken(t => t + 1), []);

  if (!workout) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={{color: Colors.text, padding: 20}}>Loading...</Text>
      </SafeAreaView>
    );
  }

  const handleSaveClick = () => {
    setTemplateName(workout.name);
    setShowSaveModal(true);
  };

  const confirmSave = () => {
    saveGeneratedTemplate(workout, templateName || workout.name);
    setShowSaveModal(false);
    router.push('/workouts');
  };

  const handleStart = () => {
    guard(() => {
      startGeneratedWorkout(workout);
      router.push('/active-session');
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Custom Save Modal */}
      <Modal visible={showSaveModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard} glow>
            <Text style={styles.modalTitle}>Save Template</Text>
            <Text style={styles.modalText}>Give your new smart workout a name.</Text>
            
            <TextInput
              style={styles.textInput}
              value={templateName}
              onChangeText={setTemplateName}
              placeholder="e.g. My Custom Leg Day"
              placeholderTextColor={Colors.outline}
            />

            <View style={styles.modalBtnRow}>
              <Touchable style={styles.modalBtnSecondary} onPress={() => setShowSaveModal(false)}>
                <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
              </Touchable>
              <Touchable style={styles.modalBtnPrimary} onPress={confirmSave}>
                <Text style={styles.modalBtnPrimaryText}>Save</Text>
              </Touchable>
            </View>
          </GlassCard>
        </View>
      </Modal>

      <View style={styles.header}>
        <Touchable onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.text} />
        </Touchable>
        <Text style={styles.title}>Your Workout</Text>
        <Touchable onPress={generate} style={styles.regenButton}>
          <MaterialIcons name="refresh" size={24} color={Colors.primary} />
        </Touchable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryContainer}>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <Text style={styles.workoutDesc}>{workout.description}</Text>
          
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <MaterialIcons name="schedule" size={16} color={Colors.background} />
              <Text style={styles.statChipText}>{workout.estimatedDuration} Min</Text>
            </View>
            <View style={styles.statChip}>
              <MaterialIcons name="fitness-center" size={16} color={Colors.background} />
              <Text style={styles.statChipText}>{workout.exercises.length} Exercises</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Exercises</Text>

        {workout.exercises.map((ex, idx) => (
          <GlassCard key={idx} style={styles.exerciseCard}>
            <View style={styles.exHeader}>
              <View style={styles.exIconWrap}>
                <MaterialIcons name={ex.iconName as any || 'fitness-center'} size={24} color={Colors.primary} />
              </View>
              <View style={styles.exInfo}>
                <Text style={styles.exName}>{ex.name}</Text>
                <Text style={styles.exMuscle}>{ex.primaryMuscle} • {ex.equipment}</Text>
              </View>
            </View>
            
            <View style={styles.exDetails}>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Sets</Text>
                <Text style={styles.detailValue}>{ex.sets}</Text>
              </View>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Reps</Text>
                <Text style={styles.detailValue}>{ex.reps}</Text>
              </View>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Rest</Text>
                <Text style={styles.detailValue}>{ex.restSeconds}s</Text>
              </View>
            </View>
          </GlassCard>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Touchable style={styles.secondaryBtn} onPress={handleSaveClick}>
          <Text style={styles.secondaryBtnText}>Save Template</Text>
        </Touchable>
        <Touchable style={styles.primaryBtn} onPress={handleStart}>
          <Text style={styles.primaryBtnText}>Start Workout</Text>
        </Touchable>
      </View>

      {sheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceDim,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  title: {
    color: Colors.text,
    fontSize: 20,
    fontFamily: 'Inter-Bold',
  },
  regenButton: {
    padding: 8,
    marginRight: -8,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  summaryContainer: {
    marginBottom: 30,
  },
  workoutName: {
    color: Colors.text,
    fontSize: 28,
    fontFamily: 'Inter-Black',
    marginBottom: 8,
  },
  workoutDesc: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  statChipText: {
    color: Colors.background,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 15,
  },
  exerciseCard: {
    padding: 16,
    marginBottom: 12,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  exIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  exInfo: {
    flex: 1,
  },
  exName: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
  },
  exMuscle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  exDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    padding: 12,
    borderRadius: 12,
  },
  detailBox: {
    alignItems: 'center',
    flex: 1,
  },
  detailLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    marginBottom: 4,
  },
  detailValue: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    padding: 20,
    paddingBottom: 30, // SafeArea allowance
    backgroundColor: Colors.surfaceDim,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainerHigh,
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: Colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  primaryBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: Colors.background,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Overlay.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: {
    color: Colors.text,
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalText: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtnSecondary: {
    flex: 1,
    padding: 14,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnSecondaryText: {
    color: Colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
  },
  modalBtnPrimary: {
    flex: 1,
    padding: 14,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnPrimaryText: {
    color: Colors.background,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  textInput: {
    width: '100%',
    backgroundColor: Colors.surface,
    color: Colors.text,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.surfaceContainerHighest,
  }
});
