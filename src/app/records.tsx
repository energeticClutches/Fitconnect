import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Empty, Row, Screen, SearchField, Section } from '../design';
import { useStore } from '../core/store';
import { getDatabase } from '../database/database';
import { dateText, plural, unitLabel, weightText } from '../utils/format';
import { useProfile } from '../ui/hooks';
import { useQuery } from '../ui/useQuery';

interface Record { id: number; exercise_id: number; exercise_name: string; weight: number; reps: number; e1rm: number; achieved_at: string }

export default function Records() {
  const router = useRouter();
  const { unit } = useProfile();
  const [query, setQuery] = useState('');
  const records = useQuery(() => useStore.getState().getPersonalRecords() as Record[]);
  const muscles = useQuery(() => new Map(getDatabase().getAllSync<{ id: number; m: string }>('SELECT id, primary_muscle AS m FROM Exercise;').map((r) => [r.id, r.m])));
  const groups = useMemo(() => {
    const out = new Map<string, Record[]>();
    for (const r of records) {
      if (!r.exercise_name.toLowerCase().includes(query.trim().toLowerCase())) continue;
      const m = muscles.get(r.exercise_id) ?? 'Other';
      out.set(m, [...(out.get(m) ?? []), r]);
    }
    return [...out].sort((a, b) => a[0].localeCompare(b[0]));
  }, [records, muscles, query]);

  return (
    <Screen back title="Records" over={records.length ? plural(records.length, 'exercise') : undefined}>
      {records.length > 8 ? <SearchField value={query} onChange={setQuery} placeholder="Search your records" /> : null}
      {records.length === 0 ? <Section><Empty icon="record" title="No records yet" body="Your best set for each weighted exercise is kept here. The first time you log one, it becomes the record to beat." action="Choose a workout" onAction={() => router.navigate('/train')} /></Section> : null}
      {groups.map(([muscle, list]) => (
        <Section key={muscle} title={muscle}>
          {list.map((r) => (
            <Row key={r.id} title={r.exercise_name} detail={`${dateText(r.achieved_at)}. Estimated max ${weightText(r.e1rm || r.weight, unit)} ${unitLabel(unit)}`} value={weightText(r.weight, unit)} unit={`${unitLabel(unit)} × ${r.reps}`} onPress={() => router.push(`/exercises/${r.exercise_id}`)} />
          ))}
        </Section>
      ))}
    </Screen>
  );
}
