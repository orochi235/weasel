import { DEFAULT_PAPER, isPaperKey, readStored } from '@weasel-js/editor';
import { readLocal, sameStored, writeLocal } from '@weasel-js/storage';
import { PAPER_SIZES, type PaperSizeKey } from './paperSizes';
import { sessionRecords } from './sessionRecords';

/** The record a drawing saved before its pages and background were the scene's kept them in, beside its filename.
 *  Only {@link retireLegacyDoc} writes it now. */
export const DOC_KEY = 'weaseldraw:doc-v1';
/** The document's filename, autosaved under a record of its own so no filename save carries the legacy fields. */
export const FILENAME_KEY = 'weaseldraw:filename-v1';
export const DEFAULT_FILENAME = 'untitled.svg';
export const DEFAULT_BG_COLOR = '#ffffff';

/** Whether `color` is the default white background, in any hex form: short or long, with or without an opaque alpha. */
export function isDefaultBackground(color: string): boolean {
  return /^#?(f{3,4}|f{6}|f{8})$/i.test(color);
}

/** Document-level state kept beside the scene, under {@link FILENAME_KEY}, and out of its history. The pages
 *  and the background are the scene's. */
export interface PersistedDoc {
  filename: string;
}

/** A {@link PersistedDoc} as read back. `paperSize` is the page size a document saved before draw had
 *  pages kept here, and Letter for one that kept none; `backgroundColor` the background one saved
 *  before the background was the scene's kept here, and white for one that kept none. */
export interface LoadedDoc extends PersistedDoc {
  backgroundColor: string;
  paperSize: PaperSizeKey;
}

const DEFAULT_DOC: LoadedDoc = { filename: DEFAULT_FILENAME, backgroundColor: DEFAULT_BG_COLOR, paperSize: DEFAULT_PAPER };

/** The document as stored: its filename from {@link FILENAME_KEY}, else from the legacy record, and the paper size and
 *  background the legacy record still holds. */
export function loadDoc(): LoadedDoc {
  const records = sessionRecords();
  const legacy = readStored(DOC_KEY, parseDoc, () => DEFAULT_DOC, records);
  const filename = readStored(FILENAME_KEY, (value) => parseDoc(value).filename, () => legacy.filename, records);
  return { ...legacy, filename };
}

function parseDoc(value: unknown): LoadedDoc {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('Not a document entry');
  const parsed = value as Partial<LoadedDoc>;
  return {
    filename: typeof parsed.filename === 'string' && parsed.filename ? parsed.filename : DEFAULT_FILENAME,
    backgroundColor: typeof parsed.backgroundColor === 'string' && parsed.backgroundColor ? parsed.backgroundColor : DEFAULT_BG_COLOR,
    paperSize: isPaperKey(parsed.paperSize, PAPER_SIZES) ? parsed.paperSize : DEFAULT_PAPER,
  };
}

/** The fields of a {@link LoadedDoc} only a drawing saved before its pages and background were the scene's keeps. */
const LEGACY_FIELDS = ['paperSize', 'backgroundColor'] as const;

type DocEntry = Record<string, unknown>;

/** The stored entry with `change` applied, `null` for none or one that cannot be read. */
function storedDocWith(change: (stored: DocEntry) => DocEntry): DocEntry | null {
  return readStored(DOC_KEY, (stored) => {
    if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) throw new Error('Not a document entry');
    return change(stored as DocEntry);
  }, () => null, sessionRecords());
}

/** Drop the fields an older drawing kept beside it, once a saved scene holds its pages and background. */
export function retireLegacyDoc(): void {
  const next = storedDocWith((stored) => {
    const out = { ...stored };
    for (const k of LEGACY_FIELDS) delete out[k];
    return out;
  });
  if (next === null) return;
  const records = sessionRecords();
  if (records) {
    if (!sameStored(next, records.get(DOC_KEY))) records.set(DOC_KEY, next);
  } else if (!sameStored(next, readLocal(DOC_KEY))) writeLocal(DOC_KEY, next);
}
