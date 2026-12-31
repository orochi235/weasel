import { act, render } from '@testing-library/react';
import type { ActionsRegistry } from '@weasel-js/routing';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { useEffect } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useLabChordActions } from './labChords';
import { TRIAL_ATTR } from './owningTrial';

afterEach(() => {
  document.body.replaceChildren();
});

it('a chord in a lab drawn in a shadow root goes to the trial focus is in, not the focused one', () => {
  const root = document.body
    .appendChild(document.createElement('div'))
    .attachShadow({ mode: 'open' });
  const lab = root.appendChild(document.createElement('div'));
  const trial = lab.appendChild(document.createElement('div'));
  trial.setAttribute(TRIAL_ATTR, 'b');
  const button = trial.appendChild(document.createElement('button'));
  const ran = vi.fn();
  let registry: ActionsRegistry | null = null;
  function Keys() {
    registry = useActionsRegistry() as ActionsRegistry;
    const chords = useLabChordActions(registry, 'a', lab);
    useEffect(() => {
      const offs = ['a', 'b'].map((owner) =>
        chords.claim({
          owner,
          chords: ['undo'],
          target: { can: () => true, run: () => ran(owner) },
        }),
      );
      return () => {
        for (const off of offs) off();
      };
    }, [chords]);
    return null;
  }
  render(
    <ActionsProvider>
      <Keys />
    </ActionsProvider>,
  );
  button.focus();
  act(() => {
    registry?.trigger('lab.undo');
  });
  expect(ran.mock.calls).toEqual([['b']]);
});
