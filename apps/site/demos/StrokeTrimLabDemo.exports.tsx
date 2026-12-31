import { useEffect, useRef, useState } from 'react';
import type { ExportScene } from '@weasel-js/export';
import { exportRegionsPdf } from '@weasel-js/pdf/export';
import { useLatestOnly } from '@weasel-js/react';
import { exportRegionSvg } from '@weasel-js/svg';
import { Button } from '@weasel-js/ui/components/Button';
import s from './StrokeTrimLabDemo.module.css';

/** The world rect both exports write, the same one the canvas opens on. */
const PAGE = { x: 0, y: 0, width: 760, height: 380 };

/** The scene as the SVG export writes it, drawn by the browser's own SVG renderer. */
export function SvgExport({ scene, version }: { scene: ExportScene; version: string }) {
  const [svg, setSvg] = useState<{ text: string } | { error: string } | null>(null);
  useEffect(() => {
    let live = true;
    exportRegionSvg(scene, PAGE, { background: '#ffffff' }).then(
      (text) => { if (live) setSvg({ text }); },
      (err: unknown) => { if (live) setSvg({ error: String(err) }); },
    );
    return () => { live = false; };
  }, [scene, version]);
  if (svg === null) return null;
  if ('error' in svg) return <p role="alert" className={s.error}>{svg.error}</p>;
  return (
    <img className={s.svg} alt="The scene as exported SVG" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.text)}`} />
  );
}

/** Writes the scene as a PDF and opens it in the browser's viewer. */
export function PdfExport({ scene }: { scene: ExportScene }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the latest write publishes, and `held` owns the one object URL it made until it is replaced or unmounted.
  const writes = useLatestOnly();
  const held = useRef<string | null>(null);
  const show = (next: string | null) => {
    if (held.current) URL.revokeObjectURL(held.current);
    held.current = next;
    setUrl(next);
  };
  useEffect(() => () => {
    if (held.current) URL.revokeObjectURL(held.current);
    held.current = null;
  }, []);
  const write = async () => {
    const mine = writes.take();
    setError(null);
    show(null);
    try {
      const blob = await exportRegionsPdf(scene, [PAGE], { background: '#ffffff', title: 'Stroke trim' });
      if (mine()) show(URL.createObjectURL(blob));
    } catch (err) {
      if (mine()) setError(String(err));
    }
  };
  return (
    <div className={s.buttons}>
      <Button onClick={() => void write()}>Write PDF</Button>
      {url && <a href={url} target="_blank" rel="noreferrer">Open the PDF</a>}
      {error && <span role="alert" className={s.error}>{error}</span>}
    </div>
  );
}
