import { useEffect } from 'react';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import type { Hud } from '@weasel-js/hud';
import { DemoStage } from './DemoStage';

const COL = [24, 232, 440], ROW = [24, 184];
const CELL_W = 176, CELL_H = 136;

const COLORS = [
  { id: '#3b82f6', label: 'Blue' },
  { id: '#2fb380', label: 'Green' },
  { id: '#e0603a', label: 'Orange' },
];
const colorRows = (picked: string) => COLORS.map((c) => ({ ...c, swatch: c.id, selected: c.id === picked }));

// A 5×5 "F": asymmetric on both axes, so a flip is visible at a glance.
const SPRITE = [
  '#####',
  '#....',
  '####.',
  '#....',
  '#....',
];

function spriteBitmap(): Promise<ImageBitmap> {
  const px = new Uint8ClampedArray(25 * 4);
  SPRITE.join('').split('').forEach((c, i) => {
    px.set(c === '#' ? [224, 96, 48, 255] : [255, 236, 200, 255], i * 4);
  });
  return createImageBitmap(new ImageData(px, 5, 5));
}

/** Where a cell's widgets start. */
const inCell = (col: number, row: number) => ({ x: COL[col] + 10, y: ROW[row] + 10 });

/** A backdrop rect and a caption label for one gallery cell. */
function cell(hud: Hud, col: number, row: number, caption: string) {
  const x = COL[col], y = ROW[row];
  return [
    hud.rect({ id: `cell-${col}-${row}`, x, y, width: CELL_W, height: CELL_H, fill: 'rgba(128, 128, 128, 0.14)' }),
    hud.label({ id: `caption-${col}-${row}`, x: x + 10, y: y + CELL_H - 20, text: caption }),
  ];
}

export function HudGalleryDemo() {
  const hud = useHud();
  const hudEntry = useHudContribution(hud, { font: 'sans-serif' });
  const scene = useScene<{ id: string }>({ items: [] });

  useEffect(() => {
    let canceled = false;
    const widgets: { dispose(): void }[] = [
      ...cell(hud, 0, 0, 'rect'),
      ...cell(hud, 1, 0, 'text, label'),
      ...cell(hud, 2, 0, 'list'),
      ...cell(hud, 0, 1, 'image: nearest, source'),
      ...cell(hud, 1, 1, 'image: linear, flipX'),
      ...cell(hud, 2, 1, 'button'),
    ];

    const swatch = hud.rect({ id: 'swatch', ...inCell(0, 0), width: 156, height: 90, fill: COLORS[0].id });
    const text = inCell(1, 0);
    // A list reports what was picked and leaves its owner to mark it.
    const list = hud.list({
      id: 'colors', ...inCell(2, 0), width: 156,
      rows: colorRows(COLORS[0].id), selectionMode: 'single', accessibleName: 'Rect color',
      onActivate: (color) => { swatch.setFill(color); list.setRows(colorRows(color)); },
    });
    widgets.push(
      swatch, list,
      hud.text({ id: 'text', ...text, text: 'Aa 28px', fontSize: 28, color: '#e0603a' }),
      hud.label({ id: 'label', x: text.x, y: text.y + 48, text: "A label, in the theme's color" }),
    );

    let sprite: ImageBitmap | null = null;
    spriteBitmap().then((bitmap) => {
      if (canceled) { bitmap.close(); return; }
      sprite = bitmap;
      const size = { width: 72, height: 72, image: bitmap };
      const { x, y } = inCell(0, 1);
      const mirrored = hud.image({ id: 'linear', ...inCell(1, 1), ...size, sampling: 'linear', flipX: true });
      const flip = hud.button({ id: 'flip', ...inCell(2, 1), width: 120, height: 34, label: 'Flip the F' });
      let flipX = true;
      flip.subscribe('press', () => mirrored.setFlip({ x: (flipX = !flipX) }));
      widgets.push(
        mirrored, flip,
        hud.image({ id: 'nearest', x, y, ...size, sampling: 'nearest' }),
        // The bitmap's top two rows.
        hud.image({ id: 'source', x: x + 84, y, ...size, height: 29, sampling: 'nearest', source: { x: 0, y: 0, width: 5, height: 2 } }),
      );
    }, (err: unknown) => {
      if (canceled) return;
      const why = err instanceof Error ? err.message : String(err);
      for (const col of [0, 1, 2]) {
        widgets.push(hud.label({ id: `sprite-failed-${col}`, ...inCell(col, 1), text: `No sprite: ${why}` }));
      }
    });

    return () => {
      canceled = true;
      for (const w of widgets) w.dispose();
      sprite?.close();
    };
  }, [hud]);

  return (
    <DemoStage width={640} height={344}>
      <SceneCanvas className="ckd-canvas" scene={scene} ambient={[hudEntry]} />
    </DemoStage>
  );
}
