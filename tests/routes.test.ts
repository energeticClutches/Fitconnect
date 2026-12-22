/** Every screen is either open to everyone on purpose, or removed when the profile is erased. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const routes = (readdirSync('src/app', { recursive: true }) as string[])
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.tsx') && !f.startsWith('(tabs)/') && !f.endsWith('_layout.tsx'))
  .map((f) => f.slice(0, -4));
const layout = readFileSync('src/app/_layout.tsx', 'utf8');

test('no screen is left outside the profile guard', () => {
  for (const route of routes) assert.ok(layout.includes(`'${route}'`) || layout.includes(`name="${route}"`), route);
});

test('the layout names no screen that does not exist', () => {
  const block = layout.slice(layout.indexOf('const PROFILE_SCREENS'), layout.indexOf('];'));
  const listed = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(listed.length > 15);
  assert.deepEqual(listed.filter((n) => !routes.includes(n)), []);
});
