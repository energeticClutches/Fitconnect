# FitConnect architecture

## Shape

```
src/app       Screens and navigation (Expo Router). No SQL, no raw colours.
src/ui        Pieces shared by screens that know about training data.
src/design    Design system: tokens, theme, type, inputs, overlays, charts. Knows nothing about training.
src/core      Rules as plain functions, plus the Zustand store that runs a live workout.
src/data      Reads and writes, one file per subject.
src/database  Schema, migrations, exercise catalogue and foods.
modules/fitconnect-step-tracker   Android service, sensor logic and home-screen widget (Kotlin).
```

SQLite is the only source of truth. The store holds the profile, preferences and the workout in progress; everything else is read from the database when a screen shows it. `useQuery` (src/ui/useQuery.ts) caches a read until the database changes, and `mutate` runs a write and refreshes what is on screen.

The step tracker writes to the same file from a second process, `:steps`. It must stay there: it uses Android's own SQLite, and two copies of SQLite in one process corrupt a shared database.

## Data that must survive

- `initDatabase` compares `PRAGMA user_version` with `SCHEMA_VERSION` and runs only the missing migrations, inside a transaction. A failed upgrade changes nothing and is retried on the next launch.
- The active workout is written to `ActiveSession` as it changes, so a killed app reopens it.
- Backups are one JSON file with a checksum. A restore is validated completely before anything is replaced.

## Progression engine (src/core/progression.ts)

State is replayed from logged sessions every time, never stored, so a suggestion cannot drift from history.

| Situation | Suggestion |
| --- | --- |
| Every working set reaches the top of the rep range, two sessions running | Add load: 2.5 kg upper body, 5 kg lower body (5 and 10 lb). Adjustable in Settings |
| Inside the range | Same weight, one more rep than the lowest set |
| Under the range two sessions running | Hold the weight |
| No progress for 14 days and three sessions | Plateau notice |
| A further flat session, or two misses, on a plateau | 10% lighter for a week, then return |
| 28 days or more away | First session 10% lighter |

Progress means a new best estimated one-rep max, a new heaviest working weight, or more reps per set at that weight. A lift trained in two rep ranges progresses in each separately. Warm-up and drop sets never count. Unloaded movements progress by one rep and holds by five seconds.

Plans (`programPlan.ts`) and the workout builder (`WorkoutBuilderEngine.ts`) choose from the same 115 exercises. Tests compare the builder and the statistics with the output of the original engine.

## Design system

Colour is taken from competition plates and carries meaning: blue is the app and the action to take, yellow is today's target, green is done, red is loss. `tests/contrast.test.ts` checks every pairing against WCAG AA in both themes. Sofia Sans is used for text and Sofia Sans Extra Condensed for figures and titles. The load ruler, which marks last, next and best weight on one scale, is the recurring element.

With the React Compiler on, do not write `value!.field` inside a callback in a component: the compiler may read it during render.

## Ready for sync, without any

Every user table has `uuid`, `updated_at` and a `Tombstone` record for deletions, kept by triggers. A future sync layer can read changes from those without touching screens or rules. Nothing in the app makes a network request.
