import { afterEach, describe, expect, it } from "vitest";
import {
  compressImageFile,
  dataUrlToBlob,
  detectImageFormatFromBytes,
  inferImageMimeFromMeta,
  isKnownNonImageBytes,
  isLikelyHeicFile,
} from "@/lib/image-compress";
import {
  detectSupportedPlantImageMime,
  isSupportedPlantImageMime,
  parseRequestPlantInput,
} from "@/lib/plants-server";

function asciiBytes(text: string): number[] {
  return Array.from(text).map((ch) => ch.charCodeAt(0));
}

function makeFtypHeader(majorBrand: string, compatibleBrands: string[] = []): Uint8Array {
  const buf = [
    0x00, 0x00, 0x00, 0x18,
    ...asciiBytes("ftyp"),
    ...asciiBytes(majorBrand.padEnd(4, " ").slice(0, 4)),
    0x00, 0x00, 0x00, 0x00,
    ...compatibleBrands.flatMap((b) => asciiBytes(b.padEnd(4, " ").slice(0, 4))),
  ];
  return new Uint8Array(buf);
}

describe("photo compatibility helpers (all mobile brands & HEIC)", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it("detects JPEG, PNG, WebP, GIF, and BMP from magic bytes", () => {
    expect(detectImageFormatFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe1]))).toEqual({
      format: "jpeg",
      mime: "image/jpeg",
    });

    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
      )
    ).toEqual({
      format: "png",
      mime: "image/png",
    });

    expect(
      detectImageFormatFromBytes(
        new Uint8Array([
          ...asciiBytes("RIFF"),
          0x24, 0x00, 0x00, 0x00,
          ...asciiBytes("WEBP"),
        ])
      )
    ).toEqual({
      format: "webp",
      mime: "image/webp",
    });

    expect(detectImageFormatFromBytes(new Uint8Array(asciiBytes("GIF89a")))).toEqual({
      format: "gif",
      mime: "image/gif",
    });

    expect(detectImageFormatFromBytes(new Uint8Array([0x42, 0x4d, 0x00, 0x10]))).toEqual({
      format: "bmp",
      mime: "image/bmp",
    });
  });

  it("detects HEIC/HEIF (heic, heix, mif1, msf1) and AVIF from ftyp box", () => {
    for (const brand of ["heic", "heix", "mif1", "msf1"]) {
      expect(detectImageFormatFromBytes(makeFtypHeader(brand))).toEqual({
        format: "heic",
        mime: "image/heic",
      });
    }

    // Samsung / Apple often store major brand "mif1" + compatible "heic"
    expect(detectImageFormatFromBytes(makeFtypHeader("mif1", ["mif1", "heic"]))).toEqual({
      format: "heic",
      mime: "image/heic",
    });

    expect(detectImageFormatFromBytes(makeFtypHeader("avif", ["mif1", "avif"]))).toEqual({
      format: "avif",
      mime: "image/avif",
    });
  });

  it("rejects PDF and MP4/MOV video files in magic-byte checks", () => {
    const pdfBytes = new Uint8Array(asciiBytes("%PDF-1.7"));
    expect(detectImageFormatFromBytes(pdfBytes)).toBeNull();
    expect(isKnownNonImageBytes(pdfBytes)).toBe(true);

    const mp4Bytes = makeFtypHeader("mp42", ["mp42", "isom"]);
    expect(detectImageFormatFromBytes(mp4Bytes)).toBeNull();
    expect(isKnownNonImageBytes(mp4Bytes)).toBe(true);

    // Ensure HEIC is not flagged as non-image
    expect(isKnownNonImageBytes(makeFtypHeader("heic"))).toBe(false);
  });

  it("infers MIME from empty or generic Android gallery metadata", () => {
    expect(inferImageMimeFromMeta("20261218_1653.JPG", "")).toBe("image/jpeg");
    expect(inferImageMimeFromMeta("photo.jfif", "application/octet-stream")).toBe(
      "image/jpeg"
    );
    expect(inferImageMimeFromMeta("IMG_001.HEIC", "")).toBe("image/heic");
    expect(inferImageMimeFromMeta("IMG_002.heif", "application/octet-stream")).toBe(
      "image/heic"
    );
    expect(inferImageMimeFromMeta("image", "image/pjpeg")).toBe("image/jpeg");
    expect(inferImageMimeFromMeta("image", "image/jpg")).toBe("image/jpeg");
    expect(inferImageMimeFromMeta("shot.webp", "")).toBe("image/webp");
    expect(inferImageMimeFromMeta("notes.pdf", "")).toBeNull();
  });

  it("prioritizes magic bytes over misleading extensions in isLikelyHeicFile", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const heicBytes = makeFtypHeader("heic");

    // Misnamed JPEG with .heic extension is NOT HEIC
    expect(
      isLikelyHeicFile({ name: "photo.heic", type: "image/heic" }, jpegBytes)
    ).toBe(false);

    // HEIC with empty type and .jpg name IS HEIC
    expect(isLikelyHeicFile({ name: "photo.jpg", type: "" }, heicBytes)).toBe(true);

    // Metadata fallback when no header bytes are supplied
    expect(isLikelyHeicFile({ name: "IMG_102.HEIF", type: "" })).toBe(true);
  });

  it("detects supported server plant image MIME from magic bytes even with empty file.type", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webpBytes = new Uint8Array([
      ...asciiBytes("RIFF"),
      0x10, 0x00, 0x00, 0x00,
      ...asciiBytes("WEBP"),
    ]);
    const pdfBytes = new Uint8Array(asciiBytes("%PDF-1.4"));

    expect(detectSupportedPlantImageMime(jpegBytes, "")).toBe("image/jpeg");
    expect(detectSupportedPlantImageMime(pngBytes, "application/octet-stream")).toBe(
      "image/png"
    );
    expect(detectSupportedPlantImageMime(webpBytes, "")).toBe("image/webp");
    expect(detectSupportedPlantImageMime(pdfBytes, "image/jpeg")).toBeNull();
    expect(detectSupportedPlantImageMime(new Uint8Array(0), "image/pjpeg")).toBe(
      "image/jpeg"
    );
    expect(isSupportedPlantImageMime("image/pjpeg")).toBe(true);
  });

  it("throws clear Greek errors in compressImageFile for empty files and non-images", async () => {
    globalThis.window = {} as Window & typeof globalThis;

    const emptyFile = new File([], "empty.jpg", { type: "image/jpeg" });
    await expect(compressImageFile(emptyFile)).rejects.toThrow("κενή");

    const pdfBytes = new Uint8Array(asciiBytes("%PDF-1.7"));
    const pdfFile = new File([pdfBytes.buffer], "doc.pdf", {
      type: "application/pdf",
    });
    await expect(compressImageFile(pdfFile)).rejects.toThrow("όχι βίντεο");

    const mp4Bytes = makeFtypHeader("mp42", ["isom"]);
    const mp4File = new File([mp4Bytes.buffer as ArrayBuffer], "video.mp4", {
      type: "video/mp4",
    });
    await expect(compressImageFile(mp4File)).rejects.toThrow("όχι βίντεο");
  });

  it("converts valid JPEG data URLs via dataUrlToBlob and rejects invalid inputs", async () => {
    const valid = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
    const blob = dataUrlToBlob(valid);
    expect(blob).not.toBeNull();
    expect(blob?.type).toBe("image/jpeg");
    expect(blob?.size).toBeGreaterThan(0);

    const bytes = new Uint8Array(await blob!.arrayBuffer());
    expect(bytes[0]).toBe(0xff);
    expect(bytes[1]).toBe(0xd8);
    expect(bytes[2]).toBe(0xff);

    expect(dataUrlToBlob("not-a-data-url")).toBeNull();
    expect(dataUrlToBlob("data:image/jpeg;base64,!!!invalid!!!")).toBeNull();
  });

  it("validates magic bytes and normalizes MIME in parseRequestPlantInput", async () => {
    const makeRequest = (photo: File) => {
      const fd = new FormData();
      fd.append("name", "Μονστέρα");
      fd.append("pot_size", "md");
      fd.append("pot_material", "plastic");
      fd.append("location", "indoor");
      fd.append("has_drainage", "true");
      fd.append("photo", photo);
      return new Request("http://localhost/api/plants", {
        method: "POST",
        body: fd,
      });
    };

    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const emptyMimeParsed = await parseRequestPlantInput(
      makeRequest(new File([jpegBytes.buffer as ArrayBuffer], "plant", { type: "" }))
    );
    expect(emptyMimeParsed.ok).toBe(true);
    if (emptyMimeParsed.ok) {
      expect(emptyMimeParsed.data.photoFile?.type).toBe("image/jpeg");
    }

    const pjpegParsed = await parseRequestPlantInput(
      makeRequest(
        new File([jpegBytes.buffer as ArrayBuffer], "plant.jpg", {
          type: "image/pjpeg",
        })
      )
    );
    expect(pjpegParsed.ok).toBe(true);
    if (pjpegParsed.ok) {
      expect(pjpegParsed.data.photoFile?.type).toBe("image/jpeg");
    }

    const spoofedPdf = new Uint8Array(asciiBytes("%PDF-1.7 fake image"));
    const spoofedParsed = await parseRequestPlantInput(
      makeRequest(
        new File([spoofedPdf.buffer as ArrayBuffer], "fake.jpg", {
          type: "image/jpeg",
        })
      )
    );
    expect(spoofedParsed.ok).toBe(false);
    if (!spoofedParsed.ok) {
      expect(spoofedParsed.error).toContain("JPG, PNG ή WebP");
    }
  });
});
