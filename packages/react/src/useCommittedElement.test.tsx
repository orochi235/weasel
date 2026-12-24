import { act, render } from '@testing-library/react';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { describe, expect, it } from 'vitest';
import { useCommittedElement } from './useCommittedElement';
import { useListenOn } from './useListenOn';

function Host({ tag, seen }: { tag: 'a' | 'b'; seen: (Element | null)[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const el = useCommittedElement(ref);
  useLayoutEffect(() => {
    seen.push(el);
  }, [el, seen]);
  return <div key={tag} ref={ref} data-tag={tag} />;
}

describe('useCommittedElement', () => {
  it('follows a new element rendered under the same ref', () => {
    const seen: (Element | null)[] = [];
    const { rerender, container } = render(<Host tag="a" seen={seen} />);
    expect(seen.at(-1)).toBe(container.querySelector('[data-tag=a]'));
    rerender(<Host tag="b" seen={seen} />);
    expect(seen.at(-1)).toBe(container.querySelector('[data-tag=b]'));
  });

  it('keeps one element across renders that leave it in place', () => {
    const seen: (Element | null)[] = [];
    const { rerender } = render(<Host tag="a" seen={seen} />);
    rerender(<Host tag="a" seen={seen} />);
    expect(seen.filter((e) => e !== null)).toHaveLength(1);
  });
});

it('follows a descendant replacing a host without rerendering the owner', async () => {
  let current: HTMLDivElement | null = null;
  const attached = new Set<Element>();
  function Child({ target }: { target: RefObject<HTMLDivElement | null> }) {
    const [first, setFirst] = useState(true);
    return <div key={String(first)} ref={target}><button onClick={() => setFirst(false)}>Swap</button></div>;
  }
  function Owner() {
    const target = useRef<HTMLDivElement>(null);
    const element = useCommittedElement(target);
    useListenOn(target, (el) => {
      attached.add(el);
      return () => { attached.delete(el); };
    });
    useLayoutEffect(() => { current = element; }, [element]);
    return <Child target={target} />;
  }
  const view = render(<Owner />);
  const first = current;
  expect(first).toBe(view.getByRole('button').parentElement);
  await act(async () => { view.getByRole('button').click(); });
  expect(current).not.toBe(first);
  expect(current).toBe(view.getByRole('button').parentElement);
  expect([...attached]).toEqual([current]);
});
