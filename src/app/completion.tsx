import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView,
  Platform,
  Modal,
  TextInput,
  TouchableOpacity,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';
import { GlassCard } from '../shared/GlassCard';
import { toDisplayWeight } from '../utils/unitConversion';
import { Button } from '../shared/Button';

export default function WorkoutCompletion() {
  const router = useRouter();
  const metrics = useStore(state => state.recentCompletedMetrics);
  const user = useStore(state => state.user);
  const saveSessionAsTemplate = useStore(state => state.saveSessionAsTemplate);

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');

  useEffect(() => {
    if (!metrics) {
      router.replace('/(tabs)/home');
    }
  }, [metrics]);

  const formatDuration = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const handleDone = () => {
    // Clear completed metrics and return home
    useStore.setState({ recentCompletedMetrics: null });
    router.replace('/(tabs)/home');
  };

  const handleSaveTemplate = () => {
    if (!metrics) return;
    saveSessionAsTemplate(metrics.sessionId, templateName || 'Saved Session');
    setShowSaveModal(false);
    Alert.alert('Saved!', 'Your workout has been saved to your templates.');
  };

  if (!metrics) return null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Victory Trophy Header */}
        <View style={styles.header}>
          <View style={styles.trophyBg}>
            <MaterialIcons name="emoji-events" size={48} color={Colors.primary} />
          </View>
          <Text style={styles.title}>Workout Crushed!</Text>
          <Text style={styles.subtitle}>Upper Body Power Phase</Text>
        </View>

        {/* Summary Bento Grid */}
        <View style={styles.bentoGrid}>
          {/* Duration widget */}
          <GlassCard style={styles.bentoItem}>
            <MaterialIcons name="timer" size={24} color={Colors.primary} style={styles.bentoIcon} />
            <Text style={styles.bentoLabel}>Duration</Text>
            <Text style={styles.bentoValue}>{formatDuration(metrics.durationSeconds)}</Text>
          </GlassCard>

          {/* Volume widget */}
          <GlassCard style={styles.bentoItem}>
            <MaterialIcons name="fitness-center" size={24} color={Colors.primary} style={styles.bentoIcon} />
            <Text style={styles.bentoLabel}>Total Volume</Text>
            <Text style={styles.bentoValue}>
              {(() => {
                const dispVol = toDisplayWeight(metrics.totalVolume, user?.weightUnit);
                return dispVol >= 1000 ? `${(dispVol / 1000).toFixed(1)}k` : dispVol;
              })()}
              <Text style={styles.bentoUnit}> {user?.weightUnit}</Text>
            </Text>
          </GlassCard>

          {/* PR Achievements list (Full width bento) */}
          <GlassCard style={[styles.bentoItem, styles.bentoDouble]} glow={metrics.newPrCount > 0}>
            <View style={styles.prHeaderRow}>
              <View style={styles.prIconTitle}>
                <MaterialIcons name="local-fire-department" size={24} color={Colors.primary} />
                <Text style={styles.prHeaderTitle}>Personal Records</Text>
              </View>
              <View style={styles.prBadge}>
                <Text style={styles.prBadgeText}>{metrics.newPrCount}</Text>
              </View>
            </View>

            <View style={styles.prList}>
              {metrics.newPrList.map((pr, idx) => (
                <View key={idx} style={styles.prRow}>
                  <Text style={styles.prExName}>{pr.exerciseName}</Text>
                  <View style={styles.prMetricRow}>
                    <Text style={styles.prWeight}>{pr.weight} {user?.weightUnit || 'kgs'}</Text>
                    {pr.isNew && (
                      <View style={styles.newPrBadge}>
                        <Text style={styles.newPrBadgeText}>NEW PR</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}
              {metrics.newPrList.length === 0 && (
                <Text style={styles.emptyPrText}>No records logged today. Keep pushing!</Text>
              )}
            </View>
          </GlassCard>

          {/* Intensity Rating indicator */}
          <GlassCard style={[styles.bentoItem, styles.bentoDouble]}>
            <View style={styles.intensityRow}>
              <Text style={styles.intensityLabel}>Intensity</Text>
              <View style={styles.ratingBars}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
                  const isFilled = metrics.intensityRating >= lvl;
                  return (
                    <View 
                      key={lvl} 
                      style={[
                        styles.ratingBar,
                        isFilled && styles.ratingBarFilled
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          </GlassCard>
        </View>

        {/* Sync Info / Done button */}
        <View style={styles.footer}>
          <View style={styles.syncRow}>
            <MaterialIcons name="cloud-done" size={16} color={Colors.textSecondary} />
            <Text style={styles.syncText}>Saved to Local SQLite Engine</Text>
          </View>
          
          <Button
            title="Save as Template"
            onPress={() => setShowSaveModal(true)}
            style={[styles.doneBtn, { backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#333' }]}
          />
          
          <Button
            title="Done"
            onPress={handleDone}
            hapticFeedback="success"
            style={styles.doneBtn}
          />
        </View>

        {/* Custom Save Modal */}
        <Modal visible={showSaveModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <GlassCard style={styles.modalCard} glow>
              <Text style={styles.modalTitle}>Save Template</Text>
              <Text style={styles.modalText}>Name this workout to use it again later.</Text>
              
              <TextInput
                style={styles.textInput}
                value={templateName}
                onChangeText={setTemplateName}
                placeholder="e.g. Awesome Arm Day"
                placeholderTextColor="#666"
              />

              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalBtnSecondary} onPress={() => setShowSaveModal(false)}>
                  <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtnPrimary} onPress={handleSaveTemplate}>
                  <Text style={styles.modalBtnPrimaryText}>Save</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          </View>
        </Modal>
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
    paddingTop: Spacing.xl,
    paddingBottom: 48,
    gap: Spacing.lg,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  trophyBg: {
    width: 96,
    height: 96,
    borderRadius: Rounded.full,
    backgroundColor: 'rgba(202, 243, 0, 0.08)',
    borderColor: Colors.primary,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.25,
        shadowRadius: 15,
      },
    }),
  },
  title: {
    ...Typography.displayLg,
    color: '#ffffff',
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -1.5,
  },
  subtitle: {
    ...Typography.bodyLg,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.gutter,
  },
  bentoItem: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap: 4,
  },
  bentoDouble: {
    minWidth: '100%',
    alignItems: 'stretch',
    paddingHorizontal: Spacing.md,
  },
  bentoIcon: {
    marginBottom: 2,
  },
  bentoLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  bentoValue: {
    ...Typography.headlineMd,
    color: '#ffffff',
    fontWeight: '700',
  },
  bentoUnit: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    fontWeight: '400',
  },
  prHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomWidth: 1,
    paddingBottom: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  prIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  prHeaderTitle: {
    ...Typography.labelMd,
    color: '#ffffff',
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  prBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: Rounded.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prBadgeText: {
    ...Typography.labelSm,
    color: Colors.textFixedDark,
    fontWeight: '800',
  },
  prList: {
    gap: Spacing.xs,
  },
  prRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.base,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
    borderBottomWidth: 1,
  },
  prExName: {
    ...Typography.bodyMd,
    color: Colors.text,
    flex: 1,
  },
  prMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  prWeight: {
    ...Typography.labelMd,
    color: Colors.primary,
    fontWeight: '700',
  },
  newPrBadge: {
    backgroundColor: 'rgba(202, 243, 0, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Rounded.sm,
  },
  newPrBadgeText: {
    color: Colors.primary,
    fontSize: 8,
    fontWeight: '700',
  },
  emptyPrText: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  intensityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  intensityLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  ratingBars: {
    flexDirection: 'row',
    gap: 4,
  },
  ratingBar: {
    width: 24,
    height: 8,
    borderRadius: Rounded.full,
    backgroundColor: '#353534',
  },
  ratingBarFilled: {
    backgroundColor: Colors.primary,
  },
  footer: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    opacity: 0.7,
  },
  syncText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
  },
  doneBtn: {
    width: '100%',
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
