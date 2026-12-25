import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { CustomControl } from './ControlPanel.stories';

// The story is the reference for a custom leaf control, so what it teaches is checked here.

type Render = (args: object, ctx: never) => ReactNode;

function draw(args: object = {}) {
  const run = CustomControl.render as unknown as Render;
  function Host(): ReactElement {
    return <>{run(args, {} as never)}</>;
  }
  return render(<Host />);
}

describe('the CustomControl story’s vector control', () => {
  it('names each coordinate, in a row that is a group', () => {
    draw();
    const x = screen.getByRole('spinbutton', { name: 'Offset X' });
    expect(screen.getByRole('spinbutton', { name: 'Offset Y' })).toBeTruthy();
    expect(x.closest('[role="group"]')).not.toBeNull();
  });

  it('writes nothing for a cleared field, and the number once one is typed', () => {
    draw();
    const x = screen.getByRole('spinbutton', { name: 'Offset X' }) as HTMLInputElement;
    fireEvent.focus(x);
    fireEvent.change(x, { target: { value: '' } });
    expect(x.value).toBe('');
    fireEvent.blur(x);
    expect(x.value).toBe('0');
    fireEvent.focus(x);
    fireEvent.change(x, { target: { value: '5' } });
    fireEvent.blur(x);
    expect(x.value).toBe('5');
  });

  it.each([{ disabled: true }, { readOnly: true }])(
    'stops edits while the panel is held: %o',
    (hold) => {
      draw(hold);
      const x = screen.getByRole('spinbutton', { name: 'Offset X' }) as HTMLInputElement;
      expect(x.disabled || x.readOnly).toBe(true);
      fireEvent.focus(x);
      fireEvent.change(x, { target: { value: '7' } });
      fireEvent.blur(x);
      expect(x.value).toBe('0');
    },
  );
});
