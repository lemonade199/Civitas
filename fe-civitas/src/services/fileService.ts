// Real client-side file validation and image compression for CIVITAS evidence uploads.

export interface ProcessedUploadFile {
  name: string;
  sizeKb: number;
  type: string;
  previewUrl?: string;
}

export interface FileProcessingResult {
  accepted: ProcessedUploadFile[];
  errors: string[];
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_IMAGE_DIMENSION = 1200;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca file."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  mimeType: string,
): Promise<{ previewUrl: string; sizeKb: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        const ratio = Math.min(
          MAX_IMAGE_DIMENSION / width,
          MAX_IMAGE_DIMENSION / height,
        );
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          previewUrl: dataUrl,
          sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
        });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = mimeType === "image/png" ? "image/png" : "image/jpeg";
      const compressed = canvas.toDataURL(
        outputMime,
        outputMime === "image/jpeg" ? 0.78 : undefined,
      );
      const estimatedKb = Math.max(
        1,
        Math.round((compressed.length * 0.75) / 1024),
      );
      resolve({ previewUrl: compressed, sizeKb: estimatedKb });
    };
    img.onerror = () => {
      resolve({
        previewUrl: dataUrl,
        sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
      });
    };
    img.src = dataUrl;
  });
}

export async function processUploadFiles(
  fileList: FileList | File[],
  existingCount: number,
  maxFiles = 3,
): Promise<FileProcessingResult> {
  const files = Array.from(fileList);
  const accepted: ProcessedUploadFile[] = [];
  const errors: string[] = [];

  const remainingSlots = Math.max(0, maxFiles - existingCount);
  if (remainingSlots === 0) {
    return {
      accepted: [],
      errors: [`Maksimal ${maxFiles} file bukti dapat dilampirkan.`],
    };
  }

  if (files.length > remainingSlots) {
    errors.push(
      `Hanya ${remainingSlots} file pertama yang diproses (maksimal ${maxFiles} file).`,
    );
  }

  const candidates = files.slice(0, remainingSlots);

  for (const file of candidates) {
    const inferredMime =
      file.type ||
      (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");

    if (!ALLOWED_MIME_TYPES.has(inferredMime)) {
      errors.push(
        `"${file.name}" ditolak — hanya mendukung format JPG, PNG, WEBP, atau PDF.`,
      );
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push(
        `"${file.name}" melebihi batas ukuran 5 MB (${Math.round(file.size / 1024 / 1024)} MB).`,
      );
      continue;
    }

    try {
      if (inferredMime.startsWith("image/")) {
        const rawUrl = await readAsDataUrl(file);
        const compressed = await compressImageDataUrl(rawUrl, inferredMime);
        accepted.push({
          name: file.name,
          sizeKb: compressed.sizeKb,
          type: inferredMime,
          previewUrl: compressed.previewUrl,
        });
      } else {
        accepted.push({
          name: file.name,
          sizeKb: Math.max(1, Math.round(file.size / 1024)),
          type: inferredMime,
        });
      }
    } catch {
      errors.push(`Gagal memproses berkas "${file.name}".`);
    }
  }

  return { accepted, errors };
}
