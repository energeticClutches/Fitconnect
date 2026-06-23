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
