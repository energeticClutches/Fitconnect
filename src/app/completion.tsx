import React, { useEffect, useState } from 'react';
import { AnimatedNumber, Celebrate, Reveal, Toast, Touchable } from '../shared';
import { StyleSheet, Text, View, ScrollView, Platform, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../core/store';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../constants/theme';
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
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!metrics) {
      router.replace('/(tabs)/home');
    }
  }, [metrics, router]);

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
    setSavedToast(true);
  };

  if (!metrics) return null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Victory Trophy Header */}
        <View style={styles.header}>
          <Celebrate style={styles.trophyBg}>
            <MaterialIcons name="emoji-events" size={48} color={Colors.primary} />
          </Celebrate>
          <Reveal index={0}>
            <Text style={styles.title}>Workout Crushed!</Text>
          </Reveal>
          <Reveal index={1}>
            <Text style={styles.subtitle}>{metrics.name}</Text>
          </Reveal>
        </View>

        {/* Summary Bento Grid */}
        <View style={styles.bentoGrid}>
          {/* Duration widget */}
          <Reveal index={0} style={styles.bentoItem}>
          <GlassCard style={styles.bentoFill} gradient>
            <MaterialIcons name="timer" size={24} color={Colors.primary} style={styles.bentoIcon} />
            <Text style={styles.bentoLabel}>Duration</Text>
            <Text style={styles.bentoValue}>{formatDuration(metrics.durationSeconds)}</Text>
          </GlassCard>
          </Reveal>

          {/* Volume widget */}
          <Reveal index={1} style={styles.bentoItem}>
          <GlassCard style={styles.bentoFill} gradient>
            <MaterialIcons name="fitness-center" size={24} color={Colors.primary} style={styles.bentoIcon} />
            <Text style={styles.bentoLabel}>Total Volume</Text>
            {(() => {
              const dispVol = toDisplayWeight(metrics.totalVolume, user?.weightUnit);
              const overThousand = dispVol >= 1000;
              return (
                <View style={styles.bentoValueRow}>
                  {/* The volume tally is the headline number of the whole
                      screen, so it counts up rather than simply appearing. */}
                  <AnimatedNumber
                    value={overThousand ? dispVol / 1000 : dispVol}
                    decimals={overThousand ? 1 : 0}
                    suffix={overThousand ? 'k' : ''}
                    style={styles.bentoValue}
                  />
                  <Text style={styles.bentoUnit}> {user?.weightUnit}</Text>
                </View>
              );
            })()}
          </GlassCard>
          </Reveal>

          {/* PR Achievements list (Full width bento) */}
          <Reveal index={2} style={[styles.bentoItem, styles.bentoDouble]}>
          <GlassCard style={styles.bentoFillWide} glow={metrics.newPrCount > 0} gradient>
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
                    {/* Reps included because a record is now judged per rep
                        count: "105 kg" alone cannot show why five reps at 105
                        beat the standing best. */}
                    <Text style={styles.prWeight}>
                      {pr.weight} {user?.weightUnit || 'kgs'} × {pr.reps}
                    </Text>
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
          </Reveal>

          {/* Intensity Rating indicator */}
          <Reveal index={3} style={[styles.bentoItem, styles.bentoDouble]}>
          <GlassCard style={styles.bentoFillWide} gradient>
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
          </Reveal>
        </View>

        {/* Sync Info / Done button */}
        <View style={styles.footer}>
          <View style={styles.syncRow}>
            <MaterialIcons name="cloud-done" size={16} color={Colors.textSecondary} />
            <Text style={styles.syncText}>Saved to Local SQLite Engine</Text>
          </View>
          
          <Button
            title="Save as Template"
            variant="secondary"
            icon="bookmark-border"
            onPress={() => setShowSaveModal(true)}
            style={styles.doneBtn}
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
                placeholderTextColor={Colors.outline}
              />

              <View style={styles.modalBtnRow}>
                <Touchable style={styles.modalBtnSecondary} onPress={() => setShowSaveModal(false)}>
                  <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
                </Touchable>
                <Touchable style={styles.modalBtnPrimary} onPress={handleSaveTemplate}>
                  <Text style={styles.modalBtnPrimaryText}>Save</Text>
                </Touchable>
              </View>
            </GlassCard>
          </View>
        </Modal>
      </ScrollView>

      <Toast
        visible={savedToast}
        message="Saved to your templates"
        icon="bookmark-added"
        onHide={() => setSavedToast(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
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
    backgroundColor: Overlay.primaryFaint,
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
    color: Colors.text,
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
  // Grid cell. flexBasis + flexGrow rather than `flex: 1`: with flexWrap and
  // auto-height children, `flex: 1` (which implies flexBasis: 0) made Yoga
  // under-measure the wrapping container, so the footer was laid out over the
  // top of these cards. The same applies to the card nested inside, which is
  // why `bentoFill` sets width rather than flex.
  bentoItem: {
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: '45%',
  },
  bentoDouble: {
    flexBasis: '100%',
    minWidth: '100%',
  },
  bentoIcon: {
    marginBottom: 2,
  },
  bentoLabel: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  bentoFill: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap: 4,
  },
  bentoFillWide: {
    width: '100%',
    alignItems: 'stretch',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: 4,
  },
  bentoValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bentoValue: {
    ...Typography.headlineMd,
    color: Colors.text,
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
    borderBottomColor: Overlay.hairline,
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
    color: Colors.text,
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
    borderBottomColor: Overlay.fill,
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
    backgroundColor: Overlay.primaryGlow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Rounded.sm,
  },
  newPrBadgeText: {
    color: Colors.primary,
    fontSize: 8,
    fontWeight: '700', fontFamily: 'Inter-Bold',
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
    backgroundColor: Colors.surfaceContainerHighest,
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
