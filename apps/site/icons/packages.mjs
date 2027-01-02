import { chevron } from '../../../packages/icons/scripts/lib/base.mjs';
import { planet } from './planet.mjs';
import { cylinder } from '../../../packages/diagram/diagram/icons/network.mjs';

// One badge per published package, keyed by its unscoped name in camelCase: the Releases filter's
// package chips. Each fills the glyph, with no frame around it (ruled 2026-12-12).

const atom = [0, 60, 120]
  .map((a) => `<ellipse cx="10" cy="10" rx="7" ry="2.625" transform="rotate(${a} 10 10)" stroke-width="1.25"/>`)
  .join('');

// The cartoon anvil, side on: a flat face, the horn tapering to a point on the left with its
// underside sweeping into the waist, a squared heel on the right, and feet flaring at the base.
const ANVIL =
  'M3 6.25H17V8.625H14.25C13 8.625 12.25 9.5 12.25 10.625V11.75C12.25 12.875 13.5 13.5 14.75 13.75V15H5.75V13.75C7 13.5 8.25 12.875 8.25 11.75V10.5C8.25 8.25 6.25 7 3 6.25Z';

const DB = cylinder(2.96875, 17.03125, 5.75, 14.25, 2.375);

/** A slider at height `y` with a hollow thumb at `x`. The track passes behind the thumb, so each half is a
 *  filled band ending on the thumb's outline grown by a gap; the band crosses the thumb on a radius, so that
 *  end is concentric with the thumb. */
function slider(y, x) {
  const [X0, X1, H, THUMB, THUMB_W, GAP] = [3.25, 16.75, 0.5, 1.75, 1.25, 0.5];
  const cut = THUMB + THUMB_W / 2 + GAP;
  const dx = Math.sqrt(cut * cut - H * H);
  const r = (v) => Math.round(v * 1000) / 1000;
  const [top, bot] = [r(y - H), r(y + H)];
  const left = r(x - dx);
  const right = r(x + dx);
  const leftBand = `M${X0} ${top}H${left}A${cut} ${cut} 0 0 0 ${left} ${bot}H${X0}A${H} ${H} 0 0 1 ${X0} ${top}Z`;
  const rightBand = `M${X1} ${top}H${right}A${cut} ${cut} 0 0 1 ${right} ${bot}H${X1}A${H} ${H} 0 0 0 ${X1} ${top}Z`;
  return `<path d="${leftBand}${rightBand}" fill="currentColor" stroke="none"/><circle cx="${x}" cy="${y}" r="${THUMB}" stroke-width="${THUMB_W}"/>`;
}

