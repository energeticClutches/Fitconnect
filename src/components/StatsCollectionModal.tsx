import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';
import { Input } from '../shared/Input';
import { Button } from '../shared/Button';
import { GlassCard } from '../shared/GlassCard';
import { useStore } from '../core/store';

interface Props {
  visible: boolean;
  onComplete: () => void;
  isDismissable?: boolean;
}

const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

export function StatsCollectionModal({ visible, onComplete, isDismissable = false }: Props) {
  const saveUserStats = useStore(state => state.saveUserStats);
  const latestStats = useStore(state => state.latestStats);

  const [age, setAge] = useState(latestStats?.age?.toString() || '');
  
  // Weight state
  const [weight, setWeight] = useState(latestStats?.weight ? (latestStats.weight * 2.20462).toFixed(1) : ''); // default lbs for UI if no stats, actually let's initialize based on unit
  const [weightUnit, setWeightUnit] = useState<'kgs' | 'lbs'>('lbs');
  
  // Height state
  const [heightCm, setHeightCm] = useState(latestStats?.height?.toString() || '');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('ft');
  
  const [experience, setExperience] = useState(latestStats?.experience || 'Beginner');

  // If user already has stats, initialize properly
  React.useEffect(() => {
    if (latestStats && visible) {
      setAge(latestStats.age.toString());
      setExperience(latestStats.experience);
      // Determine what to show. By default, let's keep it simple and just show raw kg/cm if they had it, but we don't know their preference for this modal yet.
      // We'll reset it to empty if it's the very first time.
    }
  }, [latestStats, visible]);

  const handleSubmit = () => {
    const ageNum = parseInt(age, 10);
    
    // Parse weight into KG for storage
    let weightNum = parseFloat(weight);
    if (isNaN(weightNum)) weightNum = 0;
    const finalWeightKg = weightUnit === 'lbs' ? weightNum * 0.453592 : weightNum;

    // Parse height into CM for storage
    let finalHeightCm = 0;
    if (heightUnit === 'cm') {
      finalHeightCm = parseFloat(heightCm) || 0;
    } else {
      const ft = parseInt(heightFt, 10) || 0;
      const inch = parseInt(heightIn, 10) || 0;
      finalHeightCm = (ft * 30.48) + (inch * 2.54);
    }

    if (ageNum > 0 && finalWeightKg > 0 && finalHeightCm > 0) {
      saveUserStats(ageNum, finalWeightKg, finalHeightCm, experience);
      onComplete();
    } else {
      alert("Please fill out all fields correctly.");
    }
  };

  const isFormValid = age.length > 0 && (weightUnit === 'kgs' || weightUnit === 'lbs' ? weight.length > 0 : false) && (heightUnit === 'cm' ? heightCm.length > 0 : (heightFt.length > 0 && heightIn.length > 0));

  return (
    <Modal visible={visible} animationType="slide" transparent={true}>
      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.overlay}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <GlassCard glow style={styles.card}>
              <View style={styles.header}>
                <Text style={styles.title}>Update Your Profile</Text>
                <Text style={styles.subtitle}>Let's calibrate the engine to your current stats.</Text>
              </View>

              <View style={styles.formSection}>
                <Input
                  label="Age"
                  placeholder="e.g. 25"
                  value={age}
                  onChangeText={setAge}
                  keyboardType="numeric"
                />

                {/* Weight Row */}
                <View style={styles.row}>
                  <View style={styles.flex2}>
                    <Input
                      label="Weight"
                      placeholder="e.g. 180"
                      value={weight}
                      onChangeText={setWeight}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.label}>Unit</Text>
                    <View style={styles.toggleContainer}>
                      <TouchableOpacity 
                        style={[styles.toggleBtn, weightUnit === 'lbs' && styles.toggleBtnActive]}
                        onPress={() => setWeightUnit('lbs')}
                      >
                        <Text style={[styles.toggleText, weightUnit === 'lbs' && styles.toggleTextActive]}>lbs</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.toggleBtn, weightUnit === 'kgs' && styles.toggleBtnActive]}
                        onPress={() => setWeightUnit('kgs')}
                      >
                        <Text style={[styles.toggleText, weightUnit === 'kgs' && styles.toggleTextActive]}>kg</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Height Row */}
                <View style={styles.row}>
                  <View style={styles.flex2}>
                    <Text style={styles.label}>Height</Text>
                    {heightUnit === 'cm' ? (
                      <Input
                        placeholder="e.g. 180"
                        value={heightCm}
                        onChangeText={setHeightCm}
                        keyboardType="numeric"
                      />
                    ) : (
                      <View style={styles.ftInRow}>
                        <View style={{ flex: 1 }}>
                          <Input
                            placeholder="ft"
                            value={heightFt}
                            onChangeText={setHeightFt}
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Input
                            placeholder="in"
                            value={heightIn}
                            onChangeText={setHeightIn}
                            keyboardType="numeric"
                          />
                        </View>
                      </View>
                    )}
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.label}>Unit</Text>
                    <View style={styles.toggleContainer}>
                      <TouchableOpacity 
                        style={[styles.toggleBtn, heightUnit === 'ft' && styles.toggleBtnActive]}
                        onPress={() => setHeightUnit('ft')}
                      >
                        <Text style={[styles.toggleText, heightUnit === 'ft' && styles.toggleTextActive]}>ft/in</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.toggleBtn, heightUnit === 'cm' && styles.toggleBtnActive]}
                        onPress={() => setHeightUnit('cm')}
                      >
                        <Text style={[styles.toggleText, heightUnit === 'cm' && styles.toggleTextActive]}>cm</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Experience Row */}
                <View style={styles.expSection}>
                  <Text style={styles.label}>Gym Experience</Text>
                  <View style={styles.expGrid}>
                    {EXPERIENCE_LEVELS.map(level => (
                      <TouchableOpacity
                        key={level}
                        style={[styles.expBtn, experience === level && styles.expBtnActive]}
                        onPress={() => setExperience(level)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.expBtnText, experience === level && styles.expBtnTextActive]}>
                          {level}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <Button
                title="Save Profile"
                onPress={handleSubmit}
                disabled={!isFormValid}
                hapticFeedback="success"
              />
              
              {isDismissable && (
                <TouchableOpacity style={styles.cancelBtn} onPress={onComplete}>
                  <Text style={styles.cancelBtnText}>Skip for now</Text>
                </TouchableOpacity>
              )}
            </GlassCard>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.marginMobile,
  },
  card: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  header: {
    gap: Spacing.xs,
  },
  title: {
    ...Typography.headlineSm,
    color: Colors.text,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.textSecondary,
  },
  formSection: {
    gap: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-end',
  },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  label: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  ftInRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  toggleContainer: {
    flexDirection: 'row',
    height: 48,
    backgroundColor: Colors.surfaceDim,
    borderRadius: Rounded.sm,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  toggleBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Rounded.sm,
  },
  toggleBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  toggleText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
  },
  toggleTextActive: {
    color: Colors.text,
  },
  expSection: {
    gap: Spacing.xs,
  },
  expGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  expBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: Colors.surfaceDim,
    borderRadius: Rounded.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  expBtnActive: {
    backgroundColor: 'rgba(202, 243, 0, 0.1)',
    borderColor: Colors.primary,
  },
  expBtnText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
  },
  expBtnTextActive: {
    color: Colors.primary,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  cancelBtnText: {
    ...Typography.labelMd,
    color: Colors.textSecondary,
  }
});
