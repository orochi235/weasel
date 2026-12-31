/**
 * What an import says of a file that loses nothing to see: one weasel wrote, and ones laid out as Inkscape and Illustrator
 * save them. No file saved by either was at hand when this was written, so the second two are typed here after their form.
 */
import { describe, expect, it } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import { pathFromD } from '@weasel-js/geom';
import { parseSvg } from './parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode, SvgStroke, SvgTextNode } from '../types';

const INKSCAPE = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg width="210mm" height="297mm" viewBox="0 0 210 297" version="1.1" id="svg5" inkscape:version="1.2.2" sodipodi:docname="a.svg" inkscape:export-xdpi="96"
  xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"
  xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg">
  <sodipodi:namedview id="namedview7" pagecolor="#ffffff" bordercolor="#000000" showgrid="false" inkscape:document-units="mm"/>
  <defs id="defs2"><inkscape:path-effect effect="spiro" id="path-effect1"/><linearGradient inkscape:collect="always" id="lg1">
    <stop style="stop-color:#ff0000;stop-opacity:1" offset="0" id="stop1"/><stop style="stop-color:#0000ff;stop-opacity:0" offset="1" id="stop2"/></linearGradient>
    <filter id="unused" inkscape:label="Blur"/></defs>
  <g inkscape:label="Layer 1" inkscape:groupmode="layer" id="layer1" style="display:inline">
    <path style="color:#000000;font-style:normal;font-variant:normal;font-weight:normal;font-stretch:normal;font-size:medium;line-height:normal;font-family:sans-serif;font-variant-ligatures:normal;font-variant-position:normal;font-variant-caps:normal;font-variant-numeric:normal;font-variant-alternates:normal;font-variant-east-asian:normal;font-feature-settings:normal;font-variation-settings:normal;text-indent:0;text-align:start;text-decoration:none;text-decoration-line:none;text-decoration-style:solid;text-decoration-color:#000000;letter-spacing:normal;word-spacing:normal;text-transform:none;writing-mode:lr-tb;direction:ltr;text-orientation:mixed;dominant-baseline:auto;baseline-shift:baseline;text-anchor:start;white-space:normal;shape-padding:0;shape-margin:0;inline-size:0;clip-rule:nonzero;display:inline;overflow:visible;visibility:visible;isolation:auto;mix-blend-mode:normal;color-interpolation:sRGB;color-interpolation-filters:linearRGB;solid-color:#000000;solid-opacity:1;vector-effect:none;fill:url(#lg1);fill-opacity:1;fill-rule:evenodd;stroke:#000000;stroke-width:0.264583px;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-dashoffset:0;stroke-opacity:1;paint-order:normal;color-rendering:auto;image-rendering:auto;shape-rendering:auto;text-rendering:auto;enable-background:accumulate;stop-color:#000000;-inkscape-stroke:none"
      d="M 10,10 H 50 V 40 Z" id="path1" inkscape:connector-curvature="0" sodipodi:nodetypes="cccc"/>
    <rect style="opacity:1;fill:#00ff00;stroke:none;paint-order:stroke fill markers" id="rect1" width="20" height="20" x="60" y="10" ry="2"/>
    <text xml:space="preserve" style="font-size:10.5833px;line-height:1.25;font-family:sans-serif;-inkscape-font-specification:'sans-serif, Normal';text-align:center;text-anchor:middle;stroke-width:0.264583" x="30" y="80" id="text1"><tspan sodipodi:role="line" id="tspan1" x="30" y="80" style="stroke-width:0.264583">Label</tspan></text>
  </g>
</svg>`;

const ILLUSTRATOR = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generator: Adobe Illustrator 27.0.0, SVG Export Plug-In . SVG Version: 6.00 Build 0)  -->
<svg version="1.1" id="Layer_1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:i="http://ns.adobe.com/AdobeIllustrator/10.0/" x="0px" y="0px"
  viewBox="0 0 64 64" style="enable-background:new 0 0 64 64;" xml:space="preserve">
<style type="text/css">.st0{fill:#FFCC00;} .st1{fill:none;stroke:#231F20;stroke-width:2;stroke-linecap:round;stroke-miterlimit:10;} .st2{clip-path:url(#SVGID_2_);} .st3{font-family:'MyriadPro-Regular';} .st4{font-size:12px;}</style>
<g id="Layer_2_1_" i:extraneous="self"><defs><rect id="SVGID_1_" width="64" height="64"/></defs><clipPath id="SVGID_2_"><rect width="64" height="64" style="overflow:visible;"/></clipPath>
  <g class="st2"><circle class="st0" cx="32" cy="32" r="20"/><line class="st1" x1="4" y1="4" x2="60" y2="60"/></g>
  <text transform="matrix(1 0 0 1 10 40)" class="st3 st4">Label</text></g>
</svg>`;

