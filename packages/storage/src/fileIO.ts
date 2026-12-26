/** What a file system or a browser refuses anywhere in a name: path and wildcard characters, `~`, control and format
 *  characters (all but the joiners U+200C and U+200D, which some scripts and emoji need), and noncharacters. */
const UNSAVABLE = /[\\/:*?"<>|~]|(?![\u200c\u200d])[\p{Cc}\p{Cf}]|\p{Noncharacter_Code_Point}/gu;

/** A dot or whitespace at either end of a name, which browsers drop or replace, each in its own way. */
const ENDS = /^[.\p{White_Space}]+|[.\p{White_Space}]+$/gu;

/** A name Windows keeps for a device, whatever its case and whatever follows its first dot. */
const DEVICE = /^(?:con|prn|aux|nul|(?:com|lpt)[0-9¹²³])(?= *(?:\.|$))/i;

/** The name saved for an empty one, which would leave the browser to make one up. */
const EMPTY_NAME = 'download';

/** The most UTF-8 bytes in a name: the 255 a file system takes, less the 16 Chromium keeps free on Windows for
 *  `:Zone.Identifier`, the most any browser does. */
const MAX_NAME_BYTES = 239;

/** The longest ending, in UTF-8 bytes with its dot, that a cut name keeps as its extension. */
const MAX_EXTENSION_BYTES = 32;

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** `filename` as every file system and browser saves it unchanged. */
function savableName(filename: string): string {
  if (filename === '') return EMPTY_NAME;
  return fitted(hyphenEnds(filename.replace(UNSAVABLE, '-')).replace(DEVICE, '$&-'));
}

function hyphenEnds(name: string): string {
  return name.replace(ENDS, (end) => '-'.repeat([...end].length));
}

/** `name` cut to {@link MAX_NAME_BYTES} between two characters as a reader sees them, keeping its extension. */
function fitted(name: string): string {
  if (byteLength(name) <= MAX_NAME_BYTES) return name;
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 && byteLength(name.slice(dot)) <= MAX_EXTENSION_BYTES ? name.slice(dot) : '';
  let room = MAX_NAME_BYTES - byteLength(extension);
  let stem = '';
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  for (const { segment } of graphemes.segment(name.slice(0, name.length - extension.length))) {
    room -= byteLength(segment);
    if (room < 0) break;
    stem += segment;
  }
  return hyphenEnds((stem || EMPTY_NAME) + extension);
}

/**
 * Trigger a browser download of `blob` as a file named `filename`, changed where a file system or a browser would
 * change or refuse it, so every browser saves the same name: each `/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|`, `~`,
 * control character, invisible format character (but the joiners U+200C and U+200D), and noncharacter becomes `-`, as
 * does each dot or whitespace character at the start or the end, so `.gitignore` saves as `-gitignore`; a name Windows
 * keeps for a device gets a `-` after it, so `CON.json` saves as `CON-.json`; an empty name saves as `download`; and a
 * name past 239 bytes of UTF-8 is cut to fit before its extension.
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

/** Ends the hold of the pick that has the current user gesture; undefined while none does. */
let releaseGesture: (() => void) | undefined;

/** The events of a press, which the click it makes comes after. */
const PRESS = /^(?:pointer|mouse|touch|key)/;

/** Claim the current user gesture, until the answer is called or the user makes another: a press, or a click that no
 *  press made, as assistive technology sends. */
function holdGesture(): () => void {
  // A pick made during a press is followed by that press's own click.
  let clickDue = PRESS.test(window.event?.type ?? '');
  // One made during a click may be followed by another in the same task, which a label sends its control.
  let sameTask = true;
  const taskEnd = setTimeout(() => (sameTask = false));
  const release = (): void => {
    if (releaseGesture !== release) return;
    releaseGesture = undefined;
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
    window.removeEventListener('click', onClick, true);
    clearTimeout(taskEnd);
  };
  const onGesture = (e: Event): void => {
    if (e.isTrusted) release();
  };
  const onClick = (e: Event): void => {
    if (!e.isTrusted) return;
    if (!sameTask && !clickDue) release();
    clickDue = false;
  };
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
  window.addEventListener('click', onClick, true);
  releaseGesture = release;
  return release;
}

/**
 * Pop a hidden file input; resolve with the chosen file, or null if the user
 * canceled. The input is created and removed per call. A pick settles only on
 * its input's `change` or `cancel`, however long the browser takes to hand a
 * file over: in a browser that never fires `cancel` on a file input, a canceled
 * pick stays pending, and the next user gesture lets another pick open.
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
    const settle = (file: File | null): void => {
      if (done) return;
      done = true;
      release();
      input.remove();
      resolve(file);
    };
    // Focus returning says nothing of whether a file was chosen: a slow one arrives after it.
    input.addEventListener('change', () => settle(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => settle(null));
    input.click();
  });
}
