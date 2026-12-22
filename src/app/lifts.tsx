import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Empty, Screen, Section, Tap, Txt, space } from '../design';
import { liftStatuses } from '../data/progression';
import type { LiftStatus } from '../data/progression';
import { relativeDay } from '../utils/format';
import { ActionTag } from '../ui/bits';
import { useProfile } from '../ui/hooks';
import { useQuery } from '../ui/useQuery';

export default function Lifts() {
  const router = useRouter();
  const { user, unit, settings } = useProfile();
  const all = useQuery(() => liftStatuses(user.id, settings), `${unit}${settings.upperStep}${settings.lowerStep}`);
  const groups: [string, LiftStatus[]][] = [
    ['Change something', all.filter((l) => ['increase', 'deload', 'resume'].includes(l.recommendation.action))],
    ['Stuck', all.filter((l) => l.recommendation.plateau && !['increase', 'deload', 'resume'].includes(l.recommendation.action))],
    ['Keep going', all.filter((l) => !l.recommendation.plateau && !['increase', 'deload', 'resume'].includes(l.recommendation.action))],
  ];
  return (
    <Screen back title="What to lift next">
      {all.length === 0 ? <Section><Empty icon="target" title="No lifts yet" body="Every exercise you train appears here with its next weight and the reason for it." action="Choose a workout" onAction={() => router.navigate('/train')} /></Section> : null}
      {groups.map(([title, lifts]) => (
        <Section key={title} title={title}>
          {lifts.map((l) => (
            <Tap key={l.exerciseId} onPress={() => router.push(`/exercises/${l.exerciseId}`)} label={`${l.name}. ${l.recommendation.headline}. ${l.recommendation.reason}`}>
              <Block style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: space.sm }}><Txt v="bodyStrong" style={{ flex: 1 }}>{l.name}</Txt><ActionTag rec={l.recommendation} /></View>
                <Txt v="smallStrong">{l.recommendation.headline}</Txt>
                <Txt v="small" c="textMuted">{l.recommendation.reason} Last trained {relativeDay(l.lastDone).toLowerCase() === 'today' ? 'today' : relativeDay(l.lastDone)}.</Txt>
              </Block>
            </Tap>
          ))}
        </Section>
      ))}
      <Section title="How this works" note="Change the step sizes in Settings.">
        <Block>
          <Txt>Reach the top of your rep range on every set, two sessions running, and the weight goes up: {settings.upperStep} {unit === 'lbs' ? 'lb' : 'kg'} for upper-body lifts, {settings.lowerStep} for lower-body.</Txt>
          <Txt>Fall short twice and it holds. Go two weeks without a new best and it is marked as stuck. If the next session is flat too, you get a week at 10% less, then return.</Txt>
          <Txt>Suggestions only ever use sets you logged. You can always lift something else, and the next suggestion follows what you did.</Txt>
        </Block>
      </Section>
    </Screen>
  );
}
