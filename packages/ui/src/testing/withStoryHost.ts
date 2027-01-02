/** Keep the story host attached through unmount, even if mounting or exercising the story fails. */
export async function withStoryHost<T>(
  run: (host: HTMLElement, mounted: (view: { unmount(): void }) => void) => Promise<T>,
): Promise<T> {
  const host = document.body.appendChild(document.createElement('div'));
  let view: { unmount(): void } | undefined;
  let failed = false;
  try {
    return await run(host, (next) => { view = next; });
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    try {
      view?.unmount();
    } catch (error) {
      if (!failed) throw error;
    } finally {
      host.remove();
    }
  }
}
