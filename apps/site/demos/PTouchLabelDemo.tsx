import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { solid } from '@weasel-js/paint';
import { asNodeId, nodeShapesOf, SceneCanvas, useScene } from '@weasel-js/core';
import { ellipsePath, rectPath } from '@weasel-js/geom';
import { createTextPreset, TEXT_PAINTER } from '@weasel-js/text-tools';
import {
  createBrotherPrinter,
  Printers,
  printLabel,
  renderLabel,
  sceneToLbx,
  tapeForWidthMm,
  type BrotherPrinter,
} from '@weasel-js/p-touch';
import { downloadBlob } from '@weasel-js/storage';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import s from './PTouchLabelDemo.module.css';
import { useSelection } from '@weasel-js/editing';
import { move, pick, transform } from '@weasel-js/editing/presets';

const TAPE = tapeForWidthMm(24)!;
const LENGTH = 288;
const TEXT = createTextPreset({ editor: false });
const MEDIA = Printers.ptP710bt.media(TAPE.widthMm);

type Pose = { x: number; y: number; width: number; height: number };

const INK = { paint: solid('#000000') };
const FRAME: Pose = { x: 4, y: 6, width: 280, height: 56 };
const DOT: Pose = { x: 16, y: 18, width: 32, height: 32 };

export function PTouchLabelDemo() {
  const scene = useScene<unknown, 'label', Pose>({
    systemLayers: [{ id: 'label' }],
    initial: [
      { id: asNodeId('frame'), kind: 'mark', layer: 'label', pose: FRAME, data: { path: rectPath(FRAME.x, FRAME.y, FRAME.width, FRAME.height), stroke: { ...INK, width: 2 } } },
      { id: asNodeId('dot'), kind: 'mark', layer: 'label', pose: DOT, data: { path: ellipsePath(DOT), fill: INK } },
      {
        id: asNodeId('name'), kind: 'mark', layer: 'label', pose: { x: 60, y: 14, width: 216, height: 40 },
        data: { text: 'SPARE PARTS', fill: INK, style: { fontFamily: 'sans-serif', fontSize: 18, fontWeight: 700, align: 'center' }, verticalAlign: 'center' },
      },
    ],
  });
  const selection = useSelection({ scene, mode: 'multiple' });
  const version = useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const preview = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('');
  // Apart from `status`, so the next good render clears a failed one without wiping a download's or a print's report.
  const [previewError, setPreviewError] = useState<string | null>(null);
  // The preview's image and the scene version it shows. Print sends it as is: the device picker needs the click's
  // user activation, which a fresh render can outlast.
  const rendered = useRef<{ version: number; image: Awaited<ReturnType<typeof renderLabel>> } | null>(null);
  const [canPrint] = useState(() => typeof navigator !== 'undefined' && ('usb' in navigator || 'serial' in navigator));
  const [printer, setPrinter] = useState<BrotherPrinter | null>(null);
  // Made in the effect that disposes it: StrictMode's remount disposes the first printer and keeps a memoized one.
  useEffect(() => {
    if (!canPrint) return;
    const made = createBrotherPrinter();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the printer's lifetime is this effect's
    setPrinter(made);
    return () => made.dispose();
  }, [canPrint]);
  // `renderLabel` paints through the scene's own registry, not the canvas's presets.
  useEffect(() => nodeShapesOf(scene).register(TEXT_PAINTER), [scene]);
  useEffect(() => {
    let live = true;
    void renderLabel({ scene, length: LENGTH, tape: TAPE, media: MEDIA }).then((img) => {
      const out = preview.current;
      if (!live) return;
      rendered.current = { version, image: img };
      setPreviewError(null);
      if (!out) return;
      out.width = img.width;
      out.height = img.height;
      out.getContext('2d')?.putImageData(new ImageData(Uint8ClampedArray.from(img.data), img.width, img.height), 0, 0);
    }, (err: unknown) => { if (live) setPreviewError(String(err)); });
    return () => { live = false; };
  }, [scene, version]);

  // Both buttons put what happened, or what went wrong, on the status line.
  const report = (job: () => Promise<string | undefined>) => {
    void job().then((done) => { if (done !== undefined) setStatus(done); }, (err: unknown) => setStatus(String(err)));
  };

  const download = async () => {
    const { bytes, config } = await sceneToLbx({ scene, length: LENGTH, tape: TAPE });
    downloadBlob(new Blob([bytes.slice()], { type: 'application/octet-stream' }), 'label.lbx');
    return `wrote ${config.objects.map((o) => o.type).join(', ')}`;
  };

  const print = async () => {
    if (!printer) return undefined;
    const image = rendered.current?.version === version
      ? rendered.current.image
      : await renderLabel({ scene, length: LENGTH, tape: TAPE, media: MEDIA });
    const reply = await printLabel({ printer, image, media: MEDIA, requestDevice: true });
    return reply.hasError ? 'the printer reported an error' : 'sent';
  };

  return (
    <div className="ckd-demo">
      <DemoStage width={LENGTH} height={TAPE.widthPt}>
        <SceneCanvas features={[pick, move, transform, TEXT]} className="ckd-canvas" backgroundFill={{ color: '#ffffff' }} scene={scene} selection={selection} />
      </DemoStage>
      <canvas ref={preview} className={s.preview} aria-label="Print preview at the printer's dot pitch" />
      <div className="ckd-row">
        <Button size="sm" onClick={() => report(download)}>Download .lbx</Button>
        <Button size="sm" onClick={() => report(print)} disabled={!printer}>Print</Button>
        {!canPrint && <span>printing needs WebUSB or Web Serial</span>}
        <span>{status}</span>
        {previewError && <span>{previewError}</span>}
      </div>
    </div>
  );
}
