const surfaces = new WeakMap<Event, Element>();

/** Mark a synthetic replay event with the surface it was built for before dispatching it. */
export function markReplayedInput(event: Event, surface: Element): void {
  surfaces.set(event, surface);
}

/** The intended surface of a replay event, if it was marked before dispatch. */
export function replayedInputSurface(event: Event): Element | undefined {
  return surfaces.get(event);
}
