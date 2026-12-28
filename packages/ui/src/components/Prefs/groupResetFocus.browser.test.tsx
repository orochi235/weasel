import '@weasel-js/theme/tokens.css';
import { cleanup, screen, waitFor } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// jsdom leaves focus on an element that stops taking it, where a browser drops it to the page.

/** Two frames, past the one a browser drops the focus of an element that no longer takes it in. */
const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

afterEach(cleanup);

const num = (name: string) => ({ kind: 'number', name, description: '', default: 4 }) as const;
const SCHEMA: PrefGroup = {
  name: '',
  children: {
    glow: {
      name: 'Glow',
      resettable: true,
      children: { on: { kind: 'boolean', name: 'Glow on', description: '', default: false, heading: true }, size: num('Size') },
    },
    edge: { name: 'Edge', resettable: true, children: { width: num('Width'), depth: num('Depth') } },
  },
};

function Form({ held }: { held?: ReadonlySet<string> }) {
  const [values, setValues] = useState<Record<string, Record<string, unknown>>>({ glow: { on: true, size: 9 }, edge: { width: 9, depth: 9 } });
  return (
    <PrefsForm schema={SCHEMA} layout="list" values={values} disabledPaths={held}
      onChange={(path, value) => setValues((v) => {
        const [group, key] = path.split('.') as [string, string];
        return { ...v, [group]: { ...v[group], [key]: value } };
      })} />
  );
}

test.each([
  ['Glow', '{Enter}', 'checkbox', 'Glow'],
  ['Edge', ' ', 'spinbutton', 'Width'],
] as const)('a %s heading’s reset pressed by keyboard leaves focus in its group', async (group, key, role, name) => {
  renderWithIcons(<Form />);
  const reset = screen.getByRole('button', { name: `Reset ${group}` });
  reset.focus();
  expect(document.activeElement).toBe(reset);
  await userEvent.keyboard(key);
  await waitFor(() => expect(reset.getAttribute('aria-disabled')).toBe('true'));
  await frames();
  expect(document.activeElement).toBe(screen.getByRole(role, { name }));
});

test('a reset disabled with its whole group keeps focus rather than dropping it to the page', async () => {
  const { rerender } = renderWithIcons(<Form />);
  const reset = screen.getByRole('button', { name: 'Reset Edge' });
  reset.focus();
  rerender(<Form held={new Set(['edge', 'edge.width', 'edge.depth'])} />);
  expect(reset.getAttribute('aria-disabled')).toBe('true');
  await frames();
  expect(document.activeElement).toBe(reset);
});
