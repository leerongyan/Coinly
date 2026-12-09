export interface PreparedImage {
  dataUri: string;
  base64: string;
  width: number;
  height: number;
}

/**
 * Web implementation: loads image URI / data URI / blob URL into an HTMLImageElement
 * and downscales via Canvas to max width 1280px JPEG (quality 0.78).
 */
export async function prepareImageForAI(sourceUri: string): Promise<PreparedImage> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxWidth = 1280;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('浏览器 Canvas 初始化失败');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUri = canvas.toDataURL('image/jpeg', 0.78);
        const idx = dataUri.indexOf('base64,');
        const base64 = idx >= 0 ? dataUri.slice(idx + 7) : '';
        resolve({ dataUri, base64, width, height });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('图片压缩处理失败'));
      }
    };
    img.onerror = () => {
      if (sourceUri.startsWith('data:image/')) {
        const idx = sourceUri.indexOf('base64,');
        resolve({
          dataUri: sourceUri,
          base64: idx >= 0 ? sourceUri.slice(idx + 7) : '',
          width: 0,
          height: 0,
        });
        return;
      }
      reject(new Error('无法读取所选图片，请重新选择或粘贴截图'));
    };
    img.src = sourceUri;
  });
}
