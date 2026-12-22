import React, { useState } from 'react';
import { ConfirmSheet, Touchable } from '../../shared';
import { StyleSheet, Text, View, ScrollView, Switch, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStore } from '../../core/store';
import { getDatabase } from '../../database/database';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../../constants/theme';
import { GlassCard } from '../../shared/GlassCard';
import { Button } from '../../shared/Button';

export default function SettingsScreen() {
  const router = useRouter();
  const user = useStore(state => state.user);
  const updateUserSettings = useStore(state => state.updateUserSettings);
  const updateUserSchedule = useStore(state => state.updateUserSchedule);
  const logoutUser = useStore(state => state.logoutUser);
  const updateRestTimer = useStore(state => state.updateRestTimer);

  const [weightUnit, setWeightUnit] = useState(user?.weightUnit || 'kgs');
  const [biometric, setBiometric] = useState(user?.biometricEnabled || false);
  const [restTimer, setRestTimer] = useState(user?.restTimerSeconds || 60);
  
  const [scheduledDays, setScheduledDays] = useState<number[]>(user?.scheduledWorkoutDays || [1,3,5]);

  const toggleWorkoutDay = (dayIndex: number) => {
    let newDays = [...scheduledDays];
    if (newDays.includes(dayIndex)) {
      newDays = newDays.filter(d => d !== dayIndex);
    } else {
      newDays.push(dayIndex);
    }
    setScheduledDays(newDays);
    updateUserSchedule(newDays);
  };

  const cycleRestTimer = () => {
    const next = restTimer === 60 ? 90 : restTimer === 90 ? 120 : 60;
    setRestTimer(next);
    updateRestTimer(next);
  };

  const toggleWeightUnit = () => {
    const nextUnit = weightUnit === 'kgs' ? 'lbs' : 'kgs';
    setWeightUnit(nextUnit);
    updateUserSettings(nextUnit, biometric);
  };

  const handleBiometricToggle = (val: boolean) => {
    setBiometric(val);
    updateUserSettings(weightUnit, val);
  };

  const handleExportCSV = async () => {
    // Generate simple CSV from SQLite tables
    try {
      const db = getDatabase();
      const sessions = db.getAllSync<any>(`
        SELECT s.name as session_name, s.completed_at, e.name as exercise_name, se.set_index, se.weight, se.reps
        FROM WorkoutSession s
        JOIN WorkoutExercise we ON we.workout_session_id = s.id
        JOIN Exercise e ON we.exercise_id = e.id
        JOIN ExerciseSet se ON se.workout_exercise_id = we.id
        WHERE s.completed_at IS NOT NULL
        ORDER BY s.completed_at DESC, we.order_index ASC, se.set_index ASC;
      `);

      let csvContent = 'Session Name,Completed At,Exercise Name,Set Index,Weight,Reps\n';
      sessions.forEach(row => {
        csvContent += `"${row.session_name}","${row.completed_at}","${row.exercise_name}",${row.set_index + 1},${row.weight},${row.reps}\n`;
      });

      // Share CSV content natively via Share Sheet
      await Share.share({
        message: csvContent,
        title: 'FitConnect Workout Logs Export',
      });
    } catch (e: any) {
      alert(`Export failed: ${e.message}`);
    }
  };

  const handleExportJSON = async () => {
    // Export database rows as a JSON string
    try {
      const db = getDatabase();
      const sessions = db.getAllSync('SELECT * FROM WorkoutSession;');
      const prs = db.getAllSync('SELECT * FROM PersonalRecord;');
      
      const backup = {
        exportedAt: new Date().toISOString(),
        version: '1.1',
        sessions,
        personalRecords: prs,
      };

      await Share.share({
        message: JSON.stringify(backup, null, 2),
        title: 'FitConnect Database JSON Backup',
      });
    } catch (e: any) {
      alert(`Backup failed: ${e.message}`);
    }
  };

  const handleDeleteProfile = () => {
    logoutUser();
    router.replace('/auth');
  };

  // Deleting the profile drops User, UserStats, WorkoutSession, PersonalRecord
  // and ActiveSession outright, and there is no undo and no backup taken. It
  // used to run on a single tap of a button sitting directly below the export
  // rows, so a mis-tap destroyed every workout the user had ever logged.
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
        </View>

        {/* User Card */}
        <GlassCard style={styles.userCard}>
          <View style={styles.userInfoRow}>
            <MaterialIcons name="person" size={24} color={Colors.primary} />
            <View>
              <Text style={styles.userNameText}>{user?.username || 'Alex'}</Text>
              <Text style={styles.userRoleText}>Local Athletic Profile</Text>
            </View>
          </View>
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
        </GlassCard>

        {/* Preferences group */}
        <GlassCard style={styles.groupCard}>
          {/* Weight Unit Option */}
          <Touchable onPress={toggleWeightUnit} style={styles.settingRow}>
            <View style={styles.rowLeft}>
              <MaterialIcons name="fitness-center" size={20} color={Colors.primary} />
              <Text style={styles.settingLabel}>Weight Unit</Text>
            </View>
            <Text style={styles.settingValue}>{weightUnit.toUpperCase()}</Text>
          </Touchable>

          {/* Rest Timer Option */}
          <Touchable onPress={cycleRestTimer} style={styles.settingRow}>
            <View style={styles.rowLeft}>
              <MaterialIcons name="timer" size={20} color={Colors.primary} />
              <Text style={styles.settingLabel}>Rest Timer</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.settingValue}>{restTimer}s</Text>
              <View style={styles.chevron}>
                <MaterialIcons name="chevron-right" size={20} color={Colors.textSecondary} />
              </View>
            </View>
          </Touchable>

          {/* Biometric Toggle Option */}
          <View style={styles.settingRow}>
            <View style={styles.rowLeft}>
              <MaterialIcons name="fingerprint" size={20} color={Colors.primary} />
              <Text style={styles.settingLabel}>Biometric Unlock</Text>
            </View>
            <Switch
              value={biometric}
              onValueChange={handleBiometricToggle}
              trackColor={{ false: Colors.surfaceContainerHighest, true: Colors.primary }}
              thumbColor={Colors.text}
            />
          </View>

        </GlassCard>

        {/* Workout Schedule */}
        <Text style={styles.groupHeader}>Workout Schedule</Text>
        <GlassCard style={styles.groupCard}>
          <Text style={{ fontFamily: 'Inter-Medium', color: Colors.textSecondary, fontSize: 13, marginBottom: 16 }}>
            Select the days you plan to workout. Unselected days will be marked as Rest Days on the calendar.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            {[
              { label: 'M', value: 1 },
              { label: 'T', value: 2 },
              { label: 'W', value: 3 },
              { label: 'T', value: 4 },
              { label: 'F', value: 5 },
              { label: 'S', value: 6 },
              { label: 'S', value: 0 },
            ].map(day => {
              const isSelected = scheduledDays.includes(day.value);
              return (
                <Touchable
                  key={day.value}
                  haptic="selection"
                  onPress={() => toggleWorkoutDay(day.value)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: isSelected ? Colors.primary : Colors.surfaceContainer,
                    borderWidth: 1,
                    borderColor: isSelected ? Colors.primary : Colors.outlineVariant,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  {/* Dark ink on the lime fill: the light-on-lime pairing this used
                      to have sits at roughly 1.3:1. */}
                  <Text style={{ color: isSelected ? Colors.textFixedDark : Colors.textTertiary, fontFamily: 'Inter-Bold', fontSize: 14 }}>
                    {day.label}
                  </Text>
                </Touchable>
              );
            })}
          </View>
        </GlassCard>

        {/* Backup and Share exports card */}
        <Text style={styles.groupHeader}>Data Management</Text>
        <GlassCard style={styles.groupCard}>
          <Touchable onPress={handleExportCSV} style={styles.settingRow}>
            <View style={styles.rowLeft}>
              <MaterialIcons name="file-download" size={20} color={Colors.text} />
              <Text style={styles.settingLabel}>Export Workout Logs (CSV)</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={Colors.textSecondary} />
          </Touchable>

          <Touchable onPress={handleExportJSON} style={styles.settingRow}>
            <View style={styles.rowLeft}>
              <MaterialIcons name="backup" size={20} color={Colors.text} />
              <Text style={styles.settingLabel}>Backup Local Database (JSON)</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={Colors.textSecondary} />
          </Touchable>
        </GlassCard>

        {/* Log Out / Delete Profile */}
        <Button
          title="Delete Local Profile"
          variant="danger"
          onPress={() => setConfirmDelete(true)}
          hapticFeedback="medium"
          style={styles.logoutBtn}
        />

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Version 2.4.1 (Build 842)</Text>
        </View>

      </ScrollView>

      <ConfirmSheet
        visible={confirmDelete}
        onDismiss={() => setConfirmDelete(false)}
        icon="warning-amber"
        title="Delete your profile?"
        message="This erases every workout, personal record and setting on this device. It cannot be undone. Export your logs first if you want to keep them."
        actions={[
          {
            label: 'Delete everything',
            variant: 'danger',
            onPress: () => {
              setConfirmDelete(false);
              handleDeleteProfile();
            },
          },
          { label: 'Keep my data', variant: 'secondary', onPress: () => setConfirmDelete(false) },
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
  scrollContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 48,
    gap: Spacing.md,
  },
  header: {
    paddingBottom: Spacing.xs,
  },
  title: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  userCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.sm,
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  userNameText: {
    ...Typography.labelMd,
    color: Colors.text,
    fontWeight: '700',
  },
  userRoleText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
  },
  proBadge: {
    backgroundColor: Overlay.primaryGlow,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Rounded.sm,
  },
  proBadgeText: {
    color: Colors.primary,
    fontSize: 9,
    fontWeight: '800', fontFamily: 'Inter-Black',
  },
  groupHeader: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1.0,
    marginTop: Spacing.xs,
    paddingLeft: Spacing.xs,
  },
  groupCard: {
    padding: 0,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    height: Spacing.touchTarget,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    borderBottomColor: Overlay.fill,
    borderBottomWidth: 1,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingLabel: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
  settingValue: {
    ...Typography.labelMd,
    color: Colors.primary,
    fontWeight: '600',
  },
  chevron: {
    padding: 4,
    marginRight: -4,
  },
  logoutBtn: {
    marginTop: Spacing.md,
  },
  versionContainer: {
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  versionText: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    fontSize: 10,
    opacity: 0.5,
  },
});
