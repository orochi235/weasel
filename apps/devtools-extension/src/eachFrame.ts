/** Scripting a tab one frame at a time, so a frame the browser refuses never hides the others. */
import type { ExtensionApi, Injection, InjectionResult } from './browserApi';

/**
 * Run `injection` in every frame of `tabId`, each frame on its own (`frameIds`), from the list
 * `webNavigation.getAllFrames` gives. An all-frames injection fails whole when the browser refuses any one frame (an
 * iframe from a page no extension may script), which would hide weasel in every frame it may. Without that list
 * (no `webNavigation`, or the tab went) it falls back to one all-frames injection. Null where no frame could be
 * scripted.
 */
export async function scriptEachFrame(
  api: ExtensionApi, tabId: number, injection: Omit<Injection, 'target'>,
): Promise<InjectionResult[] | null> {
  const scripting = api.scripting;
  if (!scripting) return null;
  let frames: { frameId: number }[] | null | undefined;
  try {
    frames = await api.webNavigation?.getAllFrames({ tabId });
  } catch {
    frames = undefined;
  }
  if (!frames) {
    try {
      return (await scripting.executeScript({ ...injection, target: { tabId, allFrames: true } })) ?? [];
    } catch {
      return null;
    }
  }
  const settled = await Promise.allSettled(frames.map(async ({ frameId }) =>
    ((await scripting.executeScript({ ...injection, target: { tabId, frameIds: [frameId] } })) ?? [])
      .map((r) => ({ ...r, frameId: r.frameId ?? frameId }))));
  if (frames.length > 0 && settled.every((s) => s.status === 'rejected')) return null;
  return settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : []));
}
