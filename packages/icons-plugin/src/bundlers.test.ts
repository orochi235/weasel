import { describe, expect, it } from 'vitest';
import { assertBundler } from './bundlers';
import { weaselIcons } from './index';

const OTHERS = ['webpack', 'rspack', 'rsbuild', 'farm', 'bun', 'unloader'];

describe('the bundlers weaselIcons runs under', () => {
  it('runs app mode under vite, rollup and rolldown only', () => {
    for (const b of ['vite', 'rollup', 'rolldown']) expect(() => assertBundler('app', b)).not.toThrow();
    for (const b of ['esbuild', ...OTHERS]) {
      expect(() => assertBundler('app', b)).toThrow(`app mode runs under vite, rollup, rolldown, not ${b}`);
    }
  });

  it('runs library mode under esbuild too, and nothing else', () => {
    for (const b of ['vite', 'rollup', 'rolldown', 'esbuild']) expect(() => assertBundler('library', b)).not.toThrow();
    for (const b of OTHERS) expect(() => assertBundler('library', b)).toThrow(`library mode runs under vite, rollup, rolldown, esbuild, not ${b}`);
  });

  it('refuses a mode that only an object prototype holds', () => {
    for (const mode of ['toString', 'constructor', '__proto__']) {
      expect(() => assertBundler(mode as 'app', 'vite')).toThrow(`mode must be 'library' or 'app', not "${mode}"`);
    }
  });

  it('refuses through the adapters themselves when they are created', () => {
    expect(() => weaselIcons.esbuild({ mode: 'app' })).toThrow(/not esbuild/);
    expect(() => weaselIcons.farm({ mode: 'library' })).toThrow(/not farm/);
    expect(() => weaselIcons.esbuild({ mode: 'library' })).not.toThrow();
    expect(() => weaselIcons.vite({ mode: 'app' })).not.toThrow();
  });

  it('refuses variants in library mode, where no virtual module could hold them', () => {
    const variants = { picker: { tags: ['tool'] } };
    // @ts-expect-error library mode's options have no variants
    expect(() => weaselIcons.vite({ mode: 'library', variants })).toThrow(/library mode .* takes no variants/);
    expect(() => weaselIcons.vite({ mode: 'library', variants: undefined })).not.toThrow();
    expect(() => weaselIcons.rollup({ mode: 'app', variants })).not.toThrow();
  });
});
