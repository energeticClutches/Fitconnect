# FitConnect Project Log

This document serves as a continuous record of the development sessions, features implemented, and major bugs fixed during the development of FitConnect. It will be updated progressively as we build out the app.

## Project Goals
Building a local-first, premium fitness tracking application for Android, utilizing Expo (SDK 56), React Native, and SQLite. The primary objective is to deliver a highly dynamic, visually stunning interface paired with robust local data storage, intuitive workout logging, and smart workout generation.

---

## Session History

### Session 1 & 2: Core Architecture & Initial Features
- **Architecture**: Set up the local-first SQLite database architecture (`database.ts`) with core tables for Users, Exercises, WorkoutTemplates, and WorkoutSessions.
- **Navigation**: Implemented core navigation using `expo-router` with a root layout (`_layout.tsx`), authentication routing, and a tabbed workspace.
- **Workout Engine**: Built the foundation of the Smart Workout Builder engine (`WorkoutBuilderEngine.ts`) capable of generating dynamic routines.
- **Screens**: Developed the primary screens including the Active Session logger, Plate Calculator, Workout Builder, and Completion Celebration screens.

### Session 3: UI Polish & Workout Quality Dashboard
- **Feature**: Transformed the basic "Consistency" widget into a premium "Workout Quality Dashboard" featuring a 30-day GitHub-style heatmap visualization based on user ratings.
- **UI & Layout Fixes**: 
  - Fixed horizontal wrapping and overflow issues on the dashboard's "This Month" and "Insight" cards.
  - Recalculated the heatmap grid to a true 7-column layout, automatically padding the first row so days align perfectly under the "M T W T F S S" headers.
  - Fixed text squishing issues by adjusting flex boundaries and applying scalable font attributes.
- **TypeScript & Theme**: Updated `theme.ts` to include missing typography and color properties (`textTertiary`, `bodyMd`), resolving several TypeScript compilation errors across `active-session.tsx` and `completion.tsx`. Replaced broken property references using a custom `fix_fonts.js` script.

### Session 4: Android Standalone APK Stabilization
- **APK Setup**: Created the EAS Build configuration (`eas.json`) targeting `.apk` output and configured the unique Android package name (`com.energeticclutches.fitconnect`) in `app.json`.
- **SDK 56 Compliance**: Executed an environment sweep (`expo install --fix`) to synchronize all mismatched core dependencies with Expo SDK 56 requirements to pass the EAS `expo doctor` checks.
- **Fatal Crash Fixes (Standalone APK)**:
  - **Font Loading Exception**: Fixed an immediate crash on launch caused by the native view engine throwing exceptions over missing custom fonts. Installed `@expo-google-fonts/inter` and implemented synchronous font loading intertwined with `expo-splash-screen` inside the root layout.
  - **SQLite Sequence Exception**: Fixed a fatal unhandled SQLite crash where a legacy database patch (`UPDATE Exercise...`) was executing synchronously *before* the `Exercise` table was actually created. Wrapped the patch in a `try-catch` block to safely ignore it on fresh, empty installs while still applying it to older instances.

### Session 5: Cross-Device UI Support
- **Android Safe Area Fix**: Fixed an issue where the custom-height bottom navigation tabs were being drawn underneath the Android OS navigation bar (both the modern edge-to-edge gesture bar and the legacy 3-button layout). Integrated `useSafeAreaInsets` from `react-native-safe-area-context` to dynamically expand the tab bar's `paddingBottom` based on system-level insets.

### Session 6: Premium Calendar Redesign
- **Dashboard Upgrade**: Redesigned the "Workout Quality Dashboard" generic heatmap into a fully functional, highly premium calendar view.
- **Dynamic Header**: Replaced the static "Last 30 Days" string with a dynamic timestamp displaying the actual current month and year (e.g., "June 2026").
- **Grid Structure**: Transformed the heatmap cells into true geometric squares (`aspectRatio: 1`), creating a perfectly proportioned grid that aligns under the weekday headers.
- **Visible Dates & Aesthetic**: Rendered the numerical date centered within each cell. Empty days were styled with a subtle, dark glass aesthetic. Completed workout days were elevated with a vibrant "neon glow" effect—featuring translucent backgrounds, solid colored borders matching their quality rating, and bold colored text for maximum legibility and visual impact.

### Session 7: Advanced Calendar Redesign & Workout Scheduling
- **Database Schema Expansion**: Added a `scheduled_workout_days` field to the local SQLite `User` profile.
- **Workout Scheduling**: Built a new section in the `Settings` tab allowing users to dynamically select their weekly workout days (e.g., Mon, Wed, Fri).
- **Calendar Logic Implementation**:
  - Implemented advanced logic classifying days into "Rest Days" (white indicator dots) and "Missed Workouts" (orange glow) based on the user's customized schedule.
  - Make-up workouts on Rest Days automatically integrate with existing analytics metrics.
- **Interactive Range Selection**: Converted the dashboard into a fully interactive component. Built a sleek Bottom Sheet to easily swap between rolling 7, 14, 30, and 90-day calendar views.
- **Dynamic Padding & Navigation**: Added Left/Right chevrons to instantly jump backward/forward through time, automatically recalculating padding so weekdays (Mon-Sun) always align flawlessly on the grid.
- **UI Restoration**: Restored the Top Metrics Banner (Avg. Rating, Trend, Best Day) and the Bottom Stats Cards ("This Month" and "Insight"), cleanly injecting them around the newly scaled calendar card while ensuring the backend uniquely queries "This Month" independently of the calendar's rolling range selection.

