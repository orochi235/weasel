import { readFileSync } from 'node:fs';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import effectCleanup from './scripts/eslint/effect-cleanup.mjs';
import globLiteralArgs from './scripts/eslint/glob-literal-args.mjs';
import noArrowStrictWrapper from './scripts/eslint/no-arrow-strict-wrapper.mjs';
import noDynamicIn from './scripts/eslint/no-dynamic-in.mjs';
import noHandLerp from './scripts/eslint/no-hand-lerp.mjs';
import noPackageStarExport from './scripts/eslint/no-package-star-export.mjs';
import noRenderRefWrite from './scripts/eslint/no-render-ref-write.mjs';
import releaseOwnHold from './scripts/eslint/release-own-hold.mjs';
import { AMBIENT_INPUT } from './scripts/eslint/ambient-input.mjs';
import { RAW_POINTER_END } from './scripts/eslint/raw-pointer-end.mjs';

/**
 * Core's internal path aliases, read off the root's generated `paths` (tsconfig.base.json) rather
 * than hand-listed. Every package whose tsconfig extends root without overriding `paths` resolves
 * all of them, so every one is a reach-back a leaf-purity rule has to catch.
 */
const CORE_ALIASES = (() => {
  const raw = readFileSync(new URL('./tsconfig.base.json', import.meta.url), 'utf8')
    .replace(/^\s*\/\/.*$/gm, ''); // tsconfig allows comments; JSON.parse does not
  return Object.keys(JSON.parse(raw).compilerOptions.paths)
    .filter((k) => k.endsWith('/*') && !k.startsWith('@'));
})();

/**
 * ESLint flat config: architectural boundaries, then a correctness baseline.
 *
 * No formatting rules and no type-aware rules — `tsc --noEmit` covers types, and nothing here
 * should have an opinion about layout. The one check that needs types runs as `check:proto-index`,
 * because type information over the whole repo does not fit in lint's heap.
 *
 * Deliberately off — eslint-plugin-react-hooks v7's `refs` rule: reading a ref during render is
 * how a canvas library gets at mutable frame state. It cannot be narrowed to writes, so
 * render-time ref writes are the local `weasel/no-render-ref-write` instead.
 */

const languageOptions = {
  parser: tsParser,
  ecmaVersion: 2023,
  sourceType: 'module',
  parserOptions: { ecmaFeatures: { jsx: true } },
};

const plugins = {
  '@typescript-eslint': tsPlugin,
  'react-hooks': reactHooks,
  weasel: { rules: { 'no-render-ref-write': noRenderRefWrite, 'glob-literal-args': globLiteralArgs, 'no-package-star-export': noPackageStarExport,
    'no-arrow-strict-wrapper': noArrowStrictWrapper, 'no-dynamic-in': noDynamicIn, 'no-hand-lerp': noHandLerp,
    'effect-cleanup': effectCleanup, 'release-own-hold': releaseOwnHold } },
};

/**
 * Routing declares these schemas and core re-exports them. An augmentation of the re-export merges
 * into a copy apart from the kit's own entries, and which copy a reference sees depends on file order.
 * A root of a sum of squares overflows past 1e154 and underflows below 1e-154, where the length it
 * measures is still a number.
 */
const RESTRICTED_EVERYWHERE = [{
  selector: "TSModuleDeclaration[id.value='@weasel-js/core'] TSInterfaceDeclaration[id.name=/^(DepSchema|ActionParamSchema|OverlaySchema)$/]",
  message: "Augment '@weasel-js/routing', which declares this interface: an augmentation of core's re-export merges into a separate copy.",
}, {
  selector: [
    "BinaryExpression[operator=/^[!=]==?$/][left.object.name=/^(e|ev|evt|event)$/][left.property.name='key'][right.value=/^[A-Za-z]$/]",
    "BinaryExpression[operator=/^[!=]==?$/][right.object.name=/^(e|ev|evt|event)$/][right.property.name='key'][left.value=/^[A-Za-z]$/]",
    "SwitchStatement[discriminant.object.name=/^(e|ev|evt|event)$/][discriminant.property.name='key'] > SwitchCase[test.value=/^[A-Za-z]$/]",
  ].join(', '),
  message: "Match a letter key through matchKeyEvent (@weasel-js/gestures) or chordKey (@weasel-js/ui-input), or fold its case: e.key is 'Z' under Caps Lock, and a chord on a Russian layout types 'я'.",
}, {
  selector: "CallExpression[callee.object.name='Math'][callee.property.name='sqrt'] > BinaryExpression[operator='+']:has(> BinaryExpression[operator='*'])",
  message: 'Measure a length with Math.hypot (or geom\'s distance): the squares overflow past 1e154 and underflow below 1e-154, where the length is still a number.',
}, {
  selector: "VariableDeclarator[id.name=/^(mine|ticket)$/] > UpdateExpression[operator='++'][prefix=true]",
  message: "Take a ticket from createLatest (@weasel-js/registry) or useLatestOnly (@weasel-js/react) instead of counting requests by hand: one way to decide which async answer is the newest.",
}];

