import { ESLint, RuleTester } from 'eslint';
import { builtinRules } from 'eslint/use-at-your-own-risk';
import tsParser from '@typescript-eslint/parser';
import { afterAll, describe, expect, it } from 'vitest';
import { RAW_POINTER_END } from './raw-pointer-end.mjs';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({ languageOptions: { parser: tsParser, ecmaVersion: 2023, sourceType: 'module' } });
const options = RAW_POINTER_END;
const message = RAW_POINTER_END[0]!.message;

tester.run('no-restricted-syntax: raw pointer ends', builtinRules.get('no-restricted-syntax')!, {
  valid: [
    'const stop = onPointerEnd(e.nativeEvent, end);',
    "doc.addEventListener('pointerdown', f, true);",
    "doc.addEventListener('pointermove', f, true);",
    "doc.removeEventListener('pointerup', f, true);",
    "if (e.type === 'pointerup') f();",
    // A type known only at run time is not read.
    "for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, f);",
  ].map((code) => ({ code, options })),
  invalid: [
    "doc.addEventListener('pointerup', f, true);",
    "doc.addEventListener('pointercancel', f, true);",
    "el.ownerDocument.defaultView?.addEventListener('pointerup', f);",
    "el.addEventListener('pointercancel', f);",
    "addEventListener('pointerup', f);",
  ].map((code) => ({ code, options, errors: [{ message }] })),
});

/** The selectors `eslint.config.js` restricts in `file`. */
async function restrictedIn(file: string): Promise<unknown[]> {
  const config = await new ESLint().calculateConfigForFile(file) as { rules: Record<string, unknown[]> };
  return config.rules['no-restricted-syntax']!.slice(1).map((entry) => (entry as { selector: string }).selector);
}

describe('where a raw pointer end is allowed', () => {
  const selector = RAW_POINTER_END[0]!.selector;
  it.each([
    'packages/gestures/src/ui/releaseListeners.ts',
    'packages/routing/src/interactions/pointerSession/pointerSession.ts',
    'packages/ui/src/components/Segmented/segmentSweep.tsx',
    'packages/ui/src/components/Slider/Slider.test.tsx',
  ])('%s', async (file) => {
    expect(await restrictedIn(file)).not.toContain(selector);
  });
  it.each([
    'packages/ui/src/components/Slider/Slider.tsx',
    'packages/plot/src/index.ts',
    'packages/routing/src/index.ts',
    'apps/draw/src/main.tsx',
  ])('and not in %s', async (file) => {
    expect(await restrictedIn(file)).toContain(selector);
  });
});
