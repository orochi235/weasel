// Ports of forge's story/ids.ts, which ui cannot import (forge depends on ui); the two must agree.

/** forge's `storyNameFromExport`: `primaryButton_2` reads "Primary Button 2". */
export const storyName = (exportName: string): string =>
  exportName
    .replace(/[_.-]/g, ' ')
    .replace(/([^\n])([A-Z])([a-z])/g, '$1 $2$3')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-z])([0-9])/gi, '$1 $2')
    .replace(/([0-9])([a-z])/gi, '$1 $2')
    .replace(/(\s|^)(\w)/g, (_, a: string, b: string) => `${a}${b.toUpperCase()}`)
    .replace(/ +/g, ' ')
    .trim();

/** forge's `sanitize`: lower-case, with runs of separators made one dash. */
const sanitize = (part: string): string =>
  part
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');

/** forge's `storyId`: `Primary` under `UI/Button` is `ui-button--primary`. With no title, which forge would take from
 *  the file's path, the id is the story's part alone. */
export const storyId = (title: string, exportName: string): string => {
  const name = sanitize(storyName(exportName));
  const kind = sanitize(title);
  return kind ? `${kind}--${name}` : name;
};
