import { useEffect } from 'react';
import { SceneCanvas, useScene } from '@weasel-js/core';
import * as corePresets from '@weasel-js/core/presets';
import { move, pick } from '@weasel-js/editing/presets';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import { solid } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

// The green block starts under the buttons, so a press there has two things it could reach.
const BLOCKS = [
  { id: 'under', x: 70, y: 26, width: 140, height: 120, fill: { paint: solid('#7fb069') } },
  { id: 'clear', x: 340, y: 180, width: 120, height: 90, fill: { paint: solid('#d4a574') } },
];

export function HudDemo() {
  const hud = useHud();
  // The site registers Inter as `sans-serif`; without `font` the HUD fetches a copy of its own.
  const hudEntry = useHudContribution(hud, { font: 'sans-serif' });
  const scene = useScene({ items: BLOCKS });

  // Widgets can be created before the HUD attaches; they paint once it does.
  useEffect(() => {
    let count = 0;
    const counter = hud.button({ id: 'count', x: 12, y: 12, width: 140, height: 34, label: 'Click me' });
    const reset = hud.button({ id: 'reset', x: 164, y: 12, width: 80, height: 34, label: 'Reset' });
    counter.subscribe('press', () => counter.setLabel(`Clicks: ${++count}`));
    reset.subscribe('press', () => { count = 0; counter.setLabel('Click me'); });
    return () => { counter.dispose(); reset.dispose(); };
  }, [hud]);

  return (
    <DemoStage width={600} height={400}>
      <SceneCanvas
        className="ckd-canvas"
        features={[corePresets.view, pick, move]}
        scene={scene}
        ambient={[hudEntry]}
      />
    </DemoStage>
  );
}