### Session 8: Calendar Alignment & Timezone Fixes
- **React Native Crash Fix**: Resolved a fatal `Text strings must be rendered within a <Text> component` crash in `history.tsx` by removing an improperly wrapped inline JSX comment (`{/* spacer */}`) that Babel was parsing as an isolated text node.
- **Timezone Safety**: Re-wrote the local date extraction logic inside the `getAdvancedCalendarData` store. Migrated away from `.toISOString()` to a custom `toLocalStr` parser to prevent local-midnight dates from shifting backwards into the previous calendar day due to positive UTC offsets (e.g., IST).
- **Responsive Flexbox Grid**: Removed brittle pixel-based calculations (`squareWidth`) and migrated the `WorkoutQualityDashboard` calendar to a strictly enforced percentage-based flex grid (`width: '100% / 7'`). This completely bypassed sub-pixel rendering discrepancies and overlapping parent paddings, mathematically guaranteeing 7 calendar days fit perfectly on a single row, perfectly center-aligned below their Mon–Sun headers regardless of screen width or OS padding constraints.
- **Strict Structural DayCell Layout**: Completely decoupled the calendar cell alignment from typography. Implemented a rigid structural flex layout using hidden `dateBlock` (`height: '60%'`) and `monthBlock` (`height: '40%'`) containers to enforce mathematically perfect vertical stacking.
- **Cross-Platform Text Safety**: Added `includeFontPadding: false` to disable Android's native vertical font padding, ensuring 1:1 pixel-perfect text alignment across iOS and Android. Implemented dynamic font shrinking (`adjustsFontSizeToFit`) to guarantee full month strings never overflow or touch the cell borders.
- **ADB Debugging**: Troubleshooted an Android Emulator `Broken pipe (32)` crash caused by an unresponsive Android Package Manager, resolving it by instructing a cold boot of the Virtual Device.

### Session 9: Active Session UI Redesign & Architecture Updates
- **Architecture Documentation**: Updated `architecture.md` to establish and document core technical principles, specifically the strict usage of responsive structural flexbox layouts and custom timezone-safe data processing.
- **Active Session UI Overhaul**: Completely redesigned `active-session.tsx` to match the new premium design mockup.
  - **Header & FAB**: Replaced the top header's "Cancel" and "Finish" texts with a back arrow and a solid neon green pill button. Replaced the standard inline "Add Exercise" button with a sticky Floating Action Button (FAB) locked to the bottom right.
  - **Exercise Cards**: Darkened the exercise cards and inputs. Simplified card headers to remove excess badges and implemented a "History" data placeholder.
  - **Set Tracking**: Replaced the circular checkboxes with sleek square toggles (blue when completed, grey outline when empty). Active/Warmup set indexes are now highlighted in neon yellow.
  - **Inline Rest Timer**: Built an advanced inline rest timer that perfectly injects between sets when a user completes a set. Features include a glowing neon green border, huge stacked `RESTING` text, a thin bottom-anchored animated progress bar, and interactive `+ 30s` (grey) and `Skip` (neon green) pill buttons. Fixed subsequent TypeScript compilation errors caused by orphaned modal styling dependencies.

### Session 10: Background Persistence & Session Safety
- **Background Timer Drift Fix**: Completely eradicated iOS/Android background interval throttling in `store.ts`. Migrated the elapsed timer engine from a simplistic `+1` tick to an absolute system clock calculation (`Date.now() - startTime`), guaranteeing the workout timer remains perfectly accurate even if the app is suspended for hours.
- **Resumable Dashboards & Minimization**: Safely decoupled the top-left navigation back arrow from the destructive `cancelWorkout()` function, allowing users to "minimize" their active workout to the home screen. Dynamically updated the Home Dashboard FAB to intercept `activeSession` state, transforming from "Start Workout" to "Resume Workout" to instantly route users back to their running session.
- **Intentional Cancellations**: Migrated the destructive workout cancellation function into a deliberately guarded state. Added a red, explicit "Cancel Workout" button strictly inside the "Finish" intensity modal to prevent accidental data loss.
- **Single Active Session Lock-down**: Implemented global guardrails across the app to prevent users from starting overlapping workouts while a session is running in the background. Intercepted the "Start" actions on Templates (`workouts.tsx`), the Smart Workout Builder launch banner (`home.tsx`), and the Smart Workout output screen (`generated-workout.tsx`) with native popup alerts (`Alert.alert`) that block the action and prompt the user to instantly "Resume Workout" instead.

### Session 11: Native Android Step Tracking Engine
- **Database Schema Expansion**: Added `DailySteps`, `StepEvents`, and `MovementSessions` to the local SQLite database.
- **Expo Native Module**: Scaffolded a custom local Expo module (`fitconnect-step-tracker`) written in Kotlin to operate independently of the Javascript UI thread.
- **Background Foreground Service**: Implemented `StepTrackingService.kt` to run a continuous Android Foreground Service, alongside `BootReceiver.kt` for auto-restarting the tracker on device boot.
- **Sensor Fusion & Anti-Cheat**: Built a `SensorFusionEngine.kt` that listens to `TYPE_STEP_COUNTER` and `TYPE_ACCELEROMETER`, utilizing vector magnitude analysis to detect shaking and reject false steps. Added dynamic cadence calculation to determine stride length and estimate calorie burn.
- **Direct SQLite Access**: Programmed the native Kotlin engine to bypass React Native and write data directly into the `.db` file using native JDBC connections, resulting in massive battery savings.
- **UI & Frontend Integration**: 
  - Exposed JS bindings with a graceful fallback for Expo Go to prevent development crashes.
  - Linked the `home.tsx` progress ring widget and the `footsteps.tsx` detailed dashboard to fetch and render live background SQLite data via the global `store.ts`.
  - Added a live "calories burned" indicator to the Home widget.

### Session 12: Stability, APK Compilation, & React Strict-Mode Compliance
- **EAS APK Build Fixes**: Patched the native Kotlin step tracker to successfully compile on EAS. Added the missing `androidx.core:core-ktx:1.12.0` dependency to the module's `build.gradle` to resolve `NotificationCompat` errors. Enforced strict Android 14+ rules by explicitly passing `android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH` to `startForeground()` to prevent runtime crashes on newer Android devices.
- **Expo SDK 56 Synchronization**: Ran a full `npx expo install --fix` sweep to resolve patch version mismatches identified by `expo doctor`, bringing all dependencies perfectly in line with SDK 56.
- **Strict Linting & React Hooks Architecture**: Executed a project-wide TypeScript type-check (`tsc --noEmit`), achieving zero structural or type errors. Executed a raw ESLint sweep and eradicated major performance flaws:
  - **Cascading Re-renders**: Completely eliminated a `setState` loop inside a `useEffect` in `WorkoutQualityDashboard.tsx` by hoisting the date boundary and data calculations directly into the synchronous render cycle.
  - **Ref Render Safety**: Detached a direct `.current` access from a `useRef` inside the calendar's render body to strictly comply with React 18 concurrent rendering guidelines (`react-hooks/refs`).
  - **Hydration Bypass**: Explicitly bypassed a strict-mode hydration error in `use-color-scheme.web.ts` using inline lint disables, officially adopting Expo's pattern for avoiding SSR web flickering.

