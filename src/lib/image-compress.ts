const MAX_TARGET_BYTES = 200 * 1024; // ~200 KB (Κανόνας 11)
const LARGE_FILE_RESIZE_THRESHOLD = 1_500_000; // ~1.5 MB (π.χ. κάμερες 50MP)
const MAX_MEMORY_FALLBACK_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_DATA_URL_FALLBACK_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_PASSTHROUGH_BYTES = 4 * 1024 * 1024; // 4 MB safety-net
const DECODE_TIMEOUT_MS = 15_000;

/**
 * Ρητές καταλήξεις εικόνων για το input συλλογής ώστε ο Chrome στο Android
 * να ανοίγει απευθείας τα αρχεία/συλλογή χωρίς να βγάζει το μενού «Camera / Files».
 */
export const GALLERY_IMAGE_ACCEPT =
  ".jpg,.jpeg,.jfif,.jpe,.png,.webp,.heic,.heif,.avif,.gif,.bmp";

export type DetectedImageFormat =
  | "jpeg"
  | "png"
  | "webp"
  | "gif"
  | "bmp"
  | "heic"
  | "avif";

export interface DetectedImageInfo {
  format: DetectedImageFormat;
  mime: string;
}

const HEIC_SPECIFIC_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
]);

const HEIF_GENERIC_BRANDS = new Set(["mif1", "msf1"]);

const HEIC_BRANDS = new Set([
  ...HEIC_SPECIFIC_BRANDS,
  ...HEIF_GENERIC_BRANDS,
]);

const AVIF_BRANDS = new Set(["avif", "avis"]);

const NON_IMAGE_FTYP_BRANDS = new Set([
  "mp41",
  "mp42",
  "isom",
  "iso2",
  "avc1",
  "qt  ",
  "M4V ",
  "3gp4",
  "3gp5",
  "3gp6",
  "3g2a",
  "f4v ",
  "dash",
]);

const UNSUPPORTED_IMAGE_ERROR =
  "Δεν ήταν δυνατό το άνοιγμα αυτής της φωτογραφίας. Δοκιμάστε να τραβήξετε νέα φωτογραφία με την κάμερα ή επιλέξτε μια εικόνα JPG / PNG / WebP / HEIC.";

const EMPTY_IMAGE_ERROR =
  "Η φωτογραφία φαίνεται κενή ή δεν έχει κατέβει ακόμη στο κινητό. Δοκιμάστε ξανά.";

const NON_IMAGE_FILE_ERROR =
  "Επιλέξτε μια φωτογραφία (όχι βίντεο ή άλλο αρχείο).";

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  if (start + length > bytes.length) return "";
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

function collectFtypBrands(bytes: Uint8Array): string[] {
  if (bytes.length < 12 || readAscii(bytes, 4, 4) !== "ftyp") {
    return [];
  }
  const brands: string[] = [readAscii(bytes, 8, 4)];
  const limit = Math.min(bytes.length, 64);
  for (let offset = 16; offset + 4 <= limit; offset += 4) {
    brands.push(readAscii(bytes, offset, 4));
  }
  return brands;
}

/**
 * Εντοπίζει την πραγματική μορφή εικόνας από τα magic bytes της κεφαλίδας,
 * ανεξάρτητα από το αν το κινητό έστειλε κενό ή λανθασμένο MIME type.
 */
export function detectImageFormatFromBytes(
  bytes: Uint8Array
): DetectedImageInfo | null {
  if (bytes.length < 3) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: "jpeg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { format: "png", mime: "image/png" };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === "RIFF" &&
    readAscii(bytes, 8, 4) === "WEBP"
  ) {
    return { format: "webp", mime: "image/webp" };
  }

  // GIF: GIF87a / GIF89a
  if (bytes.length >= 6) {
    const gifSig = readAscii(bytes, 0, 6);
    if (gifSig === "GIF87a" || gifSig === "GIF89a") {
      return { format: "gif", mime: "image/gif" };
    }
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { format: "bmp", mime: "image/bmp" };
  }

  // ISO BMFF (HEIC / HEIF / AVIF)
  const brands = collectFtypBrands(bytes);
  if (brands.length > 0) {
    if (brands.some((b) => HEIC_SPECIFIC_BRANDS.has(b))) {
      return { format: "heic", mime: "image/heic" };
    }
    if (brands.some((b) => AVIF_BRANDS.has(b))) {
      return { format: "avif", mime: "image/avif" };
    }
    if (brands.some((b) => HEIF_GENERIC_BRANDS.has(b))) {
      return { format: "heic", mime: "image/heic" };
    }
  }

  return null;
}

