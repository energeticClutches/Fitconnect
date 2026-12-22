import React from 'react';
import { Row, Txt } from '../design';
import { View } from 'react-native';
import type { Lift } from '../data/today';
import { isTimedExercise } from '../core/timedExercises';
import { primaryMuscleOf } from '../database/catalog';
import { unitLabel, weightText } from '../utils/format';
import { ActionTag, MuscleTile } from './bits';

/** One prescribed lift: what to load today and whether that is a change. */
export function LiftRow({ lift, unit, onPress }: { lift: Lift; unit: string; onPress?: () => void }) {
  const { rec } = lift;
  const timed = isTimedExercise(lift.name);
  const loaded = !!rec.weightKg;
  const target = loaded ? weightText(rec.weightKg!, unit) : rec.action === 'baseline' ? lift.reps?.replace('-', '–') ?? String(rec.reps) : String(rec.reps);
  return (
    <Row
      title={lift.name}
      lead={<MuscleTile muscle={primaryMuscleOf(lift.category)} />}
      onPress={onPress}
      label={`${lift.name}, ${rec.headline}`}
      right={
        <View style={{ alignItems: 'flex-end' }}>
          <Txt v="figure" c={rec.change ? 'targetText' : 'text'}>
            {target}
            <Txt v="caption" c="textMuted"> {loaded ? unitLabel(unit) : timed ? 'sec' : 'reps'}</Txt>
          </Txt>
          <ActionTag rec={rec} />
        </View>
      }
      detail={`${lift.sets ?? 3} sets of ${loaded || rec.action !== 'baseline' ? rec.reps : lift.reps?.replace('-', ' to ') ?? rec.reps}`}
    />
  );
}
