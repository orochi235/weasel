import { describe, expect, it } from 'vitest';
import { xmlParseError } from './xmlParseError';

const parse = (text: string) => new DOMParser().parseFromString(text, 'application/xml');

describe('xmlParseError', () => {
  it('finds the error a parser reports for text that is not well-formed', () => {
    expect(xmlParseError(parse('<a><b></a>'))).toBeDefined();
  });

  it('takes a well-formed document\'s own parsererror element, with or without a namespace, for none', () => {
    expect(xmlParseError(parse('<a><parsererror>mine</parsererror></a>'))).toBeUndefined();
    expect(xmlParseError(parse('<a xmlns:x="urn:x"><x:parsererror/></a>'))).toBeUndefined();
  });
});
