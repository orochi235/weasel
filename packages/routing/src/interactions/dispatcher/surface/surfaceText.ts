/**
 * The text editors open over input surfaces. An editor is a DOM overlay beside the canvas, so what is typed in it never
 * reaches the canvas's own listeners; it registers here with the surfaces it edits for, and a recorder hears what each
 * edit comes to hold, and a replay writes that back.
 */

/** What an open text edit holds, as data that survives `JSON.stringify`. */
export interface SurfaceTextContent {
  /** The text, in runs of one styling each, in the form the editor's document saves them. */
  readonly runs: readonly { readonly text: string }[];
  /** The node-wide style the edit has rewritten; absent when it has rewritten none. */
  readonly style?: object;
  /** The selected characters, `[start, end)`; `backward` when its focus is at `start`. */
  readonly selection: { readonly start: number; readonly end: number; readonly backward?: boolean };
  /** Whether the editor keeps a trailing line break of its own, so the caret can stand on an empty last line. */
  readonly holder?: boolean;
}

/** How a text edit ends: its text written to the node, or dropped. */
export type SurfaceTextEnd = 'commit' | 'cancel';

/** One thing that happened to the text edit of `node`: it came to hold `content`, as it opened or changed, or it ended. */
export type SurfaceTextEntry =
  | { readonly node: string; readonly content: SurfaceTextContent; readonly end?: undefined }
  | { readonly node: string; readonly end: SurfaceTextEnd; readonly content?: undefined };

/** A text edit in progress. `session` is the same object for as long as this edit is open, and another for the next
 *  edit, of the same node too. */
export interface OpenSurfaceText {
  readonly node: string;
  readonly session: object;
}

/** A text editor as the surfaces it edits for reach it. */
export interface SurfaceTextEditor {
  /** Whether a text edit begun on `surface` opens in this editor. */
  serves(surface: Element): boolean;
  /** The edit open now, or `null`. */
  open(): OpenSurfaceText | null;
  /** What the open edit holds, or `null` with none open, or none shown yet. */
  read(): SurfaceTextContent | null;
  /** Make the open edit hold `content`. Answers false, having done nothing, while none is open or it is not shown yet. */
  write(content: SurfaceTextContent): boolean;
  /** Open an edit of `node`, committing one open on another. Does nothing for a node that cannot be edited as text. */
  start(node: string): void;
  /** End the open edit, if there is one. */
  end(how: SurfaceTextEnd): void;
}

/** What an editor registered with {@link registerSurfaceTextEditor} reports through. */
export interface SurfaceTextEditorHandle {
  /** The open edit holds something new, or has just been shown. */
  changed(): void;
  /** The edit of `node` ended. */
  ended(node: string, how: SurfaceTextEnd): void;
  dispose(): void;
}

interface Observer {
  readonly surface: () => Element | null;
  readonly listener: (entry: SurfaceTextEntry) => void;
}

const editors = new Set<SurfaceTextEditor>();
const observers = new Set<Observer>();

/** Register a text editor until its handle is disposed. */
export function registerSurfaceTextEditor(editor: SurfaceTextEditor): SurfaceTextEditorHandle {
  editors.add(editor);
  const tell = (entryNow: () => SurfaceTextEntry | null): void => {
    if (!editors.has(editor)) return;
    // Read once, and only when something listens: reading an edit walks its whole text.
    let entry: SurfaceTextEntry | null | undefined;
    for (const { surface, listener } of [...observers]) {
      const el = surface();
      if (!el || !editor.serves(el)) continue;
      entry = entry === undefined ? entryNow() : entry;
      if (entry) listener(entry);
    }
  };
  return {
    changed: () => tell(() => {
      const open = editor.open();
      const content = editor.read();
      return open && content && { node: open.node, content };
    }),
    ended: (node, end) => tell(() => ({ node, end })),
    dispose: () => { editors.delete(editor); },
  };
}

/** The editor that serves `surface`: the one with an edit open, else the first registered. */
export function surfaceTextEditor(surface: Element): SurfaceTextEditor | null {
  let first: SurfaceTextEditor | null = null;
  for (const editor of editors) {
    if (!editor.serves(surface)) continue;
    if (editor.open()) return editor;
    first ??= editor;
  }
  return first;
}

/** Call `listener` with each change to a text edit over the element `surface` answers, read as each happens, until the
 *  returned function runs. */
export function observeSurfaceText(surface: () => Element | null, listener: (entry: SurfaceTextEntry) => void): () => void {
  const own: Observer = { surface, listener };
  observers.add(own);
  return () => { observers.delete(own); };
}