/**
 * Εντοπίζει γνωστά μη-εικονιστικά αρχεία (PDF, ZIP, βίντεο MP4/MOV/AVI/WebM/MKV).
 */
export function isKnownNonImageBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;

  // PDF (%PDF)
  if (readAscii(bytes, 0, 4) === "%PDF") return true;

  // ZIP / DOCX / APK (PK\x03\x04 or PK\x05\x06)
  if (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06)
  ) {
    return true;
  }

  // Matroska / WebM EBML
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return true;
  }

  // AVI (RIFF....AVI )
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === "RIFF" &&
    readAscii(bytes, 8, 4) === "AVI "
  ) {
    return true;
  }

  // Ogg / MP3 ID3
  if (readAscii(bytes, 0, 4) === "OggS" || readAscii(bytes, 0, 3) === "ID3") {
    return true;
  }

  // ISO BMFF video (MP4 / MOV / 3GP) χωρίς HEIC/AVIF brands
  const brands = collectFtypBrands(bytes);
  if (brands.length > 0) {
    const isImageBrand = brands.some(
      (b) => HEIC_BRANDS.has(b) || AVIF_BRANDS.has(b)
    );
    if (!isImageBrand && brands.some((b) => NON_IMAGE_FTYP_BRANDS.has(b))) {
      return true;
    }
  }

  return false;
}

/**
 * Κανονικοποιεί το MIME type από metadata (file.type ή κατάληξη ονόματος)
 * για συσκευές Android (Samsung, Xiaomi, Huawei) που αφήνουν κενό file.type.
 */
export function inferImageMimeFromMeta(
  fileName: string,
  fileType: string
): string | null {
  const cleanType = fileType.split(";")[0].trim().toLowerCase();

  if (cleanType === "image/jpg" || cleanType === "image/pjpeg") {
    return "image/jpeg";
  }
  if (
    cleanType === "image/heif" ||
    cleanType === "image/heif-sequence" ||
    cleanType === "image/heic" ||
    cleanType === "image/heic-sequence"
  ) {
    return "image/heic";
  }
  if (cleanType === "image/x-png") {
    return "image/png";
  }
  if (cleanType.startsWith("image/")) {
    return cleanType;
  }

  // Fallback από κατάληξη ονόματος όταν το type είναι κενό ή octet-stream
  if (
    !cleanType ||
    cleanType === "application/octet-stream" ||
    cleanType === "binary/octet-stream"
  ) {
    const lowerName = fileName.trim().toLowerCase();
    if (/\.(jpe?g|jfif|jpe)$/.test(lowerName)) return "image/jpeg";
    if (/\.png$/.test(lowerName)) return "image/png";
    if (/\.webp$/.test(lowerName)) return "image/webp";
    if (/\.(heic|heif)$/.test(lowerName)) return "image/heic";
    if (/\.avif$/.test(lowerName)) return "image/avif";
    if (/\.gif$/.test(lowerName)) return "image/gif";
    if (/\.bmp$/.test(lowerName)) return "image/bmp";
  }

  return null;
}

/**
 * Ελέγχει αν ένα αρχείο είναι πιθανώς HEIC/HEIF (προτεραιότητα στα magic bytes).
 */
export function isLikelyHeicFile(
  file: Pick<File, "name" | "type">,
  headerBytes?: Uint8Array
): boolean {
  if (headerBytes && headerBytes.length > 0) {
    const detected = detectImageFormatFromBytes(headerBytes);
    if (detected) {
      return detected.format === "heic";
    }
  }
  return inferImageMimeFromMeta(file.name, file.type) === "image/heic";
}

type DecodedSource = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function readHeaderBytes(file: File): Promise<Uint8Array> {
  try {
    const buf = await file.slice(0, 64).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    try {
      const buf = await file.arrayBuffer();
      return new Uint8Array(buf.slice(0, 64));
    } catch {
      return new Uint8Array(0);
    }
  }
}

