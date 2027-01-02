import { describe, it, expect } from 'vitest';
import { bodyOutline, bodyTrait, canvasMeasure, layoutBody, layoutRowPorts, measureBody, growToBody } from './body';
import { buildBody } from './buildBody';
import { rendererMeasure } from './rendererMeasure';
import { outlinePath } from './outline';
import { portsOf } from './ports';
import type { BodySpec, MeasureRowText, Row } from './body';
import type { Bounds } from './outline';

/** Every glyph 10 wide, every line 20 tall. Makes a floor arithmetic. */
const measure: MeasureRowText = (text) => ({ width: text.length * 10, height: 20 });

/** Top-aligned, so a row's position reads straight off the padding and gaps. */
const spec = (rows: BodySpec['rows'], rest: Partial<BodySpec> = {}): BodySpec =>
  ({ outline: 'rect', rows, padding: 0, gap: 0, verticalAlign: 'top', ...rest });

describe('measureBody', () => {
  it('is the widest row and the sum of the heights', () => {
    expect(measureBody(spec([
      { kind: 'label', text: 'abc' },
      { kind: 'label', text: 'abcdef' },
    ]), measure)).toEqual({ minWidth: 60, minHeight: 40 });
  });

  it('measures multiline labels, fields, and headers line by line', () => {
    const body = spec([
      { kind: 'header', text: 'a\r\nbc', pad: 0 },
      { kind: 'label', text: 'ab\ncd' },
      { kind: 'field', label: 'a', value: 'b\nc' },
    ]);
    expect(measureBody(body, measure).minHeight).toBe(120);
    expect(measureBody(body).minHeight).toBe(96);
    expect(measureBody(spec([{ kind: 'label', text: 'ab\r\ncd' }]), measure))
      .toEqual({ minWidth: 20, minHeight: 40 });
  });

  it.each([
    ['canvas', canvasMeasure({ font: '', measureText: (text) => ({ width: text.length * 10 }) })],
    ['renderer', rendererMeasure],
  ] as const)('reserves two line heights for each multiline row with the %s measure', (_name, read) => {
    const style = { fontSize: 10 };
    const rows: Row[] = [
      { kind: 'header', text: 'a\rb', style, pad: 0 },
      { kind: 'label', text: 'a\u2028b', style },
      { kind: 'field', label: 'a', value: 'b\nc', style },
    ];
    expect(measureBody(spec(rows), read).minHeight).toBe(6 * read('a', style).height);
  });

  it('adds padding on both sides', () => {
    expect(measureBody(spec([{ kind: 'label', text: 'ab' }], { padding: 5 }), measure))
      .toEqual({ minWidth: 30, minHeight: 30 });
  });

  it('adds a gap between rows but not before the first', () => {
    expect(measureBody(spec([
      { kind: 'label', text: 'a' },
      { kind: 'label', text: 'a' },
    ], { gap: 6 }), measure).minHeight).toBe(46);
  });

  it('measures a field at least as wide as its room, whatever its value', () => {
    const roomy = (value: string) => measureBody(spec([{ kind: 'field', label: 'ab', value, room: 'xxxxx' }]), measure).minWidth;
    expect(roomy('c')).toBe(roomy('cdefg'));
    expect(roomy('cdefgh')).toBeGreaterThan(roomy('c'));
  });

  it('lays a field out on one line', () => {
    const floor = measureBody(spec([{ kind: 'field', label: 'ab', value: 'cd' }]), measure);
    expect(floor).toEqual({ minWidth: 'ab: cd'.length * 10, minHeight: 20 });
  });

  it('reserves every line of a field whose label and value both break', () => {
    expect(measureBody(spec([{ kind: 'field', label: 'Job\nStatus', value: 'Ready\nWaiting' }]), measure))
      .toEqual({ minWidth: 'Status: Ready'.length * 10, minHeight: 60 });
  });

  it('gives every port of a row the lines its tallest label has, unless the row names a height', () => {
    const ports = { kind: 'ports', left: [{ id: 'a', label: 'Audio\ninput' }, { id: 'b' }], right: [{ id: 'c', label: 'out' }] } as const;
    expect(measureBody(spec([ports]), measure).minHeight).toBe(80);
    expect(measureBody(spec([{ ...ports, height: 30 }]), measure).minHeight).toBe(30);
  });

  it('measures a slot at the height it declares', () => {
    expect(measureBody(spec([{ kind: 'slot', height: 33 }]), measure).minHeight).toBe(33);
  });

  it('measures a slot with a width at least that wide', () => {
    expect(measureBody(spec([{ kind: 'slot', height: 10, width: 48 }]), measure).minWidth).toBe(48);
  });

  it('grows the floor so a shape that does not fill its box still fits', () => {
    const rows: BodySpec['rows'] = [{ kind: 'label', text: 'abcdef' }];
    const rect = measureBody(spec(rows), measure);
    const diamond = measureBody(spec(rows, { outline: 'diamond' }), measure);
    expect(diamond.minWidth).toBe(rect.minWidth * 2);
    expect(diamond.minHeight).toBe(rect.minHeight * 2);
  });

  it('is empty for a body with no rows', () => {
    expect(measureBody(spec([]), measure)).toEqual({ minWidth: 0, minHeight: 0 });
  });

  it('gives a row real height with no measurer wired', () => {
    // The jsdom trap: a body that measures to zero renders as an empty page
    // with every test green.
    expect(measureBody(spec([{ kind: 'label', text: 'abc' }])).minHeight).toBeGreaterThan(0);
  });
});

