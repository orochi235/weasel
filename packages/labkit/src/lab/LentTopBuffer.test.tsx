import { act, render, screen } from '@testing-library/react';
import { memo } from 'react';
import { expect, it } from 'vitest';
import { type SurfaceHandle, useTiledSurface } from '../surface/useTiledSurface';
import { LentTopBuffer } from './LentTopBuffer';

const attach = (): void => {};

/** The buffer, kept from rendering again with its host, so only the surface can tell it the container moved. */
const Idle = memo(function Idle({ surface }: { surface: SurfaceHandle }) {
  return <LentTopBuffer surface={surface} attach={attach} />;
});

function Host({ at }: { at: 'none' | 'a' | 'b' }) {
  const surface = useTiledSurface({ onFrame: () => {} });
  return (
    <>
      <div data-testid="a" ref={at === 'a' ? surface.containerRef : undefined} />
      <div data-testid="b" ref={at === 'b' ? surface.containerRef : undefined} />
      <Idle surface={surface} />
    </>
  );
}

const bufferIn = (id: string) => screen.getByTestId(id).querySelector('.lk-lab__surface--lent');

it('portals into a container the host attaches late, replaces, and detaches', async () => {
  const { rerender } = render(<Host at="none" />);
  expect(document.querySelector('.lk-lab__surface--lent')).toBeNull();
  await act(async () => rerender(<Host at="a" />));
  expect(bufferIn('a')).not.toBeNull();
  await act(async () => rerender(<Host at="b" />));
  expect(bufferIn('a')).toBeNull();
  expect(bufferIn('b')).not.toBeNull();
  await act(async () => rerender(<Host at="none" />));
  expect(document.querySelector('.lk-lab__surface--lent')).toBeNull();
});
