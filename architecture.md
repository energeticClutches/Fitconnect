# Fitconnect Architecture Document

This document outlines the current architecture, data flow, and file structure of the Fitconnect application.

## 1. High-Level Architecture

Fitconnect is built as a **local-first** offline fitness tracking application. It utilizes **React Native** with **Expo Router** for UI and navigation, **Zustand** for global state management, and **SQLite** for local data persistence.

```mermaid
graph TD
    UI[UI Components / Screens] --> Z[Zustand Store]
    Z --> DB[(SQLite Database)]
    DB --> Z
    Z --> UI
```

## 2. Directory Structure

The application is structured into domain-specific folders within `src/`:

```
src/
├── app/                  # Expo Router screens and navigation
│   ├── (tabs)/           # Main tabbed navigation (Dashboard, Templates, Settings, etc.)
│   ├── _layout.tsx       # Root layout and provider configuration
│   ├── index.tsx         # Splash / Onboarding / Entry point
│   ├── auth.tsx          # Authentication & Pin Code screen
│   ├── active-session.tsx# Core active workout tracking screen
│   ├── completion.tsx    # Workout summary and metrics screen
│   └── plate-calculator.tsx # Utility screen
├── core/                 # Global state management
│   └── store.ts          # Zustand store definitions and actions
├── database/             # Persistence layer
│   └── database.ts       # SQLite schema definitions and queries
├── shared/               # Reusable UI components
│   ├── Button.tsx
│   ├── GlassCard.tsx
│   └── Input.tsx
├── components/           # Larger feature components
│   └── ui/
│       └── WorkoutQualityDashboard.tsx # Advanced calendar & metrics UI
└── constants/            # Design system and configuration
    └── theme.ts          # "Kinetic Noir" styling tokens (Colors, Spacing, Typography)
```

## 3. Core Components

### Data Layer (`src/database/database.ts`)
The persistence layer uses `expo-sqlite/sync` to maintain local records. It defines the schema for:
- `User`: Profile settings, biometric toggles, weight unit, and `scheduled_workout_days` (JSON string array) for workout calendar logic.
- `WorkoutSession`: Log of completed workouts with duration and volume metrics.
- `WorkoutExercise` & `ExerciseSet`: Junction tables tracking the exact sets, reps, and weight lifted in a session.
- `Exercise`: Master list of default and custom exercises.
- `PersonalRecord`: Tracks the maximum weight lifted for specific exercises.

### State Management (`src/core/store.ts`)
Zustand is used to manage transient state (like an ongoing active session) and to abstract database operations. 
- **Active Session State:** Tracks elapsed time, current exercises, and the completed status of sets (including the rest timer interval).
- **Actions:** Contains functions like `startWorkout`, `updateSet`, `finishWorkout` which mutate the global state and eventually flush completed data to the SQLite database.

### UI & Navigation (`src/app/`)
Uses **Expo Router** file-based routing.
- **Kinetic Noir Aesthetic:** The UI heavily utilizes glassmorphism (`GlassCard.tsx`), neon accents, and OLED-optimized dark backgrounds.
- **Active Session Flow:** `active-session.tsx` reads from the Zustand store to render the current exercises and sets. Checking off a set updates the store and triggers a local rest timer countdown. Completing the session flushes the data to SQLite via `store.finishWorkout` and navigates to `completion.tsx`.

### Core Technical Principles
- **Responsive Flexbox Structures:** Complex UI components (e.g., the calendar grid) strictly utilize percentage-based flexbox layouts and dynamic text scaling (`adjustsFontSizeToFit`), completely decoupling the UI from brittle pixel-based calculations. Cross-platform text padding discrepancies are neutralized using `includeFontPadding: false`.
- **Timezone-Safe Data Processing:** Date extraction and parsing strictly avoid UTC offset drift (e.g., avoiding `.toISOString()`) in favor of custom local-string parsers. This guarantees that local workout timestamps remain mapped to the correct calendar day regardless of the user's geographic timezone or daylight savings shifts.

### Advanced Dashboard & Analytics
The dashboard features an advanced calendar UI (`WorkoutQualityDashboard.tsx`) that reads directly from SQLite via Zustand. 
- It maps the user's `scheduled_workout_days` against completed sessions to dynamically flag days as "Rest", "Completed", or "Missed". 
- Metrics like "This Month Workouts" and "Avg. Rating" are uniquely calculated via dedicated backend SQLite queries in `store.ts` to keep them insulated from the rolling visual calendar window selection.

## 4. Typical Data Flow: Completing a Workout

1. **User Action:** The user taps "Start Workout" on the dashboard.
2. **State Update:** `store.startWorkout` is called. Zustand initializes `activeSession` and starts a background interval timer.
3. **Session Logging:** The user interacts with `active-session.tsx`, adding sets and exercises. These updates are tracked in the Zustand store in real-time.
4. **Completion:** The user taps "Finish". `store.finishWorkout` is called.
5. **Persistence:** The Zustand action computes total volume and PRs, writes the entire session to SQLite tables synchronously, and clears the active session state.
6. **Navigation:** The app routes to `completion.tsx` to display the final metrics read from SQLite/Zustand.