describe('growToBody', () => {
  const floor = { minWidth: 100, minHeight: 40 };

  it('grows a pose too small for its body', () => {
    expect(growToBody({ x: 0, y: 0, width: 10, height: 10 }, floor))
      .toEqual({ x: 0, y: 0, width: 100, height: 40 });
  });

  it('leaves a bigger pose alone — the author set that', () => {
    const pose = { x: 0, y: 0, width: 300, height: 200 };
    expect(growToBody(pose, floor)).toBe(pose);
  });

  it('grows one axis without touching the other', () => {
    expect(growToBody({ x: 0, y: 0, width: 10, height: 200 }, floor))
      .toEqual({ x: 0, y: 0, width: 100, height: 200 });
  });

  it('keeps every other field on the pose', () => {
    expect(growToBody({ x: 5, y: 6, width: 1, height: 1, rotation: 0.5 }, floor))
      .toEqual({ x: 5, y: 6, width: 100, height: 40, rotation: 0.5 });
  });

  it('returns the same object when nothing changed, so a memo keyed on it holds', () => {
    const pose = { x: 0, y: 0, width: 100, height: 40 };
    expect(growToBody(pose, floor)).toBe(pose);
  });
});

describe('layoutBody', () => {
  const BOUNDS: Bounds = { x: 10, y: 20, width: 200, height: 100 };

  it('stacks rows from the top of the padded box', () => {
    const boxes = layoutBody(spec([
      { kind: 'label', text: 'a' },
      { kind: 'label', text: 'b' },
    ], { padding: 5, gap: 5 }), BOUNDS, measure);
    expect(boxes.map((b) => b.y)).toEqual([25, 50]);
    expect(boxes.map((b) => b.x)).toEqual([15, 15]);
  });

  it('gives every row the padded width', () => {
    const boxes = layoutBody(spec([{ kind: 'label', text: 'a' }], { padding: 5 }), BOUNDS, measure);
    expect(boxes[0]!.width).toBe(190);
  });

  it('keeps each row at its measured height rather than distributing the slack', () => {
    const boxes = layoutBody(spec([{ kind: 'label', text: 'a' }]), BOUNDS, measure);
    expect(boxes[0]!.height).toBe(20);
  });

  describe('verticalAlign', () => {
    const rows: BodySpec['rows'] = [{ kind: 'label', text: 'a' }, { kind: 'label', text: 'b' }];
    // 100 tall, padding 5 and one gap of 5 around two 20-tall rows: 45 of slack.
    const ys = (rest: Partial<BodySpec>) =>
      layoutBody(spec(rows, { padding: 5, gap: 5, ...rest }), BOUNDS, measure).map((b) => b.y);

    it('centers the block of rows by default', () => {
      expect(ys({ verticalAlign: undefined })).toEqual([47.5, 72.5]);
    });

    it('puts the block at the bottom of the padded box', () => {
      expect(ys({ verticalAlign: 'bottom' })).toEqual([70, 95]);
    });

    it('claims no slack from a box shorter than its rows', () => {
      const short = layoutBody(spec(rows, { verticalAlign: 'bottom' }), { ...BOUNDS, height: 30 }, measure);
      expect(short.map((b) => b.y)).toEqual([20, 40]);
    });

    it('moves row ports with their rows', () => {
      const trait = bodyTrait(
        spec([{ kind: 'ports', left: [{ id: 'in' }], height: 20 }], { verticalAlign: undefined }),
        BOUNDS,
        measure,
      );
      expect(trait.ports!.find((p) => p.id === 'in')!.at).toEqual({ u: 0, v: 0.5 });
    });
  });

  it('carries each row and its index through', () => {
    const rows: BodySpec['rows'] = [{ kind: 'label', text: 'a' }, { kind: 'slot', height: 5 }];
    const boxes = layoutBody(spec(rows), BOUNDS, measure);
    expect(boxes.map((b) => b.index)).toEqual([0, 1]);
    expect(boxes[1]!.row).toBe(rows[1]);
  });

  it('gives a slot with a width a box that wide, centered in its row', () => {
    const boxes = layoutBody(spec([{ kind: 'slot', height: 10, width: 40 }]),
      { x: 0, y: 0, width: 100, height: 10 }, measure);
    expect(boxes[0]).toMatchObject({ x: 30, width: 40, height: 10 });
  });

  it('insets rows to the shape, not to the bounding box', () => {
    // A diamond's inscribed rect is the middle quarter; a row placed against
    // the bounding box lands outside the diamond and the silhouette clips it
    // away, which reads as "the label vanished".
    const boxes = layoutBody(spec([{ kind: 'label', text: 'a' }], { outline: 'diamond' }),
      { x: 0, y: 0, width: 200, height: 100 }, measure);
    expect(boxes[0]!.x).toBe(50);
    expect(boxes[0]!.y).toBe(25);
    expect(boxes[0]!.width).toBe(100);
  });

  it('claims no width from a box narrower than its padding', () => {
    const boxes = layoutBody(spec([{ kind: 'label', text: 'a' }], { padding: 50 }),
      { x: 0, y: 0, width: 20, height: 20 }, measure);
    expect(boxes[0]!.width).toBe(0);
  });
});

