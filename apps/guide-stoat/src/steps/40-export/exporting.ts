import { nodeShapesOf, type NodeShapeEntry, type PlacedPage, type Scene } from '@weasel-js/core';
import type { ExportedFile } from '@weasel-js/editor';
import { exportFormatRegistry, exportRegions, pageRegionsSource, type ExportRegion } from '@weasel-js/export';
import { registerPdfExport } from '@weasel-js/pdf/export';
import { registerSvgExport } from '@weasel-js/svg';
import { TEXT_PAINTER } from '@weasel-js/text-tools';
import type { StoatLayer, StoatData } from '../36-large/model';
import { PAPER } from './document';
import { STOAT_PAINTERS } from '../36-large/drawBox';

type StoatScene = Scene<StoatData, StoatLayer>;

// --8<-- [start:stoat-format]
/** The formats Stoat writes, each by the id it is registered under in `@weasel-js/export`'s registry. */
export type StoatFormat = 'svg' | 'png' | 'pdf';

/** Output pixels per world unit in an exported PNG: twice what the canvas shows at 100%. */
export const PNG_SCALE = 2;

/** What each format is handed beyond the options every format reads. In development a format warns of an option it
 *  does not read, so each gets only its own. An SVG is titled with its page's name unless it is given a title. */
const OWN_OPTIONS: Record<StoatFormat, { scale?: number; title?: string }> = {
  svg: {},
  png: { scale: PNG_SCALE },
  pdf: { title: 'Stoat' },
};

/** Every painter a Stoat document is drawn with beyond the kit's built-ins: Stoat's own, and the text preset's, which
 *  draws the labels. */
const PAINTERS: readonly NodeShapeEntry<never, never>[] = [...STOAT_PAINTERS, TEXT_PAINTER];

/** Registers SVG and PDF, the formats `@weasel-js/export` leaves to the packages that write them; PNG is built in.
 *  Returns the disposer. */
export function registerStoatExports(): () => void {
  const svg = registerSvgExport();
  const pdf = registerPdfExport();
  return () => {
    pdf();
    svg();
  };
}
// --8<-- [end:stoat-format]

/** The name a file of `regions` downloads under: named for its page when it holds one, for Stoat when it holds more. */
function fileNameOf(format: StoatFormat, regions: readonly ExportRegion[]): string {
  const [only] = regions;
  const stem = regions.length === 1 && only?.name !== undefined ? `stoat - ${only.name}` : 'stoat';
  return `${stem}.${exportFormatRegistry.get(format)?.extension ?? format}`;
}

// --8<-- [start:export-boxes]
/**
 * `pages` of `scene` as one file in `format`, each page on the paper's color, and the name the file downloads under.
 * `warn` hears each thing the file was written without. SVG and PNG take one page; PDF takes any number, a page each.
 * It writes nothing to the scene and saves nothing: handing the file to the browser is the caller's.
 */
export async function exportBoxes(
  scene: StoatScene, format: StoatFormat, pages: readonly PlacedPage[], warn: (message: string) => void,
): Promise<ExportedFile> {
  // A canvas running Stoat's preset has installed these in the scene's registry, but an export may run with no canvas
  // mounted. A painter registered twice stays until both registrations are released.
  const shapes = nodeShapesOf(scene);
  const releases = PAINTERS.map((painter) => shapes.register(painter));
  // The pages are read from the revision the export draws, which may be a later one than `pages` came from if the
  // document changes while it loads. The file is named from the same read, so a page renamed meanwhile is named anew.
  const source = pageRegionsSource(pages);
  let drawn: readonly ExportRegion[] = [];
  try {
    const blob = await exportRegions(scene, (doc) => (drawn = source(doc)), format, {
      ...OWN_OPTIONS[format],
      background: PAPER,
      onDiagnostic: (diagnostic) => warn(diagnostic.message),
    });
    return { blob, name: fileNameOf(format, drawn) };
  } finally {
    for (const release of releases) release();
  }
}
// --8<-- [end:export-boxes]
