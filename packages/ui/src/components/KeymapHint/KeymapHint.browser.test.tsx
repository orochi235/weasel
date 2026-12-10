import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ActionsProvider, DepRegistryProvider, useAction, useDepSource } from '@weasel-js/routing/react';
import { createKeymapStack, type Action, type KeymapStack } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import { KeymapHint } from './KeymapHint';

afterEach(cleanup);

const exportAll: Action = { id: 'export', label: 'Export the selected layers as separate images, one file for each layer' };

function Surface({ stack }: { stack: KeymapStack }) {
  useDepSource('keymaps', () => stack);
  useAction(exportAll);
  return <KeymapHint />;
}

test('a long action name wraps inside a narrow canvas rather than running past it', () => {
  const stack = createKeymapStack();
  render(
    <div data-testid="canvas" style={{ width: 320 }}>
      <DepRegistryProvider>
        <ActionsProvider>
          <Surface stack={stack} />
        </ActionsProvider>
      </DepRegistryProvider>
    </div>,
  );
  act(() => { stack.push('export', 'Export', { bindings: [{ spec: key('e'), actionId: 'export' }] }); });
  const canvas = screen.getByTestId('canvas').getBoundingClientRect();
  const label = screen.getByText(exportAll.label).getBoundingClientRect();
  expect(label.right).toBeLessThanOrEqual(canvas.right);
});
