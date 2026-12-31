import { useEffect, useRef, useState } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import { easeInOutCubic } from '@weasel-js/geom';
import { SceneCanvas, asNodeId, rasterToPng, renderTimelineFrames, scenePoseTarget, useScene } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import type { TimelineHandle } from '@weasel-js/animator';
import { downloadBlob } from '@weasel-js/storage';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';

const W = 480, H = 200;
// Chromium drops downloads started closer together than about 100 ms past the first ten.
const DOWNLOAD_GAP_MS = 120;
const BALL = asNodeId('ball');
const at = (x: number, y: number) => ({ x, y, width: 40, height: 40 });

export function TimelineFramesDemo() {
  const scene = useScene<{ fill: Fill }, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [{ id: BALL, kind: 'mark', layer: 'default', pose: at(20, 140), data: { fill: { paint: solid('#5b8fd4') } } }],
  });
  const animator = useAnimator();
  const timeline = useRef<TimelineHandle | null>(null);
  const [status, setStatus] = useState('');
  const [run, setRun] = useState<AbortController | null>(null);

  // Ends a run still going when the demo unmounts.
  useEffect(() => () => run?.abort(), [run]);

  useEffect(() => {
    const tl = animator.timeline({
      loop: true,
      tracks: [{
        kind: 'sampled', target: scenePoseTarget(scene, BALL)!,
        keys: [
          { t: 0, value: at(20, 140) },
          { t: 1000, value: at(220, 20), easing: easeInOutCubic },
          { t: 2000, value: at(420, 140), easing: easeInOutCubic },
        ],
      }],
    });
    timeline.current = tl;
    return () => { tl.cancel(); };
  }, [animator, scene]);

  const save = async () => {
    const ac = new AbortController();
    const { signal } = ac;
    setRun(ac);
    try {
      const frames = renderTimelineFrames({
        timeline: timeline.current!, fps: 12, includeEnd: true, signal,
        render: { scene, sourceRect: { x: 0, y: 0, width: W, height: H }, scale: { x: 1, y: 1 }, background: '#ffffff' },
        onProgress: ({ index, count }) => setStatus(`frame ${index + 1} of ${count}`),
      });
      for await (const frame of frames) {
        if (frame.index > 0) await new Promise((resolve) => setTimeout(resolve, DOWNLOAD_GAP_MS));
        const png = await rasterToPng(frame.image);
        // Cancel can land during either wait; the generator only sees it at its next pull.
        signal.throwIfAborted();
        downloadBlob(png, `frame-${String(frame.index).padStart(3, '0')}.png`);
      }
      // A page cannot tell whether the browser kept a download: it may block or ask about each one.
      setStatus('handed every frame to the browser to download');
    } catch (e) {
      setStatus(signal.aborted ? 'canceled' : String(e));
    } finally {
      setRun(null);
    }
  };

  return (
    <div>
      <div className="ckd-toolbar">
        <Button disabled={!!run} onClick={() => { void save(); }}>save frames</Button>
        <Button disabled={!run} onClick={() => run?.abort()}>cancel</Button>
        <span>{status}</span>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas className="ckd-canvas" scene={scene} />
      </DemoStage>
    </div>
  );
}
