import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import sourceIndex from 'virtual:weasel-source-index';
import { findSourceMatch, replaceSourceIndex, useSourceMatch } from './sourceLookup';

describe('findSourceMatch', () => {
  it('finds a kit symbol in its package, by a repo-relative path', () => {
    const match = findSourceMatch('useRectTool');
    expect(match?.path).toBe('/packages/editing/src/tools/rect/useRectTool.ts');
    expect(match?.line).toBeGreaterThan(0);
  });

  it('returns null for a name nothing exports, an inherited key included', () => {
    expect(findSourceMatch('noSuchExportAnywhere')).toBeNull();
    expect(findSourceMatch('constructor')).toBeNull();
  });
});

describe('useSourceMatch', () => {
  it('re-renders with the index the dev server pushes', () => {
    const { result } = renderHook(() => useSourceMatch('useRectTool'));
    expect(result.current?.path).toBe('/packages/editing/src/tools/rect/useRectTool.ts');
    try {
      act(() => replaceSourceIndex({ ...sourceIndex, useRectTool: { path: '/moved/useRectTool.ts', line: 3, jsdoc: '' } }));
      expect(result.current?.path).toBe('/moved/useRectTool.ts');
      expect(findSourceMatch('useRectTool')?.path).toBe('/moved/useRectTool.ts');
    } finally {
      act(() => replaceSourceIndex(sourceIndex));
    }
  });

  it('gives null for no symbol', () => {
    expect(renderHook(() => useSourceMatch(undefined)).result.current).toBeNull();
  });
});
