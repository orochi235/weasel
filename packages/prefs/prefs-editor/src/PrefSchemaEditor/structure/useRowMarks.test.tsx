import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { useRowMarks } from './useRowMarks';

afterEach(cleanup);

const DIALOG: PrefGroup = {
  name: 'Prefs',
  children: { view: { name: 'View', children: {
    snap: { kind: 'boolean', name: 'Snap', description: '', default: false },
    echo: { kind: 'alias', name: '', description: '', default: undefined, of: 'view.snap' } as never,
    lost: { kind: 'alias', name: '', description: '', default: undefined, of: 'view.gone' } as never,
  } } },
};

describe('useRowMarks', () => {
  it('marks an alias in a dialog whose setting is gone, and not one whose setting is there', () => {
    const { result } = renderHook(() => useRowMarks({ schema: DIALOG, changes: [], actions: null }));
    render(<>{result.current?.('view/lost')}</>);
    expect(screen.getByText('no setting')).toBeInTheDocument();
    cleanup();
    render(<>{result.current?.('view/echo')}</>);
    expect(screen.queryByText('no setting')).toBeNull();
  });
});
