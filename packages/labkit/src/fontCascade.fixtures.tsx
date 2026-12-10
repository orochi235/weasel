import { createClock, createClockRegistry } from '@weasel-js/clock';
import { createCamera } from '@weasel-js/kernel3d';
import { type ComponentType, useState } from 'react';
import { Orbit } from './canvas/Orbit';
import { ClockFrames, HeldClock, TrialTransport } from './clock';
import { ClockRegistryContext } from './clock/contexts';
import { LabBoundary } from './lab/LabBoundary';

// Components no story mounts outside forge: ClockFrames' story reads forge's playhead, and the rest are pieces a
// lab's own chrome places.

const HOME = createCamera({ distance: 10 });

function Camera() {
  const [view, setView] = useState(HOME);
  return (
    <Orbit view={view} onViewChange={setView} home={() => HOME}>
      <span>Scene</span>
    </Orbit>
  );
}

/** A transport over a clock registered for its trial, so it renders its controls and their text. */
function Transport() {
  const [clocks] = useState(() => {
    const registry = createClockRegistry();
    registry.register('fixture', createClock({ duration: 1000, loop: true }));
    return registry;
  });
  return (
    <ClockRegistryContext.Provider value={clocks}>
      <TrialTransport trialId="fixture" />
    </ClockRegistryContext.Provider>
  );
}

export const FIXTURES: [string, ComponentType][] = [
  [
    'fixture#ClockFrames',
    () => (
      <ClockFrames aria-label="Frames" spec={{ duration: 1000, loop: true }} every={250}>
        {(elapsed) => <span>{elapsed} ms</span>}
      </ClockFrames>
    ),
  ],
  [
    'fixture#HeldClock',
    () => (
      <HeldClock spec={{ duration: 1000 }} at={250}>
        <span>Held at 250 ms</span>
      </HeldClock>
    ),
  ],
  ['fixture#Orbit', Camera],
  ['fixture#TrialTransport', Transport],
  [
    'fixture#LabBoundary',
    () => (
      <LabBoundary>
        <span>Inside a boundary</span>
      </LabBoundary>
    ),
  ],
];
