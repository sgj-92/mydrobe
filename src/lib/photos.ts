import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** A photo ready to upload: full size for viewing, a thumbnail for grids (and for Claude). */
export interface PreparedPhoto {
  full: string; // base64 JPEG, longest side ≤ 1600
  thumb: string; // base64 JPEG, longest side ≤ 640
  previewUri: string; // local file for showing straight away
}

async function render(uri: string, max: number, compress: number) {
  const ref = await ImageManipulator.manipulate(uri, { maxWidth: max, maxHeight: max }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
  if (!out.base64) throw new Error('Could not read the photo');
  return out;
}

export async function preparePhoto(uri: string): Promise<PreparedPhoto> {
  const full = await render(uri, 1600, 0.8);
  const thumb = await render(uri, 640, 0.75);
  return { full: full.base64!, thumb: thumb.base64!, previewUri: thumb.uri };
}

/** Just one smaller copy, e.g. for the shopping check (not stored). */
export async function prepareForClaude(uri: string): Promise<{ base64: string; uri: string }> {
  const out = await render(uri, 1280, 0.75);
  return { base64: out.base64!, uri: out.uri };
}

export type PhotoSource = 'camera' | 'library';

/** Opens the camera or the photo library. Returns the chosen files' URIs (empty if cancelled). */
export async function pickPhotos(source: PhotoSource, multiple: boolean): Promise<string[]> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in Settings to take photos.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.9 });
    return res.canceled ? [] : res.assets.map((a) => a.uri);
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    quality: 0.9,
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 30 : 1,
    orderedSelection: true,
  });
  return res.canceled ? [] : res.assets.map((a) => a.uri);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Uint8Array(256).fill(255);
for (let i = 0; i < B64.length; i++) LOOKUP[B64.charCodeAt(i)] = i;

/** Base64 to bytes, for uploading to Storage (no atob/Buffer needed). */
export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = LOOKUP[clean.charCodeAt(i)];
    const b = LOOKUP[clean.charCodeAt(i + 1)];
    const c = i + 2 < clean.length ? LOOKUP[clean.charCodeAt(i + 2)] : 255;
    const d = i + 3 < clean.length ? LOOKUP[clean.charCodeAt(i + 3)] : 255;
    out[o++] = (a << 2) | (b >> 4);
    if (c !== 255) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d !== 255) out[o++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, o);
}
