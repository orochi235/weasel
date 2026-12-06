import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { polygonFromPoints, withCorner } from '@weasel-js/geom';
import { useFilletControls, type FilletControlsScene, type FilletControlsSelection } from './useFilletControls';

const quiet = () => () => {};
const edited = withCorner(
  polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]),
  1, { shape: 'round', radius: 20 },
);

describe('useFilletControls', () => {
  it('reads the corners of the path anchor edit edits, where it differs from the stored one', () => {
    // The scene holds no path for the id; the selection's editable path has the selected corner.
    const scene: FilletControlsScene = { get: () => undefined, subscribe: quiet };
    const selection: FilletControlsSelection = {
      editingId: () => 'shape', selectedAnchors: () => new Set([1]), subscribe: quiet, editablePath: () => edited,
    };
    const { result } = renderHook(() => useFilletControls(scene, selection));
    expect(result.current.prompt).toBeNull();
    expect(result.current.values).toMatchObject({ count: 1, radius: 20 });
  });

  it('renders on the server', () => {
    const scene: FilletControlsScene = { get: () => undefined, subscribe: quiet };
    const selection: FilletControlsSelection = { editingId: () => null, selectedAnchors: () => new Set(), subscribe: quiet };
    function Panel() {
      return <p>{useFilletControls(scene, selection).prompt}</p>;
    }
    expect(renderToString(<Panel />)).toContain('<p>');
  });
});
