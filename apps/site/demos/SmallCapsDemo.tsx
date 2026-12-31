import { useSyncExternalStore } from 'react';
import { SceneCanvas, asNodeId, useScene } from '@weasel-js/core';
import { glyphGeneration, subscribeGlyphReady } from '@weasel-js/font';
import { solid } from '@weasel-js/paint';
import { DEFAULT_TEXT_STYLE, SMALL_CAPS_SCALE, smallCapsScaleFor } from '@weasel-js/text';
import type { TextNodeData } from '@weasel-js/text-tools';
import * as textTools from '@weasel-js/text-tools/presets';
import { DemoStage } from './DemoStage';

const leaf = (id: string, y: number, fontSize: number, data: TextNodeData) => ({
  kind: 'mark' as const,
  layer: 'default' as const,
  id: asNodeId(id),
  pose: { x: 20, y, width: 480, height: fontSize * 1.4 },
  data: { ...data, fill: { paint: solid('#1c1c1c') }, style: { fontSize, ...data.style } },
});

const NODES = [
  // The node style sets it, so every run inherits it.
  leaf('node', 16, 34, { text: 'Small caps from the node', style: { fontVariantCaps: 'small-caps' } }),
  // One run sets it, the way an acronym or a time of day is set inline.
  leaf('runs', 74, 24, {
    text: 'Launched by nasa at 9:30 am.',
    runs: [
      { text: 'Launched by ' },
      { text: 'nasa', fontVariantCaps: 'small-caps' },
      { text: ' at 9:30 ' },
      { text: 'am', fontVariantCaps: 'small-caps' },
      { text: '.' },
    ],
  }),
  // Small caps reads the text after `textTransform`, so the first letters are full capitals.
  leaf('transform', 124, 28, {
    text: 'chapter one: the beginning',
    style: { fontVariantCaps: 'small-caps', textTransform: 'capitalize' },
  }),
  // What the line above holds, drawn as typed.
  leaf('plain', 176, 28, { text: 'chapter one: the beginning' }),
];

export function SmallCapsDemo() {
  // The scale is the face's own heights once its atlas has loaded, and the fallback until then or without them.
  useSyncExternalStore(subscribeGlyphReady, glyphGeneration);
  const scale = smallCapsScaleFor(DEFAULT_TEXT_STYLE.fontFamily, 400, 'normal');
  const scene = useScene<TextNodeData, 'default'>({ systemLayers: [{ id: 'default' }], initial: NODES });

  return (
    <div className="ckd-demo">
      <p className="ckd-hint">
        Small capitals are set at {(scale * 100).toFixed(1)}%,{' '}
        {scale === SMALL_CAPS_SCALE
          ? <>the fallback used while the face&apos;s x-height and cap height are unknown.</>
          : <>the face&apos;s x-height over its cap height, from its <code>OS/2</code> table.</>}
      </p>
      <DemoStage width={520} height={230}>
        <SceneCanvas
          className="ckd-canvas"
          backgroundFill={{ color: '#ffffff' }}
          scene={scene}
          selectable={false}
          features={[textTools.text]}
        />
      </DemoStage>
    </div>
  );
}
