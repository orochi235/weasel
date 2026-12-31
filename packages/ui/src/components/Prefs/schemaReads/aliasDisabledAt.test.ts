import { describe, expect, it } from 'vitest';
import { aliasDisabledAt } from './aliasDisabledAt';

describe('aliasDisabledAt', () => {
  const targetOff = new Set(['data.style', 'data.style.size']);
  const fieldOff = new Set(['data.style.size']);

  it("answers by the target's schema while the alias is enabled", () => {
    const at = aliasDisabledAt({ disabledAt: (p) => fieldOff.has(p) }, false, 'data.style');
    expect([at('data.style.size'), at('data.style.weight')]).toEqual([true, false]);
  });

  it('disables every field of an alias its own condition disables over an enabled target', () => {
    const at = aliasDisabledAt({ disabledAt: (p) => fieldOff.has(p) }, true, 'data.style');
    expect([at('data.style.size'), at('data.style.weight')]).toEqual([true, true]);
  });

  it("keeps the target's own answer where the target is what disables the alias", () => {
    const at = aliasDisabledAt({ disabledAt: (p) => targetOff.has(p) }, true, 'data.style');
    expect([at('data.style.size'), at('data.style.on')]).toEqual([true, false]);
  });
});
