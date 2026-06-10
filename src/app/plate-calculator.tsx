import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../shared/Button';
import { useStore } from '../core/store';

export default function PlateCalculator() {
  const router = useRouter();
  const user = useStore(state => state.user);
  const weightUnit = user?.weightUnit || 'kgs';
  
  const BAR_WEIGHT = weightUnit === 'lbs' ? 45 : 20;
  const AVAILABLE_PLATES = weightUnit === 'lbs' ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
  
  const [weightInput, setWeightInput] = useState(weightUnit === 'lbs' ? '315' : '140');
  const [targetWeight, setTargetWeight] = useState(weightUnit === 'lbs' ? 315 : 140);
  const [platesPerSide, setPlatesPerSide] = useState<{ [key: number]: number }>({});

  useEffect(() => {
    calculatePlates(targetWeight);
  }, [targetWeight]);

  const calculatePlates = (weight: number) => {
    let weightToDistribute = (weight - BAR_WEIGHT) / 2;
    const counts: { [key: number]: number } = {};
    
    AVAILABLE_PLATES.forEach(plate => {
      counts[plate] = 0;
      while (weightToDistribute >= plate) {
        counts[plate]++;
        weightToDistribute -= plate;
      }
    });
    
    setPlatesPerSide(counts);
  };

  const adjustWeight = (amount: number) => {
    let current = targetWeight + amount;
    if (current < BAR_WEIGHT) current = BAR_WEIGHT;
    setTargetWeight(current);
    setWeightInput(current.toString());
  };

  const handleInputChange = (txt: string) => {
    setWeightInput(txt);
    const parsed = parseFloat(txt);
    if (!isNaN(parsed) && parsed >= BAR_WEIGHT) {
      setTargetWeight(parsed);
    }
  };

  const getPlateHeight = (plate: number) => {
    switch (plate) {
      case 45: return 100;
      case 35: return 90;
      case 25: return 80;
      case 10: return 60;
      case 5: return 44;
      default: return 32; // 2.5
    }
  };

  const getPlateWidth = (plate: number) => {
    switch (plate) {
      case 45: return 18;
      case 35: return 16;
      case 25: return 14;
      case 10: return 12;
      case 5: return 10;
      default: return 8; // 2.5
    }
  };

  // Convert plate counts to standard array for rendering
  const renderPlatesList: number[] = [];
  AVAILABLE_PLATES.forEach(plate => {
    const count = platesPerSide[plate] || 0;
    for (let i = 0; i < count; i++) {
      renderPlatesList.push(plate);
    }
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Plate Calculator</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <MaterialIcons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Target Weight Display */}
        <View style={styles.weightDisplayContainer}>
          <Text style={styles.weightLabel}>Target Weight</Text>
          <View style={styles.weightRow}>
            <Text style={styles.weightText}>{targetWeight}</Text>
            <Text style={styles.unitText}>{weightUnit}</Text>
          </View>
        </View>

        {/* Input Increments controls */}
        <View style={styles.inputGlow}>
          <TouchableOpacity onPress={() => adjustWeight(-5)} style={styles.adjustBtn}>
            <MaterialIcons name="remove" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              value={weightInput}
              onChangeText={handleInputChange}
              keyboardType="numeric"
              keyboardAppearance="dark"
            />
            <Text style={styles.barText}>Barbell: {BAR_WEIGHT} {weightUnit}</Text>
          </View>
          <TouchableOpacity onPress={() => adjustWeight(5)} style={styles.adjustBtn}>
            <MaterialIcons name="add" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Barbell Visual Representation */}
        <View style={styles.barbellVisualCard}>
          <View style={styles.barbellContainer}>
            {/* Center Bar */}
            <View style={styles.barbellBar} />
            
            {/* Symmetrical Left Sleeve & Plates */}
            <View style={styles.leftSleeveContainer}>
              <View style={styles.sleeve} />
              <View style={styles.platesSleeveLeft}>
                {renderPlatesList.map((plate, idx) => (
                  <View 
                    key={`l-${idx}`} 
                    style={[
                      styles.plateGraphic, 
                      { 
                        height: getPlateHeight(plate), 
                        width: getPlateWidth(plate), 
                        backgroundColor: '#1b1b1b', 
                        borderColor: Colors.outlineVariant,
                      }
                    ]}
                  >
                    <Text style={styles.plateGraphicLabel}>{plate}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Symmetrical Right Sleeve & Plates */}
            <View style={styles.rightSleeveContainer}>
              <View style={styles.platesSleeveRight}>
                {renderPlatesList.map((plate, idx) => (
                  <View 
                    key={`r-${idx}`} 
                    style={[
                      styles.plateGraphic, 
                      { 
                        height: getPlateHeight(plate), 
                        width: getPlateWidth(plate), 
                        backgroundColor: '#1b1b1b', 
                        borderColor: Colors.outlineVariant,
                      }
                    ]}
                  >
                    <Text style={styles.plateGraphicLabel}>{plate}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.sleeve} />
            </View>
          </View>
        </View>

        {/* Plates breakdown per side */}
        <GlassCard style={styles.breakdownCard}>
          <Text style={styles.breakdownTitle}>Plates Per Side</Text>
          
          <View style={styles.breakdownList}>
            {AVAILABLE_PLATES.some(p => (platesPerSide[p] || 0) > 0) ? (
              AVAILABLE_PLATES.map(plate => {
                const count = platesPerSide[plate] || 0;
                if (count === 0) return null;
                return (
                  <View key={plate} style={styles.breakdownRow}>
                    <View style={styles.breakdownNameCol}>
                      <View style={styles.bullet} />
                      <Text style={styles.breakdownPlateName}>{plate} {weightUnit}</Text>
                    </View>
                    <Text style={styles.breakdownPlateCount}>{count}x</Text>
                  </View>
                );
              })
            ) : (
              <Text style={styles.emptyBarText}>Empty Barbell (Just lift it!)</Text>
            )}
          </View>
        </GlassCard>

        {/* Action button */}
        <Button
          title="Confirm Weight"
          onPress={() => router.back()}
          hapticFeedback="light"
          style={styles.confirmBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 48,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.xs,
  },
  title: {
    ...Typography.headlineMd,
    color: '#ffffff',
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  weightDisplayContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  weightLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1.0,
    marginBottom: 4,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  weightText: {
    ...Typography.displayLg,
    color: Colors.primary,
    fontWeight: '800',
    letterSpacing: -1.0,
  },
  unitText: {
    ...Typography.headlineMd,
    color: Colors.textSecondary,
    fontWeight: '400',
  },
  inputGlow: {
    backgroundColor: Colors.surface,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderRadius: Rounded.default,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.base,
  },
  adjustBtn: {
    width: Spacing.touchTarget,
    height: Spacing.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    color: '#ffffff',
    ...Typography.headlineMd,
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
    height: 48,
    paddingVertical: 0,
  },
  barText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
    marginTop: -2,
  },
  barbellVisualCard: {
    backgroundColor: Colors.surface,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderRadius: Rounded.default,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barbellContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    position: 'relative',
    height: '100%',
  },
  barbellBar: {
    width: '40%',
    height: 12,
    backgroundColor: '#353534',
    position: 'absolute',
    zIndex: 1,
  },
  leftSleeveContainer: {
    position: 'absolute',
    left: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  rightSleeveContainer: {
    position: 'absolute',
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  sleeve: {
    width: 60,
    height: 20,
    backgroundColor: '#646464',
    borderRadius: 2,
  },
  platesSleeveLeft: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 2,
    marginRight: 2,
  },
  platesSleeveRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: 2,
  },
  plateGraphic: {
    borderRadius: Rounded.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateGraphicLabel: {
    color: Colors.textSecondary,
    fontSize: 7,
    fontWeight: '700',
    transform: [{ rotate: '-90deg' }],
  },
  breakdownCard: {
    padding: Spacing.sm,
  },
  breakdownTitle: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  breakdownList: {
    gap: Spacing.base,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.base,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
    borderBottomWidth: 1,
  },
  breakdownNameCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: Rounded.full,
    backgroundColor: Colors.primary,
  },
  breakdownPlateName: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
  breakdownPlateCount: {
    ...Typography.labelMd,
    color: Colors.primary,
    fontWeight: '700',
  },
  emptyBarText: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: Spacing.base,
  },
  confirmBtn: {
    marginTop: Spacing.xs,
  },
});
