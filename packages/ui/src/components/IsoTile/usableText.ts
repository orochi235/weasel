/** `text` where it has something to read once trimmed; `undefined` for an absent, empty or blank one. */
export function usableText(text: string | undefined): string | undefined {
  return text !== undefined && text.trim() !== '' ? text : undefined;
}
