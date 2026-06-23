import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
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
  const activeSession = useStore(s => s.activeSession);

  const [workout, setWorkout] = useState<GeneratedWorkout | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');

  const parsedConfig = useMemo(() => {
    if (!config) return null;
    try {
      return JSON.parse(config) as BuilderConfig;
    } catch (e) {
      return null;
    }
  }, [config]);

  const generate = () => {
    if (parsedConfig) {
      const generated = WorkoutBuilderEngine.generate(parsedConfig);
      setWorkout(generated);
    }
  };

  useEffect(() => {
    generate();
  }, [parsedConfig]);

  if (!workout) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={{color: '#fff', padding: 20}}>Loading...</Text>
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
    if (activeSession) {
      Alert.alert(
        "Workout in Progress",
        "You already have a workout running. Please finish or cancel it before starting a new one.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Resume Workout", onPress: () => router.push('/active-session') }
        ]
      );
      return;
    }
    startGeneratedWorkout(workout);
    router.push('/active-session');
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
              placeholderTextColor="#666"
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.modalBtnSecondary} onPress={() => setShowSaveModal(false)}>
                <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnPrimary} onPress={confirmSave}>
                <Text style={styles.modalBtnPrimaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Your Workout</Text>
        <TouchableOpacity onPress={generate} style={styles.regenButton}>
          <MaterialIcons name="refresh" size={24} color="#eaff00" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryContainer}>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <Text style={styles.workoutDesc}>{workout.description}</Text>
          
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <MaterialIcons name="schedule" size={16} color="#000" />
              <Text style={styles.statChipText}>{workout.estimatedDuration} Min</Text>
            </View>
            <View style={styles.statChip}>
              <MaterialIcons name="fitness-center" size={16} color="#000" />
              <Text style={styles.statChipText}>{workout.exercises.length} Exercises</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Exercises</Text>

        {workout.exercises.map((ex, idx) => (
          <GlassCard key={idx} style={styles.exerciseCard}>
            <View style={styles.exHeader}>
              <View style={styles.exIconWrap}>
                <MaterialIcons name={ex.iconName as any || 'fitness-center'} size={24} color="#eaff00" />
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
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleSaveClick}>
          <Text style={styles.secondaryBtnText}>Save Template</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleStart}>
          <Text style={styles.primaryBtnText}>Start Workout</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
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
    color: '#fff',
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
    color: '#fff',
    fontSize: 28,
    fontFamily: 'Inter-Black',
    marginBottom: 8,
  },
  workoutDesc: {
    color: '#a0a0a0',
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
    backgroundColor: '#eaff00',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  statChipText: {
    color: '#000',
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  sectionTitle: {
    color: '#fff',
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
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  exInfo: {
    flex: 1,
  },
  exName: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
  },
  exMuscle: {
    color: '#a0a0a0',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  exDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 12,
  },
  detailBox: {
    alignItems: 'center',
    flex: 1,
  },
  detailLabel: {
    color: '#a0a0a0',
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    marginBottom: 4,
  },
  detailValue: {
    color: '#fff',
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
    backgroundColor: '#121212',
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#fff',
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  primaryBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#eaff00',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#000',
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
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
    color: '#fff',
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalText: {
    color: '#a0a0a0',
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
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnSecondaryText: {
    color: '#fff',
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
  },
  modalBtnPrimary: {
    flex: 1,
    padding: 14,
    backgroundColor: '#eaff00',
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnPrimaryText: {
    color: '#000',
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  textInput: {
    width: '100%',
    backgroundColor: '#1a1a1a',
    color: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333',
  }
});
