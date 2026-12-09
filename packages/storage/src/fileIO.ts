const UNSAVABLE = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;

/**
 * Trigger a browser download of `blob` as a file named `filename`, each character a file system would refuse
 * (`/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|` and control characters) replaced by `-`, so every browser saves
 * the same name.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.download = filename.replace(UNSAVABLE, '-');
  const url = URL.createObjectURL(blob);
  try {
    a.href = url;
    // Before the parser has made `body`, the root element holds the link.
    (document.body ?? document.documentElement).appendChild(a);
    a.click();
  } finally {
    a.remove();
    // Defer revoke so the click has time to start the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** How long after the window regains focus a pick may still report its file. */
const PICK_SETTLE_MS = 500;

/** Set once a pick sees `cancel`: this browser reports its outcome, so focus is not read as one. */
let firesCancel = false;

/**
 * Pop a hidden file input; resolve with the chosen file, or null if the user
 * canceled. The input is created and removed per call. Until the browser has
 * been seen to fire `cancel`, the window regaining focus with no file chosen
 * counts as one; after that, a pick waits for its `change` or `cancel`.
 * Called without a user gesture, which opens no picker, it resolves null at once, with a warning.
 */
export function pickFile(accept: string): Promise<File | null> {
  // Without a user gesture the browser opens no picker and reports nothing, so the pick would never settle.
  if (typeof navigator !== 'undefined' && navigator.userActivation?.isActive === false) {
    console.warn('[storage] pickFile needs a user gesture to open the file picker; resolving null');
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    document.body.appendChild(input);
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (file: File | null): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      input.remove();
      resolve(file);
    };
    // Some browsers deliver `change` a moment after the focus returns.
    const onFocus = (): void => {
      if (firesCancel) return;
      timer = setTimeout(() => settle(input.files?.[0] ?? null), PICK_SETTLE_MS);
    };
    input.addEventListener('change', () => settle(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => {
      firesCancel = true;
      settle(null);
    });
    window.addEventListener('focus', onFocus, { once: true });
    input.click();
  });
}
