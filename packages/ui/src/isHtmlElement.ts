/** Whether `n` is an HTML element from any window: a same-origin iframe's elements fail this window's `instanceof`. */
export const isHtmlElement = (n: unknown): n is HTMLElement =>
  (n as Node | null)?.nodeType === Node.ELEMENT_NODE && (n as Element).namespaceURI === 'http://www.w3.org/1999/xhtml';