async function decodeWithImageBitmap(blob: Blob): Promise<DecodedSource | null> {
  if (typeof createImageBitmap !== "function") return null;

  let bitmap: ImageBitmap | null = null;
  try {
    if (blob.size > LARGE_FILE_RESIZE_THRESHOLD) {
      try {
        bitmap = await createImageBitmap(blob, {
          resizeWidth: 1280,
          resizeQuality: "medium",
        });
      } catch {
        // Παλαιότεροι browsers δεν υποστηρίζουν options στο createImageBitmap
        bitmap = await createImageBitmap(blob);
      }
    } else {
      bitmap = await createImageBitmap(blob);
    }

    if (!bitmap.width || !bitmap.height) {
      bitmap.close();
      return null;
    }

    const activeBitmap = bitmap;
    return {
      source: activeBitmap,
      width: activeBitmap.width,
      height: activeBitmap.height,
      cleanup: () => {
        try {
          activeBitmap.close();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // ignore
      }
    }
    return null;
  }
}

function loadHtmlImageFromUrl(
  url: string,
  revokeOnDone: boolean
): Promise<DecodedSource | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (result: DecodedSource | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (revokeOnDone) {
        URL.revokeObjectURL(url);
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), DECODE_TIMEOUT_MS);

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        finish(null);
        return;
      }
      finish({
        source: img,
        width,
        height,
        cleanup: () => {
          img.src = "";
        },
      });
    };

    img.onerror = () => finish(null);
    img.src = url;
  });
}

async function decodeWithHtmlImage(blob: Blob): Promise<DecodedSource | null> {
  if (typeof URL.createObjectURL === "function") {
    const objectUrl = URL.createObjectURL(blob);
    const decoded = await loadHtmlImageFromUrl(objectUrl, true);
    if (decoded) return decoded;
  }

  if (blob.size <= MAX_DATA_URL_FALLBACK_BYTES && typeof FileReader !== "undefined") {
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (dataUrl) {
      return loadHtmlImageFromUrl(dataUrl, false);
    }
  }

  return null;
}

async function tryDecodeBlob(blob: Blob): Promise<DecodedSource | null> {
  const fromBitmap = await decodeWithImageBitmap(blob);
  if (fromBitmap) return fromBitmap;
  return decodeWithHtmlImage(blob);
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /data:([^;]+)/i.exec(header);
  const mime = mimeMatch?.[1] || "image/jpeg";
  try {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

async function renderToJpegBlob(
  decoded: DecodedSource,
  maxDim: number,
  quality: number
): Promise<Blob | null> {
  let width = decoded.width;
  let height = decoded.height;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Λευκό φόντο ώστε εικόνες PNG/WebP με διαφάνεια να μην μαυρίζουν στο JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), "image/jpeg", quality);
      } catch {
        resolve(null);
      }
    });
    if (blob) return blob;

    // Fallback για παλαιότερα Android WebView όπου canvas.toBlob επιστρέφει null
    try {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      return dataUrlToBlob(dataUrl);
    } catch {
      return null;
    }
  } finally {
    // Αποδέσμευση GPU/RAM buffer άμεσα σε οικονομικά κινητά
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function convertHeicBlobToJpeg(blob: Blob): Promise<Blob | null> {
  try {
    const { heicTo } = await import("heic-to");
    const converted = await heicTo({
      blob,
      type: "image/jpeg",
      quality: 0.82,
    });
    return converted;
  } catch {
    return null;
  }
}

async function compressDecodedToFile(
  decoded: DecodedSource,
  safeName: string
): Promise<File | null> {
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
    const blob = await renderToJpegBlob(decoded, attempt.maxDim, attempt.quality);
    if (!blob) continue;
    if (!bestBlob || blob.size < bestBlob.size) {
      bestBlob = blob;
    }
    if (blob.size <= MAX_TARGET_BYTES) {
      return new File([blob], `${safeName}.jpg`, { type: "image/jpeg" });
    }
  }

  return bestBlob
    ? new File([bestBlob], `${safeName}.jpg`, { type: "image/jpeg" })
    : null;
}

/**
 * Συμπιέζει και μικραίνει μια φωτογραφία στον περιηγητή (~150–200 KB),
 * με αυτόματη υποστήριξη HEIC (Samsung/iPhone), κενών MIME types (Android)
 * και χαμηλή κατανάλωση μνήμης για παλαιότερα/οικονομικά κινητά.
 */
