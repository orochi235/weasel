import { describe, expect, it, vi } from 'vitest';
import {
  WEASEL_CLIPBOARD_MIME,
  buildWeaselClipboardText,
  sniffWeaselClipboardText,
  parseWeaselClipboardText,
  embedWeaselMetadataInSvg,
  extractWeaselClipboardFromSvg,
  clipboardSnapshotRootIds,
} from './wireFormat';

describe('weasel clipboard wire format', () => {
  it('round-trips items through build/parse', () => {
    const items = [{ id: 'a', pose: { x: 1 }, data: { fill: '#fff' } }];
    const text = buildWeaselClipboardText(items);
    expect(text.includes(WEASEL_CLIPBOARD_MIME)).toBe(false); // MIME is a header value, not wire content
    expect(sniffWeaselClipboardText(text)).toBe(true);
    expect(parseWeaselClipboardText(text)).toEqual(items);
  });

  it('applies replacer and reviver', () => {
    const items = [{ id: 'a', buf: new Float32Array([1, 2]) }];
    const replacer = (_k: string, v: unknown) =>
      v instanceof Float32Array ? { $f32: Array.from(v) } : v;
    const reviver = (_k: string, v: unknown) =>
      v && typeof v === 'object' && '$f32' in (v as object)
        ? new Float32Array((v as { $f32: number[] }).$f32) : v;
    const text = buildWeaselClipboardText(items, replacer);
    const out = parseWeaselClipboardText(text, reviver) as Array<{ buf: Float32Array }>;
    expect(out[0].buf).toBeInstanceOf(Float32Array);
    expect(Array.from(out[0].buf)).toEqual([1, 2]);
  });

  it('declines with a console error when the reviver throws, and quietly on malformed text', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boom = new Error('boom');
    const text = buildWeaselClipboardText([{ id: 'a' }]);
    expect(parseWeaselClipboardText(text, () => { throw boom; })).toBeNull();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('paste reviver threw'), boom);
    error.mockClear();
    expect(parseWeaselClipboardText('{not json', (_k, v) => v)).toBeNull();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('sniff rejects near-misses', () => {
    expect(sniffWeaselClipboardText('{"nodes":[]}')).toBe(false);              // no marker
    expect(sniffWeaselClipboardText('the word weaselClipboard in prose')).toBe(false); // not JSON
    expect(sniffWeaselClipboardText('{"weaselClipboard":2,"nodes":[]}')).toBe(false);  // wrong version
    expect(sniffWeaselClipboardText('{"weaselClipboard":1}')).toBe(false);            // no nodes: parse refuses it
    expect(sniffWeaselClipboardText('{"weaselClipboard":1,"nodes":{}}')).toBe(false);
    expect(parseWeaselClipboardText('{"weaselClipboard":1}')).toBeNull();      // nodes missing
  });

  describe('embedWeaselMetadataInSvg / extractWeaselClipboardFromSvg', () => {
    const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

    it('round-trips a payload containing <, &, and unicode', () => {
      const payload = buildWeaselClipboardText([
        { id: 'a', data: { label: '<b>&amp; — ünïcode ✂️</b>' } },
      ]);
      const embedded = embedWeaselMetadataInSvg(SVG, payload);
      expect(extractWeaselClipboardFromSvg(embedded)).toBe(payload);
    });

    it('round-trips a payload containing a literal ]]> (CDATA split + rejoin)', () => {
      const payload = buildWeaselClipboardText([{ id: 'a', data: { label: 'end]]>of cdata' } }]);
      expect(payload).toContain(']]>');
      const embedded = embedWeaselMetadataInSvg(SVG, payload);
      // The split discipline: no raw ]]> may terminate a CDATA section early.
      expect(embedded).toContain(']]]]><![CDATA[>');
      expect(extractWeaselClipboardFromSvg(embedded)).toBe(payload);
    });

    it('round-trips a payload containing a literal </metadata>', () => {
      const payload = buildWeaselClipboardText([{ id: 'a', data: { text: 'see </metadata> here' } }]);
      expect(extractWeaselClipboardFromSvg(embedWeaselMetadataInSvg(SVG, payload))).toBe(payload);
    });

    it('inserts the metadata element immediately after the opening <svg ...> tag', () => {
      const payload = buildWeaselClipboardText([{ id: 'a' }]);
      const embedded = embedWeaselMetadataInSvg(SVG, payload);
      expect(embedded.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><metadata>')).toBe(true);
      expect(embedded.endsWith('<rect width="10" height="10"/></svg>')).toBe(true);
    });

    it('returns tagless input unchanged (decline path)', () => {
      const payload = buildWeaselClipboardText([{ id: 'a' }]);
      expect(embedWeaselMetadataInSvg('not an svg at all', payload)).toBe('not an svg at all');
      expect(embedWeaselMetadataInSvg('<svgg bogus="1">', payload)).toBe('<svgg bogus="1">');
    });

    it('ignores metadata inside comments and CDATA', () => {
      const old = buildWeaselClipboardText([{ id: 'old' }]);
      const live = buildWeaselClipboardText([{ id: 'live' }]);
      const hidden = `<!-- <metadata>${old}</metadata> --><![CDATA[<metadata>${old}</metadata>]]>`;
      expect(extractWeaselClipboardFromSvg(`<svg>${hidden}</svg>`)).toBeNull();
      expect(extractWeaselClipboardFromSvg(`<svg>${hidden}<metadata>${live}</metadata></svg>`)).toBe(live);
    });

    it('extract returns null for SVG without metadata', () => {
      expect(extractWeaselClipboardFromSvg(SVG)).toBeNull();
    });

    it('extract returns null for metadata without the weasel marker', () => {
      const svg = '<svg xmlns="x"><metadata><rdf:RDF>dublin core stuff</rdf:RDF></metadata></svg>';
      expect(extractWeaselClipboardFromSvg(svg)).toBeNull();
      const cdata = '<svg xmlns="x"><metadata><![CDATA[{"nodes":[]}]]></metadata></svg>';
      expect(extractWeaselClipboardFromSvg(cdata)).toBeNull();
    });

    it('extract returns null for non-SVG text', () => {
      expect(extractWeaselClipboardFromSvg('plain prose')).toBeNull();
      expect(extractWeaselClipboardFromSvg(buildWeaselClipboardText([{ id: 'a' }]))).toBeNull();
    });

    it('extract rejoins multiple CDATA sections into one payload', () => {
      const svg = '<svg><metadata><![CDATA[{"weaselClipboard":1,]]><![CDATA["nodes":[]}]]></metadata></svg>';
      expect(extractWeaselClipboardFromSvg(svg)).toBe('{"weaselClipboard":1,"nodes":[]}');
    });

    it('extract joins a payload split into many CDATA sections', () => {
      const text = 'a]]>'.repeat(2000);
      const payload = buildWeaselClipboardText([{ id: 'a', data: { text } }]);
      const svg = embedWeaselMetadataInSvg(SVG, payload);
      expect(extractWeaselClipboardFromSvg(svg)).toBe(payload);
    });

    it('extract tolerates plain (non-CDATA) metadata content, still gated by the sniff', () => {
      const payload = '{"weaselClipboard":1,"nodes":[]}';
      const svg = `<svg><metadata>${payload}</metadata></svg>`;
      expect(extractWeaselClipboardFromSvg(svg)).toBe(payload);
    });
  });

  it('drops function-valued fields (e.g. a container clipFromPose) and still parses back without them', () => {
    const items = [
      { id: 'a', kind: 'group', clipFromPose: (p: unknown) => p, data: { fill: '#fff' } },
    ];
    const text = buildWeaselClipboardText(items);
    expect(sniffWeaselClipboardText(text)).toBe(true);
    const parsed = parseWeaselClipboardText(text) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(1);
    expect('clipFromPose' in parsed[0]).toBe(false);
    expect(parsed[0]).toEqual({ id: 'a', kind: 'group', data: { fill: '#fff' } });
  });
});

describe('the wire format by default', () => {
  it('carries a path\'s typed arrays and a non-finite number between two kit canvases', () => {
    const node = { id: 'p', pose: { commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 10, 5]) }, data: { max: Infinity, bias: -0 } };
    const [back] = parseWeaselClipboardText(buildWeaselClipboardText([node]))! as [typeof node];
    expect(back.pose.commands).toEqual(new Uint8Array([0, 1]));
    expect(back.pose.coords).toEqual(new Float32Array([0, 0, 10, 5]));
    expect(back.data.max).toBe(Infinity);
    expect(Object.is(back.data.bias, -0)).toBe(true);
  });
});

describe('clipboardSnapshotRootIds', () => {
  it('returns the selected roots when the selection is leaves only', () => {
    expect(clipboardSnapshotRootIds([{ id: 'a', parent: null }, { id: 'b', parent: null }])).toEqual(['a', 'b']);
  });

  it('leaves out the descendants a copied container carries beside it', () => {
    expect(clipboardSnapshotRootIds([{ id: 'g1', parent: null }, { id: 'a', parent: 'g1' }, { id: 'b', parent: 'g1' }])).toEqual(['g1']);
  });

  it('takes an item whose parent was not copied as a root of its own', () => {
    expect(clipboardSnapshotRootIds([{ id: 'a', parent: 'not-in-snapshot' }])).toEqual(['a']);
  });

  it('keeps several copied containers apart', () => {
    expect(clipboardSnapshotRootIds([
      { id: 'g1', parent: null }, { id: 'a', parent: 'g1' }, { id: 'g2', parent: null }, { id: 'b', parent: 'g2' },
    ])).toEqual(['g1', 'g2']);
  });
});
