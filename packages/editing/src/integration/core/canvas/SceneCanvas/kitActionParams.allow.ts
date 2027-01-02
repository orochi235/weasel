/**
 * The numbers a file defining a bundled action states outside a params leaf, each with why it is not a lever in
 * the last-operation panel. Keyed by the file's path from the repo root, then by the number as written.
 *
 * The reasons fall into a few kinds. A *count* is the structure of the data (a triangle's three corners, a cubic's
 * six coordinates). A *reach* or a *threshold* is how near a press must land or how far it must travel before an
 * action takes it, which is a kit setting or a hook option and not a result anyone tunes per run (2026-11-13,
 * round twenty-two). A *view* number moves the view, the camera or a lens, which commits nothing to the history,
 * so no last-operation panel ever holds it. A *gesture* number turns pointer travel into a change while a drag
 * runs. A *sample* number is how finely a gesture is measured.
 */
const RADIX = 'parseInt radix';

export const ACTION_LITERALS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'packages/core/src/interactions/actions/defaults/containerScroll.ts': { '1e-12': 'the rounding a scroll range is read past, relative to where the container sits' },
  'packages/core/src/interactions/actions/defaults/viewportZoom.ts': { 1.25: 'view: the zoom keys\' step, chosen by the variant' },
  'packages/editing/src/actions/distribute/action.tsx': { 3: 'count: the fewest nodes there is a between to distribute' },
  'packages/editing/src/actions/insert/action.ts': { 8: 'threshold: how far a press travels before an insert drags out a size' },
  'packages/editing/src/actions/insert/rotateAction.ts': { 720: 'gesture: radians a pixel of travel turns a shape mid-insert' },
  'packages/devtools/src/page/protocol.ts': { 5000: 'how long a devtools panel waits for a page to answer, not an action\'s' },
  'packages/diagram/diagram/src/edgeLabel.ts': {
    12: 'the font size an edge label is set in where its data names none, not an action\'s',
    4: 'where an end label sits from its end where its data names none, not an action\'s',
  },
  'packages/diagram/diagram/src/offPage/follow.ts': { 24: 'view: the margin left around the page the view goes to' },
  'packages/diagram/diagram/src/reorder.ts': { 24: 'gesture: how far past the last item a drop slot reaches' },
  'packages/diagram/diagram/src/sequence/authorActions.ts': { 20: 'reach: how near a lifeline a note click lands over it' },
  'packages/diagram/diagram/src/waypointAction.ts': { 6: 'reach: how near a guide a dragged waypoint snaps, a factory option' },
  'packages/forge/src/shell/loupe/CompareMenu.tsx': { 3: 'the device pixel ratios forge compares a story at, a menu\'s choices' },
  'packages/kernel3d/src/orbit/tools.ts': { 0.006: 'view: radians of orbit per pixel dragged', 0.0015: 'view: dolly per pixel dragged' },
  'packages/labkit/src/canvas/cameraActions.ts': { '1e-9': 'view: an unclamped zoom\'s floor, above zero' },
  'packages/labkit/src/lab/LabZoom.tsx': { '1e-9': 'view: an unclamped zoom\'s floor and the slack its ends are read with', 16: 'the zoom buttons\' icon size' },
  'packages/labkit/src/loupe/lens/compare.ts': {
    4: 'reach: how near the compare seam a press grabs it', 0.05: 'view: the seam\'s nearest approach to the lens\'s left',
    0.95: 'view: the seam\'s nearest approach to the lens\'s right',
  },
  'packages/labkit/src/loupe/lens/lensActionDefs.ts': {
    8: 'count: the most lenses a lab holds',
    250: 'threshold: how short a press of the quick-lens key is a tap, which closes the lens',
  },
  'packages/labkit/src/clock/useTransportKeys.ts': {
    0.05: 'view: the share of a pass an arrow key moves the playhead, which commits nothing to the history',
  },
  'packages/loupe/src/actions.ts': { 0.002: 'view: magnification per wheel delta' },
  'packages/measure/src/measureActions.ts': { 6: 'reach: how near a press must land to a measurement' },
  'packages/path-tools/src/slice/slicePendingCut.ts': { 3: 'count: the fewest points a closed cut has' },
  'packages/path-tools/src/poise/poiseHandles.ts': { 10: RADIX },
  'packages/path-tools/src/constraints/anchorConstraints.ts': {
    3: 'count: the anchors a two-segment constraint takes', 4: 'count: the anchors a two-segment constraint takes, unshared',
  },
  'packages/path-tools/src/constraints/linkAnchor.ts': { 10: RADIX },
  'packages/path-tools/src/fillet/editFillet.ts': { 10: RADIX },
  'packages/path-tools/src/tug/tugPath.ts': { 8: 'reach: how near an open end a press takes it', 10: RADIX },
  'packages/path-tools/src/pathEffects/actions.ts': { 3: 'count: a tween with a spine has three sources' },
  'packages/path-tools/src/pathEffects/spine.ts': { 3: 'count: a tween with a spine has three sources' },
  'packages/path-tools/src/knead/knead.ts': { 4: 'stride: a vertex color holds four channels' },
  'packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts': { '1e-9': 'a floor that keeps a zero scale from dividing' },
  'packages/path-tools/src/spiro/useSpiroTool.ts': { 3: 'count: the fewest points a closed spiro has' },
  'packages/rig/src/weight/weightActions.ts': { 1.25: 'the brush size keys\' step, a tool option step' },
  'packages/routing/src/interactions/actions/tuning.ts': { 3: 'count: where the params sit among the arguments of an action\'s `enabled`' },
  'packages/routing/src/interactions/sweep/sweep.ts': {
    4: 'sample: the screen px a sweep steps between the controls it passes',
    4096: 'sample: the most steps one sweep move takes',
  },
  'packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts': {
    0.05: 'gesture: opacity per scrub step', 0.01: 'gesture: opacity per fine scrub step',
    100: 'opacity shown as a percentage',
  },
};
