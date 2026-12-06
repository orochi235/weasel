# animator_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed animator events and axis names, vertex-color helpers and overrides, hosted playback, element targets, loops and observation, public entries and fixtures, and the included rig utilities. One finding from static inspection.

### Medium — Disposal can strand an animation started by a cancellation observer

`packages/animator/src/createHostedAnimator.ts:56` calls `cancelAll` before marking the host disposed. The table clears its existing entries and then emits cancellation events to observers. A cancellation observer that starts an animation registers it after the clear. Disposal then disables the hosted tick and follow methods, so the new entry remains active with no way to advance through the host and may keep its target occupied.
