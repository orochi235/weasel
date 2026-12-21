/** Options for {@link openFilePicker}. */
export interface OpenFilePickerOptions {
  /** `<input accept>` filter, e.g. `'image/*'` or `'.csv,text/csv'`. */
  accept?: string;
  /** Allow multi-select. Default false. */
  multiple?: boolean;
}

/** How long after the page regains focus a picker with no `change` counts as canceled. */
const PICKER_SETTLE_MS = 500;

/**
 * Show the browser's file picker and resolve with what the user chose —
 * empty when they cancel. Must be called from a user gesture (a click
 * handler): browsers block programmatic `input.click()` otherwise. Pairs
 * with `CanvasExtensionApi.ingest`:
 *
 * ```ts
 * const files = await openFilePicker({ accept: 'image/*', multiple: true });
 * canvasRef.current?.ingest(files);
 * ```
 */
export function openFilePicker(opts: OpenFilePickerOptions = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    if (opts.accept) input.accept = opts.accept;
    if (opts.multiple) input.multiple = true;
    document.body.appendChild(input);
    const page = input.ownerDocument.defaultView;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const chosen = () => Array.from(input.files ?? []);
    const finish = (files: File[]) => {
      if (!input.isConnected) return;
      page?.removeEventListener('focus', onFocus);
      clearTimeout(settle);
      input.remove();
      resolve(files);
    };
    // Where the input fires no `cancel`, the page taking focus back is the only
    // sign the picker closed; `change` can trail it, so wait briefly first.
    const onFocus = () => {
      clearTimeout(settle);
      settle = setTimeout(() => finish(chosen()), PICKER_SETTLE_MS);
    };
    input.addEventListener('change', () => finish(chosen()), { once: true });
    input.addEventListener('cancel', () => finish([]), { once: true });
    page?.addEventListener('focus', onFocus);
    input.click();
  });
}
