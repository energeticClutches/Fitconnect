import { useRouter } from 'expo-router';
import { Row, Screen, Section } from '../design';
import { PROGRAMMES } from '../core/programPlan';

export default function Programmes() {
  const router = useRouter();
  return (
    <Screen back title="Programmes">
      {(['Beginner', 'Intermediate'] as const).map((level) => (
        <Section key={level} title={level} note={level === 'Intermediate' ? 'Each one is fitted to your equipment and training days before you start it.' : undefined}>
          {PROGRAMMES.filter((p) => p.level === level).map((p) => (
            <Row key={p.id} title={p.name} detail={`${p.goal}. ${p.summary}`} value={String(p.days)} unit="days a week" onPress={() => router.push(`/plan/new?preset=${p.id}`)} />
          ))}
        </Section>
      ))}
    </Screen>
  );
}