describe('an import says nothing of', () => {
  it('an Inkscape drawing\'s editor state and defaults', () => {
    expect(parseSvg(INKSCAPE).warnings).toEqual([]);
  });

  it('an Illustrator drawing\'s', () => {
    expect(parseSvg(ILLUSTRATOR).warnings).toEqual([]);
  });
});

describe('a file weasel wrote', () => {
  const RED = { kind: 'solid', color: '#ff0000' } as const;
  const path = pathFromD('M0 0L10 0L20 10');
  const stroke = (s: Partial<SvgStroke>): SvgNode => ({ kind: 'path', path, fill: RED, stroke: { paint: RED, width: 2, ...s } });
  const text = (t: Partial<SvgTextNode>): SvgNode => ({ kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi', ...t });
  const line = (s: Partial<Stroke>): SvgNode => text({ stroke: { paint: RED, width: 1, ...s } });

  it('reads back with no word it did not give while writing', () => {
    const nodes: SvgNode[] = [
      stroke({}), stroke({ align: 'inner' }), stroke({ align: 'outer', width: { px: 2 } }), stroke({ align: 'inner', width: { px: 2 } }), stroke({ nib: { angle: 1, ratio: 0.5 } }),
      stroke({ vertexWidths: [1, 2, 3], trim: { start: 0.2 } }), stroke({ markerStart: 'arrow', markerMid: 'dot', markerEnd: 'diamond-hollow', dash: [3, 1] }),
      { kind: 'path', path, fill: RED, frame: [2, 0, 0, 1, 0, 0], stroke: { paint: RED, width: 2 } }, { kind: 'path', path, fill: RED, rotation: 1 },
      { kind: 'path', path, fill: { kind: 'gradient', paint: { kind: 'conic-gradient', center: { x: 1, y: 1 }, angle: 1, stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff80' }], units: 'world', interpolate: 'oklch' } } },
      { kind: 'path', path, fill: { kind: 'gradient', paint: { kind: 'hatch', color: '#ff0000', units: 'world' } } }, { kind: 'path', path, fill: { kind: 'gradient', paint: { kind: 'image', src: 'a.png', width: 4, height: 4, units: 'world' } } },
      line({ align: 'inner' }), line({ align: 'outer' }), line({ trim: { end: 0.5 }, vertexWidths: [1] }),
      text({ style: { align: 'justify', wrap: true, tabSize: 4, textTransform: 'uppercase', fontVariantCaps: 'small-caps', script: 'super', underline: true, letterSpacing: 2 }, verticalAlign: 'bottom', rotation: 1 }),
      text({ text: 'a\nb', runs: [{ text: 'a\n', bold: true, rotate: 20, script: 'sub' }, { text: 'b', fill: null, textTransform: 'none' }] }),
      { kind: 'image', href: 'a.png', x: 0, y: 0, width: 9, height: 9, source: { x: 0, y: 0, width: 0.5, height: 1 }, flipX: true, rotation: 1, opacity: 0.5 },
      { kind: 'group', clip: path, opacity: 0.5, transform: [2, 0, 0, 1, 0, 0], fill: RED, stroke: { paint: RED, width: 2 }, hidden: true, boolean: 'union', children: [stroke({})] },
    ];
    for (const node of nodes) {
      const given: string[] = [];
      const svg = serializeSvg([node], { onWarn: (m) => given.push(m), title: 'T', width: 10, height: 10 });
      const told = parseSvg(svg, { keepHidden: true }).warnings.filter((w) => !given.includes(w));
      expect(told, svg).toEqual([]);
    }
  });
});
