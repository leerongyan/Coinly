import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export interface PreparedImage {
  dataUri: string;
  base64: string;
  width: number;
  height: number;
}

/**
 * Resizes and compresses a local image URI or data URI into a JPEG data URI
 * suitable for Vision LLM APIs (max width 1280px, quality 0.78).
 */
export async function prepareImageForAI(sourceUri: string): Promise<PreparedImage> {
  const ctx = ImageManipulator.manipulate(sourceUri, { maxWidth: 1280 });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({
    compress: 0.78,
    format: SaveFormat.JPEG,
    base64: true,
  });

  if (!result.base64) {
    if (sourceUri.startsWith('data:image/')) {
      const idx = sourceUri.indexOf('base64,');
      const rawB64 = idx >= 0 ? sourceUri.slice(idx + 7) : '';
      return {
        dataUri: sourceUri,
        base64: rawB64,
        width: result.width,
        height: result.height,
      };
    }
    throw new Error('图片编码 Base64 失败，请重试或更换图片');
  }

  return {
    dataUri: `data:image/jpeg;base64,${result.base64}`,
    base64: result.base64,
    width: result.width,
    height: result.height,
  };
}
