import { screen } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ListEditor } from './ListEditor';
import { renderWithIcons } from '../../testing/withIcons';

type Mark = { at: number };

describe('a control ListEditor draws through renderEntry', () => {
  const setup = (first: Mark[]) => {
    const onChange = vi.fn();
    const mounts = vi.fn();
    const setters = new Map<number, (next: Mark) => void>();
    function Control({ mark, set, name }: { mark: Mark; set: (next: Mark) => void; name: string }) {
      useEffect(() => mounts(name), [name]);
      return <button onClick={() => setters.set(mark.at, set)}>{`${name}: ${mark.at}`}</button>;
    }
    const list = (value: Mark[]) => (
      <ListEditor<Mark>
        aria-label="Mark"
        value={value}
        onChange={onChange}
        newEntry={() => ({ at: 0 })}
        renderEntry={(mark, set, name) => <Control mark={mark} set={set} name={name} />}
      />
    );
    const { rerender } = renderWithIcons(list(first));
    const hold = (name: string, at: number) => {
      screen.getByRole('button', { name }).click();
      return setters.get(at)!;
    };
    return { onChange, mounts, hold, show: (value: Mark[]) => rerender(list(value)) };
  };

  it('writes a late edit into the list as it is by then, wherever its entry went', () => {
    const { onChange, hold, show } = setup([{ at: 1 }, { at: 2 }]);
    const set = hold('Mark 1: 1', 1);
    show([{ at: 0 }, { at: 2 }, { at: 1 }]);
    set({ at: 9 });
    expect(onChange.mock.calls).toEqual([[[{ at: 0 }, { at: 2 }, { at: 9 }]]]);
  });

  it('writes nothing for an entry no longer there', () => {
    const { onChange, hold, show } = setup([{ at: 1 }, { at: 2 }]);
    const set = hold('Mark 1: 1', 1);
    show([{ at: 2 }]);
    set({ at: 9 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is not mounted again when the owner rewrites its entry in place', () => {
    const { mounts, show } = setup([{ at: 1 }, { at: 2 }]);
    show([{ at: 5 }, { at: 2 }]);
    expect(mounts).toHaveBeenCalledTimes(2);
  });
});
