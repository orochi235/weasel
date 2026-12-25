/** What the toolbar button knows about a tab: whether weasel runs there, read from each frame's hook. */
import type { ExtensionApi } from './browserApi';
import { isProbeRequest } from './envelope';

export interface FrameWeasel {
  kitVersion: string;
  roots: number;
}

export interface TabWeasel {
  /** Each version the tab's frames report, once, in frame order; a frame that reports none adds nothing. */
  kitVersions: string[];
  roots: number;
  /** Frames with a hook. */
  frames: number;
}

/** Runs in the page's own world through `scripting.executeScript`, which sends only its source: it may not close over anything. */
export function probeFrame(): FrameWeasel | null {
  const hook = (window as { __weaselDevtools__?: { kitVersion?: unknown; roots?: () => unknown } }).__weaselDevtools__;
  if (typeof hook !== 'object' || hook === null) return null;
  // The global is the page's to set, so a foreign or broken hook counts as one with no canvases.
  let roots = 0;
  try {
    const listed = typeof hook.roots === 'function' ? hook.roots() : [];
    if (Array.isArray(listed)) roots = listed.length;
  } catch {
    // A hook whose roots() throws.
  }
  let kitVersion = '';
  try {
    kitVersion = String(hook.kitVersion ?? '');
  } catch {
    // A version that throws when read or turned into a string.
  }
  return { kitVersion, roots };
}

export function summarize(frames: readonly unknown[]): TabWeasel | null {
  const found = frames.filter((f): f is FrameWeasel =>
    typeof f === 'object' && f !== null && 'roots' in f && Number.isInteger(f.roots) && (f.roots as number) >= 0);
  if (found.length === 0) return null;
  return {
    kitVersions: [...new Set(found.map((f) => f.kitVersion).filter(Boolean))],
    roots: found.reduce((n, f) => n + f.roots, 0),
    frames: found.length,
  };
}

/** What every frame of a tab answered: the summary, and the frames that have a hook. */
export interface TabRead {
  tab: TabWeasel | null;
  hooked: number[];
}

/** Read every frame of `tabId`. Null where the browser lets no extension script the page, or the tab went. */
export async function readTab(api: ExtensionApi, tabId: number): Promise<TabRead | null> {
  let results: { frameId?: number; result?: unknown }[] | undefined;
  try {
    results = await api.scripting!.executeScript({
      target: { tabId, allFrames: true }, world: 'MAIN', func: probeFrame,
    });
  } catch {
    return null;
  }
  const answers = results ?? [];
  return {
    tab: summarize(answers.map((r) => r.result)),
    hooked: answers.flatMap((r) => (r.frameId !== undefined && summarize([r.result]) ? [r.frameId] : [])),
  };
}

/** Null where weasel is absent, and where the browser lets no extension script the page. */
export async function probeTab(api: ExtensionApi, tabId: number): Promise<TabWeasel | null> {
  return (await readTab(api, tabId))?.tab ?? null;
}

export function badgeText(tab: TabWeasel | null): string {
  if (!tab) return '';
  return tab.roots > 0 ? String(tab.roots) : '•';
}

/** Probe a tab and show the answer on its badge, unless `current` says a later probe or a navigation has
 *  overtaken it while the probe ran. Returns what it read either way, for a caller that gates its answer the same
 *  way (`watchBadges`). */
export async function refreshBadge(api: ExtensionApi, tabId: number, current: () => boolean = () => true): Promise<TabWeasel | null> {
  const tab = await probeTab(api, tabId);
  if (!current()) return tab;
  try {
    await api.action?.setBadgeText({ tabId, text: badgeText(tab) });
  } catch {
    // The tab closed while it was probed.
  }
  return tab;
}

/**
 * The background's answer to a devtools page's {@link isProbeRequest probe}: whether any frame of the
 * tab has a hook, or null where it could not look, which says nothing either way. `onHooks` hears which frames
 * have one, where it could look. Returns whether it took
 * the message, which a `runtime.onMessage` listener returns to keep `respond` open until the answer arrives.
 */
export function answerProbe(
  api: ExtensionApi, message: unknown, respond: (present: boolean | null) => void,
  onHooks?: (tabId: number, frameIds: number[]) => void,
): boolean {
  if (!isProbeRequest(message)) return false;
  const { tabId } = message;
  void readTab(api, tabId).then((read) => {
    if (read) onHooks?.(tabId, read.hooked);
    respond(read ? read.tab !== null : null);
  });
  return true;
}
