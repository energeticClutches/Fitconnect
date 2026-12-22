import { useState } from 'react';
import { Block, Btn, LineChart, NumRow, Row, Screen, Section, Txt, toast } from '../design';
import { useStore } from '../core/store';
import { bodyweightHistory } from '../data/profile';
import { toDatabaseWeight } from '../utils/unitConversion';
import { dateText, unitLabel, weightIn, weightText } from '../utils/format';
import { useProfile } from '../ui/hooks';
import { mutate, useQuery } from '../ui/useQuery';

export default function Bodyweight() {
  const { user, unit } = useProfile();
  const history = useQuery(() => bodyweightHistory(user.id), unit);
  const [value, setValue] = useState(0);
  const kg = toDatabaseWeight(value, unit);
  const ok = kg >= 30 && kg <= 300;
  const last = history[history.length - 1];
  const save = () => {
    mutate(() => useStore.getState().logBodyweight(kg));
    setValue(0);
    toast('Bodyweight logged.');
  };
  return (
    <Screen back title="Bodyweight">
      <Section note="Logging again on the same day replaces that day’s entry in the chart.">
        <NumRow label="Today" unit={unitLabel(unit)} decimal value={value} placeholder={last ? weightText(last.weight, unit) : '0'} onCommit={setValue} />
        <Block>
          {value > 0 && !ok ? <Txt v="small" c="danger">Check the number: it should be between {weightText(30, unit)} and {weightText(300, unit)} {unitLabel(unit)}.</Txt> : null}
          <Btn title="Log weight" disabled={!ok} onPress={save} />
        </Block>
      </Section>
      <Section title="Over time">
        <Block><LineChart name="Bodyweight" unit={unitLabel(unit)} format={String} data={history.map((h) => ({ label: dateText(h.date, { weekday: false }), value: weightIn(h.weight, unit) }))} /></Block>
      </Section>
      <Section title="Entries">
        {[...history].reverse().slice(0, 60).map((h) => <Row key={h.date} title={dateText(h.date)} value={weightText(h.weight, unit)} unit={unitLabel(unit)} />)}
      </Section>
    </Screen>
  );
}
