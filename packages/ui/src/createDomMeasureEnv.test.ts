import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDomMeasureEnv } from './createDomMeasureEnv';

describe('createDomMeasureEnv', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('measures text in the style, weight, size, and family it is asked for', () => {
    const fonts: string[] = [];
    let font = '';
    const fake = {
      set font(value: string) { if (!value.includes('var(')) font = value; },
      measureText: (text: string) => {
        if (text === 'a') fonts.push(font);
        return { width: 10, fontBoundingBoxAscent: 8, fontBoundingBoxDescent: 2, actualBoundingBoxAscent: 7 };
      },
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fake as never);
    const env = createDomMeasureEnv(document.body);
    env.text('a', { family: 'Inter', size: 12, weight: 600, style: 'italic' });
    env.text('a', { family: 'Inter', size: 12 });
    env.text('a', { family: 'var(--label-family, sans-serif)', size: 10 });
    expect(fonts).toEqual(['italic 600 12px "Inter"', 'normal 400 12px "Inter"', 'normal 400 10px sans-serif']);
  });

  it('measures in the families a CSS family list names, escapes resolved', () => {
    const fonts: string[] = [];
    let font = '';
    const fake = {
      set font(value: string) { font = value; },
      measureText: (text: string) => {
        if (text === 'a') fonts.push(font);
        return { width: 1, fontBoundingBoxAscent: 1, fontBoundingBoxDescent: 0 };
      },
    };
    // A document of its own, since the measuring context is made once per document.
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    vi.spyOn(doc.defaultView!.HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fake as never);
    const env = createDomMeasureEnv(doc.body);
    env.text('a', { family: String.raw`\41 rial`, size: 12 });
    env.text('a', { family: `'Font 3D', Inter, sans-serif`, size: 12 });
    env.text('a', { family: '"system-ui", Arial, serif', size: 12 });
    frame.remove();
    expect(fonts).toEqual([
      'normal 400 12px "Arial"',
      'normal 400 12px "Font 3D", "Inter", sans-serif',
      'normal 400 12px "system-ui", "Arial", serif',
    ]);
  });

  it('reads no tokens or family in a document with no window, rather than throwing', () => {
    const doc = document.implementation.createHTMLDocument('');
    const env = createDomMeasureEnv(doc.body.appendChild(doc.createElement('div')));
    expect(env.token('--wzl-font-ui')).toBeUndefined();
    expect(env.family?.()).toBeUndefined();
  });
});

it('measures in each document on a canvas of that document, whose fonts it has', () => {
  const measured: string[] = [];
  const fake = (doc: Document, name: string) => {
    const real = doc.createElement.bind(doc);
    vi.spyOn(doc, 'createElement').mockImplementation((tag: string) => {
      const el = real(tag);
      if (tag === 'canvas') {
        (el as HTMLCanvasElement).getContext = (() => ({
          font: '',
          measureText: () => { measured.push(name); return { width: 1, fontBoundingBoxAscent: 1, fontBoundingBoxDescent: 0 }; },
        })) as unknown as HTMLCanvasElement['getContext'];
      }
      return el;
    });
  };
  const frames = [0, 1].map(() => document.body.appendChild(document.createElement('iframe')));
  const [story, popout] = frames.map((f) => f.contentDocument!);
  fake(story!, 'story');
  fake(popout!, 'popout');
  createDomMeasureEnv(story!.body).text('x', { size: 12 });
  createDomMeasureEnv(popout!.body).text('x', { size: 12 });
  for (const f of frames) f.remove();
  expect([...new Set(measured)]).toEqual(['story', 'popout']);
});
