import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Empty, IconBtn, Row, Screen, SearchField, Section, Txt, space, useTheme } from '../../design';
import { useStore } from '../../core/store';
import { MONTHS, compact, dateText, dayOf, durationText, plural, unitLabel, weightIn } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { useQuery } from '../../ui/useQuery';

interface Item { id: number; name: string; duration_seconds: number; volume: number; completed_at: string }

export default function History() {
  const router = useRouter();
  const { c } = useTheme();
  const { unit } = useProfile();
  const [query, setQuery] = useState('');
  const history = useQuery(() => useStore.getState().getHistory() as Item[]);

  const months = useMemo(() => {
    const out: { title: string; volume: number; data: Item[] }[] = [];
    for (const w of history) {
      if (query && !w.name.toLowerCase().includes(query.trim().toLowerCase())) continue;
      const [y, m] = dayOf(w.completed_at).split('-').map(Number);
      const title = `${MONTHS[m - 1]} ${y}`;
      if (out[out.length - 1]?.title !== title) out.push({ title, volume: 0, data: [] });
      out[out.length - 1].data.push(w);
      out[out.length - 1].volume += w.volume;
    }
    return out;
  }, [history, query]);

  if (!history.length) {
    return <Screen back title="History"><Section><Empty icon="history" title="No workouts yet" body="Every workout you finish is kept here with all its sets." action="Choose a workout" onAction={() => router.navigate('/train')} /></Section></Screen>;
  }
  return (
    <Screen back title="History" over={plural(history.length, 'workout')} noScroll actions={<IconBtn name="today" label="Calendar" onPress={() => router.push('/calendar')} />}>
      <View style={{ paddingHorizontal: space.md, paddingBottom: space.xs }}><SearchField value={query} onChange={setQuery} placeholder="Search by workout name" /></View>
      <SectionList
        sections={months} keyExtractor={(w) => String(w.id)} stickySectionHeadersEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.xxl }}
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: space.md, paddingBottom: space.xs, backgroundColor: c.bg }}>
            <Txt v="heading">{section.title}</Txt>
            <Txt v="small" c="textMuted">{plural(section.data.length, 'workout')}, {compact(weightIn(section.volume, unit))} {unitLabel(unit)}</Txt>
          </View>
        )}
        renderItem={({ item: w }) => (
          <View style={{ borderTopWidth: 1, borderTopColor: c.line }}>
            <Row title={w.name} detail={`${dateText(w.completed_at)}, ${durationText(w.duration_seconds)}`} value={compact(weightIn(w.volume, unit))} unit={unitLabel(unit)} onPress={() => router.push(`/history/${w.id}`)} />
          </View>
        )}
        ListEmptyComponent={<Empty icon="search" title="No match" body="No workout has that name." />}
      />
    </Screen>
  );
}