describe('bodyTrait', () => {
  const BOUNDS: Bounds = { x: 0, y: 0, width: 100, height: 100 };

  it('gives a body with no port rows the four perimeter ports', () => {
    expect(bodyTrait(spec([{ kind: 'label', text: 'a' }]), BOUNDS, measure).ports!.map((p) => p.id))
      .toEqual(['n', 'e', 's', 'w']);
  });

  it('anchors a row port to its own row, on the side it was declared', () => {
    const trait = bodyTrait(spec([
      { kind: 'ports', left: [{ id: 'in' }], right: [{ id: 'out' }], height: 40 },
    ]), BOUNDS, measure);
    const inPort = trait.ports!.find((p) => p.id === 'in')!;
    const outPort = trait.ports!.find((p) => p.id === 'out')!;
    expect(inPort.at).toEqual({ u: 0, v: 0.2 });
    expect(outPort.at).toEqual({ u: 1, v: 0.2 });
  });

  it('normalizes the anchor, so resizing the node keeps the port on its row', () => {
    const rows: BodySpec['rows'] = [{ kind: 'ports', left: [{ id: 'in' }], height: 40 }];
    const small = bodyTrait(spec(rows), BOUNDS, measure).ports!.find((p) => p.id === 'in')!;
    const large = bodyTrait(spec(rows), { ...BOUNDS, width: 400 }, measure).ports!
      .find((p) => p.id === 'in')!;
    expect(large.at).toEqual(small.at);
  });

  // Both sit on the same edge, and a row near the vertical middle puts one
  // exactly on top of the other — where the later region wins the hit and the
  // first is grabbable nowhere.
  it('drops the compass port on whichever side a row port claims', () => {
    const both = bodyTrait(spec([
      { kind: 'ports', left: [{ id: 'in' }], right: [{ id: 'out' }], height: 40 },
    ]), BOUNDS, measure);
    expect(both.ports!.map((p) => p.id)).toEqual(['n', 's', 'in', 'out']);

    const rightOnly = bodyTrait(spec([
      { kind: 'ports', right: [{ id: 'out' }], height: 40 },
    ]), BOUNDS, measure);
    expect(rightOnly.ports!.map((p) => p.id)).toEqual(['n', 's', 'w', 'out']);
  });

  it('carries a row port type through', () => {
    const trait = bodyTrait(spec([{ kind: 'ports', left: [{ id: 'in', type: 'num' }] }]), BOUNDS, measure);
    expect(trait.ports!.find((p) => p.id === 'in')!.type).toBe('num');
  });

  it('falls back to the perimeter for a zero-height node', () => {
    const trait = bodyTrait(spec([{ kind: 'ports', left: [{ id: 'in' }] }]),
      { x: 0, y: 0, width: 100, height: 0 }, measure);
    expect(trait.ports!.map((p) => p.id)).toEqual(['n', 'e', 's', 'w']);
  });

  it('resolves through portsOf like any other trait', () => {
    const trait = bodyTrait(spec([{ kind: 'ports', left: [{ id: 'in' }], height: 40 }]), BOUNDS, measure);
    const ports = portsOf({ id: 'op', kind: 'group', data: { diagram: trait } }, BOUNDS);
    expect(ports.find((p) => p.id === 'in')!.point).toEqual({ x: 0, y: 20 });
  });
});

