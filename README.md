# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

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

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
