import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const manifest = fs.readFileSync(new URL('../modules/fitconnect-step-tracker/android/src/main/AndroidManifest.xml', import.meta.url), 'utf8');

// Sharing a process with expo-sqlite deletes the app's write-ahead log and corrupts the database.
test('every step tracker component runs outside the app process', () => {
  const components = [...manifest.matchAll(/<(?:service|receiver|provider)\s[^>]*>/g)].map((m) => m[0]);
  assert.equal(components.length, 3);
  for (const c of components) assert.match(c, /android:process=":steps"/);
});
