import { type CaptureResult, defineInstrument, f, Lab, useAnnotations } from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';
import { createRef, useLayoutEffect, useRef, useState } from 'react';
import 'windease/styles.css';
import { Button } from '@weasel-js/ui/components/Button';

const CONTENT = { width: 240, height: 160 };

/** Four flat quadrants and a black dot dead center, so a capture at the wrong
 *  scale or origin puts a mark over the wrong quadrant. The default hue keeps
 *  all four away from the mark color, so a pixel probe never reads the base as a mark. */
function Target({ hue }: { hue: number }) {
  return (
    <svg viewBox="0 0 240 160" {...CONTENT} role="img" data-testid="capture-base">
      <title>Quadrants</title>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={(i % 2) * 120} y={i < 2 ? 0 : 80} width="120" height="80" fill={`hsl(${hue + i * 90} 70% 45%)`} />
      ))}
      <circle cx="120" cy="80" r="8" fill="#000" />
    </svg>
  );
}

/** The lab's own export buttons: `capture()` hands over a Blob and takes no view on where it goes. */
function CapturePanel() {
  const marks = useAnnotations();
  const [shot, setShot] = useState<CaptureResult | null>(null);
  const image = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    if (!shot || !image.current) return;
    const url = URL.createObjectURL(shot.blob);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [shot]);

  const run = (format: 'png' | 'svg') => {
    marks.capture('pane', { format, scale: 4 }).then(setShot, (err: unknown) => {
      console.error('[annotation-capture] capture failed', err);
    });
  };

  return (
    <div className="ckd-capture-panel">
      <Button onClick={() => run('png')}>Capture PNG ×4</Button>
      <Button onClick={() => run('svg')}>Capture SVG</Button>
      {shot && (
        <img ref={image} alt="The last capture" data-testid="capture-result" data-width={shot.width} data-height={shot.height} />
      )}
    </div>
  );
}

/** Each demo builds its own instrument, so its pane is its own. */
function createQuadrants() {
  const paneRef = createRef<HTMLDivElement>();
  return defineInstrument({
    name: 'Quadrants',
    config: f.schema({ hue: f.number(140).range(0, 300).step(10) }),
    initialState: () => ({}),
    render: ({ config }) => (
      <div className="ckd-capture-stage">
        <div ref={paneRef}>
          <Target hue={config.hue} />
        </div>
        <CapturePanel />
      </div>
    ),
    annotations: {
      targets: () => [
        {
          id: 'pane',
          ref: paneRef,
          content: CONTENT,
          // A mark drawn at another hue is dashed: it may no longer point at what it was drawn over.
          positionDependsOn: ['hue'],
          // A target with no base still exports its marks, on transparency.
          base: () => ({
            kind: 'svg',
            markup: paneRef.current?.querySelector('svg')?.outerHTML ?? '',
          }),
        },
      ],
    },
  });
}

export function AnnotationCaptureDemo() {
  const [quadrants] = useState(createQuadrants);
  return (
    <div className="ckd-lab-frame">
      <Lab title="Annotation capture" instruments={[quadrants]} />
    </div>
  );
}