describe('bodyOutline', () => {
  it("is the path the spec's outline names", () => {
    const bounds: Bounds = { x: 0, y: 0, width: 10, height: 10 };
    expect(bodyOutline(spec([], { outline: 'diamond' }), bounds))
      .toEqual(outlinePath('diamond', bounds));
  });
});

describe('buildBody', () => {
  const at = { x: 10, y: 20, width: 40, height: 10 };
  const body = (rows: BodySpec['rows'] = [{ kind: 'label', text: 'step' }]) =>
    buildBody<{ text?: string }, 'main', typeof at>(spec(rows), at, {
      layer: 'main',
      id: 'step',
      measure,
      body: () => ({}),
      row: (text) => (text === '' ? null : { text }),
    });

  it('grows the authored pose to the floor its rows measure', () => {
    const { pose, specs } = body();
    expect(pose).toEqual({ x: 10, y: 20, width: 40, height: 20 });
    expect(specs[0]!.pose).toEqual(pose);
  });

  it('parents each row under the container, at the box `layoutBody` gives it', () => {
    const { pose, specs } = body();
    const boxes = layoutBody(spec([{ kind: 'label', text: 'step' }]), pose, measure);
    expect(specs[1]).toMatchObject({
      kind: 'mark', parent: 'step', data: { text: 'step' },
      pose: { x: boxes[0]!.x, y: boxes[0]!.y, width: boxes[0]!.width, height: boxes[0]!.height },
    });
  });

  // A proxy for what only a browser shows: a perimeter port label sits outside
  // the box, and the outline's silhouette would clip it away.
  // DiagramView.portLabels.browser.test.tsx reads the pixels.
  it('lets the body draw its children outside its outline', () => {
    const [spec] = body().specs as { clip?: unknown; clipFromPose?: unknown }[];
    expect(spec!.clip).toBeUndefined();
    expect(spec!.clipFromPose).toBeUndefined();
  });

  it('names a header\'s aside apart from a row that has the name it would take', () => {
    const { specs } = buildBody(spec([{ kind: 'header', id: 'title', text: 'T', aside: 'v2' }, { kind: 'label', id: 'title:aside', text: 'x' }]), { x: 0, y: 0, width: 200, height: 100 }, {
      id: 'card', layer: 'main', measure, body: () => 'body', row: (text) => text, aside: (text) => text,
    });
    expect(specs.map((s) => s.id)).toEqual(['card', 'card/title', 'card/title:aside:aside', 'card/title:aside']);
  });

  it('formats a field row as one string', () => {
    const { specs } = body([{ kind: 'field', label: 'by', value: '2.0' }]);
    expect(specs[1]!.data).toEqual({ text: 'by: 2.0' });
  });

  it('names a row with an id under the body, and leaves the rest to the caller', () => {
    const { specs } = body([{ kind: 'label', text: 'op' }, { kind: 'field', id: 'gain', label: 'gain', value: '2' }]);
    expect(specs.map((s) => s.id)).toEqual(['step', undefined, 'step/gain']);
  });

  it('leaves out a row the consumer declines', () => {
    const { specs } = body([
      { kind: 'label', text: 'op' },
      { kind: 'ports', left: [{ id: 'in' }] },
    ]);
    expect(specs.map((n) => n.kind)).toEqual(['mark', 'mark']);
  });

  it('hands the container the trait its rows imply', () => {
    const specs = buildBody<{ diagram: unknown }, 'main', typeof at>(
      spec([{ kind: 'ports', left: [{ id: 'in' }], height: 40 }]), at,
      { layer: 'main', measure, body: (trait) => ({ diagram: trait }), row: () => null },
    ).specs;
    const trait = (specs[0]!.data as { diagram: { ports: { id: string }[] } }).diagram;
    expect(trait.ports.map((p) => p.id)).toEqual(['n', 'e', 's', 'in']);
  });
});

