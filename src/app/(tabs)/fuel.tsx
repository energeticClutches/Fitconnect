import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Empty, Field, Icon, IconBtn, Meter, NumRow, Row, Screen, SearchField, Section, Sheet, StepperRow, Tap, Txt, errorText, radius, space, toast, useStyles } from '../../design';
import type { Palette } from '../../design';
import { useStore } from '../../core/store';
import { MEAL_SLOTS, nutritionTargets, sumMacros } from '../../core/nutrition';
import type { MealSlot } from '../../core/nutrition';
import { addFood, addMeal, copyDay, listFoods, mealsBetween, removeMeal, setMealEaten, updateMeal } from '../../data/nutrition';
import type { Food, MealEntry } from '../../data/nutrition';
import { mondayOf } from '../../data/analytics';
import { addDaysToDateStr, parseLocalDateStr, todayLocalStr } from '../../utils/dateUtils';
import { DAYS_LONG, dateText, grouped, plural, relativeDay } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { mutate, useQuery } from '../../ui/useQuery';

const servingText = (n: number, portion: string) => (n === 1 ? portion : `${n} × ${portion}`);

export default function Fuel() {
  const s = useStyles(sheet);
  const router = useRouter();
  const { user, preferences } = useProfile();
  const stats = useStore((x) => x.latestStats)!;
  const today = todayLocalStr();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState<MealSlot | null>(null);
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [servings, setServings] = useState(1);

  const monday = mondayOf(date);
  const week = useQuery(() => mealsBetween(monday, addDaysToDateStr(monday, 6)), monday);
  const meals = week.filter((m) => m.date === date);
  const plan = sumMacros(meals);
  const eaten = sumMacros(meals.filter((m) => m.eaten));
  const auto = nutritionTargets({ age: stats.age, weightKg: stats.weight, heightCm: stats.height, trainingDays: user.scheduledWorkoutDays.length, goal: user.goal, sex: preferences.sex });
  const target = { ...auto, kcal: preferences.kcalTarget ?? auto.kcal, protein: preferences.proteinTarget ?? auto.protein };
  const past = date < today;

  const copy = () => {
    const days = 6 - ((parseLocalDateStr(date).getDay() + 6) % 7) || 7;
    const n = mutate(() => copyDay(date, days));
    toast(n ? `Copied to ${plural(n, 'day')}. Days that already had meals were left alone.` : 'Those days already have meals, so nothing was changed.');
  };

  return (
    <Screen title="Fuel" over={relativeDay(date)} actions={<IconBtn name="list" label="Shopping list" onPress={() => router.push(`/shopping?from=${monday < today ? today : monday}`)} />}>
      <View style={s.week}>
        <IconBtn name="back" label="Previous week" onPress={() => setDate(addDaysToDateStr(date, -7))} />
        {Array.from({ length: 7 }, (_, i) => addDaysToDateStr(monday, i)).map((d) => {
          const has = week.some((m) => m.date === d);
          return (
            <View key={d} style={s.fill}>
              <Tap onPress={() => setDate(d)} buzz="select" state={{ selected: d === date }} label={`${dateText(d)}${has ? ', planned' : ''}`} style={[s.day, d === date && s.dayOn]}>
                <Txt v="caption" c={d === date ? 'primary' : 'textMuted'}>{DAYS_LONG[parseLocalDateStr(d).getDay()][0]}</Txt>
                <Txt v="figure" c={d === date ? 'primary' : 'text'}>{Number(d.slice(8))}</Txt>
                <View style={[s.dot, has && s.dotOn]} />
              </Tap>
            </View>
          );
        })}
        <IconBtn name="next" label="Next week" onPress={() => setDate(addDaysToDateStr(date, 7))} />
      </View>

      <Section title={past || date === today ? 'Eaten' : 'Planned'} action="Targets" onAction={() => router.push('/settings/nutrition')}>
        <Block>
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => {
            const now = date > today ? plan[k] : eaten[k];
            const name = { kcal: 'Energy', protein: 'Protein', carbs: 'Carbohydrate', fat: 'Fat' }[k];
            const unit = k === 'kcal' ? 'kcal' : 'g';
            return (
              <View key={k} style={{ gap: space.xxs }}>
                <View style={s.between}>
                  <Txt v={k === 'kcal' || k === 'protein' ? 'bodyStrong' : 'small'}>{name}</Txt>
                  <Txt v="small" c="textMuted"><Txt v="smallStrong">{grouped(now)}</Txt> of {grouped(target[k])} {unit}{date === today && plan[k] > now ? `, ${grouped(plan[k])} planned` : ''}</Txt>
                </View>
                <Meter value={now / Math.max(1, target[k])} color={k === 'protein' && now >= target[k] ? 'successFill' : 'primary'} label={name} />
              </View>
            );
          })}
        </Block>
      </Section>

      {MEAL_SLOTS.map((slot) => {
        const list = meals.filter((m) => m.slot === slot);
        return (
          <Section key={slot} title={slot} action="Add food" onAction={() => setAdding(slot)}>
            {list.map((m) => (
              <View key={m.entryId} style={s.meal}>
                <Tap role="checkbox" state={{ checked: !!m.eaten }} buzz={m.eaten ? 'light' : 'success'} label={`${m.name} eaten`} onPress={() => mutate(() => setMealEaten(m.entryId, !m.eaten))} style={s.checkSlot}>
                  <View style={[s.check, !!m.eaten && s.checkOn]}>{m.eaten ? <Icon name="check" size={18} color="onSuccess" /> : null}</View>
                </Tap>
                <View style={s.fill}>
                  <Row title={m.name} detail={`${servingText(m.servings, m.portion)}. ${Math.round(m.protein * m.servings)} g protein`} value={grouped(m.kcal * m.servings)} unit="kcal" onPress={() => { setEditing(m); setServings(m.servings); }} />
                </View>
              </View>
            ))}
            {list.length === 0 ? <Row icon="plus" title={`Plan ${slot.toLowerCase()}`} onPress={() => setAdding(slot)} right={<View />} /> : null}
          </Section>
        );
      })}

      {meals.length ? <Btn title={`Copy ${relativeDay(date).toLowerCase() === 'today' ? 'today' : DAYS_LONG[parseLocalDateStr(date).getDay()]} to the rest of the week`} icon="copy" kind="plain" onPress={copy} /> : null}
      <Txt v="small" c="textMuted">Food values are typical figures for home portions, so treat totals as a guide. Targets are an estimate from your age, height, weight and training days.</Txt>

      <FoodSheet slot={adding} onClose={() => setAdding(null)} onAdd={(food, n) => { mutate(() => addMeal(date, adding!, food.id, n)); toast(`${food.name} added to ${adding!.toLowerCase()}.`); setAdding(null); }} />

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? ''} footer={
        <>
          <Btn title="Save" onPress={() => { mutate(() => updateMeal(editing!.entryId, servings)); setEditing(null); }} />
          <Btn title="Remove from this meal" kind="danger" onPress={() => { mutate(() => removeMeal(editing!.entryId)); setEditing(null); }} />
        </>
      }>
        {editing ? <Servings food={editing} value={servings} onChange={setServings} /> : null}
      </Sheet>
    </Screen>
  );
}

