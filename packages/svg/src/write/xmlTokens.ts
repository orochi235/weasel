/** A comment, a CDATA section, a processing instruction, a tag with any `>` inside a quoted attribute value kept in
 *  it, or a run of character data. */
export const XML_TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/g;

const isCData = (t: string) => t.startsWith('<![CDATA[');
/** Markup rather than character data: a CDATA section is character data. */
export const isTag = (t: string | undefined): t is string => t !== undefined && t.startsWith('<') && !isCData(t);
export const isClose = (t: string) => t.startsWith('</');
/** A tag that opens nothing: a self-closing element, a comment, a declaration, or a processing instruction. */
export const isSelfClosing = (t: string) => t.endsWith('/>') || t.startsWith('<!') || t.startsWith('<?');
