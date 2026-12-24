import { AUTO, f, type ConfigOf } from '@weasel-js/labkit';
import { DEFAULTS, type Rect } from './route';

// --8<-- [start:routing-config]
/** The levers, declared once: both instruments read this config, and the settings panel is drawn from it. */
export const routingConfig = f.schema({
  style: f.enum(DEFAULTS.style, [
    { value: 'straight', label: 'Straight' },
    { value: 'elbow', label: 'Elbow' },
    { value: 'curved', label: 'Curved' },
  ]).radio().label('Style'),
  // Auto: the route picks the side facing the other box, and the trial reports which.
  side: f.enum('right', [
    { value: 'left', label: 'Left' },
    { value: 'right', label: 'Right' },
    { value: 'top', label: 'Top' },
    { value: 'bottom', label: 'Bottom' },
  ]).initial(AUTO).quote().label('Leaves by'),
  // No maximum: the stub the route picks grows with the gap between the boxes.
  stub: f.number(40).min(0).step(1).initial(AUTO).quote()
    .showIf({ path: 'style', is: 'elbow' }).label('Stub'),
  radius: f.number(DEFAULTS.radius).range(0, 40).step(1)
    .showIf({ path: 'style', is: 'elbow' }).label('Corner radius'),
  tension: f.number(DEFAULTS.tension).range(0, 1).step(0.05)
    .showIf({ path: 'style', is: 'curved' }).label('Tension'),
});
export type RoutingConfig = ConfigOf<typeof routingConfig>;
// --8<-- [end:routing-config]

/** Where the route instrument's two boxes open, in world units: the trial opens at zoom 1, so CSS pixels. */
export const ROUTE_BOXES: { from: Rect; to: Rect } = {
  from: { x: 40, y: 60, width: 110, height: 64 },
  to: { x: 300, y: 230, width: 110, height: 64 },
};
