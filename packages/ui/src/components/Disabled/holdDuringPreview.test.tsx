import { useState } from 'react';
import { flushSync } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useControlEdits } from '../../useControlEdits';
import { useControlHold } from './controlHold';

/** A number whose arrow key is a step of one, and whose press and moves are a drag to `clientX`. */
function Dial({ value, disabled, ...given }: {
  value: number; disabled: boolean; onInput: (v: number) => void; onChange: (v: number) => void; onCancel: () => void;
}) {
  const hold = useControlHold({ disabled, disabledReason: 'At the limit' });
  const { shown, edits } = useControlEdits(value, hold.callbacks(given), { refuses: hold.refuses });
  const [drag, setDrag] = useState<ReturnType<typeof edits.begin<number>>>(null);
  return hold.wrap(
    <div
      role="slider" tabIndex={0} aria-valuenow={shown} {...hold.focus}
      onKeyDown={() => { edits.step(shown + 1); }}
      onPointerDown={() => setDrag(edits.begin())}
      onPointerMove={(e) => drag?.input(e.clientX)}
      onPointerUp={(e) => drag?.commit(e.clientX)}
    />,
  );
}

function mount(limit: number) {
  const heard: unknown[] = [];
  function App() {
    const [value, setValue] = useState(0);
    return (
      <Dial
        value={value}
        disabled={value >= limit}
        onInput={(v) => { heard.push(['input', v]); flushSync(() => setValue(v)); }}
        onChange={(v) => { heard.push(['change', v]); setValue(v); }}
        onCancel={() => { heard.push(['cancel']); }}
      />
    );
  }
  render(<App />);
  return { heard, dial: screen.getByRole('slider') };
}

// Outside `act`, whose batching would put the hold off until the handler is over.
const live = async (fire: () => void) => {
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  env.IS_REACT_ACT_ENVIRONMENT = false;
  try { fire(); } finally { env.IS_REACT_ACT_ENVIRONMENT = true; }
  await act(async () => {});
};

it('completes a key step whose final preview disables the control', async () => {
  const { heard, dial } = mount(1);
  await live(() => dial.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
  expect(heard).toEqual([['input', 1], ['change', 1]]);
  expect(dial).toHaveAttribute('aria-disabled', 'true');
  expect(dial).toHaveAttribute('aria-valuenow', '1');
});

it('completes a release whose final preview disables the control', async () => {
  const { heard, dial } = mount(5);
  fireEvent.pointerDown(dial);
  await live(() => dial.dispatchEvent(new PointerEvent('pointermove', { clientX: 3, bubbles: true })));
  await live(() => dial.dispatchEvent(new PointerEvent('pointerup', { clientX: 5, bubbles: true })));
  expect(heard).toEqual([['input', 3], ['input', 5], ['change', 5]]);
  expect(dial).toHaveAttribute('aria-valuenow', '5');
});

it('puts back a drag whose preview disables the control midway', async () => {
  const { heard, dial } = mount(5);
  fireEvent.pointerDown(dial);
  await live(() => dial.dispatchEvent(new PointerEvent('pointermove', { clientX: 5, bubbles: true })));
  await live(() => dial.dispatchEvent(new PointerEvent('pointerup', { clientX: 6, bubbles: true })));
  expect(heard).toEqual([['input', 5], ['input', 0], ['cancel']]);
  expect(dial).toHaveAttribute('aria-valuenow', '0');
});