### Session 13: Production QA Audit, Root-Cause Fixes & Test Harness

Full audit pass: repository review, build/run on an Android emulator, and verification of each fix through the UI and against the on-device SQLite file.

**Date & scheduling correctness (root cause of the calendar family of bugs)**
- `completed_at` is stored as a UTC instant, but every read path treated it as a local date. Two distinct defects fell out of this:
  - **Range end-date exclusion.** `completed_at <= 'YYYY-MM-DD 23:59:59'` never matched an ISO timestamp, because the stored `T` separator sorts above the bound's space. Any workout on the *last day of the range* was silently dropped, so today's workout never appeared on the calendar.
  - **UTC vs local day.** `date(completed_at)` bucketed by the UTC day while the grid iterated local days, filing after-midnight workouts on the previous date.
- Both fixed by converting at the query boundary (`date(col, 'localtime')` + plain `YYYY-MM-DD` bounds) and routing every JS-side calendar key through a new `src/utils/dateUtils.ts`. `toISOString()` is no longer used to derive a calendar day anywhere.
- Extracted the rest/missed/make-up classification and grid padding into `src/core/calendarLogic.ts` and covered it with tests. A logged session now counts as `completed` regardless of its intensity rating (previously a rating of 0 rendered as a missed day).

**Native step tracking (was entirely non-functional)**
- `SQLiteHelper` used `SQLiteOpenHelper`, which resolves to `<dataDir>/databases/fitconnect.db`, while expo-sqlite uses `<filesDir>/SQLite/fitconnect.db`. The tracker wrote every step into a separate database the app could never read. Now opens the expo-sqlite file directly, and no-ops if the JS layer has not created it yet.
- `TYPE_STEP_COUNTER` is cumulative and batches, but the engine recorded exactly one step per callback and never read its own baseline. Now records the delta, with reboot (counter reset) handling.
- `ACTIVITY_RECOGNITION` was declared but never requested at runtime, so the sensor delivered nothing on Android 10+; on Android 14+ starting the `health` foreground service without it can throw. Added permission check/request to the module, gated `startTracking`, and guarded `BootReceiver`.
- Removed an indefinitely-held `PARTIAL_WAKE_LOCK` (the step counter is a low-power hardware sensor and does not need it).
- JS reads `DailySteps` by local day, matching what the service writes.

