/**
 * A module whose default export is the value `json` holds. Parsed rather than written as an object literal, where a
 * `__proto__` key would set the object's prototype instead of holding an entry.
 */
export const jsonModule = (json: string): string => `export default JSON.parse(${JSON.stringify(json)});\n`;
