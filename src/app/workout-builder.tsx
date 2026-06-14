import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { GlassCard } from '../shared/GlassCard';
import { BODY_PARTS, EQUIPMENT_OPTIONS, ExperienceLevel, IntensityLevel, BuilderConfig } from '../core/WorkoutBuilderEngine';

export default function WorkoutBuilderScreen() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);

  // Selections
  const [bodyPart, setBodyPart] = useState<string>('');
  const [muscleFocus, setMuscleFocus] = useState<string[]>([]);
  const [experience, setExperience] = useState<ExperienceLevel>('Intermediate');
  const [intensity, setIntensity] = useState<IntensityLevel>('Moderate');
  const [equipment, setEquipment] = useState<string[]>(['Full Gym']);
  const [duration, setDuration] = useState<number>(45);

  const activeBodyPartData = BODY_PARTS.find(bp => bp.name === bodyPart);

  const handleGenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      const config: BuilderConfig = {
        bodyPart,
        muscleFocus: muscleFocus.length > 0 ? muscleFocus : (activeBodyPartData?.muscles || []),
        experience,
        intensity,
        equipment,
        durationMinutes: duration,
      };
      // We pass the config as stringified JSON in the router params to the generated screen
      router.push({
        pathname: '/generated-workout',
        params: { config: JSON.stringify(config) }
      });
    }, 1500); // Fake calculating feel
  };

  const toggleEquipment = (eq: string) => {
    if (eq === 'Full Gym') {
      setEquipment(['Full Gym']);
      return;
    }
    let newEq = [...equipment].filter(e => e !== 'Full Gym');
    if (newEq.includes(eq)) {
      newEq = newEq.filter(e => e !== eq);
    } else {
      newEq.push(eq);
    }
    if (newEq.length === 0) newEq = ['Full Gym'];
    setEquipment(newEq);
  };

  const toggleMuscleFocus = (muscle: string) => {
    if (muscleFocus.includes(muscle)) {
      setMuscleFocus(muscleFocus.filter(m => m !== muscle));
    } else {
      setMuscleFocus([...muscleFocus, muscle]);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Smart Builder</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.subtitle}>Select what you want to train and we'll build the workout for you.</Text>

        {/* STEP 1: Body Part */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Target Area</Text>
          <View style={styles.chipGrid}>
            {BODY_PARTS.map(bp => (
              <TouchableOpacity
                key={bp.name}
                style={[styles.chip, bodyPart === bp.name && styles.chipActive]}
                onPress={() => {
                  setBodyPart(bp.name);
                  setMuscleFocus([]); // Reset focus
                  if (step === 1) setStep(2);
                }}
              >
                <Text style={[styles.chipText, bodyPart === bp.name && styles.chipTextActive]}>{bp.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* STEP 2: Muscle Focus */}
        {step >= 2 && bodyPart !== 'Full Body' && activeBodyPartData && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>2. Muscle Focus (Optional)</Text>
            <View style={styles.chipGrid}>
              {activeBodyPartData.muscles.map(muscle => (
                <TouchableOpacity
                  key={muscle}
                  style={[styles.chip, muscleFocus.includes(muscle) && styles.chipActive]}
                  onPress={() => toggleMuscleFocus(muscle)}
                >
                  <Text style={[styles.chipText, muscleFocus.includes(muscle) && styles.chipTextActive]}>{muscle}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* STEP 3: Equipment */}
        {step >= 2 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>3. Available Equipment</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
              {EQUIPMENT_OPTIONS.map(eq => (
                <TouchableOpacity
                  key={eq}
                  style={[styles.chip, equipment.includes(eq) && styles.chipActive]}
                  onPress={() => toggleEquipment(eq)}
                >
                  <Text style={[styles.chipText, equipment.includes(eq) && styles.chipTextActive]}>{eq}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* STEP 4: Duration */}
        {step >= 2 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>4. Duration ({duration} mins)</Text>
            <View style={styles.durationRow}>
              {[15, 30, 45, 60, 75, 90].map(mins => (
                <TouchableOpacity
                  key={mins}
                  style={[styles.roundBtn, duration === mins && styles.roundBtnActive]}
                  onPress={() => setDuration(mins)}
                >
                  <Text style={[styles.roundBtnText, duration === mins && styles.roundBtnTextActive]}>{mins}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* STEP 5: Experience & Intensity */}
        {step >= 2 && (
          <GlassCard style={styles.advancedCard}>
            <Text style={styles.sectionTitle}>5. Level & Intensity</Text>
            
            <View style={styles.segmentedControl}>
              {(['Beginner', 'Intermediate', 'Advanced', 'Expert'] as ExperienceLevel[]).map(lvl => (
                <TouchableOpacity 
                  key={lvl} 
                  style={[styles.segment, experience === lvl && styles.segmentActive]}
                  onPress={() => setExperience(lvl)}
                >
                  <Text style={[styles.segmentText, experience === lvl && styles.segmentTextActive]}>{lvl}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.segmentedControl, { marginTop: 16 }]}>
              {(['Light', 'Moderate', 'High', 'Extreme'] as IntensityLevel[]).map(lvl => (
                <TouchableOpacity 
                  key={lvl} 
                  style={[styles.segment, intensity === lvl && styles.segmentActive]}
                  onPress={() => setIntensity(lvl)}
                >
                  <Text style={[styles.segmentText, intensity === lvl && styles.segmentTextActive]}>{lvl}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </GlassCard>
        )}

        {step >= 2 && (
          <TouchableOpacity 
            style={[styles.generateBtn, isGenerating && styles.generateBtnDisabled]} 
            onPress={handleGenerate}
            disabled={isGenerating || !bodyPart}
          >
            {isGenerating ? (
              <ActivityIndicator color="#000" />
            ) : (
              <>
                <MaterialIcons name="auto-awesome" size={24} color="#000" style={{ marginRight: 8 }} />
                <Text style={styles.generateBtnText}>Generate Workout</Text>
              </>
            )}
          </TouchableOpacity>
        )}

      </ScrollView>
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
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  subtitle: {
    color: '#a0a0a0',
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    marginBottom: 30,
    lineHeight: 24,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 15,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#2a2a2a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#3a3a3a',
    marginRight: 10,
    marginBottom: 10,
  },
  chipActive: {
    backgroundColor: '#eaff00',
    borderColor: '#eaff00',
  },
  chipText: {
    color: '#fff',
    fontFamily: 'Inter-Medium',
  },
  chipTextActive: {
    color: '#000',
    fontFamily: 'Inter-Bold',
  },
  horizontalScroll: {
    paddingBottom: 10,
  },
  durationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  roundBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtnActive: {
    backgroundColor: '#eaff00',
  },
  roundBtnText: {
    color: '#fff',
    fontFamily: 'Inter-SemiBold',
  },
  roundBtnTextActive: {
    color: '#000',
  },
  advancedCard: {
    padding: 20,
    marginBottom: 30,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 4,
    width: '100%',
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentActive: {
    backgroundColor: '#eaff00',
  },
  segmentText: {
    color: '#a0a0a0',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  segmentTextActive: {
    color: '#000',
    fontFamily: 'Inter-Bold',
  },
  generateBtn: {
    flexDirection: 'row',
    backgroundColor: '#eaff00',
    borderRadius: 15,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  generateBtnDisabled: {
    opacity: 0.7,
  },
  generateBtnText: {
    color: '#000',
    fontSize: 18,
    fontFamily: 'Inter-Bold',
  }
});
