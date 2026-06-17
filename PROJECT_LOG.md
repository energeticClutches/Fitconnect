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
