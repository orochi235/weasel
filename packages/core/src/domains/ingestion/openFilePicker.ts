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
 * handler). When the browser rejects the opening, the promise rejects with
 * that error. Pairs
 * with `CanvasExtensionApi.ingest`:
 *
 * ```ts
 * const files = await openFilePicker({ accept: 'image/*', multiple: true });
 * canvasRef.current?.ingest(files);
 * ```
 */
export function openFilePicker(opts: OpenFilePickerOptions = {}): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    if (opts.accept) input.accept = opts.accept;
    if (opts.multiple) input.multiple = true;
    document.body.appendChild(input);
    const page = input.ownerDocument.defaultView;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const chosen = () => Array.from(input.files ?? []);
    let settled = false;
    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      page?.removeEventListener('focus', onFocus);
      clearTimeout(settle);
      input.remove();
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      complete();
    };
    // Where the input fires no `cancel`, the page taking focus back is the only
    // sign the picker closed; `change` can trail it, so wait briefly first.
    const onFocus = () => {
      clearTimeout(settle);
      settle = setTimeout(onChange, PICKER_SETTLE_MS);
    };
    const onChange = () => finish(() => resolve(chosen()));
    const onCancel = () => finish(() => resolve([]));
    input.addEventListener('change', onChange);
    input.addEventListener('cancel', onCancel);
    page?.addEventListener('focus', onFocus);
    try {
      if (typeof input.showPicker === 'function') input.showPicker();
      else input.click();
    } catch (error) {
      finish(() => reject(error));
    }
  });
}
