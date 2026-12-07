import { describe, expect, it } from 'vitest';
import { BACKGROUND_KEY, backgroundOf, setBackground } from './docBackground';
import { drawScene } from './testScenes';

describe('the document background', () => {
  it('is white until set', () => {
    expect(backgroundOf(drawScene())).toBe('#ffffff');
  });

  it('is white where a saved drawing holds something other than a color for it', () => {
    const scene = drawScene();
    scene.doc.set(BACKGROUND_KEY, 5);
    expect(backgroundOf(scene)).toBe('#ffffff');
  });

  it('is a document value, each change one undo entry', () => {
    const scene = drawScene();
    setBackground(scene, '#336699');
    setBackground(scene, '#112233');
    expect(backgroundOf(scene)).toBe('#112233');
    expect(scene.toJSON().doc).toEqual({ [BACKGROUND_KEY]: '#112233' });
    scene.undo();
    expect(backgroundOf(scene)).toBe('#336699');
    scene.undo();
    expect(backgroundOf(scene)).toBe('#ffffff');
    scene.redo();
    expect(backgroundOf(scene)).toBe('#336699');
  });

  it('keeps no value for white, and writes no entry for the color it already has', () => {
    const scene = drawScene();
    setBackground(scene, '#336699');
    setBackground(scene, '#336699');
    expect(scene.historyEntries()).toHaveLength(1);
    setBackground(scene, '#ffffff');
    expect(scene.toJSON().doc).toBeUndefined();
  });

  it('keeps no value for white written as #fff or with an opaque alpha, as the Background field writes it', () => {
    for (const white of ['#ffffffff', '#FFF', '#ffff']) {
      const scene = drawScene();
      setBackground(scene, white);
      expect(scene.toJSON().doc).toBeUndefined();
      expect(scene.historyEntries()).toHaveLength(0);
    }
  });
});
