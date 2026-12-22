import { getDatabase } from '../database/database';
import { challengeEnd, challengeState } from '../core/challenges';
import type { ChallengeKind, ChallengeState } from '../core/challenges';
import { todayLocalStr } from '../utils/dateUtils';

export interface Challenge extends ChallengeState {
  id: number;
  kind: ChallengeKind;
  target: number;
  start_date: string;
  end_date: string;
}

const PROGRESS: Record<ChallengeKind, string> = {
  sessions: "SELECT count(*) AS n FROM WorkoutSession WHERE completed_at IS NOT NULL AND date(completed_at, 'localtime') BETWEEN ? AND ?;",
  volume: "SELECT SUM(volume) AS n FROM WorkoutSession WHERE completed_at IS NOT NULL AND date(completed_at, 'localtime') BETWEEN ? AND ?;",
  steps: 'SELECT SUM(steps) AS n FROM DailySteps WHERE date BETWEEN ? AND ?;',
  records: "SELECT count(*) AS n FROM PersonalRecord WHERE date(achieved_at, 'localtime') BETWEEN ? AND ?;",
};

/** Volume targets and progress are both in kilograms here. */
export const listChallenges = (today = todayLocalStr()): Challenge[] => {
  const db = getDatabase();
  const rank = { active: 0, complete: 1, ended: 2 };
  return db
    .getAllSync<any>('SELECT * FROM Challenge ORDER BY id DESC;')
    .map((c) => ({
      ...c,
      ...challengeState(c, db.getFirstSync<{ n: number | null }>(PROGRESS[c.kind as ChallengeKind], [c.start_date, c.end_date])?.n ?? 0, today),
    }))
    .sort((a, b) => rank[a.status as keyof typeof rank] - rank[b.status as keyof typeof rank]);
};

export const startChallenge = (kind: ChallengeKind, target: number, days: number, today = todayLocalStr()) =>
  getDatabase().runSync('INSERT INTO Challenge (kind, target, start_date, end_date) VALUES (?, ?, ?, ?);', [kind, target, today, challengeEnd(today, days)]);

export const removeChallenge = (id: number) => getDatabase().runSync('DELETE FROM Challenge WHERE id = ?;', [id]);
