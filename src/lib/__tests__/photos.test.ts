import { describe, expect, it, jest } from '@jest/globals';

import { base64ToBytes } from '../photos';

// (jest hoists these above the import.)
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-image-picker', () => ({}));

const bytes = (s: string) => Array.from(s, (ch) => ch.charCodeAt(0));

describe('base64ToBytes', () => {
  it.each([
    ['', ''],
    ['Zg==', 'f'],
    ['Zm8=', 'fo'],
    ['Zm9v', 'foo'],
    ['Zm9vYmFy', 'foobar'],
  ])('%s', (b64: string, text: string) => {
    expect(Array.from(base64ToBytes(b64))).toEqual(bytes(text));
  });
  it('ignores line breaks and decodes binary', () => {
    expect(Array.from(base64ToBytes('/9j/\n4A=='))).toEqual([0xff, 0xd8, 0xff, 0xe0]);
  });
});
