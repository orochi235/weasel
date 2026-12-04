import { useMemo } from 'react';
import { pref } from '@weasel-js/prefs';
import { DEFAULT_FILENAME } from '../docPersistence';
import { CUSTOM_PAPER, DEFAULT_PAPER, isPaperKey, paperOptions } from '@weasel-js/editor';
import { PAPER_SIZES, type PaperSizeKey } from '../paperSizes';
import { backgroundHex, DocumentLayers, HistoryEntries, PaletteSwatches, SelectionProperties } from '../sidebarPanels';
import { blockLeaf, inPopover } from './appLeaves';
import { useSurfaceHost } from './hostContext';
import type { SurfaceAsset, SchemaBinding } from './types';

const SELECTION_KIND = 'draw.selection';
const SWATCHES_KIND = 'draw.swatches';
const HISTORY_KIND = 'draw.history';
const LAYERS_KIND = 'draw.layers';

/** The document's fields show while the Layers panel's Background row is picked, the selection's otherwise. The
 *  selection leaf's value is whether it shows. */
const WHILE_DOCUMENT = { showIf: { not: { path: 'selection' } } } as const;

/** What the Paper field shows for a page of none of the sizes. It is not a size, so it is never chosen. */
const UNLISTED_PAPER = { ...CUSTOM_PAPER, disabled: true } as const;

export const PROPERTIES_SCHEMA = pref.group('Properties', {
  file: pref.string('File', '', { placeholder: DEFAULT_FILENAME, ...WHILE_DOCUMENT }),
  paper: pref.enum<PaperSizeKey | typeof CUSTOM_PAPER.value>('Paper', DEFAULT_PAPER, [...paperOptions(PAPER_SIZES), UNLISTED_PAPER], WHILE_DOCUMENT),
  background: pref.color('Background', '#ffffffff', { alpha: true, ...WHILE_DOCUMENT }),
  selection: blockLeaf(SELECTION_KIND, 'Selection', { showIf: { path: 'selection' } }),
});

function usePropertiesBinding(): SchemaBinding {
  const host = useSurfaceHost();
  const { docSelected, filename, paperSize, backgroundColor, setFilename, setPaperSize, setBackgroundColor } = host;
  return useMemo((): SchemaBinding => ({
    title: docSelected ? 'Document' : 'Properties',
    values: { selection: !docSelected, file: filename, paper: paperSize ?? CUSTOM_PAPER.value, background: backgroundHex(backgroundColor) },
    onChange: (path, value) => {
      if (path === 'file' && typeof value === 'string') setFilename(value);
      else if (path === 'paper' && isPaperKey(value, PAPER_SIZES)) setPaperSize(value);
      else if (path === 'background' && typeof value === 'string') setBackgroundColor(value);
    },
  }), [docSelected, filename, paperSize, backgroundColor, setFilename, setPaperSize, setBackgroundColor]);
}

const COLORS_SCHEMA = pref.group('Colors', { palette: blockLeaf(SWATCHES_KIND, 'Colors') });
const LAYERS_SCHEMA = pref.group('Layers', { layers: blockLeaf(LAYERS_KIND, 'Layers') });
const HISTORY_SCHEMA = pref.group('History', { entries: blockLeaf(HISTORY_KIND, 'History') });

/**
 * The right sidebar's own assets. Properties stays a panel: the selection's editor needs the sidebar's width. Colors,
 * Layers, and History can also be a toolbar button opening what the panel shows.
 */
export const PANEL_ASSETS: readonly SurfaceAsset[] = [
  {
    id: 'properties', label: 'Properties', schema: PROPERTIES_SCHEMA, useBinding: usePropertiesBinding,
    surfaces: ['panel'], defaultSurface: 'panel',
    renderers: { panel: { [SELECTION_KIND]: () => <SelectionProperties /> } },
  },
  {
    id: 'colors', label: 'Colors', schema: COLORS_SCHEMA, surfaces: ['panel', 'bar'], defaultSurface: 'panel',
    renderers: { panel: { [SWATCHES_KIND]: () => <PaletteSwatches /> }, bar: { [SWATCHES_KIND]: inPopover('Colors', PaletteSwatches) } },
  },
  {
    id: 'layers', label: 'Layers', schema: LAYERS_SCHEMA, surfaces: ['panel', 'bar'], defaultSurface: 'panel',
    renderers: { panel: { [LAYERS_KIND]: () => <DocumentLayers /> }, bar: { [LAYERS_KIND]: inPopover('Layers', DocumentLayers) } },
  },
  {
    id: 'history', label: 'History', schema: HISTORY_SCHEMA, surfaces: ['panel', 'bar'], defaultSurface: 'panel',
    renderers: { panel: { [HISTORY_KIND]: () => <HistoryEntries /> }, bar: { [HISTORY_KIND]: inPopover('History', HistoryEntries) } },
  },
];
