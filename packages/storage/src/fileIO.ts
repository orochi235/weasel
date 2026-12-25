/** What a file system or a browser refuses anywhere in a name: path and wildcard characters, `~`, control and format
 *  characters (all but the joiners U+200C and U+200D, which some scripts and emoji need), and noncharacters. */
const UNSAVABLE = /[\\/:*?"<>|~]|(?![\u200c\u200d])[\p{Cc}\p{Cf}]|\p{Noncharacter_Code_Point}/gu;

/** A dot or whitespace at either end of a name, which browsers drop or replace, each in its own way. */
const ENDS = /^[.\p{White_Space}]+|[.\p{White_Space}]+$/gu;

/** A name Windows keeps for a device, whatever its case and whatever follows its first dot. */
const DEVICE = /^(?:con|prn|aux|nul|(?:com|lpt)[0-9¹²³])(?= *(?:\.|$))/i;

/** The name saved for an empty one, which would leave the browser to make one up. */
const EMPTY_NAME = 'download';

/** `filename` as every file system and browser saves it unchanged. */
function savableName(filename: string): string {
  if (filename === '') return EMPTY_NAME;
  return filename
    .replace(UNSAVABLE, '-')
    .replace(ENDS, (end) => '-'.repeat([...end].length))
    .replace(DEVICE, '$&-');
}

/**
 * Trigger a browser download of `blob` as a file named `filename`, changed where a file system or a browser would
 * change or refuse it, so every browser saves the same name: each `/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|`, `~`,
 * control character, invisible format character (but the joiners U+200C and U+200D), and noncharacter becomes `-`, as
 * does each dot or whitespace character at the start or the end, so `.gitignore` saves as `-gitignore`; a name Windows
 * keeps for a device gets a `-` after it, so `CON.json` saves as `CON-.json`; and an empty name saves as `download`.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.download = savableName(filename);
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

/** Ends the hold of the pick that has the current user gesture; undefined while none does. */
let releaseGesture: (() => void) | undefined;

/** Claim the current user gesture, until the answer is called or the user makes another. */
function holdGesture(): () => void {
  const release = (): void => {
    if (releaseGesture !== release) return;
    releaseGesture = undefined;
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
  };
  const onGesture = (e: Event): void => {
    if (e.isTrusted) release();
  };
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
  releaseGesture = release;
  return release;
}

/**
 * Pop a hidden file input; resolve with the chosen file, or null if the user
 * canceled. The input is created and removed per call. Until the browser has
 * been seen to fire `cancel`, the window regaining focus with no file chosen
 * counts as one; after that, a pick waits for its `change` or `cancel`.
 * Called without a user gesture, or while a pick from the same gesture is open, which opens no picker, it resolves
 * null at once, with a warning.
 */
export function pickFile(accept: string): Promise<File | null> {
  // Without a user gesture the browser opens no picker and reports nothing, so the pick would never settle.
  if (typeof navigator !== 'undefined' && navigator.userActivation?.isActive === false) {
    console.warn('[storage] pickFile needs a user gesture to open the file picker; resolving null');
    return Promise.resolve(null);
  }
  if (releaseGesture) {
    console.warn('[storage] pickFile opens one file picker for each user gesture; resolving null');
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    document.body.appendChild(input);
    const release = holdGesture();
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (file: File | null): void => {
      if (done) return;
      done = true;
      release();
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