describe('layoutRowPorts', () => {
  const BOX: Bounds = { x: 0, y: 100, width: 100, height: 40 };

  it('stacks a side\'s ports into one slot each, top to bottom', () => {
    const boxes = layoutRowPorts(
      { kind: 'ports', left: [{ id: 'a' }, { id: 'b' }] }, BOX, measure);
    expect(boxes.map((b) => ({ id: b.port.id, y: b.y, height: b.height })))
      .toEqual([{ id: 'a', y: 100, height: 20 }, { id: 'b', y: 120, height: 20 }]);
  });

  it('keeps the two sides on the same slots, so port i faces port i', () => {
    const boxes = layoutRowPorts(
      { kind: 'ports', left: [{ id: 'a' }, { id: 'b' }], right: [{ id: 'x' }] }, BOX, measure);
    const y = (id: string) => boxes.find((b) => b.port.id === id)!.y;
    expect(y('x')).toBe(y('a'));
  });

  it('sizes a label box to its own text and pins it to its own edge', () => {
    const boxes = layoutRowPorts(
      { kind: 'ports', left: [{ id: 'a', label: 'in' }], right: [{ id: 'x', label: 'outp' }] },
      BOX, measure);
    expect(boxes.find((b) => b.port.id === 'a')).toMatchObject({ x: 0, width: 20, side: 'left' });
    expect(boxes.find((b) => b.port.id === 'x')).toMatchObject({ x: 60, width: 40, side: 'right' });
  });

  it('gives an unlabeled port a zero-width box on its edge', () => {
    const boxes = layoutRowPorts({ kind: 'ports', right: [{ id: 'x' }] }, BOX, measure);
    expect(boxes[0]).toMatchObject({ x: 100, width: 0, side: 'right' });
  });

  it('lists every left port before every right one', () => {
    const boxes = layoutRowPorts(
      { kind: 'ports', left: [{ id: 'a' }], right: [{ id: 'x' }] }, BOX, measure);
    expect(boxes.map((b) => b.port.id)).toEqual(['a', 'x']);
  });
});

