# FitConnect

An offline training app for Android. It logs workouts, works out what to lift next from what you actually lifted, and keeps everything in a SQLite database on the phone. There is no account, server or tracking.

**Train:** four-week plans built around a goal, training days and equipment, ready-made programmes, saved workouts, a workout builder, supersets, warm-up and drop sets, rest timer.
**Know what comes next:** a progression engine that suggests the next weight with its reason, holds, deloads and plateau notices.
**Look back:** calendar, streaks, records, estimated strength, volume, muscle balance, bodyweight, step history.
**Fuel:** meal planner, 70 foods plus your own, energy and protein targets, shopping list.
**Keep it:** backup and restore in one file, CSV and PDF export, app lock.

## Run it

```bash
npm install
npx expo run:android      # development build on a phone or emulator
npm test                  # engine, data layer, contrast and route tests
npm run lint
npx tsc --noEmit
```

Step counting, the home-screen widget, reminders and app lock need a real Android build; they do not run in Expo Go or a browser.

## Release

```bash
eas build -p android --profile preview      # APK to install directly
eas build -p android --profile production   # AAB for Google Play
```

## Where things are

See [architecture.md](architecture.md) for the structure and the rules of the progression engine, and [PROJECT_LOG.md](PROJECT_LOG.md) for the history.

## Android build prerequisites

**A JDK 17 must be installed and detectable by Gradle.** Any distribution works
(Temurin, Zulu, Corretto), and it can either be `JAVA_HOME` or simply present in a
standard install location.

### Why

`@react-native/gradle-plugin` (pulled in by React Native 0.85) is built as an included
(composite) build that declares `kotlin { jvmToolchain(17) }`. If no JDK 17 is
detectable, Gradle tries to download one via the Foojay toolchain resolver — and React
Native pins `foojay-resolver-convention` 0.5.0, which references
`JvmVendorSpec.IBM_SEMERU`, a field removed in Gradle 9 (this project uses Gradle
9.3.1). Auto-provisioning therefore fails during settings evaluation with:

```
Class org.gradle.jvm.toolchain.JvmVendorSpec does not have member field
'org.gradle.jvm.toolchain.JvmVendorSpec IBM_SEMERU'
```

That message names neither Java nor toolchains, so it is worth recognising.

### Why this is not fixed in the repo

A build cannot override the plugin version an included build resolves for itself, so
the resolver cannot be upgraded from here. Three project-level ways of disabling
auto-provisioning were each tested against a clean Gradle home and **none** of them
reach the included build:

| Mechanism in `android/gradle.properties`                      | Result |
| ------------------------------------------------------------- | ------ |
| `org.gradle.java.installations.auto-download=false`             | still crashes |
| `org.gradle.jvmargs=... -Dorg.gradle.java.installations...`     | still crashes |
| `systemProp.org.gradle.java.installations.auto-download=false`  | still crashes |

Only passing it on the command line works, and that is an invocation flag rather than
project configuration:

```bash
./gradlew -Dorg.gradle.java.installations.auto-download=false <task>
```

With that flag the build fails with Gradle's own explicit message instead —
`Cannot find a Java installation ... matching {languageVersion=17}. Toolchain
auto-provisioning is not enabled.` — which is useful for diagnosis, but installing a
JDK 17 is the actual fix.

### Verifying your setup

```bash
cd android && ./gradlew javaToolchains
```

The output should list an installation with `Language Version: 17`. Then:

```bash
npx expo run:android
```