export const PACKAGES = {
  // An ease-in-out curve with its start and end held.
  animator: `<path d="M3.25 16.75C8.75 16.75 11.25 3.25 16.75 3.25"/><path d="M3.25 16.75h0M16.75 3.25h0" stroke-width="2.5"/>`,

  // A level meter: bars of a waveform.
  audio: `<path d="M3.75 8.75v2.5M6.875 5.75v8.5M10 3.25v13.5M13.125 7.25v5.5M16.25 9v2"/>`,

  // One run right over one run left, each head keeping only the barb away from the other run.
  bidi: `<path d="M3.25 7.75h13.5l-2.5-2.5M16.75 12.25H3.25l2.5 2.5"/>`,

  // A paintbrush on the diagonal: handle, square ferrule, and a teardrop head pressed flat on a surface at y=17.5.
  brush: `<path d="M16.875 3.125L11.875 8.125M10.375 6.625L13.375 9.625L10.875 12.125L7.875 9.125zM7.875 9.125C5.75 11.75 3.75 14.5 4.375 17.5H13.125C13.75 15 13.25 13.25 10.875 12.125"/>`,

  clock: `<circle cx="10" cy="10" r="6.75"/><path d="M10 6V10l2.75 1.75"/>`,

  // A scene tree: a root and two children.
  core: `
    <circle cx="10" cy="4.5" r="2"/><circle cx="4.75" cy="15.25" r="2"/><circle cx="15.25" cy="15.25" r="2"/>
    <path d="M9 6.25 5.75 13.5M11 6.25l3.25 7.25"/>`,

  cursor: `<path d="M5.25 3.25v12.5l3.25-3.25 2.25 4.75 2.25-1-2.25-4.75h4.5z"/>`,

  // "d3" in Fira Mono SemiBold (Fira Code's d and 3 are Fira Mono's), outlined so no font has to load.
  d3: `<path d="M7.7875 8.6375L7.7875 5.6875L9.2625 5.8375L9.2625 14.15L7.95 14.15L7.8625 13.45Q7.5875 13.8375 7.175 14.075Q6.7625 14.3125 6.2125 14.3125L6.2125 14.3125Q5.4625 14.3125 4.9625 13.925Q4.475 13.5375 4.2375 12.825Q4 12.1125 4 11.175L4 11.175Q4 10.275 4.2875 9.5625Q4.5625 8.85 5.0875 8.45Q5.625 8.0375 6.35 8.0375L6.35 8.0375Q7.2125 8.0375 7.7875 8.6375L7.7875 8.6375ZM6.75 9.15L6.75 9.15Q6.1875 9.15 5.8625 9.6375Q5.5375 10.1125 5.5375 11.175L5.5375 11.175Q5.5375 12.3 5.8375 12.75Q6.1375 13.2125 6.6375 13.2125L6.6375 13.2125Q7.0125 13.2125 7.2875 12.9875Q7.575 12.7625 7.7875 12.4375L7.7875 12.4375L7.7875 9.725Q7.575 9.45 7.325 9.3Q7.0625 9.15 6.75 9.15ZM13.2125 6.225L13.2125 6.225Q14 6.225 14.575 6.4875Q15.15 6.7625 15.45 7.2125Q15.75 7.65 15.75 8.2L15.75 8.2Q15.75 8.925 15.3125 9.3875Q14.875 9.8625 14.2 10.0375L14.2 10.0375Q14.7 10.1 15.1125 10.3125Q15.5125 10.525 15.7625 10.925Q16 11.3375 16 11.95L16 11.95Q16 12.6125 15.65 13.15Q15.2875 13.6875 14.65 14Q14 14.3125 13.1125 14.3125L13.1125 14.3125Q12.3125 14.3125 11.65 14.0375Q10.975 13.75 10.5 13.2L10.5 13.2L11.375 12.4125Q11.7 12.8 12.1375 12.9875Q12.5625 13.1625 13.025 13.1625L13.025 13.1625Q13.6875 13.1625 14.075 12.825Q14.475 12.4875 14.475 11.8625L14.475 11.8625Q14.475 11.175 14.0875 10.8875Q13.7125 10.6 13.0625 10.6L13.0625 10.6L12.375 10.6L12.55 9.55L13.0375 9.55Q13.5625 9.55 13.9375 9.2625Q14.3125 8.9875 14.3125 8.4125L14.3125 8.4125Q14.3125 7.9125 13.95 7.625Q13.6 7.3375 13.0625 7.3375L13.0625 7.3375Q12.5875 7.3375 12.2125 7.525Q11.8375 7.7 11.475 8.0375L11.475 8.0375L10.7125 7.2125Q11.75 6.225 13.2125 6.225Z" fill="currentColor" stroke="none"/>`,

  devtools: `<path d="M6 5.5 2.5 10l3.5 4.5M14 5.5l3.5 4.5-3.5 4.5"/><path d="M11.25 4.25 8.75 15.75" stroke-width="1.25"/>`,

  // A decision diamond branching to two boxes.
  diagram: `
    <path d="M6 4.375L9.25 7.125L6 9.875L2.75 7.125Z"/>
    <rect x="11.25" y="4.875" width="5.5" height="4.5" rx="1"/>
    <rect x="11.25" y="12.25" width="5.5" height="4.5" rx="1"/>
    <path d="M9.25 7.125H11.25M6 9.875v4.625H11.25" stroke-width="1.25"/>`,

  // A layered layout: one node over two, routed orthogonally.
  diagramElk: `
    <rect x="7.5" y="3.25" width="5" height="3.75" rx="0.75"/>
    <rect x="3.25" y="13" width="5" height="3.75" rx="0.75"/><rect x="11.75" y="13" width="5" height="3.75" rx="0.75"/>
    <path d="M10 7v3M5.75 13V10h8.5v3"/>`,

  // A page holding a node and a link.
  diagramFormats: `
    <path d="M4.25 3.25h7l4.5 4.5v9H4.25z"/><path d="M11.25 3.25v4.5h4.5"/>
    <path d="M7 13h5.5" stroke-width="1.25"/><path d="M7 13h0M12.5 13h0" stroke-width="2.5"/>`,

  // A checkerboard of ink.
  dither: `
    <path fill="currentColor" stroke="none" d="M3 3h3.5v3.5H3zM10 3h3.5v3.5H10zM6.5 6.5H10V10H6.5zM13.5 6.5h3.5V10h-3.5zM3 10h3.5v3.5H3zM10 10h3.5v3.5H10zM6.5 13.5H10v3.5H6.5zM13.5 13.5h3.5v3.5h-3.5z"/>`,

  // A window with its menu bar and side panel.
  editor: `<rect x="3.25" y="3.75" width="13.5" height="12.5" rx="1.5"/><path d="M3.25 7.25h13.5M7.5 7.25V16.25"/>`,

  // A capital F in Source Serif 4 (SIL OFL), outlined so no font has to load.
  font: `<path d="M10.5875 16.25L5.2875 16.25L5.2875 15.4875L7.7375 15.2L8.1375 15.2L10.5875 15.4875L10.5875 16.25M8.875 16.25L6.9875 16.25Q7.025 15.3 7.0375 14.35Q7.0375 13.4 7.0375 12.4125Q7.0375 11.4375 7.0375 10.4625L7.0375 10.4625L7.0375 9.55Q7.0375 8.5875 7.0375 7.6125Q7.0375 6.6375 7.0375 5.675Q7.025 4.7 6.9875 3.75L6.9875 3.75L8.875 3.75Q8.85 4.6875 8.8375 5.65Q8.8125 6.625 8.8125 7.5875Q8.8125 8.5625 8.8125 9.55L8.8125 9.55L8.8125 10.2375Q8.8125 11.3 8.8125 12.325Q8.8125 13.3375 8.8375 14.3125Q8.85 15.275 8.875 16.25L8.875 16.25M12.2875 10.3125L7.925 10.3125L7.925 9.4375L12.2875 9.4375L12.2875 10.3125M12.825 12.2625L11.9625 12.2625L11.6875 10.1875L11.6875 9.625L11.9625 7.6625L12.825 7.6625L12.825 12.2625M7.7375 4.8L5.2875 4.5125L5.2875 3.75L7.925 3.75L7.925 4.8L7.7375 4.8M14.7125 7.05L13.65 7.05L13.1375 4.125L13.8 4.6875L7.925 4.6875L7.925 3.75L14.575 3.75L14.7125 7.05" fill="currentColor" stroke="none"/>`,

  // An anvil.
  forge: `<path d="${ANVIL}" fill="currentColor" stroke-width="1"/>`,

  // A right triangle and its square corner.
  geom: `<path d="M3.5 16.5h13L3.5 3.5z"/><path d="M3.5 13.25h3.25v3.25" stroke-width="1"/>`,

  // A figure waving: a head, a body standing on two legs, one arm low and the other raised, and a motion arc
  // beside the raised hand.
  gestures: `
    <circle cx="8.25" cy="4.75" r="2.375" stroke-width="1.25"/>
    <path d="M8.25 8.5V13.25M8.25 13.25 5.5 17.5M8.25 13.25 11 17.5M8.25 11.25 5.5 14M8.25 11.25l4.5-4.5" stroke-width="1.25"/>
    <path d="M14.675 4.45A3 3 0 0 1 15.05 8.675" stroke-width="1.25"/>`,

  // A grid of nine cells.
  guides: `<rect x="4.885" y="4.885" width="10.23" height="10.23" rx="1.085"/><path d="M8.295 4.885v10.23M11.705 4.885v10.23M4.885 8.295h10.23M4.885 11.705h10.23" stroke-width="1"/>`,

  // A shell prompt.
  headless: `<path d="M4 5.75 8.25 10l-4.25 4.25M10.5 14.5h5.5"/>`,

  // Undo: back along a run, around and down.
  history: `<path d="M3.75 7h8a4.25 4.25 0 0 1 0 8.5H8.25"/><path d="${chevron([3.25, 7], [-1, 0], 3, 45)}"/>`,

  // A viewfinder over the scene: the corners a HUD sits in.
  hud: `<path d="M3.25 6.5V3.25h3.25M13.5 3.25h3.25v3.25M16.75 13.5v3.25h-3.25M6.5 16.75H3.25v-3.25"/><circle cx="10" cy="10" r="2.25"/>`,

  // A plug.
  iconsPlugin: `<path d="M7.5 3v3.5M12.5 3v3.5M5.5 6.5h9v3a4.5 4.5 0 0 1-9 0zM10 14v3"/>`,

  // Four plain shapes.
  icons: `<g stroke-width="1.25">
    <circle cx="6.25" cy="6.25" r="2.25"/><path d="M13.75 4v4.5M11.5 6.25h4.5"/>
    <path d="M6.25 11.375 8.625 15.75H3.875z"/><rect x="11.5" y="11.5" width="4.5" height="4.5" rx="0.375"/></g>`,

  kernel3d: `<path d="M10 3 16.25 6.5v7L10 17 3.75 13.5V6.5z"/><path d="M3.75 6.5 10 10l6.25-3.5M10 10v7"/>`,

  // A flask.
  labkit: `<path d="M8 3.25v5L3.75 15a1.25 1.25 0 0 0 1.125 1.75h10.25A1.25 1.25 0 0 0 16.25 15l-4.25-6.75v-5M7 3.25h6"/><path d="M5.75 12.5h8.5" stroke-width="1.25"/>`,

  // A jeweler's loupe in three-quarter view: the lens rim facing up and left, the barrel running down and
  // right behind it, and a glint on the glass. The barrel's sides leave the rim at the ends of its long axis,
  // where the rim's tangent runs along the barrel.
  loupe: `
    <g stroke-width="1.25">
    <path d="M12.1388 4.3613 15.1388 7.3613A5.5 3.75-45 0 1 7.3613 15.1388L4.3613 12.1388A5.5 3.75-45 0 1 12.1388 4.3613z"/>
    <path d="M12.1388 4.3613A5.5 3.75-45 0 1 4.3613 12.1388"/></g>
    <path d="M5.75 9A3.25 2-45 0 1 9 5.75" stroke-width="1"/>`,

  // A list with its highlighted row.
  menu: `<path d="M4.25 4.5h11.5M4.25 15.5h11.5"/><rect x="3.3125" y="8" width="13.375" height="4" rx="0.9375" fill="currentColor" stroke="none"/>`,

  // The overview and the viewport you drag in it.
  minimap: `<rect x="3.25" y="4.5" width="13.5" height="11" rx="1.25" stroke-width="1.25"/><rect x="5.75" y="6.75" width="5.75" height="4.75" rx="0.5" fill="currentColor" stroke="none"/>`,

  // A switch, thrown.
  modes: `<rect x="3" y="6.25" width="14" height="7.5" rx="3.75"/><circle cx="13.25" cy="10" r="2" fill="currentColor"/>`,

  // A label leaving the printer, with a line printed on it.
  pTouch: `<path d="M3 8.75V5.25a1.25 1.25 0 0 1 1.25-1.25h11.5a1.25 1.25 0 0 1 1.25 1.25V8.75z"/><path d="M5.5 8.75v7.75h9V8.75"/><path d="M7.75 12.5h4.5" stroke-width="1.25"/>`,

  // A fill and a stroke, the two paints of a shape.
  paint: `
    <rect x="3.25" y="3.25" width="8.25" height="8.25" rx="1" fill="currentColor"/>
    <rect x="8.5" y="8.5" width="8.25" height="8.25" rx="1"/>`,

  // Near and far ridges, each its own plane.
  parallax: `
    <circle cx="13.75" cy="5.75" r="2"/>
    <path d="M10.75 15.5C11.75 12.5 14.5 11.5 17 12.5" stroke-width="1.25"/>
    <path d="M6.25 3.75 9.25 11.5H3.25z"/><path d="M6.25 11.5v4M3 15.5h14"/>`,

  // A pen nib.
  pathTools: `<g stroke-width="1.25"><path d="M10 16.75 5 9.5 7.25 3.25h5.5L15 9.5z"/><path d="M10 16.75v-4.75"/><circle cx="10" cy="10" r="1.5" stroke-width="1"/></g>`,

  // A page of text.
  pdf: `<path d="M4.25 3.25h7l4.5 4.5v9H4.25z"/><path d="M11.25 3.25v4.5h4.5"/><path d="M6.75 11.25h6.5M6.75 14h4.5" stroke-width="1.25"/>`,

  // Axes and a series on them.
  plot: `<path d="M3.5 3.25v13.25h13.25"/><path d="M6.25 13.25 9.5 8.75l2.5 2.25 4.25-5.5"/>`,

  // Two sliders.
  prefs: `${slider(6.5, 8.25)}${slider(13.5, 11.75)}`,

  // Vernier calipers: the beam with its fixed jaw, the slider riding it with the moving jaw, and the scale.
  quantity: `<g stroke-width="1.25">
    <path d="M8.75 4.5H4.25a1.25 1.25 0 0 0-1.25 1.25V7.25L5.75 15.75V7.25H8.75M13 4.5h4v2.75h-4"/>
    <rect x="8.75" y="3.25" width="4.25" height="5.25" rx="0.75"/>
    <path d="M9.5 8.5v7.25L12.25 8.5"/>
    <path d="M14.5 7.25v-1.25M16 7.25v-1.25" stroke-width="1"/></g>`,

  react: `${atom}<circle cx="10" cy="10" r="1.25" fill="currentColor" stroke="none"/>`,

  // Keyed rows: a key and its entry.
  registry: `
    <path d="M3.5 5h0M3.5 10h0M3.5 15h0" stroke-width="2.5"/>
    <path d="M7 5h9.75M7 10h9.75M7 15h6.75"/>`,

  // A quad as the two triangles the GPU draws.
  renderer: `<path d="M3.5 3.5h13v13H3.5z"/><path d="M3.5 16.5 16.5 3.5" stroke-width="1.25"/><path d="M3.5 3.5h0M16.5 3.5h0M3.5 16.5h0M16.5 16.5h0" stroke-width="2.5"/>`,

  // A two-bone chain.
  rig: `<circle cx="4.5" cy="15.5" r="1.75"/><circle cx="9.25" cy="7.5" r="1.75"/><circle cx="15.75" cy="4.5" r="1.75"/><path d="M5.375 14 8.375 9M10.875 6.75l3.25-1.5"/>`,

  // One route in, the branches it is dispatched along.
  routing: `
    <path d="M3 10h4.25c2.5 0 3.5-4.25 6.75-4.25h1.75M7.25 10c2.5 0 3.5 4.25 6.75 4.25h1.75"/>
    <path d="M7.25 10h0" stroke-width="2.5"/>`,

  // A marquee: a dashed box centered in the frame.
  select: `<rect x="3.75" y="3.75" width="12.5" height="12.5" stroke-dasharray="3.125 1.875"/>`,

  // A planet, a tilted orbit around it, and the moon on that orbit.
  simulation: planet(),

  // diagram's database, drawn by its own `cylinder` at the frame's inner size.
  storage: `<path d="${DB.body}"/><path d="${DB.rim}"/>`,

  // A ribbon that swells and tapers.
  stroke: `<path fill="currentColor" stroke-width="1" d="M3.25 16.5C6.75 16.75 7.5 8.25 16.75 3.5 10.5 9.5 9.25 14.5 3.25 16.5z"/>`,

  // A curve, its anchors and one handle.
  svg: `
    <path d="M4 15.5C4 7.5 9.25 5.5 16 4.5"/>
    <path d="M4 15.5V8" stroke-width="1"/>
    <rect x="2.5" y="14" width="3" height="3" fill="currentColor" stroke="none"/>
    <rect x="14.5" y="3" width="3" height="3" fill="currentColor" stroke="none"/>
    <path d="M4 8h0" stroke-width="2.5"/>`,

  // A square split on its diagonal into two mirrored halves, each with its own border. The halves' long
  // sides sit 6.31 apart, 3.16 either side of the dashed axis (x + y = 20).
  symmetry: `<path stroke-width="1.25" d="M2.125 2.125h11.2875L2.125 13.4125zM17.875 6.5875v11.2875H6.5875z"/><path stroke-width="1" stroke-dasharray="1.875 3.125" d="M4.0375 15.9625L15.9625 4.0375"/>`,

  // A paragraph, wrapped.
  text: `<path d="M3.5 4.75h13M3.5 8.25h13M3.5 11.75h13M3.5 15.25h7.5"/>`,

  // A caret in a line of text.
  textDom: `<path d="M10 3.75v12.5M8 3.75h4M8 16.25h4"/><path d="M3.25 10h3.75M13 10h3.75" stroke-width="1.25"/>`,

  // A joined, cursive run with a dot set below it.
  textShaping: `<path d="M3 11.5c1.75 0 2-3.5 3.75-3.5s1.75 3.5 3.5 3.5 1.75-5.5 3.5-5.5c1.125 0 1.5 1.25 1.5 2.75v2.75"/><path d="M6.75 15h0" stroke-width="2.5"/>`,

  // A painter's palette: its thumb hole, and wells of paint, one full, two empty.
  theme: `
    <path d="M10 3.25c4 0 6.75 2.625 6.75 5.75 0 2.125-1.5 3.25-3.25 3.25-1.25 0-2 0.625-2 1.625 0 0.625 0.5 1.125 0.5 1.75 0 0.875-0.875 1.125-2 1.125-3.75 0-6.75-2.875-6.75-6.75s3-6.75 6.75-6.75z"/>
    <circle cx="7" cy="7.75" r="1.25" fill="currentColor"/><circle cx="10.75" cy="6.25" r="1.125" stroke-width="1.25"/>
    <circle cx="7" cy="12" r="1.125" stroke-width="1.25"/><circle cx="13.75" cy="8.5" r="0.875" stroke-width="1.25"/>`,

  // A checkbox, checked, and a toggle beside it.
  ui: `
    <path d="M3.5 6 5.5 8 9 3.75"/><path d="M11.25 6h5.5"/>
    <rect x="3.25" y="10.5" width="13.5" height="6.25" rx="3.125"/><circle cx="13.625" cy="13.625" r="1.375" fill="currentColor"/>`,

  // The text cursor: a stem whose ends curl out into serifs either side.
  uiInput: `<path d="M10 5.5v9M7.25 3.25c1.75 0 2.75 0.75 2.75 2.25 0-1.5 1-2.25 2.75-2.25M7.25 16.75c1.75 0 2.75-0.75 2.75-2.25 0 1.5 1 2.25 2.75 2.25" stroke-width="1.25"/>`,

  // A box with its measured width.
  uiLogic: `<rect x="3.25" y="8" width="13.5" height="8.75" rx="1.25"/><path d="M3.25 3v2.5M16.75 3v2.5M3.25 4.25h13.5" stroke-width="1.25"/>`,
};
