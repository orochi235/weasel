import { useMemo, useRef, useState } from 'react';
import { openFilePicker, SceneCanvas, useScene, type ContentHandlerEntry, type SceneCanvasApi } from '@weasel-js/core';
import { ingest, move, pick } from '@weasel-js/editing/presets';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';

export function IngestionDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }] });
  const ref = useRef<SceneCanvasApi>(null);
  const [readout, setReadout] = useState('Nothing has arrived yet.');

  const handlers = useMemo<ContentHandlerEntry[]>(() => [{
    id: 'demo:text',
    match: 'text/plain',
    // After the kit's handlers: an SVG and a copied node can arrive as plain text too.
    priority: -110,
    handle: (items) => {
      const text = items.map((i) => (i.kind === 'string' ? i.text : i.file.name)).join(' ');
      setReadout(`Text arrived: "${text.slice(0, 80)}"`);
    },
  }], []);

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={async () => {
          try {
            const files = await openFilePicker({ accept: 'image/*', multiple: true });
            ref.current?.ingest(files);
          } catch {
            setReadout('The browser could not open the file picker.');
          }
        }}>
          Insert image…
        </Button>
        <span className="ckd-readout">{readout}</span>
      </div>
      <DemoStage width={600} height={400}>
        <SceneCanvas
          ref={ref}
          className="ckd-canvas"
          scene={scene}
          features={[ingest, pick, move]}
          ingestion={{ handlers }}
        />
      </DemoStage>
    </div>
  );
}