export async function compressImageFile(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (file.size === 0) {
    throw new Error(EMPTY_IMAGE_ERROR);
  }

  const headerBytes = await readHeaderBytes(file);
  if (isKnownNonImageBytes(headerBytes)) {
    throw new Error(NON_IMAGE_FILE_ERROR);
  }

  const detectedFromBytes = detectImageFormatFromBytes(headerBytes);
  const inferredFromMeta = inferImageMimeFromMeta(file.name, file.type);

  // Αν το file.type δηλώνει ρητά βίντεο/ήχο/κείμενο και τα bytes δεν δείχνουν εικόνα
  const rawType = file.type.trim().toLowerCase();
  if (
    !detectedFromBytes &&
    rawType &&
    !rawType.startsWith("image/") &&
    rawType !== "application/octet-stream" &&
    rawType !== "binary/octet-stream"
  ) {
    throw new Error(NON_IMAGE_FILE_ERROR);
  }

  const resolvedMime =
    detectedFromBytes?.mime ?? inferredFromMeta ?? "image/jpeg";
  const safeName = file.name.replace(/\.[^.]+$/, "") || "plant";
  const isHeic = isLikelyHeicFile(file, headerBytes);

  // Αν το αρχικό file έχει κενό ή λάθος MIME, φτιάχνουμε Blob view με το σωστό MIME
  let workingBlob: Blob =
    file.type === resolvedMime
      ? file
      : file.slice(0, file.size, resolvedMime);

  let decoded: DecodedSource | null = null;
  let memoryCopied = false;

  try {
    // 1. Προσπάθεια εγγενούς αποκωδικοποίησης (JPG/PNG/WebP σε όλα, HEIC σε iOS Safari)
    decoded = await tryDecodeBlob(workingBlob);

    // 2. Fallback στη μνήμη για ιδιοτροπίες Android content:// URI
    if (!decoded && file.size <= MAX_MEMORY_FALLBACK_BYTES) {
      try {
        const buffer = await file.arrayBuffer();
        const memBytes = new Uint8Array(buffer.slice(0, 64));
        if (isKnownNonImageBytes(memBytes)) {
          throw new Error(NON_IMAGE_FILE_ERROR);
        }
        const memDetected = detectImageFormatFromBytes(memBytes);
        workingBlob = new Blob([buffer], {
          type: memDetected?.mime ?? resolvedMime,
        });
        memoryCopied = true;
        decoded = await tryDecodeBlob(workingBlob);
      } catch (err) {
        if (err instanceof Error && err.message === NON_IMAGE_FILE_ERROR) {
          throw err;
        }
      }
    }

    // 3. Αυτόματη μετατροπή HEIC/HEIF -> JPEG (Samsung High Efficiency / iPhone AirDrop)
    if (!decoded) {
      let shouldConvertHeic = isHeic;
      if (!shouldConvertHeic && !detectedFromBytes) {
        try {
          const { isHeic: checkHeic } = await import("heic-to");
          const tempFile = new File([workingBlob], file.name || "photo.heic", {
            type: workingBlob.type,
          });
          shouldConvertHeic = await checkHeic(tempFile);
        } catch {
          shouldConvertHeic = false;
        }
      }

      if (shouldConvertHeic) {
        const jpegBlob = await convertHeicBlobToJpeg(workingBlob);
        if (jpegBlob) {
          decoded = await tryDecodeBlob(jpegBlob);
        }
      }
    }

    if (decoded) {
      const compressed = await compressDecodedToFile(decoded, safeName);
      if (compressed) {
        return compressed;
      }
    }

    // 4. Τελικό safety-net: αν έχουμε ήδη έγκυρο JPG/PNG/WebP <= 4 MB και απέτυχε μόνο ο canvas
    const passthroughMime =
      detectedFromBytes?.mime ??
      (inferredFromMeta === "image/jpeg" ||
      inferredFromMeta === "image/png" ||
      inferredFromMeta === "image/webp"
        ? inferredFromMeta
        : null);

    if (
      passthroughMime &&
      (passthroughMime === "image/jpeg" ||
        passthroughMime === "image/png" ||
        passthroughMime === "image/webp") &&
      file.size <= MAX_PASSTHROUGH_BYTES
    ) {
      const ext =
        passthroughMime === "image/png"
          ? "png"
          : passthroughMime === "image/webp"
            ? "webp"
            : "jpg";
      const sourceForPassthrough = memoryCopied ? workingBlob : file;
      return new File([sourceForPassthrough], `${safeName}.${ext}`, {
        type: passthroughMime,
      });
    }

    throw new Error(UNSUPPORTED_IMAGE_ERROR);
  } finally {
    decoded?.cleanup();
  }
}
