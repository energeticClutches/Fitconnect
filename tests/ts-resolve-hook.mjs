/**
 * ESM resolve hook for the test runner.
 *
 * Metro (and tsc) resolve extensionless relative imports like `../utils/dateUtils`,
 * but Node's ESM resolver requires the explicit specifier. This hook appends `.ts`
 * (or `/index.ts`) when the bare specifier does not exist, so the test suite can
 * import app modules exactly as the app writes them -- without littering the source
 * with `.ts` extensions purely to satisfy the tests.
 *
 * Native packages are swapped for small stand-ins. expo-sqlite's is backed by
 * node:sqlite, so the store, the migrations and every query run for real.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SHIMS = {
  'expo-sqlite': './shims/expo-sqlite.ts',
  'react-native': './shims/react-native.ts',
};

export async function resolve(specifier, context, nextResolve) {
  const shim = SHIMS[specifier] ?? (specifier.endsWith('modules/fitconnect-step-tracker') ? './shims/step-tracker.ts' : null);
  if (shim) {
    return { url: new URL(shim, import.meta.url).href, shortCircuit: true, format: 'module-typescript' };
  }
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    try {
      return await nextResolve(specifier, context);
    } catch (error) {
      const base = new URL(specifier, context.parentURL);
      for (const candidate of [`${base.href}.ts`, `${base.href}/index.ts`]) {
        if (existsSync(fileURLToPath(candidate))) {
          return { url: candidate, shortCircuit: true, format: 'module-typescript' };
        }
      }
      throw error;
    }
  }
  return nextResolve(specifier, context);
}
