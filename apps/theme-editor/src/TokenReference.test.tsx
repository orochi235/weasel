import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import type { ThemePrefsReference } from '@weasel-js/theme/prefs';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenReferenceRenderer } from './TokenReference';

const schema: PrefGroup = { name: 'Root', children: { surface: { kind: 'string', name: 'Surface', description: '', default: 'var(--a)' } } };
const refer = (css: unknown): ThemePrefsReference | undefined => {
  const m = typeof css === 'string' ? /^var\((--[\w-]+)\)$/.exec(css) : null;
  return m ? { property: m[1]! } : undefined;
};
const renderers = { string: tokenReferenceRenderer(refer, () => {}) };

/** A store that trims what it is given, as one whose validator normalizes does. */
function Trimming() {
  const [value, setValue] = useState('var(--a)');
  return <PrefsForm schema={schema} values={{ surface: value }} onChange={(_, next) => setValue(String(next).trim())} renderers={renderers} />;
}

describe('<TokenReference>', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('keeps the text field open when the store normalizes what typing committed', () => {
    vi.useFakeTimers();
    renderWithIcons(<Trimming />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Surface as text' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'var(--b) ' } });
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
});
