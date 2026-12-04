/**
 * Compresses phone camera photos or large image uploads to crisp JPEG data URLs
 * bounded to a target byte budget so they fit comfortably in Firestore documents
 * and load fast on mobile networks.
 */
export function compressImageFileToDataUrl(
  file: File,
  options: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    maxDataUrlLength?: number;
  } = {}
): Promise<string> {
  const {
    maxWidth = 640,
    maxHeight = 640,
    quality = 0.72,
    maxDataUrlLength = 46000,
  } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        const renderAt = (targetW: number, targetH: number, q: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return rawDataUrl;
          ctx.fillStyle = '#0C0D0E';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          try {
            return canvas.toDataURL('image/jpeg', q);
          } catch {
            return rawDataUrl;
          }
        };

        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        let currentW = width;
        let currentH = height;
        let currentQuality = quality;
        let candidate = renderAt(currentW, currentH, currentQuality);

        // Step down quality first, then dimensions if photo is still heavier than target budget
        for (let attempt = 0; attempt < 5 && candidate.length > maxDataUrlLength; attempt++) {
          if (currentQuality > 0.48) {
            currentQuality = Math.max(0.45, currentQuality - 0.12);
          } else {
            currentW = Math.max(240, Math.round(currentW * 0.78));
            currentH = Math.max(240, Math.round(currentH * 0.78));
            currentQuality = 0.56;
          }
          candidate = renderAt(currentW, currentH, currentQuality);
        }

        resolve(candidate.length < rawDataUrl.length ? candidate : rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
