const MAX_TARGET_BYTES = 200 * 1024; // ~200 KB

function renderToJpegBlob(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }

    ctx.drawImage(img, 0, 0, width, height);
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

/**
 * Συμπιέζει και μικραίνει μια φωτογραφία στον περιηγητή ώστε να μένει
 * γύρω στα 150–200 KB για γρήγορο ανέβασμα και εξοικονόμηση χώρου.
 */
export async function compressImageFile(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);

      const safeName = file.name.replace(/\.[^.]+$/, "") || "plant";
      const attempts: ReadonlyArray<{ maxDim: number; quality: number }> = [
        { maxDim: 1080, quality: 0.78 },
        { maxDim: 1080, quality: 0.66 },
        { maxDim: 1080, quality: 0.56 },
        { maxDim: 1080, quality: 0.48 },
        { maxDim: 800, quality: 0.64 },
        { maxDim: 800, quality: 0.52 },
        { maxDim: 800, quality: 0.44 },
      ];

      let bestBlob: Blob | null = null;

      for (const attempt of attempts) {
        const blob = await renderToJpegBlob(img, attempt.maxDim, attempt.quality);
        if (!blob) continue;
        if (!bestBlob || blob.size < bestBlob.size) {
          bestBlob = blob;
        }
        if (blob.size <= MAX_TARGET_BYTES) {
          resolve(new File([blob], `${safeName}.jpg`, { type: "image/jpeg" }));
          return;
        }
      }

      if (bestBlob) {
        resolve(new File([bestBlob], `${safeName}.jpg`, { type: "image/jpeg" }));
      } else {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
