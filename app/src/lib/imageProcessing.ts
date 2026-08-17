import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';

const MAX_DIMENSION = 2048;
const JPEG_QUALITY = 0.8;
const THUMBNAIL_DIMENSION = 400;
const THUMBNAIL_QUALITY = 0.7;

export type ProcessedImage = {
  uri: string;
  width: number;
  height: number;
  /** Approximate bytes after compression */
  size: number;
};

/**
 * Compress an image for upload. We aim for <1MB per receipt while preserving
 * enough detail for reliable OCR. The 2048px cap is the sweet spot — most
 * OCR providers internally downsample beyond ~1500px anyway.
 */
export async function compressForUpload(
  sourceUri: string,
): Promise<ProcessedImage> {
  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: MAX_DIMENSION } }],
    {
      compress: JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );

  const info = await FileSystem.getInfoAsync(manipulated.uri, { size: true });
  const size = info.exists && 'size' in info ? info.size : 0;

  return {
    uri: manipulated.uri,
    width: manipulated.width,
    height: manipulated.height,
    size,
  };
}

/**
 * Make a small thumbnail for the receipts list. Cheap to render and means
 * we don't need to load the full-size image just to show a 60x80 cell.
 */
export async function generateThumbnail(
  sourceUri: string,
): Promise<ProcessedImage> {
  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: THUMBNAIL_DIMENSION } }],
    {
      compress: THUMBNAIL_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );
  const info = await FileSystem.getInfoAsync(manipulated.uri, { size: true });
  const size = info.exists && 'size' in info ? info.size : 0;
  return {
    uri: manipulated.uri,
    width: manipulated.width,
    height: manipulated.height,
    size,
  };
}

/**
 * Read a local file URI into an ArrayBuffer for upload.
 * Supabase Storage's upload() accepts ArrayBuffer, Blob, or File.
 */
export async function readFileAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Decode base64 to binary
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}
