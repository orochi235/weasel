import {
  CUSTOM_PAPER, DEFAULT_PAPER, orientationOf, paperSetupOf, paperSize as sizeOfPaper, useAutosave, type DocPages,
} from '@weasel-js/editor';
import { useCallback, useMemo, useState } from 'react';
import { useBackground } from './docBackground';
import { DOC_KEY, docEntry, loadDoc, type PersistedDoc } from './docPersistence';
import type { DrawScene } from './drawDocument';
import { reportFilenameSave } from './fileNotices';
import { sessionRecords } from './sessionRecords';
import { PAPER_SIZES, type PaperSizeKey } from './paperSizes';

/**
 * The document's own settings, and whether the document is what the Properties panel shows. The
 * background is the scene's, so each change to it is an undo entry; the filename is not undone, and
 * is saved 300 ms after a change under a key apart from the scene's. `hasSelection` says a scene node
 * is selected, which takes the panel back from the document. The paper size is the shown page's, either
 * way up (`null` for a page of none of draw's sizes, the default with no page shown), and setting it
 * resizes that page, kept the way up it was, and fits the view to it.
 */
export function useDocumentState(scene: DrawScene, pages: DocPages, hasSelection: boolean) {
  const [filename, setFilename] = useState(() => loadDoc().filename);
  const [backgroundColor, setBackgroundColor] = useBackground(scene);
  const [docSelected, setDocSelected] = useState<boolean>(false);

  if (hasSelection && docSelected) setDocSelected(false);

  const doc = useMemo((): PersistedDoc => ({ filename }), [filename]);
  useAutosave(() => ({ primary: [DOC_KEY, docEntry(doc)] }), { revision: doc, records: sessionRecords(), onSaved: reportFilenameSave });

  const { shown } = pages;
  const paperSize = shown ? paperOf(shown) : DEFAULT_PAPER;
  const setPaperSize = useCallback((size: PaperSizeKey) => {
    if (shown === null) return;
    pages.resize(shown.id, sizeOfPaper(size, orientationOf(shown)));
    pages.goTo(shown.id);
  }, [pages, shown]);

  return {
    paperSize, setPaperSize,
    filename, setFilename,
    backgroundColor, setBackgroundColor,
    docSelected, setDocSelected,
  };
}

/** The one of draw's paper sizes `page` is, either way up, else `null`. */
function paperOf(page: { width: number; height: number }): PaperSizeKey | null {
  const { paper } = paperSetupOf(page, PAPER_SIZES);
  return paper === CUSTOM_PAPER.value ? null : paper;
}
