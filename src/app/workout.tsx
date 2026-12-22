import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import {
  Btn, Chip, Empty, Field, Icon, IconBtn, LoadRuler, Meter, NumField, Row, Section, Segmented, Sheet, Tap, Txt,
  confirm, radius, space, toast, useStyles, TOUCH,
} from '../design';
import type { Palette } from '../design';
import { useStore } from '../core/store';
import type { ExerciseSetState, WorkoutExerciseState } from '../core/sessionEdits';
import { restsAfter } from '../core/sessionEdits';
import { findSessionPr } from '../core/oneRepMax';
import { isLowerBody } from '../core/progression';
import { isTimedExercise } from '../core/timedExercises';
import { isWorkingSet, totalVolume } from '../core/workingSet';
import { primaryMuscleOf } from '../database/catalog';
import { sessionContext } from '../data/session';
import type { SessionContext } from '../data/session';
import { syncReminders } from '../data/reminders';
import { toDatabaseWeight, toDisplayWeight } from '../utils/unitConversion';
import { clock, compact, dateText, durationText, plural, setsText, unitLabel, weightIn } from '../utils/format';
import { ExercisePicker } from '../ui/ExerciseBrowser';
import { useProfile } from '../ui/hooks';
import { useRest } from '../ui/useRest';
import { refreshData } from '../ui/useQuery';

const doneCount = (e: WorkoutExerciseState) => e.sets.filter((s) => s.isCompleted).length;
const isDone = (e: WorkoutExerciseState) => e.sets.length > 0 && e.sets.every((s) => s.isCompleted);