describe('bodyTrait — a row with several ports on one side', () => {
  const BOUNDS: Bounds = { x: 0, y: 0, width: 100, height: 100 };

  it('anchors each to its own slot rather than stacking them all at the row center', () => {
    const trait = bodyTrait(spec([
      { kind: 'ports', left: [{ id: 'a' }, { id: 'b' }], height: 40 },
    ]), BOUNDS, measure);
    const v = (id: string) => trait.ports!.find((p) => p.id === id)!.at.v;
    expect(v('a')).toBe(0.1);
    expect(v('b')).toBe(0.3);
  });
});

describe('buildBody — row port labels', () => {
  const at: Bounds = { x: 0, y: 0, width: 100, height: 0 };
  const rows: BodySpec['rows'] = [
    { kind: 'ports', left: [{ id: 'in', label: 'in' }], right: [{ id: 'out', label: 'out' }], height: 40 },
  ];

  it('emits a leaf per labeled port when the consumer wants one', () => {
    const { specs } = buildBody<{ text: string }, 'main', Bounds>(spec(rows), at, {
      layer: 'main', id: 'op', measure,
      body: () => ({ text: '' }),
      row: () => null,
      portLabel: (text) => ({ text }),
    });
    expect(specs.map((n) => (n.data as { text: string }).text)).toEqual(['', 'in', 'out']);
    expect(specs[1]).toMatchObject({ kind: 'mark', parent: 'op' });
  });

  it('places each label at the box layoutRowPorts gives it', () => {
    const { pose, specs } = buildBody<{ text: string }, 'main', Bounds>(spec(rows), at, {
      layer: 'main', id: 'op', measure,
      body: () => ({ text: '' }),
      row: () => null,
      portLabel: (text) => ({ text }),
    });
    const rowBox = layoutBody(spec(rows), pose, measure)[0]!;
    const portBoxes = layoutRowPorts(rows[0] as Extract<Row, { kind: 'ports' }>, rowBox, measure);
    expect(specs[1]!.pose).toMatchObject({ x: portBoxes[0]!.x, y: portBoxes[0]!.y });
  });

  it('skips a port with no label, and one the consumer declines', () => {
    const { specs } = buildBody<{ text: string }, 'main', Bounds>(
      spec([{ kind: 'ports', left: [{ id: 'in' }], right: [{ id: 'out', label: 'out' }], height: 40 }]),
      at,
      {
        layer: 'main', measure,
        body: () => ({ text: '' }),
        row: () => null,
        portLabel: (text) => (text === 'out' ? null : { text }),
      },
    );
    expect(specs).toHaveLength(1);
  });

  it('emits nothing for port labels when the consumer asks for none', () => {
    const { specs } = buildBody<{ text: string }, 'main', Bounds>(spec(rows), at, {
      layer: 'main', measure, body: () => ({ text: '' }), row: () => null,
    });
    expect(specs).toHaveLength(1);
  });
});

describe('buildBody — content the container owns', () => {
  it('makes every leaf unpickable, so a press anywhere grabs the body', () => {
    const { specs } = buildBody<{ text: string }, 'main', Bounds>(
      spec([
        { kind: 'label', text: 'op' },
        { kind: 'ports', left: [{ id: 'in', label: 'in' }], height: 40 },
      ]),
      { x: 0, y: 0, width: 100, height: 0 },
      {
        layer: 'main', id: 'op', measure,
        body: () => ({ text: '' }),
        row: (text) => (text === '' ? null : { text }),
        portLabel: (text) => ({ text }),
      },
    );
    expect(specs[0]!.pickable).toBeUndefined();          // the body itself stays pickable
    expect(specs.slice(1).map((n) => n.pickable)).toEqual([false, false]);
  });
});
