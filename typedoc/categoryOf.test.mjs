import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RULES } from './categories.mjs';
import { categoryOf } from './categoryOf.mjs';

const abs = (rel) => `/Users/x/weasel/${rel}`;

const holdsAFile = (dir) =>
  readdirSync(dir, { withFileTypes: true }).some((e) => e.isFile() || (e.isDirectory() && holdsAFile(join(dir, e.name))));

describe('categoryOf', () => {
  it('maps a path to its category', () => {
    expect(categoryOf(abs('packages/core/src/core/viewport/useViewTween.ts'), 'useViewTween')).toBe(
      'Viewport',
    );
  });

  it('takes the first matching rule, so a specific path beats a general one', () => {
    // createHistory lives under core/ops/, which the Scene rule would swallow.
    expect(categoryOf(abs('packages/core/src/core/ops/createHistory.ts'), 'createHistory')).toBe(
      'History',
    );
    expect(categoryOf(abs('packages/core/src/core/ops/insert.ts'), 'createInsertOp')).toBe('Scene');
  });

  it('lets a name override beat every path rule', () => {
    expect(categoryOf(abs('packages/core/src/core/viewport/anything.ts'), 'VERSION')).toBe(
      'Extension points',
    );
  });

  it('returns null when no rule matches', () => {
    expect(categoryOf(abs('packages/nowhere/src/atAll.ts'), 'mystery')).toBeNull();
  });

  it('handles a path that is already relative', () => {
    expect(categoryOf('packages/core/src/canvas/SceneCanvas.tsx', 'SceneCanvas')).toBe(
      'Rendering',
    );
  });
});

describe('the rule table', () => {
  it('has no rule shadowed by an earlier, more general one', () => {
    const shadowed = [];
    for (let i = 0; i < RULES.length; i++) {
      for (let j = 0; j < i; j++) {
        const [earlier, earlierCategory] = RULES[j];
        const [later, category] = RULES[i];
        if (later.startsWith(`${earlier}/`) && earlierCategory !== category) {
          shadowed.push(`${later} is unreachable behind ${earlier}`);
        }
      }
    }
    expect(shadowed).toEqual([]);
  });

  // These hold tests, test helpers, re-export lists, and module shims, never a declaration the reference documents.
  const noDeclarations = new Set(['__tests__', 'barrel', 'import-shims', 'test-hook', 'testing']);
  const uncovered =
    readdirSync(join(import.meta.dirname, '../packages/core/src'), { withFileTypes: true })
      .filter((e) => e.isDirectory() && !noDeclarations.has(e.name))
      .map((e) => `packages/core/src/${e.name}`)
      // A fleet node's synced tree keeps a renamed directory's empty shell.
      .filter((dir) => holdsAFile(join(import.meta.dirname, `../${dir}`)))
      .filter((dir) => categoryOf(`${dir}/any.ts`, 'any') === null);

  it("covers every directory of core's that declares exports", () => {
    expect(uncovered).toEqual([]);
  });
});