export default function Workout() {
  const s = useStyles(sheet);
  useKeepAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, unit, settings } = useProfile();
  const session = useStore((x) => x.activeSession);
  const store = useStore.getState;
  const rest = useRest();
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<Record<number, number>>({});
  /** Set while leaving on purpose, so clearing the session does not also redirect. */
  const leaving = useRef(false);

  const exercises = useMemo(() => session?.exercises ?? [], [session]);
  const [open, setOpen] = useState<number | null>(() => {
    const i = exercises.findIndex((e) => !isDone(e));
    return i === -1 ? null : i;
  });
  const [picker, setPicker] = useState<'add' | number | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const [setMenuAt, setSetMenuAt] = useState<{ ex: number; set: number } | null>(null);
  const [finishing, setFinishing] = useState(false);

  // History cannot change while the workout is open, so it is read again only when the
  // exercises, unit or load steps do, not on every digit typed.
  const historyKey = `${unit}${settings.upperStep}${settings.lowerStep}|${exercises.map((e) => `${e.exerciseId}:${e.targetReps ?? ''}`).join(',')}`;
  const startTime = session?.startTime ?? 0;
  const context = useMemo(
    () => sessionContext(user.id, store().activeSession?.exercises ?? [], settings, startTime),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [historyKey, startTime],
  );

  useEffect(() => {
    if (!session && !leaving.current) router.replace('/today');
  }, [session, router]);

  const show = useCallback((i: number) => {
    setOpen(i);
    setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (tops.current[i] ?? 0) - 12), animated: true }), 60);
  }, []);

  if (!session) return null;

  const tick = (exIdx: number, setIdx: number) => {
    const ex = exercises[exIdx];
    const set = ex.sets[setIdx];
    if (set.isCompleted) {
      store().updateSet(exIdx, setIdx, { isCompleted: false });
      rest.stop();
      return;
    }
    // Ticking an untouched row logs what it is showing: today's target.
    const ghost = ghostOf(ex, setIdx, context.get(ex.exerciseId), unit);
    const reps = set.reps || ghost.reps;
    const weight = set.weight || ghost.weight;
    if (!reps) {
      toast(isTimedExercise(ex.name) ? 'Enter how many seconds you held first.' : 'Enter the reps you did first.');
      return;
    }
    store().updateSet(exIdx, setIdx, { weight, reps, isCompleted: true });

    const now = store().activeSession!.exercises;
    const group = ex.supersetGroup;
    const partner = group ? now.findIndex((e, i) => i !== exIdx && e.supersetGroup === group && doneCount(e) < doneCount(now[exIdx])) : -1;
    if (restsAfter(now, exIdx) || partner === -1) rest.start(ex.restSeconds || user.restTimerSeconds);
    const back = group ? now.findIndex((e) => e.supersetGroup === group && !isDone(e)) : -1;
    if (partner !== -1) show(partner);
    else if (back !== -1) show(back);
    else if (isDone(now[exIdx])) {
      const next = now.findIndex((e, i) => i > exIdx && !isDone(e));
      const any = next === -1 ? now.findIndex((e) => !isDone(e)) : next;
      if (any === -1) setOpen(null);
      else show(any);
    }
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    const removed = exercises[exIdx].sets[setIdx];
    setSetMenuAt(null);
    store().removeSetFromExercise(exIdx, setIdx);
    toast(`Set ${setIdx + 1} deleted.`, 'Undo', () => store().restoreSet(exIdx, setIdx, removed));
  };

  const removeExercise = async (i: number) => {
    const ex = exercises[i];
    setMenu(null);
    const logged = doneCount(ex);
    if (logged && !(await confirm({ title: `Remove ${ex.name}?`, body: `Its ${plural(logged, 'logged set')} will be lost.`, confirm: 'Remove', danger: true }))) return;
    store().removeExerciseFromSession(i);
    setOpen(null);
  };

  const discard = async () => {
    const logged = exercises.reduce((n, e) => n + doneCount(e), 0);
    setFinishing(false);
    if (logged && !(await confirm({ title: 'Discard this workout?', body: `${plural(logged, 'logged set')} will be deleted. This cannot be undone.`, confirm: 'Discard workout', danger: true }))) return;
    leaving.current = true;
    rest.stop();
    store().cancelWorkout();
    router.replace('/today');
  };

  const finish = (rating: number, notes: string) => {
    leaving.current = true;
    rest.stop();
    try {
      if (!store().finishWorkout(rating, notes)) throw new Error();
    } catch {
      leaving.current = false;
      toast('The workout could not be saved. Your sets are still here, so try again.');
      return;
    }
    refreshData();
    void syncReminders();
    router.replace('/summary');
  };

  const allDone = exercises.length > 0 && exercises.every(isDone);

  return (
    <View style={[s.page, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <View style={s.column}>
          <View style={s.head}>
            <IconBtn name="down" label="Minimise workout" onPress={() => router.replace('/today')} />
            <View style={s.fill}>
              <Txt v="smallStrong" c="textMuted" numberOfLines={1}>{session.name}</Txt>
              <Elapsed />
            </View>
            <Btn title="Finish" small kind={allDone ? 'success' : 'plain'} onPress={() => setFinishing(true)} />
          </View>

          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
            {exercises.length === 0 ? (
              <Section><Empty icon="train" title="Add your first exercise" body="Your last numbers appear next to each set, so most sets take one tap to log." /></Section>
            ) : null}
            {exercises.map((ex, i) => {
              const grouped = !!ex.supersetGroup;
              const joined = grouped && exercises[i - 1]?.supersetGroup === ex.supersetGroup;
              return (
                <View key={`${ex.exerciseId}-${i}`} onLayout={(e) => { tops.current[i] = e.nativeEvent.layout.y; }} style={joined && s.joined}>
                  {grouped && !joined ? <View style={s.super}><Icon name="link" size={16} color="primary" /><Txt v="smallStrong" c="primary">Superset: rest after both</Txt></View> : null}
                  {open === i
                    ? <OpenExercise ex={ex} index={i} ctx={context.get(ex.exerciseId)} unit={unit} settings={settings} onTick={(set) => tick(i, set)} onSetMenu={(set) => setSetMenuAt({ ex: i, set })} onMenu={() => setMenu(i)} onClose={() => setOpen(null)} />
                    : <ClosedExercise ex={ex} ctx={context.get(ex.exerciseId)} unit={unit} onPress={() => show(i)} />}
                </View>
              );
            })}
            <Btn title="Add exercise" icon="plus" kind="plain" onPress={() => setPicker('add')} />
          </ScrollView>

          <View style={{ paddingBottom: rest.deadline === null ? 0 : insets.bottom }}>
            {rest.deadline !== null ? (
              <View style={s.rest} accessibilityLabel={`Resting, ${rest.left} seconds left`}>
                <Meter value={rest.left / rest.total} color="target" />
                <View style={s.restRow}>
                  <Txt v="figureXl" style={s.fill}>{clock(rest.left)}</Txt>
                  <Btn title="−15" label="15 seconds less" small kind="plain" onPress={() => rest.extend(-15)} />
                  <Btn title="+30" label="30 seconds more" small kind="plain" onPress={() => rest.extend(30)} />
                  <Btn title="Skip rest" small kind="plain" onPress={rest.stop} />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>

      <ExercisePicker
        visible={picker !== null}
        title={typeof picker === 'number' ? `Swap ${exercises[picker]?.name ?? 'exercise'}` : 'Add exercise'}
        onClose={() => setPicker(null)}
        onPick={(e) => {
          if (typeof picker === 'number') { store().replaceExerciseInSession(picker, e.id); setPicker(null); show(picker); return; }
          store().addExerciseToSession(e.id);
          setPicker(null);
          show(exercises.length);
        }}
      />

      <Sheet visible={menu !== null} onClose={() => setMenu(null)} title={menu !== null ? exercises[menu]?.name ?? '' : ''}>
        {menu !== null && exercises[menu] ? (
          <Section>
            <Row icon="info" title="Instructions and history" onPress={() => { const id = exercises[menu].exerciseId; setMenu(null); router.push(`/exercises/${id}`); }} />
            <Row icon="swap" title="Swap for another exercise" detail="Keeps the sets, reps and rest" onPress={() => { const i = menu; setMenu(null); setTimeout(() => setPicker(i), 250); }} />
            {exercises[menu].supersetGroup || exercises[menu + 1] ? (
              <Row icon="link" title={exercises[menu].supersetGroup ? 'Undo superset' : `Superset with ${exercises[menu + 1].name}`} onPress={() => { store().toggleSuperset(menu); setMenu(null); }} />
            ) : null}
            {menu > 0 ? <Row icon="up" title="Move up" onPress={() => { store().moveExerciseInSession(menu, -1); setMenu(null); setOpen(menu - 1); }} /> : null}
            {menu < exercises.length - 1 ? <Row icon="down" title="Move down" onPress={() => { store().moveExerciseInSession(menu, 1); setMenu(null); setOpen(menu + 1); }} /> : null}
            <Row icon="trash" title="Remove from workout" danger onPress={() => void removeExercise(menu)} />
          </Section>
        ) : null}
      </Sheet>

      <SetSheet at={setMenuAt} set={setMenuAt ? exercises[setMenuAt.ex]?.sets[setMenuAt.set] : undefined} onClose={() => setSetMenuAt(null)}
        onChange={(f) => setMenuAt && store().updateSet(setMenuAt.ex, setMenuAt.set, f)} onDelete={() => setMenuAt && removeSet(setMenuAt.ex, setMenuAt.set)} />

      <FinishSheet visible={finishing} onClose={() => setFinishing(false)} exercises={exercises} unit={unit} onFinish={finish} onDiscard={() => void discard()} />
    </View>
  );
}

function Elapsed() {
  const seconds = useStore((x) => x.elapsedSeconds);
  return <Txt v="heading" accessibilityLabel={`Elapsed ${durationText(seconds)}`}>{clock(seconds)}</Txt>;
}

const targetLine = (ex: WorkoutExerciseState): string => {
  const reps = ex.targetReps ? ` × ${ex.targetReps.replace('-', '–')}${isTimedExercise(ex.name) ? ' s' : ''}` : '';
  return `${plural(ex.targetSets ?? ex.sets.length, 'set')}${reps}`;
};

function ClosedExercise({ ex, ctx, unit, onPress }: { ex: WorkoutExerciseState; ctx?: SessionContext; unit: string; onPress: () => void }) {
  const done = isDone(ex);
  const logged = ex.sets.filter(isWorkingSet).map((x) => ({ weight: toDatabaseWeight(x.weight, unit), reps: x.reps }));
  return (
    <Section>
      <Row
        title={ex.name}
        icon={done ? 'check' : undefined}
        detail={logged.length ? setsText(logged, unit, isTimedExercise(ex.name)) : targetLine(ex)}
        value={!done && ctx?.rec.weightKg ? String(weightIn(ctx.rec.weightKg, unit)) : undefined}
        valueColor={ctx?.rec.change ? 'targetText' : 'text'}
        unit={unitLabel(unit)}
        onPress={onPress}
        right={<Icon name="down" size={18} color="textFaint" />}
      />
    </Section>
  );
}

/**
 * What an empty row stands for, in display units: today's target, at the weight already
 * used this session if the lifter chose a different one.
 */
const ghostOf = (ex: WorkoutExerciseState, set: number, ctx: SessionContext | undefined, unit: string): { weight: number; reps: number } => {
  if (ex.sets[set].isWarmup) return { weight: 0, reps: 0 };
  const earlier = ex.sets.slice(0, set).filter(isWorkingSet).pop();
  const rec = ctx?.rec;
  if (!rec || rec.action === 'baseline') return { weight: earlier?.weight ?? 0, reps: 0 };
  return { weight: earlier?.weight ?? weightIn(rec.weightKg ?? 0, unit), reps: rec.reps };
};

function OpenExercise({ ex, index, ctx, unit, settings, onTick, onSetMenu, onMenu, onClose }: {
  ex: WorkoutExerciseState; index: number; ctx?: SessionContext; unit: string; settings: { upperStep: number; lowerStep: number };
  onTick: (set: number) => void; onSetMenu: (set: number) => void; onMenu: () => void; onClose: () => void;
}) {
  const s = useStyles(sheet);
  const store = useStore.getState;
  const [why, setWhy] = useState(false);
  const timed = isTimedExercise(ex.name);
  const rec = ctx?.rec;
  const suggested = rec?.weightKg ? weightIn(rec.weightKg, unit) : null;
  const bodyweight = ex.equipment === 'Bodyweight';

  // The set that currently stands as a record, by the same rule that saves it.
  const record = useMemo(() => {
    if (!ctx?.records.length) return -1;
    const sets = ex.sets.map((x, i) => ({ i, weight: toDatabaseWeight(x.weight, unit), reps: x.reps, ok: isWorkingSet(x) })).filter((x) => x.ok);
    const pr = findSessionPr(sets, ctx.records, { quantize: (kg) => toDisplayWeight(kg, unit) });
    return pr ? sets.find((x) => x.weight === pr.weight && x.reps === pr.reps)?.i ?? -1 : -1;
  }, [ctx, ex.sets, unit]);


  let number = 0;
  return (
    <Section>
      <View style={s.exHead}>
        <Tap onPress={onClose} label={`${ex.name}, collapse`} style={s.exTitle}>
          <Txt v="heading">{ex.name}</Txt>
          <Txt v="small" c="textMuted">
            {targetLine(ex)}{ctx?.lastDate ? `. ${dateText(ctx.lastDate, { weekday: false })}: ${setsText(ctx.last, unit, timed)}` : '. First time'}
          </Txt>
        </Tap>
        <IconBtn name="more" label={`Options for ${ex.name}`} onPress={onMenu} />
      </View>

      {rec ? (
        <View style={s.suggest}>
          {suggested ? <LoadRuler today={suggested} last={rec.previousWeightKg ? weightIn(rec.previousWeightKg, unit) : null} best={ctx?.bestKg ? weightIn(ctx.bestKg, unit) : null}
            step={isLowerBody(primaryMuscleOf(ex.category)) ? settings.lowerStep : settings.upperStep} unit={unitLabel(unit)} /> : null}
          <View style={s.suggestRow}>
            <Tap onPress={() => setWhy(!why)} state={{ expanded: why }} label={`${rec.headline}. ${why ? rec.reason : 'Show why'}`} style={s.fill}>
              <Txt v="bodyStrong">{rec.headline}{suggested && !rec.headline.includes('aim for') ? `, ${rec.reps} reps` : ''}</Txt>
              {why || rec.action === 'baseline' ? <Txt v="small" c="textMuted">{rec.reason}</Txt> : <Txt v="small" c="primary">Why this weight?</Txt>}
            </Tap>
          </View>
        </View>
      ) : null}

      <View style={s.table}>
        <View style={s.setRow}>
          <Txt v="caption" c="textMuted" center style={s.colSet}>Set</Txt>
          <Txt v="caption" c="textMuted" center style={s.colWeight}>{bodyweight ? `Added ${unitLabel(unit)}` : unitLabel(unit)}</Txt>
          <Txt v="caption" c="textMuted" center style={s.colReps}>{timed ? 'Seconds' : 'Reps'}</Txt>
          <Txt v="caption" c="textMuted" center style={s.colTick}>Done</Txt>
        </View>
        {ex.sets.map((x, i) => {
          if (!x.isWarmup) number++;
          const ghost = ghostOf(ex, i, ctx, unit);
          const mark = x.isWarmup ? 'W' : x.isDrop ? 'D' : x.isFailure ? 'F' : String(number);
          return (
            <View key={i} style={[s.setRow, s.setBody, x.isCompleted && s.setDone]}>
              <Tap onPress={() => onSetMenu(i)} label={`Set ${i + 1} options`} style={s.setNo}>
                <Txt v="figure" c={x.isWarmup || x.isDrop || x.isFailure ? 'warning' : x.isCompleted ? 'success' : 'text'}>{mark}</Txt>
                {x.rpe ? <Txt v="caption" c="textMuted">@{x.rpe}</Txt> : null}
              </Tap>
              <NumField decimal value={x.weight} placeholder={String(ghost.weight)} label={`Weight for set ${i + 1} of ${ex.name}`}
                onCommit={(weight) => store().updateSet(index, i, { weight })} style={[s.colWeight, x.isCompleted && s.fieldDone]} />
              <NumField value={x.reps} placeholder={String(ghost.reps)} label={`${timed ? 'Seconds' : 'Reps'} for set ${i + 1} of ${ex.name}`}
                onCommit={(reps) => store().updateSet(index, i, { reps })} style={[s.colReps, x.isCompleted && s.fieldDone]} />
              <View style={s.colTick}>
                <Tap role="checkbox" state={{ checked: x.isCompleted }} buzz={x.isCompleted ? 'light' : 'success'} onPress={() => onTick(i)} label={`Set ${i + 1} done`} style={[s.tick, x.isCompleted && s.tickOn]}>
                  <Icon name="check" size={24} color={x.isCompleted ? 'onSuccess' : 'textFaint'} />
                </Tap>
              </View>
              {record === i ? <View style={s.record}><Icon name="record" size={16} color="targetText" /><Txt v="smallStrong" c="targetText">New record</Txt></View> : null}
            </View>
          );
        })}
      </View>
      <Tap onPress={() => store().addSetToExercise(index)} buzz="light" style={s.addSet} label={`Add a set to ${ex.name}`}>
        <Icon name="plus" size={18} color="primary" /><Txt v="smallStrong" c="primary">Add set</Txt>
      </Tap>
    </Section>
  );
}

const RPE = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];
type SetKind = 'work' | 'warm' | 'drop' | 'fail';

function SetSheet({ at, set, onClose, onChange, onDelete }: { at: { set: number } | null; set?: ExerciseSetState; onClose: () => void; onChange: (f: Partial<ExerciseSetState>) => void; onDelete: () => void }) {
  const s = useStyles(sheet);
  const kind: SetKind = set?.isWarmup ? 'warm' : set?.isDrop ? 'drop' : set?.isFailure ? 'fail' : 'work';
  return (
    <Sheet visible={!!at && !!set} onClose={onClose} title={`Set ${(at?.set ?? 0) + 1}`} footer={<><Btn title="Done" onPress={onClose} /><Btn title="Delete set" kind="danger" icon="trash" onPress={onDelete} /></>}>
      <Segmented label="Kind of set" value={kind} onChange={(k) => onChange({ isWarmup: k === 'warm', isDrop: k === 'drop', isFailure: k === 'fail' })}
        options={[{ value: 'work', label: 'Working' }, { value: 'warm', label: 'Warm-up' }, { value: 'drop', label: 'Drop' }, { value: 'fail', label: 'To failure' }]} />
      <Txt v="small" c="textMuted">Warm-ups do not count toward volume or records. Drop sets count toward volume, but not toward your next suggested weight.</Txt>
      <Txt v="bodyStrong">Effort (RPE)</Txt>
      <View style={s.wrap}>
        {RPE.map((r) => <Chip key={r} role="radio" label={String(r)} on={set?.rpe === r} onPress={() => onChange({ rpe: set?.rpe === r ? null : r })} />)}
      </View>
      <Txt v="small" c="textMuted">10 means nothing left. 8 means two more reps were possible.</Txt>
    </Sheet>
  );
}

const EFFORT = ['', 'Very easy', 'Easy', 'Easy', 'Moderate', 'Moderate', 'Hard', 'Hard', 'Very hard', 'Near my limit', 'All out'];

function FinishSheet({ visible, onClose, exercises, unit, onFinish, onDiscard }: { visible: boolean; onClose: () => void; exercises: WorkoutExerciseState[]; unit: string; onFinish: (rating: number, notes: string) => void; onDiscard: () => void }) {
  const s = useStyles(sheet);
  const seconds = useStore((x) => (visible ? x.elapsedSeconds : 0));
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState('');
  const sets = exercises.flatMap((e) => e.sets);
  const logged = sets.filter((x) => x.isCompleted).length;
  const left = sets.length - logged;
  return (
    <Sheet visible={visible} onClose={onClose} title="Finish workout" footer={
      <>
        <Btn title="Save workout" kind="success" disabled={!logged} onPress={() => onFinish(rating, notes.trim())} />
        <Btn title="Discard workout" kind="danger" onPress={onDiscard} />
      </>
    }>
      <Txt c="textMuted">
        {logged ? `${plural(logged, 'set')}, ${compact(totalVolume(sets))} ${unitLabel(unit)} in ${durationText(seconds)}.${left ? ` ${plural(left, 'set')} not ticked will be left out of your totals.` : ''}` : 'Tick at least one set to save this workout.'}
      </Txt>
      <Txt v="bodyStrong">How hard was it?{rating ? ` ${EFFORT[rating]}` : ''}</Txt>
      <View style={s.scale} accessibilityRole="radiogroup" accessibilityLabel="Session effort">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <View key={n} style={s.fill}>
            <Tap role="radio" state={{ checked: rating === n }} buzz="select" label={`${n}, ${EFFORT[n]}`} onPress={() => setRating(rating === n ? 0 : n)} style={[s.scaleCell, n <= rating && s.scaleOn]}>
              <Txt v="figure" c={n <= rating ? 'onPrimary' : 'textMuted'}>{n}</Txt>
            </Tap>
          </View>
        ))}
      </View>
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline maxLength={500} placeholder="Sleep, pain, anything to remember" />
    </Sheet>
  );
}

