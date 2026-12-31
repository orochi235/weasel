import { useState } from 'react';
import { pathNode, type RenderLayer, SceneCanvas, useScene } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import type { ExportRegion } from '@weasel-js/export';
import { rectPath } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';
import { exportRegionsPdf } from '@weasel-js/pdf/export';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import { DownloadLink } from './DownloadLink';
import s from './PdfDemo.module.css';

const W = 560, H = 260;

/** Each half of the canvas is a page of the PDF, labeled with its region's `name`. */
export const PAGES: readonly ExportRegion[] = [
  { x: 0, y: 0, width: W / 2, height: H, name: 'Left' },
  { x: W / 2, y: 0, width: W / 2, height: H, name: 'Right' },
];

/** Each page's edge, drawn in world space from `PAGES`, so the preview marks what the PDF holds at any view. */
export const PAGE_OUTLINES: RenderLayer<unknown> = {
  id: 'pdf-pages',
  label: 'PDF pages',
  draw: () => PAGES.map(({ x, y, width, height }) => ({
    kind: 'path' as const,
    path: rectPath(x, y, width, height),
    stroke: { paint: solid('#8a8f98'), width: { px: 1 }, dash: [4, 3] },
  })),
};

const SHAPES = [
  pathNode('square', 'M40 60 H180 V200 H40 Z', { fill: { paint: solid('#7fb069') } }),
  pathNode('disc', 'M210 130 C210 70 350 70 350 130 C350 190 210 190 210 130 Z', { fill: { paint: {
    kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 1 },
    stops: [{ offset: 0, color: '#d4a574' }, { offset: 1, color: '#a48bd4' }],
    units: 'bounds',
  } } }),
  pathNode('curve', 'M60 230 C160 170 300 260 520 220', { stroke: { paint: solid('#3a2e22'), width: 4 } }),
];

export function PdfDemo() {
  // Typed as the exporters take a scene, whatever its data and layers.
  const scene = useScene<unknown, string>({ systemLayers: [{ id: 'default' }], initial: SHAPES });
  const [file, setFile] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);

  const write = async () => {
    setBusy(true);
    setFile(null);
    const heard: string[] = [];
    try {
      setFile(await exportRegionsPdf(scene, PAGES, {
        title: 'Shapes', background: '#ffffff', onDiagnostic: (d) => heard.push(d.message),
      }));
    } catch (e) {
      heard.push(e instanceof Error ? e.message : String(e));
    } finally {
      setNotes(heard);
      setBusy(false);
    }
  };

  return (
    <div className={s.demo}>
      <div className="ckd-toolbar">
        <Button onClick={write} loading={busy} disabled={busy}>Write PDF</Button>
        {file && <DownloadLink blob={file} filename="shapes.pdf" />}
      </div>
      {notes.length > 0 && <ul role="alert" className={s.notes}>{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas"
          backgroundFill={{ color: '#ffffff' }}
          scene={scene}
          selection={{ mode: 'multiple' }}
          features={[pick, move]}
          layers={{ pages: { layer: PAGE_OUTLINES, after: 'scene' } }}
        />
      </DemoStage>
    </div>
  );
}
