import { getDatabase } from '../database/database';

export interface TemplateRow {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  last_performed_at: string | null;
  exercise_count: number;
  total_sets: number;
  exercise_names: string | null;
}

export interface TemplateItem {
  exerciseId: number;
  name: string;
  category: string;
  equipment: string | null;
  sets: number | null;
  reps: string | null;
  restSeconds: number | null;
}

/** Saved workouts. Days belonging to a programme are listed with the programme instead. */
export const listTemplates = (): TemplateRow[] =>
  getDatabase().getAllSync(
    `SELECT t.id, t.name, t.description, t.category, t.last_performed_at,
            count(te.id) AS exercise_count, COALESCE(SUM(COALESCE(te.target_sets, 3)), 0) AS total_sets,
            (SELECT group_concat(n, ', ') FROM (
               SELECT e.name AS n FROM TemplateExercise x JOIN Exercise e ON e.id = x.exercise_id
                WHERE x.template_id = t.id ORDER BY x.order_index)) AS exercise_names
       FROM WorkoutTemplate t LEFT JOIN TemplateExercise te ON te.template_id = t.id
      WHERE NOT EXISTS (SELECT 1 FROM ProgramDay pd WHERE pd.template_id = t.id)
      GROUP BY t.id ORDER BY t.last_performed_at IS NULL, t.last_performed_at DESC, t.id ASC;`,
  );

export const readTemplate = (id: number): { id: number; name: string; items: TemplateItem[]; inPlan: boolean } | null => {
  const db = getDatabase();
  const t = db.getFirstSync<any>(
    'SELECT id, name, EXISTS (SELECT 1 FROM ProgramDay WHERE template_id = WorkoutTemplate.id) AS in_plan FROM WorkoutTemplate WHERE id = ?;', [id]);
  if (!t) return null;
  const items = db.getAllSync<any>(
    `SELECT te.exercise_id, e.name, e.category, e.equipment, te.target_sets, te.target_reps, te.rest_seconds
       FROM TemplateExercise te JOIN Exercise e ON e.id = te.exercise_id
      WHERE te.template_id = ? ORDER BY te.order_index;`, [id],
  ).map((r) => ({
    exerciseId: r.exercise_id, name: r.name, category: r.category, equipment: r.equipment,
    sets: r.target_sets, reps: r.target_reps, restSeconds: r.rest_seconds,
  }));
  return { id: t.id, name: t.name, inPlan: t.in_plan === 1, items };
};

const writeItems = (templateId: number, items: TemplateItem[]) => {
  const db = getDatabase();
  db.runSync('DELETE FROM TemplateExercise WHERE template_id = ?;', [templateId]);
  items.forEach((it, i) =>
    db.runSync(
      'INSERT INTO TemplateExercise (template_id, exercise_id, order_index, target_sets, target_reps, rest_seconds) VALUES (?, ?, ?, ?, ?, ?);',
      [templateId, it.exerciseId, i, it.sets, it.reps, it.restSeconds],
    ),
  );
};

/** Creates or replaces a workout. Returns its id. */
export const saveTemplate = (id: number | null, name: string, items: TemplateItem[]): number => {
  const db = getDatabase();
  let templateId = id ?? 0;
  db.withTransactionSync(() => {
    if (id) db.runSync('UPDATE WorkoutTemplate SET name = ? WHERE id = ?;', [name.trim(), id]);
    else {
      templateId = db.runSync("INSERT INTO WorkoutTemplate (name, description, category) VALUES (?, '', 'Custom');", [name.trim()]).lastInsertRowId;
    }
    writeItems(templateId, items);
  });
  return templateId;
};
