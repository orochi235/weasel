import { DispatchLog as CanvasDispatchLog } from '../13-bindings/DispatchLog';

export { WatchTrace } from '../13-bindings/DispatchLog';

/** Chapter 13's log, read from the root: it shows the active canvas's records. Mount a `WatchTrace` in each canvas so
 *  a canvas keeps its records while another is active. */
export function DispatchLog() {
  return <CanvasDispatchLog label="Dispatches from the active canvas" />;
}
