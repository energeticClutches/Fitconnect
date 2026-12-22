import { useMemo, useState } from 'react';
import { Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Empty, Icon, Row, Screen, Section } from '../design';
import { shoppingList } from '../core/nutrition';
import { mealsBetween } from '../data/nutrition';
import { mondayOf } from '../data/analytics';
import { addDaysToDateStr, todayLocalStr } from '../utils/dateUtils';
import { dateText, plural } from '../utils/format';
import { useQuery } from '../ui/useQuery';

const amount = (x: { portion: string; servings: number; grams: number }) => `${x.servings} × ${x.portion}${x.grams ? `, ${x.grams >= 1000 ? `${+(x.grams / 1000).toFixed(2)} kg` : `${Math.round(x.grams)} g`} in all` : ''}`;

/** Everything planned from today, or the chosen week's Monday, to that week's Sunday. */
export default function Shopping() {
  const router = useRouter();
  const from = useLocalSearchParams<{ from?: string }>().from ?? todayLocalStr();
  const to = addDaysToDateStr(mondayOf(from), 6);
  const meals = useQuery(() => mealsBetween(from, to).filter((m) => !m.eaten), from);
  const items = useMemo(() => shoppingList(meals), [meals]);
  const [got, setGot] = useState<string[]>([]);

  const share = () => Share.share({ message: items.filter((i) => !got.includes(i.name)).map((i) => `${i.name}: ${amount(i)}`).join('\n') }).catch(() => undefined);
  return (
    <Screen back title="Shopping list" over={`${dateText(from)} to ${dateText(to)}`} footer={items.length ? <Btn title="Share list" icon="export" kind="plain" disabled={got.length === items.length} onPress={() => void share()} /> : undefined}>
      {items.length ? (
        <Section title={got.length ? `${plural(items.length - got.length, 'item')} left` : plural(items.length, 'item')}>
          {items.map((i) => {
            const on = got.includes(i.name);
            return <Row key={i.name} title={i.name} detail={amount(i)} lead={<Icon name={on ? 'check' : 'plus'} color={on ? 'success' : 'textFaint'} />} onPress={() => setGot(on ? got.filter((g) => g !== i.name) : [...got, i.name])} right={<></>} label={`${i.name}, ${amount(i)}${on ? ', in the basket' : ''}`} />;
          })}
        </Section>
      ) : (
        <Section><Empty icon="fuel" title="Nothing to buy" body="Plan meals for this week and their ingredients are added up here." action="Plan meals" onAction={() => router.navigate('/fuel')} /></Section>
      )}
    </Screen>
  );
}
