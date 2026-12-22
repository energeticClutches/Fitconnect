import React, { useMemo, useState } from 'react';
import { FlatList, Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Chip, Chips, Empty, Icon, IconBtn, Row, SearchField, Segmented, Sheet, Tap, Txt, space, useStyles } from '../design';
import type { Palette } from '../design';
import { NO_FILTERS, filterCount, searchExercises } from '../core/exerciseSearch';
import type { ExerciseRow } from '../core/exerciseSearch';
import { muscleSegments } from '../database/catalog';
import { useStore } from '../core/store';
import { recentExerciseIds } from '../data/analytics';
import { plural } from '../utils/format';
import { MuscleTile } from './bits';
import { useQuery } from './useQuery';

export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Bands', 'Olympic', 'Other'];
export const LEVEL_NAMES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const MUSCLE_ORDER = ['Chest', 'Upper Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Biceps', 'Triceps', 'Core', 'Calves', 'Lower Back', 'Rear Delts', 'Traps', 'Forearms', 'Obliques', 'Hip Flexors', 'Full Body'];
export const MUSCLES = MUSCLE_ORDER;

/** Search, muscle filters and the list. Used as the library itself and inside the picker. */
export function ExerciseBrowser({ onPick, onCreate, pickLabel }: { onPick: (e: ExerciseRow) => void; onCreate?: () => void; pickLabel?: string }) {
  const s = useStyles(sheet);
  const insets = useSafeAreaInsets();
  const userId = useStore((x) => x.user?.id ?? 0);
  const all = useQuery(() => useStore.getState().getExercises() as ExerciseRow[]);
  const recentIds = useQuery(() => recentExerciseIds(userId, 8), userId);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const set = (f: Partial<typeof filters>) => setFilters((old) => ({ ...old, ...f }));

  const list = useMemo(() => searchExercises(all, filters), [all, filters]);
  const plain = !filters.query && !filters.muscles.length && !filterCount(filters);
  const recent = plain ? recentIds.map((id) => all.find((e) => e.id === id)).filter((e): e is ExerciseRow => !!e) : [];
  const count = filterCount(filters);

  const item = (e: ExerciseRow) => (
    <View style={s.item}>
      <Row title={e.name} detail={[muscleSegments(e.category).join(', '), e.equipment].join('. ')} detailLines={1} lead={<MuscleTile muscle={e.primary_muscle} />}
        right={pickLabel ? <Icon name="plus" color="primary" /> : undefined} label={`${pickLabel ? `${pickLabel} ` : ''}${e.name}, ${e.category}, ${e.equipment}`} onPress={() => onPick(e)} />
    </View>
  );

  return (
    <View style={s.fill}>
      <View style={s.controls}>
        <View style={s.searchRow}>
          <View style={s.fill}><SearchField value={filters.query} onChange={(query) => set({ query })} placeholder="Search exercises or muscles" /></View>
          <Tap onPress={() => setOpen(true)} label={`Filters${count ? `, ${count} active` : ''}`} style={[s.filterBtn, count > 0 && s.filterOn]}>
            <Icon name="filter" color={count ? 'primary' : 'text'} />
          </Tap>
        </View>
        <View style={s.bleed}><Chips scroll options={MUSCLES} value={filters.muscles} onChange={(muscles) => set({ muscles })} /></View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item: e }) => item(e)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
        ListHeaderComponent={
          <View>
            {recent.length ? (
              <>
                <Txt v="bodyStrong" style={s.heading}>Recent</Txt>
                {recent.map((e) => <React.Fragment key={e.id}>{item(e)}</React.Fragment>)}
              </>
            ) : null}
            <Txt v="bodyStrong" style={s.heading}>{plain ? `All ${plural(list.length, 'exercise')}` : plural(list.length, 'exercise')}</Txt>
          </View>
        }
        ListEmptyComponent={
          <Empty icon="search" title="No match" body={onCreate ? 'Try fewer filters, or add it as your own exercise.' : 'Try fewer filters or another word.'}
            action={onCreate ? 'Add your own' : 'Clear filters'} onAction={onCreate ?? (() => setFilters(NO_FILTERS))} />
        }
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Filters" footer={
        <>
          <Btn title={`Show ${plural(list.length, 'exercise')}`} onPress={() => setOpen(false)} />
          <Btn title="Clear filters" kind="quiet" onPress={() => set({ equipment: [], levels: [], kind: null })} />
        </>
      }>
        <Txt v="bodyStrong">Equipment</Txt>
        <Chips options={EQUIPMENT} value={filters.equipment} onChange={(equipment) => set({ equipment })} />
        <Txt v="bodyStrong">Level</Txt>
        <Chips options={LEVEL_NAMES} value={filters.levels} onChange={(levels) => set({ levels })} />
        <Txt v="bodyStrong">Movement</Txt>
        <View style={s.searchRow}>
          {(['Compound', 'Isolation'] as const).map((k) => <Chip key={k} label={k} on={filters.kind === k} onPress={() => set({ kind: filters.kind === k ? null : k })} />)}
        </View>
      </Sheet>
    </View>
  );
}

export function ExercisePicker({ visible, title, onClose, onPick }: { visible: boolean; title: string; onClose: () => void; onPick: (e: ExerciseRow) => void }) {
  const s = useStyles(sheet);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[s.modal, { paddingTop: insets.top }]}>
        <View style={s.modalHead}>
          <Txt v="heading" style={s.fill}>{title}</Txt>
          <IconBtn name="close" label="Close" onPress={onClose} />
        </View>
        {visible ? <ExerciseBrowser pickLabel="Add" onPick={onPick} /> : null}
      </View>
    </Modal>
  );
}

/** Kept for forms that need one of a fixed list. */
export function OneOf<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  const s = useStyles(sheet);
  if (options.length <= 3) return <Segmented label={label} value={value} onChange={onChange} options={options.map((o) => ({ value: o, label: o }))} />;
  return <View style={s.wrap}>{options.map((o) => <Chip key={o} role="radio" label={o} on={o === value} onPress={() => onChange(o)} />)}</View>;
}

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  controls: { gap: space.xs, paddingHorizontal: space.md, paddingBottom: space.xs },
  searchRow: { flexDirection: 'row' as const, gap: space.xs },
  wrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.xs },
  bleed: { marginHorizontal: -space.md, paddingLeft: space.md },
  filterBtn: { width: 50, height: 50, borderRadius: 6, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center' as const, justifyContent: 'center' as const },
  filterOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
  heading: { paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  item: { borderTopWidth: 1, borderTopColor: c.line },
  modal: { flex: 1, backgroundColor: c.bg },
  modalHead: { flexDirection: 'row' as const, alignItems: 'center' as const, paddingLeft: space.md, paddingRight: space.xxs, minHeight: 56 },
});