/** Shipped and demo source, where each of these decisions has one helper every caller uses. */
const RESTRICTED_SHIPPED = [{
  selector: "BinaryExpression[operator=/^[!=]==?$/][left.callee.object.name='JSON'][left.callee.property.name='stringify'][right.callee.object.name='JSON'][right.callee.property.name='stringify']",
  message: "Compare with deepEqual (@weasel-js/registry), or sameStored (@weasel-js/storage) for stored values whose key order counts: JSON text reads key order.",
}, {
  selector: "CallExpression[callee.property.name='writeText']:matches([callee.object.name='clipboard'], [callee.object.property.name='clipboard'])",
  message: 'Copy with copyText (@weasel-js/react), which answers false where there is no clipboard or the write is refused, rather than throwing.',
}, {
  selector: "BinaryExpression[operator='-']:matches([left.property.name=/^client[XY]$/], [left.name=/^client[XY]$/])[right.property.name=/^(left|top)$/]",
  message: 'Map a client point through clientToCanvas, or clientToCanvasRect for a box measured once (@weasel-js/core): an offset from the client rect is off by any scale an ancestor draws the element at.',
}];

export default [
  {
    ignores: [
      '**/dist/**',
      '**/dist-*/**',
      '**/node_modules/**',
      '**/*.d.ts',
    ],
  },
  {
    // A disable directive naming a rule nothing enforces is a comment claiming
    // a problem that isn't there.
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    /**
     * `core/` is the bottom of the package: scene, ops, adapters, selection,
     * viewport. `domains/` and `interactions/` build on it, never the reverse.
     * A runtime reach-back is a cycle, which the bundler resolves by
     * duplicating a module — and a duplicated registry is a silent, total
     * failure rather than a loud one.
     *
     * The arrow holds for type imports too. An erased import can't form the bundler cycle this
     * rule mainly guards, but nothing needs the exemption, so it isn't granted.
     */
    files: ['packages/core/src/core/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['domains/*', 'interactions/*', '**/domains/**', '**/interactions/**'],
              message:
                'core/ must not import from domains/ or interactions/. Dependencies flow one way.',
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * `@weasel-js/font` is a leaf: core depends on it, never the reverse. Same
     * duplication failure as above, and worse to diagnose — a duplicated font
     * registry renders no glyphs at all.
     *
     * `scripts/` is deliberately out of scope: `gen-font.ts` is a build-time CLI, never bundled
     * into `dist`, so it can't trigger the failure this guards.
     */
    files: ['packages/font/src/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // The bare specifier, its subpath entries, and every one of
              // core's internal aliases — see CORE_ALIASES above.
              group: ['@weasel-js/core', '@weasel-js/core/*', ...CORE_ALIASES],
              message:
                '@weasel-js/font is a leaf package and must not import from core.',
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * `@weasel-js/text` is a leaf: the renderer depends on it (its
     * `DrawCommand` names `ResolvedRun`), never the reverse. A reach back into
     * core would duplicate the layout module the renderer caches against.
     */
    files: ['packages/text/src/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@weasel-js/core', '@weasel-js/core/*', ...CORE_ALIASES],
              message:
                '@weasel-js/text is a leaf package and must not import from core.',
            },
          ],
        },
      ],
    },
  },
  {
    /** `@weasel-js/renderer` draws commands and sits under core, never over it. */
    files: ['packages/renderer/src/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@weasel-js/core', '@weasel-js/core/*', ...CORE_ALIASES],
              message:
                '@weasel-js/renderer sits under core and must not import from it.',
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * `@weasel-js/paint` is the bottom of the stack: plain paint vocabulary,
     * named by text, geometry and the renderer alike. It imports nothing but
     * registry, which is inlined at build ("Bundling registry" in docs/conventions.md).
     */
    files: ['packages/paint/src/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@weasel-js/*', '!@weasel-js/paint', '!@weasel-js/registry', ...CORE_ALIASES],
              message:
                '@weasel-js/paint must not depend on any weasel package.',
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * `@weasel-js/audio` depends on no weasel package at all: positional audio
     * takes plain `{ x, y }`, which is what lets a consumer use it without the
     * canvas. Its tsconfig extends the root, so every alias above resolves
     * from it and an accidental import would typecheck clean — nothing but
     * this rule catches one. Registry is inlined at build ("Bundling registry"
     * in docs/conventions.md), so it is allowed.
     */
    files: ['packages/audio/src/**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Its own name is how the workspace-resolution test imports it.
              group: ['@weasel-js/*', '!@weasel-js/audio', '!@weasel-js/registry', ...CORE_ALIASES],
              message:
                '@weasel-js/audio must not depend on any weasel package.',
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * The dev server serves every module the root barrel reaches, about 640 of them, so one
     * import of it from an app costs every page load hundreds of requests.
     */
    files: [
      'apps/draw/**/*.{ts,tsx}',
      'apps/chart/**/*.{ts,tsx}',
      'apps/guide-stoat/**/*.{ts,tsx}',
      'apps/theme-editor/**/*.{ts,tsx}',
      'apps/ui-lab/**/*.{ts,tsx}',
      'apps/site/**/*.{ts,tsx}',
      'packages/forge/src/**/*.{ts,tsx}',
      'packages/labkit/src/**/*.{ts,tsx}',
    ],
    languageOptions,
    plugins,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@weasel-js/ui',
              message:
                "Import from a subpath (@weasel-js/ui/components/<Name>, or another in ui's package.json exports) instead of the barrel.",
            },
            {
              name: '@weasel-js/ui-canvas',
              message:
                "Import from a subpath (@weasel-js/ui-canvas/components/<Name>, or another in ui-canvas's package.json exports) instead of the barrel.",
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * The baseline. Rules are enumerated rather than spread from a plugin's
     * `recommended`, because a preset changes what this repo enforces whenever
     * a dependency is upgraded, and the two react-hooks presets in particular
     * now carry the `refs` rule deliberately left off above.
     */
    files: ['**/*.{ts,tsx}'],
    languageOptions,
    plugins,
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'weasel/no-render-ref-write': 'error',
      'weasel/glob-literal-args': 'error',
      'weasel/no-arrow-strict-wrapper': 'error',
      'weasel/no-dynamic-in': 'error',
      'weasel/effect-cleanup': 'error',
      'weasel/no-package-star-export': ['error', { internal: CORE_ALIASES.map((k) => k.slice(0, -1)) }],
      'react-hooks/static-components': 'error',
      'react-hooks/use-memo': 'error',
      'react-hooks/globals': 'error',
      'react-hooks/set-state-in-effect': 'error',
      'react-hooks/set-state-in-render': 'error',
      'react-hooks/purity': 'error',
      'react-hooks/error-boundaries': 'error',
      'react-hooks/component-hook-factories': 'error',
      'react-hooks/void-use-memo': 'error',
      'react-hooks/unsupported-syntax': 'error',
      'react-hooks/incompatible-library': 'error',
      'react-hooks/preserve-manual-memoization': 'error',
      'react-hooks/immutability': 'error',

      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-function-type': 'error',
      '@typescript-eslint/no-empty-object-type': 'error',
      '@typescript-eslint/no-unused-expressions': 'error',
      '@typescript-eslint/prefer-as-const': 'error',

      // A library warning its own consumer is a feature — 80 `console.warn`
      // and 21 `console.error` calls are that. `log` and `debug` are residue.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // `ignoreReadBeforeAssign` spares the case where a closure built before the assignment
      // reads the binding — `const` there is a TDZ crash, not a tidy-up.
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
      'no-var': 'error',
      // `== null` is the idiomatic nullish check and the only loose comparison in the tree.
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // A leading underscore is how this repo spells "declared and deliberately not read": a
      // positional parameter before the one that is used, a destructured field being dropped,
      // a caught error nobody inspects.
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
    },
  },
  {
    /**
     * `any` in a test is usually the point: reaching past a type to build a malformed input, or
     * asserting on a private field.
     *
     * A probe component writing what it rendered into a ref or an outer variable is how a test
     * observes a render, so render-time ref writes, `react-hooks/globals` and
     * `react-hooks/immutability` are the point here too.
     */
    files: ['**/*.{test,spec}.{ts,tsx}', '**/__tests__/**/*.{ts,tsx}', '**/testing/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'weasel/no-render-ref-write': 'off',
      // A test builds keys named like Object.prototype members on purpose, and may probe one with `in`.
      'weasel/no-dynamic-in': 'off',
      'react-hooks/globals': 'off',
      'react-hooks/immutability': 'off',
    },
  },
  {
    /**
     * A test's expected value may be written as the hand lerp it checks against, and the three
     * definitions are the lerp: geom's, and the copies in paint and audio, which import nothing.
     */
    files: ['**/*.{ts,tsx}'],
    ignores: [
      '**/*.{test,spec}.{ts,tsx}', '**/*.fixture.{ts,tsx}', '**/*.fixtures.{ts,tsx}', '**/testing/**', 'tests/**', '**/tests-e2e/**',
      'packages/geom/src/scalar.ts', 'packages/paint/src/lerp.ts', 'packages/audio/src/lerp.ts',
    ],
    rules: { 'weasel/no-hand-lerp': 'error' },
  },
  {
    /** A stand-in registry in a test or a fixture holds each value once. */
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/*.{test,spec}.{ts,tsx}', '**/*.fixture.{ts,tsx}', '**/*.fixtures.{ts,tsx}', '**/testing/**', 'tests/**', '**/tests-e2e/**'],
    rules: { 'weasel/release-own-hold': 'error' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE] },
  },
  {
    /** Shipped and demo source, where each of these decisions has one helper every caller uses. */
    files: ['packages/**/*.{ts,tsx}', 'apps/**/*.{ts,tsx}'],
    ignores: ['**/*.{test,spec}.{ts,tsx}', '**/__tests__/**', '**/testing/**', '**/*.stories.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, ...RESTRICTED_SHIPPED, ...RAW_POINTER_END],
    },
  },
  {
    /** What following a press is built from: each compares `pointerId` itself, or hands every release to a caller
     *  that does (`releaseListeners`, for `onPointerEnd` and `heldPointers`). */
    files: [
      'packages/gestures/src/ui/releaseListeners.ts',
      'packages/routing/src/interactions/pointerSession/pointerSession.ts',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, ...RESTRICTED_SHIPPED],
    },
  },
  {
    /** The packages that draw DOM, which a host can put in a popout or a shadow root. */
    files: ['packages/{ui,ui-canvas,labkit,core,hud,text-dom,prefs-editor}/**/*.{ts,tsx}'],
    ignores: ['**/*.{test,spec}.{ts,tsx}', '**/__tests__/**', '**/testing/**', '**/*.stories.{ts,tsx}', '**/*.bench.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, ...RESTRICTED_SHIPPED, ...RAW_POINTER_END, ...AMBIENT_INPUT],
    },
  },
  {
    /** The sweep hears pointers from before its press and across several, and compares each one's id. */
    files: ['packages/ui/src/components/Segmented/segmentSweep.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, ...RESTRICTED_SHIPPED, ...AMBIENT_INPUT],
    },
  },
  {
    /** A chart's mark lists grow with its data. */
    files: ['packages/plot/src/**/*.{ts,tsx}'],
    ignores: ['**/*.{test,spec}.{ts,tsx}', '**/*.fixture.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, ...RESTRICTED_SHIPPED, ...RAW_POINTER_END, {
        selector: "CallExpression[callee.property.name='push'] > SpreadElement",
        message: 'Append with appendMarks (or a loop): a spread into push throws a RangeError past the engine\'s argument limit, which a chart\'s data can reach.',
      }],
    },
  },
  {
    files: ['**/*.{test,spec}.{ts,tsx}'],
    ignores: ['**/*.browser.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_EVERYWHERE, {
        selector: "Program:has(ImportDeclaration[source.value='@testing-library/react']) CallExpression[callee.object.name='vi'][callee.property.name='waitFor']",
        message: "Wait with testing-library's waitFor: vi.waitFor polls outside act(), so every React update it waits through warns.",
      }],
    },
  },
  {
    /**
     * A context keeps the attributes of whoever opens it first, and the renderer refuses one without a
     * stencil buffer, so a pixel read that comes before the app's first paint breaks the canvas for good.
     */
    files: ['**/*.browser.test.{ts,tsx}', '**/testing/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.property.name='getContext'][arguments.length=1][arguments.0.value='webgl2']",
        message: "Read a canvas through canvasGl (@weasel-js/core/testing/canvasPixels), or pass CANVAS_CONTEXT_ATTRIBUTES: a bare getContext('webgl2') can open the context without the stencil buffer the renderer needs.",
      }, {
        selector: "CallExpression[callee.property.name='getContext'][arguments.0.value='webgl2'] > ObjectExpression:nth-child(2):not(:has(Property[key.name='stencil'][value.value=true])):not(:has(SpreadElement))",
        message: "Open a canvas through canvasGl (@weasel-js/core/testing/canvasPixels), or pass CANVAS_CONTEXT_ATTRIBUTES: attributes without stencil: true can open the context without the stencil buffer the renderer needs.",
      }, {
        selector: 'Literal[value=/\\{Meta>/], TemplateElement[value.raw=/\\{Meta>/]',
        message: "Press {ControlOrMeta>}: Chromium raises beforeinput's historyUndo and other editing commands only for the platform's own chord, so a {Meta>} chord passes on a Mac and does nothing in Linux CI.",
      }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/*.browser.test.{ts,tsx}', 'vitest.browser.setup.ts', 'scripts/vitest-request-log.setup.ts', 'scripts/vitest-viewport.setup.ts'],
    rules: {
      // Its matcher types clash with jest-dom's; only browser tests and their setup file,
      // typechecked on their own by `packages/tsconfig.json`, may load them.
      'no-restricted-imports': ['error', {
        paths: [{ name: 'vitest/browser', message: 'Only *.browser.test files may import vitest/browser.' }],
        patterns: [{ group: ['@vitest/browser', '@vitest/browser/*'], message: 'Only *.browser.test files may import @vitest/browser.' }],
      }],
    },
  },
  {
    // The fixture's `test` carries WEASEL_VISUAL_BACKEND into every page.goto. The rule replaces the one above.
    files: ['tests/visual/**/*.ts'],
    ignores: ['tests/visual/fixture.ts', 'tests/visual/playwright.config.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'vitest/browser', message: 'Only *.browser.test files may import vitest/browser.' },
          { name: '@playwright/test', importNames: ['test'], message: "Import test from './fixture', which carries WEASEL_VISUAL_BACKEND." },
        ],
        patterns: [{ group: ['@vitest/browser', '@vitest/browser/*'], message: 'Only *.browser.test files may import @vitest/browser.' }],
      }],
    },
  },
  {
    // The root vite and vitest configs load this from source, and vite's native config loader
    // resolves a relative specifier only with its extension. The rule replaces the one above.
    files: ['packages/icons-plugin/src/**/*.ts'],
    ignores: ['**/*.test.ts', 'packages/icons-plugin/src/fixtures/**'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{ name: 'vitest/browser', message: 'Only *.browser.test files may import vitest/browser.' }],
        patterns: [
          { group: ['@vitest/browser', '@vitest/browser/*'], message: 'Only *.browser.test files may import @vitest/browser.' },
          { regex: '^\\.\\.?/(?!.*\\.ts$)', message: 'Write the .ts extension on a relative import here.' },
        ],
      }],
    },
  },
  {
    /**
     * A CSF story's `render` is not a component, so every hook it calls reads as a violation.
     * Stories aren't shipped, and a handler that logs is how you see a story fire.
     */
    files: ['**/*.stories.{ts,tsx}'],
    rules: { 'react-hooks/rules-of-hooks': 'off', 'no-console': 'off' },
  },
  {
    /** Build-time CLIs, where stdout is the interface. */
    files: ['**/scripts/**/*.{ts,tsx,js,mjs}'],
    rules: { 'no-console': 'off' },
  },
  {
    /**
     * The Playwright suites: a perf or pixel spec reports its numbers on stdout, and a fixture's
     * callback is named `use`, which rules-of-hooks reads as React's. Components here are `.tsx`.
     */
    files: ['tests/**/*.{ts,tsx,js,mjs}'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['tests/**/*.ts'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
  {
    /** forge's `weaselforge` CLI, where stdout is likewise the interface. */
    files: ['packages/forge/src/cli/**'],
    rules: { 'no-console': 'off' },
  },
];
