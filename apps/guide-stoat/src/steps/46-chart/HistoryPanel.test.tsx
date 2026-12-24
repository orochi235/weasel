import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { decodeSceneDocument, encodeSceneDocument, restorePairedHistory, type RectPose } from '@weasel-js/core';
import { createFirstScene, loadFirstDocument } from './document';
import type { StoatData } from './drawBox';
import { addBox } from './edits';
import { HistoryPanel } from './HistoryPanel';
import type { StoatLayer } from './Stoat';

const lastStep = () => screen.getByLabelText('Last step').textContent;

it('names a step by its kind alone when it carries no entries', () => {
  const scene = createFirstScene();
  render(<HistoryPanel scene={scene} />);
  act(() => addBox(scene));
  expect(lastStep()).toMatch(/^Last step: \w+: Add box$/);
  const saved = decodeSceneDocument<StoatData, StoatLayer, RectPose>(JSON.parse(JSON.stringify(encodeSceneDocument(scene))));
  act(() => loadFirstDocument(scene));
  expect(lastStep()).toBe('Last step: clear');
  act(() => {
    scene.loadState(saved.scene);
    restorePairedHistory(scene, saved.history);
  });
  expect(lastStep()).toBe('Last step: restore');
});

it('names the clear New makes after a drawing was undone', () => {
  const scene = createFirstScene();
  render(<HistoryPanel scene={scene} />);
  act(() => addBox(scene));
  act(() => { scene.undo(); });
  expect(lastStep()).toMatch(/^Last step: \w+: Add box$/);
  act(() => loadFirstDocument(scene));
  expect(lastStep()).toBe('Last step: clear');
});
