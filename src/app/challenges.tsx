import React, { useState } from 'react';
import { View } from 'react-native';
import { Block, Btn, Chip, Empty, Icon, Meter, Row, Screen, Section, Sheet, Txt, confirm, space, toast } from '../design';
import { CHALLENGE_KINDS, CHALLENGE_LENGTHS, workoutMilestones } from '../core/challenges';
import type { ChallengeKind } from '../core/challenges';
import { workoutDays } from '../data/analytics';
import { listChallenges, removeChallenge, startChallenge } from '../data/challenges';
import type { Challenge } from '../data/challenges';
import { todayLocalStr } from '../utils/dateUtils';
import { compact, dateText, plural, unitLabel, weightIn } from '../utils/format';
import { toDatabaseWeight } from '../utils/unitConversion';
import { useProfile } from '../ui/hooks';
import { mutate, useQuery } from '../ui/useQuery';

const kindOf = (k: ChallengeKind) => CHALLENGE_KINDS.find((x) => x.kind === k)!;

export default function Challenges() {
  const { user, unit } = useProfile();
  const today = todayLocalStr();
  const all = useQuery(() => listChallenges(today), today);
  const days = useQuery(() => workoutDays(user.id));
  const [creating, setCreating] = useState(false);
  const [kind, setKind] = useState<ChallengeKind>('sessions');
  const [target, setTarget] = useState(kindOf('sessions').targets[1]);
  const [length, setLength] = useState(30);
  const active = all.filter((c) => c.status === 'active');
  const past = all.filter((c) => c.status !== 'active');

  const amount = (k: ChallengeKind, n: number) => (k === 'volume' ? `${compact(weightIn(n, unit))} ${unitLabel(unit)}` : k === 'sessions' ? plural(n, 'workout') : k === 'steps' ? `${compact(n)} steps` : plural(n, 'record'));
  const remove = async (c: Challenge) => {
    if (!(await confirm({ title: 'Remove this challenge?', body: 'Your workouts and steps are not affected.', confirm: 'Remove', danger: true }))) return;
    mutate(() => removeChallenge(c.id));
  };

  return (
    <Screen back title="Challenges" footer={<Btn title="Start a challenge" icon="plus" onPress={() => setCreating(true)} />}>
      {active.length === 0 ? <Section><Empty icon="target" title="No challenge running" body="Set yourself a target for the next few weeks. Progress is counted from what you log." /></Section> : (
        <Section title="Running">
          {active.map((c) => (
            <Block key={c.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Txt v="heading">{amount(c.kind, c.target)}</Txt>
                  <Txt v="small" c="textMuted">{amount(c.kind, c.progress)} so far. {c.daysLeft === 1 ? 'Last day' : `${c.daysLeft} days left`}.</Txt>
                </View>
                <Btn title="Remove" kind="quiet" small onPress={() => void remove(c)} />
              </View>
              <Meter value={c.fraction} pace={c.pace} label={amount(c.kind, c.target)} />
              <Txt v="small" c={c.fraction >= c.pace ? 'success' : 'textMuted'}>{c.fraction >= c.pace ? 'Ahead of an even pace' : 'Behind an even pace'}, shown by the mark on the bar.</Txt>
            </Block>
          ))}
        </Section>
      )}
      <Section title="Milestones">
        {workoutMilestones(days, today).map((m) => (
          <Row key={m.title} title={m.title} lead={<Icon name={m.reachedOn ? 'check' : 'target'} color={m.reachedOn ? 'success' : 'textFaint'} />}
            detail={m.reachedOn ? dateText(m.reachedOn) : m.title === 'One month in' ? (m.remaining ? `${plural(m.remaining, 'day')} to go` : 'Train again to reach it') : `${plural(m.remaining, 'workout')} to go`} />
        ))}
      </Section>
      <Section title="Finished challenges">
        {past.map((c) => <Row key={c.id} title={amount(c.kind, c.target)} icon={c.status === 'complete' ? 'check' : 'close'} detail={`${c.status === 'complete' ? 'Completed' : `Reached ${amount(c.kind, c.progress)}`}, ${dateText(c.start_date, { weekday: false })} to ${dateText(c.end_date, { weekday: false })}`} onPress={() => void remove(c)} right={<Txt v="smallStrong" c="textMuted">Remove</Txt>} />)}
      </Section>

      <Sheet visible={creating} onClose={() => setCreating(false)} title="Start a challenge" footer={
        <Btn title={`${amount(kind, target)} in ${length} days`} onPress={() => { mutate(() => startChallenge(kind, target, length, today)); setCreating(false); toast('Challenge started. Today counts.'); }} />
      }>
        <Section>
          {CHALLENGE_KINDS.map((k) => <Row key={k.kind} title={k.title} detail={k.detail} selected={k.kind === kind} onPress={() => { setKind(k.kind); setTarget(k.kind === 'volume' ? toDatabaseWeight(k.targets[1], unit) : k.targets[1]); }} />)}
        </Section>
        <Txt v="bodyStrong">Target</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {kindOf(kind).targets.map((raw) => { const t = kind === 'volume' ? toDatabaseWeight(raw, unit) : raw; return <Chip key={raw} role="radio" label={amount(kind, t)} on={Math.abs(t - target) < 0.01} onPress={() => setTarget(t)} />; })}
        </View>
        <Txt v="bodyStrong">Time</Txt>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          {CHALLENGE_LENGTHS.map((d) => <Chip key={d} role="radio" label={`${d} days`} on={d === length} onPress={() => setLength(d)} />)}
        </View>
      </Sheet>
    </Screen>
  );
}