function Servings({ food, value, onChange }: { food: Food; value: number; onChange: (n: number) => void }) {
  return (
    <>
      <Section><StepperRow label="Servings" detail={`${food.portion}${food.grams ? `, ${food.grams} g` : ''}`} value={value} min={0.5} max={10} step={0.5} onChange={onChange} /></Section>
      <Txt c="textMuted">{grouped(food.kcal * value)} kcal, {Math.round(food.protein * value)} g protein, {Math.round(food.carbs * value)} g carbohydrate, {Math.round(food.fat * value)} g fat</Txt>
    </>
  );
}

const BLANK = { name: '', portion: '', grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 };

function FoodSheet({ slot, onClose, onAdd }: { slot: MealSlot | null; onClose: () => void; onAdd: (f: Food, servings: number) => void }) {
  const foods = useQuery(listFoods);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const [servings, setServings] = useState(1);
  const [own, setOwn] = useState<typeof BLANK | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useMemo(() => foods.filter((f) => query.trim().toLowerCase().split(/\s+/).every((w) => f.name.toLowerCase().includes(w))), [foods, query]);

  const reset = () => { setQuery(''); setPicked(null); setServings(1); setOwn(null); setError(null); };
  const close = () => { reset(); onClose(); };
  const saveOwn = () => {
    if (!own!.name.trim()) return setError('Give the food a name.');
    if (!own!.kcal && !own!.protein && !own!.carbs && !own!.fat) return setError('Enter at least one value from the label.');
    try {
      const id = mutate(() => addFood(own!));
      setPicked({ ...own!, name: own!.name.trim(), portion: own!.portion.trim() || '1 serving', id, is_custom: 1 });
      setOwn(null);
      setError(null);
    } catch (e) {
      setError(errorText(e, 'That food could not be saved.'));
    }
  };

  if (own) {
    const set = (c: Partial<typeof BLANK>) => { setOwn({ ...own, ...c }); setError(null); };
    return (
      <Sheet visible={!!slot} onClose={close} title="Your own food" footer={<Btn title="Save food" onPress={saveOwn} />}>
        <Field label="Name" value={own.name} onChangeText={(name) => set({ name })} error={error} maxLength={50} />
        <Field label="One serving is" value={own.portion} onChangeText={(portion) => set({ portion })} placeholder="1 bowl, 100 g, 1 scoop" maxLength={30} />
        <Section title="Per serving">
          <NumRow label="Energy" unit="kcal" value={own.kcal} onCommit={(kcal) => set({ kcal })} />
          <NumRow label="Protein" unit="g" decimal value={own.protein} onCommit={(protein) => set({ protein })} />
          <NumRow label="Carbohydrate" unit="g" decimal value={own.carbs} onCommit={(carbs) => set({ carbs })} />
          <NumRow label="Fat" unit="g" decimal value={own.fat} onCommit={(fat) => set({ fat })} />
        </Section>
      </Sheet>
    );
  }
  if (picked) {
    return (
      <Sheet visible={!!slot} onClose={close} title={picked.name} footer={<><Btn title={`Add to ${slot?.toLowerCase() ?? 'meal'}`} onPress={() => { onAdd(picked, servings); reset(); }} /><Btn title="Choose another food" kind="quiet" onPress={() => setPicked(null)} /></>}>
        <Servings food={picked} value={servings} onChange={setServings} />
      </Sheet>
    );
  }
  return (
    <Sheet visible={!!slot} onClose={close} title={`Add to ${slot?.toLowerCase() ?? 'meal'}`} tall>
      <SearchField value={query} onChange={setQuery} placeholder="Search foods" />
      <Section>
        <Row icon="plus" title="Add your own food" detail="From a label or recipe" onPress={() => setOwn({ ...BLANK, name: query })} />
      </Section>
      <FlatList data={list} scrollEnabled={false} keyExtractor={(f) => String(f.id)} renderItem={({ item: f }) => <Row title={f.name} detail={`${f.portion}. ${Math.round(f.protein)} g protein`} value={grouped(f.kcal)} unit="kcal" onPress={() => setPicked(f)} />}
        ListEmptyComponent={<Empty icon="search" title="Not in the list" body="Add it once and it is here from then on." />} />
    </Sheet>
  );
}

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  between: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'baseline' as const },
  week: { flexDirection: 'row' as const, alignItems: 'center' as const, marginHorizontal: -space.sm },
  day: { alignItems: 'center' as const, paddingVertical: space.xs, borderRadius: radius.sm, gap: 1 },
  dayOn: { backgroundColor: c.primarySoft },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dotOn: { backgroundColor: c.textMuted },
  meal: { flexDirection: 'row' as const, alignItems: 'center' as const },
  checkSlot: { paddingLeft: space.md, minHeight: 60, justifyContent: 'center' as const },
  check: { width: 30, height: 30, borderRadius: radius.sm, borderWidth: 1.5, borderColor: c.lineStrong, alignItems: 'center' as const, justifyContent: 'center' as const },
  checkOn: { backgroundColor: c.successFill, borderColor: c.successFill },
});