const sheet = (c: Palette) => ({
  page: { flex: 1, backgroundColor: c.bg },
  fill: { flex: 1 },
  column: { flex: 1, width: '100%' as const, maxWidth: 680, alignSelf: 'center' as const },
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xxs, paddingLeft: space.xxs, paddingRight: space.md, minHeight: 64, borderBottomWidth: 1, borderBottomColor: c.line },
  content: { padding: space.md, gap: space.sm, paddingBottom: space.xxl },
  joined: { marginTop: -space.xs },
  super: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xxs, paddingBottom: space.xxs },
  exHead: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, paddingLeft: space.md, paddingTop: space.xs },
  exTitle: { flex: 1, gap: 2, paddingVertical: space.xs },
  suggest: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
  suggestRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  table: { paddingBottom: space.xxs },
  setRow: { flexDirection: 'row' as const, alignItems: 'center' as const, flexWrap: 'wrap' as const, gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.xs },
  setBody: { paddingVertical: space.xs - 2 },
  setDone: { backgroundColor: c.successSoft },
  setNo: { width: 44, minHeight: TOUCH, alignItems: 'center' as const, justifyContent: 'center' as const },
  colSet: { width: 44 },
  colWeight: { flex: 1.3 },
  colReps: { flex: 1 },
  colTick: { width: 60 },
  fieldDone: { backgroundColor: 'transparent' },
  tick: { height: TOUCH, borderRadius: radius.sm, borderWidth: 1.5, borderColor: c.lineStrong, alignItems: 'center' as const, justifyContent: 'center' as const },
  tickOn: { backgroundColor: c.successFill, borderColor: c.successFill },
  record: { flexBasis: '100%' as const, flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xxs, paddingLeft: 52 },
  addSet: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space.xxs, minHeight: TOUCH },
  rest: { backgroundColor: c.raised, borderTopWidth: 1, borderTopColor: c.lineStrong, padding: space.md, paddingTop: space.sm, gap: space.xs },
  restRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs },
  wrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.xs },
  scale: { flexDirection: 'row' as const, gap: 3 },
  scaleCell: { height: 48, borderRadius: 4, backgroundColor: c.sunken, alignItems: 'center' as const, justifyContent: 'center' as const },
  scaleOn: { backgroundColor: c.primaryFill },
});
