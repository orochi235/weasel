/** Whether a link click is the reader's plain primary click, which the site routes in place. A
 *  modified or middle click is left to the browser, to open a new tab or window as it asks. */
export function isPlainClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}
