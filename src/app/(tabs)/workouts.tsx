import React, { useCallback, useState } from 'react';
import { Button, ConfirmSheet, EmptyState, Reveal, Toast, Touchable, useActiveSessionGuard } from '../../shared';
import { StyleSheet, Text, View, FlatList, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { getDatabase } from '../../database/database';
import { useStore } from '../../core/store';
import { Colors, Rounded, Typography, Spacing, Overlay } from '../../constants/theme';
import { GlassCard } from '../../shared/GlassCard';
import { Input } from '../../shared/Input';

interface TemplateItem {
  id: number;
  name: string;
  description: string;
  category: string;
  last_performed_at: string | null;
}

export default function WorkoutTemplates() {
  const router = useRouter();
  const startWorkout = useStore(state => state.startWorkout);
  const renameTemplate = useStore(state => state.renameTemplate);
  const deleteTemplate = useStore(state => state.deleteTemplate);
  const { guard, sheet } = useActiveSessionGuard();
  
  const [search, setSearch] = useState('');
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [now, setNow] = useState(() => Date.now());

  // Template management: which one the user opened the menu on, and which step
  // of renaming or deleting they are in.
  const [managing, setManaging] = useState<TemplateItem | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const closeRename = useCallback(() => {
    setRenaming(false);
    setManaging(null);
  }, []);

  // Reload on focus rather than once on mount: this is a tab screen that stays
  // mounted, so templates saved from the Smart Builder or from a finished session
  // never appeared until the app was restarted.
  useFocusEffect(
    useCallback(() => {
      const db = getDatabase();
      setTemplates(db.getAllSync<TemplateItem>('SELECT * FROM WorkoutTemplate ORDER BY id ASC;'));
      setNow(Date.now());
    }, [])
  );

  const handleStartTemplate = (name: string, templateId: number | null) => {
    guard(() => {
      startWorkout(name, templateId);
      router.push('/active-session');
    });
  };

  const getRelativeTimeString = (isoString: string | null) => {
    if (!isoString) return 'Never performed';
    const date = new Date(isoString);
    const diffMs = now - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Last performed: Today';
    if (diffDays === 1) return 'Last performed: Yesterday';
    if (diffDays < 7) return `Last performed: ${diffDays} days ago`;
    return `Last performed: ${date.toLocaleDateString()}`;
  };

  // description is nullable in the schema (and null for templates saved from a
  // generated workout with no description), so guard before lowercasing.
  const filteredTemplates = templates.filter(t =>
    (t.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (t.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Workout Templates</Text>
        <Text style={styles.subtitle}>Select a template or start fresh.</Text>
      </View>

      {/* Search Box */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search templates..."
          value={search}
          onChangeText={setSearch}
          prefix="🔍"
          style={styles.searchInput}
        />
      </View>

      {/* Templates List */}
      <FlatList
        data={filteredTemplates}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          /* Empty Workout Card */
          <Touchable 
            onPress={() => handleStartTemplate('Empty Workout', null)}
            style={styles.emptyCardContainer}
          >
            <GlassCard style={styles.templateCard} glow>
              <View style={styles.cardLeft}>
                <View style={styles.iconBg}>
                  <MaterialIcons name="add" size={24} color={Colors.primary} />
                </View>
                <View>
                  <Text style={styles.templateName}>Empty Workout</Text>
                  <Text style={styles.templateMeta}>Start from scratch</Text>
                </View>
              </View>
              <Touchable 
                style={styles.cardStartBtn}
                onPress={() => handleStartTemplate('Empty Workout', null)}
              >
                <MaterialIcons name="play-arrow" size={16} color={Colors.textFixedDark} />
                <Text style={styles.startBtnText}>Start</Text>
              </Touchable>
            </GlassCard>
          </Touchable>
        }
        renderItem={({ item, index }) => (
          <Reveal index={index}>
          <Touchable
            onPress={() => handleStartTemplate(item.name, item.id)}
            // A template was previously create-only: there was no way to rename
            // one or to remove a generated workout that turned out badly, so a
            // bad save was permanent. Long-press is the standard gesture for
            // acting on a list item without cluttering every row with a menu.
            haptic="heavy"
            onLongPress={() => setManaging(item)}
            style={styles.itemWrapper}
          >
            <GlassCard style={styles.templateCard}>
              <View style={styles.cardLeft}>
                <View style={styles.iconBg}>
                  <MaterialIcons 
                    name={
                      item.category === 'Push' ? 'fitness-center' :
                      item.category === 'Pull' ? 'sports-gymnastics' :
                      item.category === 'Legs' ? 'directions-run' : 'swap-vert'
                    } 
                    size={24} 
                    color={Colors.primary} 
                  />
                </View>
                <View style={styles.cardMetaContainer}>
                  <Text style={styles.templateName}>{item.name}</Text>
                  <Text style={styles.templateMeta}>{getRelativeTimeString(item.last_performed_at)}</Text>
                </View>
              </View>
              {/* An explicit affordance beside the long-press: a gesture nobody
                  can see is not a feature. */}
              <Touchable
                style={styles.manageBtn}
                onPress={() => setManaging(item)}
                accessibilityLabel={`Manage ${item.name}`}
              >
                <MaterialIcons name="more-vert" size={20} color={Colors.textTertiary} />
              </Touchable>
              <Touchable
                style={styles.ghostStartBtn}
                onPress={() => handleStartTemplate(item.name, item.id)}
                accessibilityLabel={`Start ${item.name}`}
              >
                <MaterialIcons name="play-arrow" size={20} color={Colors.text} />
              </Touchable>
            </GlassCard>
          </Touchable>
          </Reveal>
        )}
        ListEmptyComponent={
          search.trim() ? (
            <EmptyState
              icon="search-off"
              title="No templates match"
              body={`Nothing here is called "${search.trim()}". Try a different name, or start an empty workout above.`}
            />
          ) : (
            <EmptyState
              icon="playlist-add"
              title="No saved templates"
              body="Finish a workout and save it as a template, or build one with the smart builder, and it will appear here."
            />
          )
        }
      />

      {/* Manage sheet: rename or delete the long-pressed template. */}
      <ConfirmSheet
        // Hidden while either follow-up step is open, or this sheet stays
        // stacked in front of the confirmation and swallows the taps meant
        // for it.
        visible={managing !== null && !renaming && !confirmingDelete}
        onDismiss={() => setManaging(null)}
        icon="tune"
        title={managing?.name ?? 'Template'}
        message="Rename this template, or remove it from your list."
        actions={[
          {
            label: 'Rename',
            variant: 'primary',
            onPress: () => {
              setDraftName(managing?.name ?? '');
              setRenaming(true);
            },
          },
          { label: 'Delete', variant: 'danger', onPress: () => setConfirmingDelete(true) },
          { label: 'Cancel', variant: 'secondary', onPress: () => setManaging(null) },
        ]}
      />

      <ConfirmSheet
        visible={confirmingDelete}
        onDismiss={() => setConfirmingDelete(false)}
        icon="delete-outline"
        title={`Delete ${managing?.name ?? 'template'}?`}
        // Worth stating plainly: the sessions are the user's actual training
        // record, and WorkoutSession.template_id is ON DELETE SET NULL.
        message="The template is removed from this list. Workouts you have already completed from it are kept in your history."
        actions={[
          {
            label: 'Delete',
            variant: 'danger',
            onPress: () => {
              if (managing) {
                deleteTemplate(managing.id);
                setTemplates(prev => prev.filter(t => t.id !== managing.id));
                setToast(`${managing.name} deleted`);
              }
              setConfirmingDelete(false);
              setManaging(null);
            },
          },
          { label: 'Keep it', variant: 'secondary', onPress: () => setConfirmingDelete(false) },
        ]}
      />

      <Modal visible={renaming} transparent animationType="fade" onRequestClose={closeRename}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard} glow>
            <Text style={styles.modalTitle}>Rename Template</Text>
            <Input
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Template name"
              autoFocus
            />
            <View style={styles.modalBtnRow}>
              <Button title="Cancel" variant="secondary" onPress={closeRename} style={styles.modalBtn} />
              <Button
                title="Save"
                onPress={() => {
                  const trimmed = draftName.trim();
                  if (managing && trimmed) {
                    renameTemplate(managing.id, trimmed);
                    setTemplates(prev =>
                      prev.map(t => (t.id === managing.id ? { ...t, name: trimmed } : t))
                    );
                    setToast('Template renamed');
                  }
                  closeRename();
                }}
                style={styles.modalBtn}
              />
            </View>
          </GlassCard>
        </View>
      </Modal>

      <Toast visible={toast !== null} message={toast ?? ''} onHide={() => setToast(null)} />

      {sheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    gap: Spacing.base,
  },
  title: {
    ...Typography.headlineMd,
    color: Colors.text,
    fontWeight: '700',
  },
  subtitle: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
  },
  searchContainer: {
    paddingHorizontal: Spacing.marginMobile,
    marginTop: Spacing.md,
  },
  searchInput: {
    paddingLeft: Spacing.xs,
  },
  listContent: {
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.md,
    paddingBottom: 24,
    gap: Spacing.sm,
  },
  emptyCardContainer: {
    marginBottom: Spacing.sm,
  },
  itemWrapper: {
    marginBottom: Spacing.xs,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: Rounded.full,
    backgroundColor: Colors.surfaceDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: Overlay.fill,
    borderWidth: 1,
  },
  cardMetaContainer: {
    flex: 1,
  },
  templateName: {
    ...Typography.labelMd,
    color: Colors.text,
    fontWeight: '600',
  },
  templateMeta: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  cardStartBtn: {
    height: 36,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Rounded.default,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  startBtnText: {
    ...Typography.labelSm,
    color: Colors.textFixedDark,
    fontWeight: '700',
  },
  manageBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Overlay.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.marginMobile,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  modalTitle: {
    ...Typography.titleLg,
    color: Colors.text,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  modalBtn: {
    flex: 1,
  },
  ghostStartBtn: {
    width: 40,
    height: 40,
    borderRadius: Rounded.full,
    borderColor: Colors.surface,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