**Data integrity**
- All four starter templates shipped **empty**: their exercise lookups referenced pre-rename names (`Pullups`, `Squats`, `Deadlifts`) plus an `Overhead Press` the catalog never defined. Seeding is now idempotent, self-repairing, and pinned to the catalog by tests.
- `primary_muscle` / `compound_isolation` were never populated, so every exercise defaulted to `Isolation` and the Smart Builder's compound-first pass had an empty pool. Now derived from the category (78 Compound / 37 Isolation).
- The builder's movement-pattern dedup keyed on the *first* word of an exercise name — almost always the equipment — so at most one barbell lift could be selected per workout. Now keys on the trailing words.
- In-progress workouts are persisted to a new `ActiveSession` table on every mutation and restored on launch, so an OS kill mid-session no longer loses the logged sets.
- Default set weight was a hardcoded `135` (an lbs figure applied under the app's default of kgs). Now seeded from the user's last performance of that exercise, falling back to 0.

**UI showing fabricated data (replaced with real queries)**
- Active session: hardcoded `Last: 140 lbs x 10, 10, 8` on every exercise, and a weight column always labelled `LBS` regardless of unit.
- Completion: subtitle hardcoded to `Upper Body Power Phase`.
- Dashboard: Insight card hardcoded to `Tuesdays and Fridays`.
- Footsteps: hardcoded 12-day streak, fabricated achievement dates, and a mock activity chart labelled "Live Update".

**Other fixes**
- Home and Workouts tabs never refreshed after a workout (`useEffect` on `[user]` / `[]` on always-mounted tab screens) — moved to `useFocusEffect`.
- Rest timer decremented per tick, so background throttling let it overrun; now driven by an absolute deadline. Progress bar no longer exceeds 100% after "+ 30s".
- Finishing a workout raced the `!activeSession` guard, which could bounce the user Home instead of to the completion screen.
- Completion screen: `flex: 1` on auto-height children of a `flexWrap` container made Yoga under-measure it, so the footer painted over the Personal Records card. Switched to `flexBasis`/`flexGrow`.
- Settings "Rest Timer" was local state only — now persisted (`User.rest_timer_seconds`) and actually used by the session. Removed the "Streak Reminders" toggle, which was wired to nothing.
- Replaced remote Unsplash avatar URLs with local identifiers and an initial-based fallback (the app advertises "100% offline, zero server dependency").
- Guarded a null-`description` crash in template search; cleaned up `logoutUser` teardown; removed dead `getHeatmapData`.

**Test harness**
- Added a dependency-free suite on Node's built-in test runner and `node:sqlite` (`npm test`, 36 tests) covering date handling, calendar/scheduling logic, catalog-to-template consistency, and builder selection. Several tests assert the original defect as well as the fix.

**Build environment note**
- `@react-native/gradle-plugin@0.85.3` applies `foojay-resolver-convention` 0.5.0, which references `JvmVendorSpec.IBM_SEMERU` — removed in Gradle 9 — so `expo run:android` fails during settings evaluation. Worked around locally with a Gradle init script forcing foojay 1.0.0. This is an upstream dependency issue, not application code.

### Session 14: Second QA Pass -- Sensors, Battery, Lifecycle & Live State Sync

Continuation of the Session 13 audit, focused on the areas that had not been
verified on-device: process death, sensor accuracy, battery cost, permissions, and
database-to-UI synchronisation.

**Verified the interrupted-workout recovery that Session 13 only claimed**
- Started a template workout, logged a set, confirmed the `ActiveSession` row, then
  `am force-stop` (process death) and relaunched. The session restored intact --
  correct exercises, the logged set, and an elapsed timer reading real wall-clock
  time rather than restarting from zero.

**Live state synchronisation (root cause found on device)**
- Editing the workout schedule in Settings did not reach the calendar until the app
  was restarted. Bisected by relaunching: persistence and classification were both
  correct, so the fault was purely in propagation.
- Root cause: `getAdvancedCalendarData` read `user.scheduledWorkoutDays` from the
  store *inside* the action, making it invisible to the memoisation around the call.
  With React Compiler enabled the cached result was reused (ESLint had flagged the
  manual dependencies as "unnecessary" for exactly this reason).
- Fixed by passing the schedule in as an explicit argument, so the computation is a
  pure function of its inputs. Verified live: toggling days now updates the calendar
  immediately.

**Step tracking accuracy (cascade of defects)**
- The anti-cheat threshold of 25 m/s^2 sits *below* a normal running foot-strike
  (30-50), so genuine running was rejected as shaking. Raised to 60 m/s^2.
- Worse, the step baseline was advanced *before* the shake check, so rejected steps
  were discarded permanently rather than re-evaluated. The baseline is now only
  advanced for credited steps.
- Cadence stamped every step in a batch with the same instant, collapsing the window
  duration to zero. That reported cadence 0, misclassified all activity as
  STATIONARY and left calorie burn permanently at 0. Cadence is now derived from
  steps per elapsed time between readings. (This one was introduced in Session 13.)
- Stride and calories used hardcoded 175cm/75kg despite the app collecting both
  during onboarding; they are now read from `UserStats`.

**Battery**
- The step counter is now registered with a 60s max report latency so the hardware
  FIFO batches and the CPU wakes once a minute instead of per step.
- The accelerometer -- the only continuously sampled sensor, and the dominant cost
  of background tracking -- was moved to the slowest rate and batched.

**Permissions & notifications**
- `POST_NOTIFICATIONS` was never declared, so on Android 13+ the foreground
  service's required ongoing notification was silently suppressed. Declared in the
  config plugin and requested at runtime alongside ACTIVITY_RECOGNITION.
- `WAKE_LOCK` is no longer requested, following the Session 13 removal of the lock.
- Verified on device: both prompts appear, and `StepTrackingService` then runs with
  `isForeground=true, types=0x100` (HEALTH) plus its ongoing notification.

**Database overhead**
- The dashboard ran three synchronous SQLite queries plus a grid rebuild on every
  render, including opening a modal or tapping a day. Now memoised on its real
  inputs and refreshed on focus.
- The streak and weekly-progress selectors each called `getDailyStepMetrics()` --
  two further queries -- purely to read the step goal, on a 15s poll. Extracted a
  single goal lookup.

**Other**
- `getPersonalRecords` returned every historical PR row, so the result grew without
  bound and repeated exercises. It now reports one standing record per exercise; the
  append-only history is retained for auditing.
- The Smart Builder collected the user's experience level and the catalog stores a
  `level` per exercise, but selection ignored both -- a Beginner could be handed Rack
  Pulls and Pendlay Rows under a workout titled "Beginner". Selection now prefers
  movements at or below the user's level, falling back only if the pool is too small
  to fill the session. Verified on device: the same Back configuration returns
  Pendlay Row / Rack Pull / Weighted Pull-Up for Intermediate and
  Hyperextension / Superman Hold / Face Pull for Beginner.
- Test suite grown to 41 (added experience-level coverage).

### Session 15: Closing Out the Four Remaining Findings

**`active_minutes` always 0 -- fixed**
- Intended meaning, taken from the schema and the Footsteps tile ("In motion today"):
  the number of distinct local clock-minutes spent in motion on a calendar day.
- The native tracker inserted a literal 0 into `DailySteps.active_minutes` and never
  updated it, so the tile could only ever read 0.
- Added `DailySteps.last_active_minute` (plus an ALTER migration) and a
  `creditActiveMinute` step inside the existing step-recording transaction. A single
  conditional UPDATE credits one minute the first time motion lands in a given local
  minute. Keeping the cursor in the row rather than in service memory makes it
  idempotent within a minute, safe across service/app restarts, and inherently
  per-day (a new day is a new row, so nothing is inherited). STATIONARY and SHAKING
  samples are excluded. No extra write beyond the existing transaction.
- 12 tests added covering batching, restart, midnight rollover, day isolation and the
  1440-minute upper bound, running the same SQL against real SQLite.

**Weighted Pull-Up equipment -- corrected**
- Was `Barbell`. The lift is loaded with a dip belt or dumbbell, and the catalog's own
  convention for weighted bodyweight variants is `Other` (`Weighted Dips`,
  `Weighted GHD Extension`, `Ring Muscle-Up`), while every unweighted pull-up variant
  is `Bodyweight`. It was the sole outlier.
- This was a functional bug, not cosmetic: equipment drives the Smart Builder's
  availability filter, so `Barbell` offered the exercise to barbell-only users who may
  have no pull-up bar, and withheld it from bodyweight users who could perform it.
- Corrected in the source catalog. Seeding updates by name, so the row keeps id 65 and
  every WorkoutExercise / PersonalRecord reference stays valid -- no migration, no
  duplicate row.

**Gradle / Foojay init script -- no longer required**
- Root cause: `@react-native/gradle-plugin` is a composite build declaring
  `jvmToolchain(17)`. The machine had only JDK 21, so Gradle tried to auto-provision
  JDK 17 via the Foojay resolver, and React Native pins foojay 0.5.0, which references
  `JvmVendorSpec.IBM_SEMERU` -- removed in Gradle 9.
- The init script was therefore a one-time bootstrap: forcing foojay 1.0.0 let Gradle
  download Temurin 17 into `~/.gradle/jdks`. With a JDK 17 now locally detectable,
  auto-provisioning never runs and the resolver is never initialised.
- Verified with a full clean build (459 tasks executed) on a freshly prebuilt project,
  on Gradle 9.3.1, with no init script.
- The project cannot override the plugin version an included build resolves for
  itself, so the standing requirement is the environment prerequisite (JDK 17), now
  documented in the README rather than left as hidden local configuration.

**`WAKE_LOCK` -- removed at source and regenerated**
- Confirmed no dependency declares it: it came solely from this project's own
  step-tracker config plugin, and is no longer needed since the service stopped taking
  a PARTIAL_WAKE_LOCK.
- Removed from `app.plugin.js` and regenerated with `npx expo prebuild --clean`
  (the generated manifest was not hand-edited). The regenerated manifest contains no
  WAKE_LOCK while retaining ACTIVITY_RECOGNITION, FOREGROUND_SERVICE,
  FOREGROUND_SERVICE_HEALTH, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, the tracking
  service and the boot receiver. Background tracking still starts correctly.

### Session 16: Closing the Remaining Risks

**ESLint errors: 14 -> 0**
- `index.tsx`: Animated values were created with `useRef(...).current`, i.e. read
  during render. Switched to lazy `useState`.
- `plate-calculator.tsx`: the plate breakdown was mirrored into state by an effect
  that called a function declared below it. It is a pure function of the target
  weight, so it is now derived with `useMemo`; the per-unit bar weight and plate
  inventory moved to module scope so they are stable dependencies.
- `history.tsx`: load moved to `useFocusEffect`, so returning to the screen shows
  current data instead of a one-time mount read.
- `history/[id].tsx`: a completed workout is immutable, so the lookup is now derived.
- `generated-workout.tsx`: generation is derived from the config plus a regenerate
  token rather than written back into state from an effect.
- `StatsCollectionModal.tsx`: dropped the prop->state sync effect; the existing
  `useState` initialisers already seed from `latestStats`, and callers now pass a
  `key` so a newer reading remounts the form.
- Two unescaped apostrophes escaped.

**Equipment taxonomy -- this turned out to be a real bug, not a nit**
- `Other` was unconditionally included by the builder's equipment filter, alongside
  `Bodyweight`. But `Other` is the specialty bucket: Atlas Stone Lift, Tire Flip,
  Yoke Walk, Log Press, Ring Muscle-Up, Reverse Hyper, GHD Sit-Up. A user who
  selected only "Bodyweight" was therefore being handed strongman implements.
- `Other` is now a selectable category in `EQUIPMENT_OPTIONS` and opt-in like every
  other one. `Bodyweight` stays unconditional: it needs no kit and guarantees the
  candidate pool is never empty.
- The rule moved to `src/core/equipmentFilter.ts` so it is testable (8 new tests).
- Verified on device: a Bodyweight-only Back workout now returns Bird Dog, Chin-Up,
  Superman Hold and Hyperextension -- all Bodyweight, no specialty kit.

**Sensor logic is no longer unverifiable**
- `SensorEvent` has no public constructor, so logic inline in the sensor callback
  could not be reached by any automated test. The two pieces of arithmetic that
  actually matter are now separate classes:
  - `StepCounterReader` -- cumulative-to-delta conversion, reboot resets, and the
    non-destructive anti-cheat rejection.
  - `CadenceTracker` -- steps per minute over a bounded window, including the batched
    case that previously collapsed cadence to 0.
- 19 JVM unit tests added (`./gradlew :fitconnect-step-tracker:testDebugUnitTest`),
  all passing. What remains unverified is only Android's delivery of sensor events,
  which needs hardware.

**Gradle / Foojay -- confirmed NOT fixable from the repository**
- Reproduced properly this time, using an isolated `GRADLE_USER_HOME` so a genuinely
  cold cache with no JDK 17 is simulated without touching the real one. The
  `IBM_SEMERU` crash reproduces exactly.
- Three project-level ways of disabling auto-provisioning were each tried against a
  clean Gradle home and none reaches the included build:
  `org.gradle.java.installations.auto-download`, the same flag via
  `org.gradle.jvmargs`, and `systemProp.`-prefixed. Only a command-line `-D` works,
  and that is an invocation flag, not project configuration.
- A config plugin that set it was written, tested, found ineffective, and reverted
  rather than shipped as a fix that does nothing. The README now carries the verified
  diagnosis, the comparison table, and the `-D` escape hatch for diagnosis.


---

## Session 17: Premium UI/UX Pass

The brief was "make it feel premium". The foundation was already sound — OLED black
with a neon-lime accent, Inter, a `theme.ts` carrying full type/spacing/radius scales,
and three shared primitives. What made it read as unfinished was that the system was
only half-adopted and that nothing moved or responded to touch.

### Tier 1 — consistency

A defect first: `Inter-Black` was referenced in four places but never passed to
`useFonts`, so the largest numerals in the app (step count, session totals) silently
fell back to the system face. Loading it exposed a second, wider version of the same
problem — React Native on Android does not synthesise weights for a custom family, so
every style that set `fontWeight` without naming a face rendered in Roboto. The
`Typography` scale now carries `fontFamily` on every entry, and the 16 remaining
ad-hoc style objects were given one.

Then the sweep: **304 raw hex literals and 54 ad-hoc `rgba()` strings down to zero.**
The rgba pass mattered more than the count suggests — eight of those strings were
`rgba(234, 255, 0, …)`, the *superseded* lime, so the accent was still drifting
between screens after the hex pass had apparently finished.

Colours that existed only as one-off literals are now named (`warning`, `info`,
`streak`, `accentViolet`), as are the overlay tints, which had four different values
in use for "hairline border". Two data scales were introduced: `TierColors` for
achievement badges, and `QualityScale` for the calendar rating. The old rating ramp
was a generic traffic light that terminated in a muted forest green, so a user's
*best* possible session rendered as the dullest cell on the screen; it now resolves
into the brand lime.

One substantive change came out of this rather than being planned: the set-completion
checkbox was filled with a stray Material blue. Completing a set is the core
affirmative action in the product, so it became the brand accent — which then required
changing the tick from light to dark ink, since white on lime sits at roughly 1.3:1.

### Tier 2 — feel

`TouchableOpacity` appeared 143 times and fired a haptic in none of them. It is now a
single `Touchable` primitive that scales and buzzes on press-*in*, driven on the UI
thread so it stays responsive while JS is mid-SQLite-write. Haptics are semantic
rather than uniform: `success` on set completion, `heavy` on destructive actions,
`selection` on segmented choices and tab switches.

New Reanimated primitives: `AnimatedNumber` (count-up on tabular figures),
`Skeleton`, `Reveal` (capped stagger), `RestProgressBar`, `Celebrate`, plus an
animated focus state on `Input` — which previously showed focus *only* as an iOS
shadow, meaning Android users got no indication at all of where typing would land.

Two real defects were fixed here rather than decorated over:

- **The splash navigated on a flat 2800ms timer that ignored `bootstrap()`.** A fast
  device waited on nothing, and any slowdown in migrations would have let the app
  navigate before the store was populated, sending a returning user to sign-in. It
  now gates on readiness with a brand-dwell floor, and survives a bootstrap throw
  instead of stranding the user on the splash.
- **The history list rendered "No workouts logged yet" on its first frame** to users
  who *do* have workouts, because the list starts empty and is filled by a focus
  effect. It now shows skeletons until loaded.

The rest bar was moved off the 500ms JS countdown tick — which made it advance in
visible half-second steps, competing with whatever the user was typing — onto one
continuous UI-thread animation anchored to the real deadline. Rest completion now
fires a haptic, since that is the one moment the user is deliberately not looking.

### Tier 3 — craft

All four `Alert.alert` calls are gone. Three were the same "workout in progress"
check, reimplemented independently in Home, Workouts and Generated-Workout, so the
copy could drift; that is now one `useActiveSessionGuard` hook rendering an in-app
`ConfirmSheet`. The fourth was a purely positive "Saved!" confirmation, which needed
no decision at all and became a `Toast`.

Also: an animated pill in the tab bar, unified screen transitions (pushes, modals and
the completion screen each previously animated per platform default), gradient sheen
on cards, real `EmptyState`s on history, templates and the active session — an empty
session had been rendering as a black void with a floating button.

### Verified on device

Emulator, Expo dev client. Home dashboard, tab-pill tracking, templates list, the
guard sheet, the active-session empty state, the finish modal's danger variant, and a
clean cancel returning the FAB to "Start Workout". One bug was caught only by running
it: `AnimatedNumber` called its `format` helper inside `useAnimatedReaction`, which
runs on the UI thread, throwing `[Worklets] Tried to synchronously call a non-worklet
function`. Only the raw number now crosses back to JS. Every other worklet body was
audited for the same class of error; all of them only read shared values.

Gate: typecheck clean · 64/64 JS tests · 0 ESLint errors (56 warnings) · Gradle
`assembleDebug` successful · no errors in logcat.

### Notes

- `react-hooks/immutability` flags Reanimated shared-value assignment in event
  handlers. This is an acknowledged upstream false positive (facebook/react#34891;
  reactwg/react-compiler discussion #14) — shared values are an external mutable
  store. Suppressed per line in `Pressable.tsx`, never per file, so a genuine prop
  mutation there would still be caught.
- `eslint.config.js` now declares root CommonJS scripts and ignores `.expo`, which
  had been reporting spurious `no-undef`. Earlier sessions' "0 errors" was measured
  over a narrower scope than the current gate.
- `plate-calculator` remains a registered route with no UI entry point. Pre-existing;
  reachable only by deep link.

### Session 17 addendum: cleanup pass

- **Plate calculator removed.** The screen was a registered route that nothing ever
  navigated to. I had started wiring a contextual entry point into the set row
  (seeded with the exercise's heaviest working set) when the product call came back
  that the feature is not wanted, so the screen, its route registration and the
  half-built entry point were all removed rather than left as dead weight.
- **Exercise removal now confirms.** The exercise action was a `more-horiz` icon that
  discarded every set logged against that exercise on a single tap, with no undo. It
  is now an explicit delete icon behind a `ConfirmSheet` naming the exercise.
- **Settings schedule chips**: selected days rendered light text on the lime fill
  (~1.3:1). Now dark ink, matching the set checkbox. A sweep of every
  `backgroundColor: Colors.primary` in the codebase confirmed this was the last such
  pairing — the builder's chips, segments and duration circles already used
  `Colors.background` correctly.

### Lint: 14 errors / 60 warnings -> 0 / 0

- 32 `catch (e)` bindings where `e` was genuinely unused became optional catch
  binding, applied line-by-line from ESLint's own JSON output so a catch block that
  uses its binding could not be touched.
- Dead imports and one dead store selector removed.
- `NativeModule<{}>` became `NativeModule<Record<never, never>>`: `{}` accepts any
  non-nullish value, so it was not expressing "emits no events" at all.
- Four `exhaustive-deps` warnings: one was a genuinely missing `router` dep and was
  added. Three are deliberate cache-busters (`refreshKey`, `userId`,
  `regenerateToken`) that invalidate a memo whose body reads SQLite rather than the
  dep itself; these carry a documented per-line suppression. Note the directive must
  be the *last* comment line before the code — a multi-line rationale placed above it
  silently disables nothing.
- The three timezone-pinned test files set `process.env.TZ` above their imports,
  which reads as if it guaranteed ordering. ES module imports are hoisted, so it
  never did; it works only because Node re-reads TZ per date operation and no Date
  that matters exists until the tests run. The pin now sits below the imports, where
  it actually executes, with that reasoning recorded. The suite's own guard assertion
  (`expected Asia/Kolkata; process.env.TZ pin did not take effect`) still passes,
  so the move is verified rather than assumed.

### Verified on device (second pass)

Cold start routes an existing user to Home, not auth — an earlier sighting of the
auth screen was a Fast Refresh artifact, confirmed against the database directly
(1 user, 4 completed sessions, no dangling active session). Settings, Footsteps and
the Smart Builder all render on the unified palette; every selected control in the
builder uses dark-on-lime.

---

## Session 18: Full Functional QA Pass

Every feature exercised on the emulator, with the SQLite database pulled and
queried behind each write rather than trusting the screen. Two genuine defects
surfaced that only appear when the app is actually driven.

### Defect 1: phantom personal records

Repeating a lift at the weight the app itself pre-filled reported a brand new
personal record. The chain: the record is stored at full float precision
(77.57 kg), the set row seeds itself with `toDisplayWeight(77.57)` = **77.6**, the
user logs that unchanged, and `77.6 > 77.57` registers as a new PR. Every repeat
session ratcheted the stored record upward and reported a milestone that never
happened. In lbs the round-trip error compounds faster.

Fixed in `src/core/personalRecord.ts`: a record is only a record when it is
heavier *at the precision the user works in*. Covered by 10 tests, including the
exact 77.6/77.57 pair and the lbs case where the gain IS visible and must still
count. Verified live: repeating the lift now reports "PERSONAL RECORDS 0" with no
NEW PR badge, and no row is inserted.

### Defect 2: duplicate user profiles

Reaching the auth screen with a profile already present inserted a SECOND User
row. FitConnect is single-profile by design -- `bootstrap` adopts one row and
every query keys off it -- so the duplicate orphaned everything: user 1 kept all
5 sessions, 4 records and the configured 90s rest timer, while the app adopted a
fresh row with defaults. The user's data would have looked wiped.

`registerUser` is now idempotent: an existing profile is renamed and adopted,
never duplicated, carrying its settings and stats across. `bootstrap` selects
`ORDER BY id ASC` so the original profile is always the one adopted rather than
whichever row SQLite happens to return. Covered by 7 tests against real SQLite.

### Verified working (each against the database)

- Cold start routing; template load with per-exercise seeding from history
  ("Last: 77.6 kgs x 10", matching the stored record)
- Set completion, weight editing, Add Set carry-forward, warmup toggle -- all
  persisted to the `ActiveSession` snapshot
- Rest timer: auto-start at the configured 90s, +30s resuming the bar partially
  filled rather than restarting, Skip
- Exercise search, add, and removal behind the new confirm sheet
- **Process death**: hard `force-stop` mid-session, relaunch, FAB reads "Resume
  Workout", and the session restores complete -- checked set, warmup badge,
  edited weight, removed exercise still gone, and a *continuous* elapsed timer
  (11:20, recomputed from `start_time`, not reset)
- Finish flow: session row, sets, volume (776 kg = only the completed set),
  intensity, and `ActiveSession` cleared to 0 rows
- Calendar: range switching recomputes everything (Best Day moved to Sep 27,
  "This Month" went 4 -> 6 workouts, insight recomputed to Sundays); day detail
  correctly classified today as **makeup** against the Mon/Wed/Fri schedule
- Unit switching propagates both ways: 77.6 kgs <-> 171.1 lbs, 1710.8 lbs volume,
  71.7 lbs for the 32.5 kg set
- History list and detail; settings writes; template save from the builder
- Smart Builder with Bodyweight only returned Push-Up / One-Arm Push-Up /
  Decline Push-Up and, after regenerate, a different all-bodyweight set -- no
  strongman implements, confirming the equipment-filter fix end to end
- `Weighted Pull-Up` displays **OTHER**, not Barbell, confirming the catalog fix

### Platform notes

`dumpsys` confirms the installed package holds **no WAKE_LOCK**, declares
`FOREGROUND_SERVICE_HEALTH`, and that `SensorFusionEngine` registered the
accelerometer at the intended 66.6ms rate with 60s batching and
`WakeLockRefCount 0`. The emulator exposes **no `step_counter` or `step_detector`
sensor at all**, so the step data path remains hardware-dependent and untested;
that is a device limitation, not a code gap.

Gate: typecheck clean, 0 ESLint problems, **81/81 JS tests**, 19/19 Kotlin tests,
**0 crashes and 0 JS errors** across the entire run.

### Test data left behind

The run added 2 completed "Push Day" sessions (Sep 27), 1 PersonalRecord row, and
1 template ("Intermediate Chest Workout"). Left in place rather than deleted.

### Session 18 addendum: registration tested properly

The previous entry claimed the duplicate-profile fix was covered by tests but not
verified on the device. That gap is now closed, and closing it surfaced two more
defects.

**Reaching the auth screen deterministically.** The only in-app route was
"Delete Local Profile", which is destructive. The app's own `fitconnect://auth`
deep link turned out to work, giving a non-destructive way in. A full database
backup was pulled first regardless, and restored afterwards; the app came back
with its 1 profile, 6 sessions, 4 records and 5 templates intact.

**Defect 3: profile deletion had no confirmation.** "Delete Local Profile" ran
`logoutUser()` on a single tap -- dropping User, UserStats, WorkoutSession,
PersonalRecord and ActiveSession outright, with no undo and no backup -- from a
button sitting directly beneath the two export rows. A mis-tap destroyed every
workout the user had ever logged. It now goes through a `ConfirmSheet` that says
the erasure cannot be undone and suggests exporting first. Verified on device:
the sheet appears, and "Keep my data" leaves all 6 sessions and 4 records in
place.

**Defect 4: the stats modal silently zeroed a stored height.** The modal opens on
ft/in but only seeded the centimetre field, so a returning user saw their weight
pre-filled and the height boxes empty. Saving from that state parsed both
imperial inputs as 0 and wrote a height of 0 -- wiping a stored measurement that
also feeds stride length in the native step calculation. This was pre-existing:
the effect removed in Session 17 only ever set age and experience, never ft/in.
Fixed with `src/core/heightConversion.ts`, which also carries the rounding
properly (182.8cm is 71.97in, and rounding the remainder alone yields "5ft 12in").
6 tests, including a sweep asserting inches never reach 12 across 120-220cm.

**Registration verified on device, both paths:**

- *First run, empty database*: created exactly one profile with correct defaults
  (kgs, 60s rest, Mon/Wed/Fri), then the stats step saved age 30, 80kg, 180cm,
  Intermediate against that user id.
- *Registering with a profile already present* -- the case that used to duplicate:
  still exactly **one** User row afterwards, renamed Alex to Sam rather than
  duplicated, the same id retained so settings stayed attached, and UserStats
  still keyed to that id. The stats modal then pre-filled from the adopted
  profile (176.4 lbs = the stored 80kg), confirming the carry-across in the adopt
  branch.

Gate: typecheck clean, 0 ESLint problems, **87/87 JS tests**, 0 crashes.

---

## Session 19: Streak hero replaces the 30-day calendar

The calendar was replaced with a streak figure, an animated flame and a
Monday-to-Sunday strip. The view swap was the small half; the logic underneath is
what the feature actually is.

### The rule that makes this app's streak different

A generic streak wants a hit every single day. This app schedules rest days, so
four days in a Mon/Wed/Fri week are *supposed* to be empty. Breaking someone's
streak for resting on a Tuesday would punish them for following their own plan.
`src/core/streak.ts` therefore holds a day when it has a session **or** is not a
scheduled day, and breaks only on a missed scheduled day.

Two further rules came out of writing the tests:

- **Today is pending, not missed.** A scheduled day with no session yet does not
  extend the streak but must not break it, or the number collapses to zero every
  morning and only recovers once the user trains — exactly backwards for
  something meant to motivate.
- **Rest days extend a streak but cannot start one.** The first version credited
  a streak of 2 to a user who had *never trained*, because Saturday and Sunday
  are not scheduled under Mon/Wed/Fri. A run must now contain at least one
  session. The test that caught this was one where my own expectation was wrong:
  I wrote `assert.equal(current, 0)` expecting it to pass and it returned 2, and
  the code was at fault rather than the assertion.

Two other expectations in that file were genuinely my arithmetic — I had
forgotten the trailing rest days that legitimately extend a run — and were
corrected rather than the code being bent to match. 16 tests cover the module.

### Backend

`getStreakData` in the store issues one query for the whole 365-day window,
reduces it to a Set of local calendar days and calls the pure helpers, so no
further database work happens per day. Memoised on the same deliberate
cache-busters as the stats above it.

The supporting line is derived from real state ("0 of 3 in, today is
scheduled"), not generic praise. "You're doing really great" in a week with
three misses reads as an app that is not paying attention.

### The flame

Two SVG paths — body and a hotter core — scaling from their own base rather than
their centre, so the shape licks upward instead of pulsing like a heartbeat. The
two run at non-harmonic periods (1250ms and 780ms) so the loop never lines up and
the flicker does not read as a repeating animation. Driven by Reanimated
`withRepeat` on the UI thread, so it keeps burning while JS is blocked on a
synchronous SQLite read — which is precisely when this screen is working.

Animation verified on device by a control experiment rather than by eye: six
rapid screen captures on Home produced six distinct frames, while five on the
static Workouts tab produced one. The flame is the only animated element on
Home, so the difference is attributable to it.

An early version put the bright core through most of the body and the two paths
read as nested teardrops; the core is now small and low.

### Also removed

- The range header, its prev/next arrows and the range-selector sheet. They
  existed to move a grid that no longer exists; the summary figures are simply
  the last 30 days now.
- `DayCell`, `getRatingColor` and 25 orphaned styles. The component went from
  777 lines to 453.

### One correction found by using it

The strip first rendered a future **Wednesday** identically to a Tuesday, and the
detail sheet called it "rest" — because the calendar classifier has no notion of
a future scheduled day. A Wednesday you have yet to train is not a day off.
Upcoming scheduled days now carry a dumbbell on an accented border, so the strip
answers "which days am I training this week?", and the sheet reports the strip's
status rather than the calendar's.

Gate: typecheck clean, 0 ESLint problems, **103/103 JS tests**, no crashes.

### Session 19 addendum: the flame, properly

The first flame was two paths doing a scaleY wobble. It read as a pulsing
teardrop rather than something burning. Rebuilt as:

- **Three stacked bodies** — outer, a brighter mid layer and a pale core — each
  scaling *and leaning* from its own base, so the shape licks upward and sways
  rather than breathing in and out.
- **A breathing halo** behind it standing in for thrown light, and a bright base
  ellipse, because the hottest part of a flame is the base and not the tip.
- **Three embers** that rise, drift sideways on a sine and fade under a half-sine
  envelope, so each is invisible at both ends of its cycle and the wrap never
  shows.

All of it comes off **one linear driver** rather than seven springs. Every
frequency is an integer multiple of that driver so the loop closes seamlessly,
while combining primes (2, 3, 5, 7) makes the composite motion long enough that
it does not read as a repeating animation. One timer also costs less than seven.

The streak figure now counts up through the existing `AnimatedNumber`, and the
hero and week strip arrive on a stagger through `Reveal`.

**Two failed approaches, both found by running it:**

1. An SVG `transform` *string* (`rotate(...) translate(...) scale(...)`) throws
   `[Worklets] Tried to synchronously call a non-worklet function
   'invalidTransform'`.
2. So does react-native-svg's numeric transform API (`scaleX`/`originY`/
   `rotation`). Animating **any** of its transform props routes the library's
   prop parsing through Reanimated's value unpacker on the UI thread, where it
   is not a worklet.

The working shape is to animate **React Native views** with the SVG paths static
inside them: view transforms are worklet-safe. Base-anchored scaling is then
done the usual way — translate down, transform, translate back — since RN has no
`transform-origin`.

Animation verified by control experiment rather than by eye, twice: six rapid
captures on Home gave six distinct frames, five on the static Workouts tab gave
one. The flame is the only animated element on Home.

Gate: typecheck clean, 0 ESLint problems, 103/103 JS tests, Gradle
`assembleDebug` successful, no runtime errors.

---

### Session 20: production rebuild (22 December 2026)

Every screen was rebuilt on one design system. The workout logic, the 115 exercises and existing data were kept, and the AI coach, community, trainer chat, login and subscriptions were left for the online phase, with no placeholders.

**New**

- Progression engine, four-week plans, six programmes, missed-session handling, moving and skipping sessions.
- Meal planner with foods, targets and a shopping list; personal challenges and milestones; reminders; app lock.
- Backup and restore, CSV and PDF export, erase everything, light theme, tablet widths.
- Instructions for all 115 exercises, custom exercises, filters, saved-workout editor.
- Android home-screen steps widget, live step count in the tracking notification, new icon and splash.
- Schema version 2: planning, nutrition, challenges, preferences, and change tracking for a later sync.

**Fixed**

- `StepEvents` never stored how many steps an event held, so the hourly step chart could not be right.
- The rest alert named its notification channel in the wrong place, so Android used the default one.
- The step module's config plugin added its service again on every prebuild. It is now an ordinary library manifest.
- Ticking an empty set logged last session's numbers. It now logs today's target.
- Minimising a workout cancelled the rest timer and its alert. Rest now keeps running.
- The step tracker opened the database inside the app's process with Android's own SQLite, beside expo-sqlite's copy. Closing one connection deleted the other's write-ahead log, which lost recent writes and crashed the app with "database disk image is malformed". The tracker, widget and boot receiver now run in their own `:steps` process, and app transactions take the write lock when they begin. Found by running the release build on an Android 13 emulator.

**Found by simulating 16 weeks of training**

- A lifter adding a rep every session after a weight increase was told to deload, because the estimate takes several sessions to pass the old best.
- A lift planned in two rep ranges could never move up: each day reset the other's count.

**Removed**

- Unused template images, one-off patch scripts, old components and the plate calculator's leftovers.

