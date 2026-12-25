import type { RenderDiagnostic } from '@weasel-js/core';
import { beforeEach, expect, it, vi } from 'vitest';
import { renderFigure } from './renderFigure';

const heard = vi.hoisted(() => ({ diagnostics: [] as RenderDiagnostic[] }));

vi.mock('@weasel-js/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core')>()),
  placedPagesOf: () => [{ id: 'page' }],
}));

vi.mock('@weasel-js/diagram-formats', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/diagram-formats')>()),
  readDocument: async () => ({ document: { pages: [{}] }, warnings: [] }),
  documentSpecs: () => [],
  addDocumentScene: () => {},
  exportPageSvg: async (_scene: unknown, _page: unknown, opts: { onDiagnostic?: (d: RenderDiagnostic) => void }) => {
    for (const d of heard.diagnostics) opts.onDiagnostic?.(d);
    return '<svg xmlns="http://www.w3.org/2000/svg"><text>Start</text></svg>';
  },
}));

// The atlas landed: every character of the label is covered, so only the export's own report can fail the figure.
vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  getAtlasFont: () => ({ font: { charMap: { has: () => true } } }),
}));


beforeEach(() => {
  heard.diagnostics = [];
});

it('rejects a figure whose face failed to load, though its atlas landed', async () => {
  const message = 'the font sans-serif did not load (404); its text is written without it';
  heard.diagnostics = [{ kind: 'font', subject: 'sans-serif', message }];
  await expect(renderFigure('flowchart LR\n  a --> b')).rejects.toThrow(message);
});

it('keeps an unsupported feature as a warning on the drawn figure', async () => {
  const message = 'a dashed stroke was written as its outline';
  heard.diagnostics = [{ kind: 'unsupported', subject: 'svg', message }];
  const figure = await renderFigure('flowchart LR\n  a --> b');
  expect(figure.warnings).toContain(message);
  expect(figure.svg).toContain('Start');
});
