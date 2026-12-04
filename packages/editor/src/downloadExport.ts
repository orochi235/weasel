import { downloadBlob } from '@weasel-js/storage';
import { toast } from '@weasel-js/ui/components/Toast';
import { reportFileWarnings } from './fileWarnings';

/** A file an export wrote: its contents, and the name it downloads under, extension included. */
export interface ExportedFile {
  blob: Blob;
  name: string;
}

/** How {@link downloadExport} tells the user what happened. */
export interface DownloadExportOptions {
  /** The toast id the export's warnings show under: the next export reporting under it replaces them.
   *  Default `'export-warnings'`. */
  warningsId?: string;
  /** The title of the toast shown when the export fails, under the error's message. Default
   *  `'The file was not exported'`. */
  failure?: string;
}

/**
 * Run an export the user asked for and download what it writes. `write` is handed `warn`, which collects what
 * the file could not carry (pass it as an export's `onDiagnostic`), and every warning is told in one toast once
 * the file downloads. A `write` that throws or rejects downloads nothing, and its error is told in a toast
 * instead. Resolves whether the file downloaded.
 */
export async function downloadExport(
  write: (warn: (message: string) => void) => ExportedFile | Promise<ExportedFile>,
  options: DownloadExportOptions = {},
): Promise<boolean> {
  const { warningsId = 'export-warnings', failure = 'The file was not exported' } = options;
  const warnings: string[] = [];
  let file: ExportedFile;
  try {
    file = await write((message) => warnings.push(message));
  } catch (err) {
    toast.danger(failure, { id: 'export-failed', description: err instanceof Error ? err.message : String(err) });
    return false;
  }
  downloadBlob(file.blob, file.name);
  reportFileWarnings('Exported', warnings, warningsId);
  return true;
}
