import { inflateRawSync, inflateSync } from "node:zlib";

const DANGEROUS_PDF_TOKEN_REGEX =
  /\/(JavaScript|JS|OpenAction|Launch|AA|SubmitForm|ImportData|GoToR|RichMedia|EmbeddedFile|XFA|AcroForm|ObjStm|ASCIIHexDecode|ASCII85Decode|LZWDecode|RunLengthDecode|Crypt)\b/i;
const DANGEROUS_PDF_HEX_NAME_REGEX = /\/[A-Za-z0-9]*#[0-9a-f]{2}/i;
const DANGEROUS_PDF_MULTI_FILTER_REGEX = /\/Filter\s*\[/i;
const MAX_DECOMPRESSED_STREAM_BYTES = 2 * 1024 * 1024;

function hasDangerousPdfTokens(text: string): boolean {
  return (
    DANGEROUS_PDF_TOKEN_REGEX.test(text) ||
    DANGEROUS_PDF_HEX_NAME_REGEX.test(text) ||
    DANGEROUS_PDF_MULTI_FILTER_REGEX.test(text)
  );
}

/**
 * Inspects both raw PDF text and zlib-compressed FlateDecode streams
 * with a strict output size cap to prevent zip-bomb expansion.
 */
export function isPdfSafeFromCompressedStreams(bytes: Uint8Array): boolean {
  const latin1 = Buffer.from(bytes).toString("latin1");
  if (hasDangerousPdfTokens(latin1)) {
    return false;
  }

  let cursor = 0;
  while (cursor < bytes.length) {
    const streamIdx = latin1.indexOf("stream", cursor);
    if (streamIdx === -1) break;

    if (streamIdx > 0) {
      const prevChar = latin1[streamIdx - 1];
      if (!/[\s>]/.test(prevChar)) {
        cursor = streamIdx + 6;
        continue;
      }
    }

    const lineStart = Math.max(
      latin1.lastIndexOf("\n", streamIdx),
      latin1.lastIndexOf("\r", streamIdx),
    );
    const linePrefix = latin1.slice(lineStart + 1, streamIdx);
    if (linePrefix.includes("%")) {
      cursor = streamIdx + 6;
      continue;
    }

    let dataStart = streamIdx + 6;
    if (bytes[dataStart] === 0x0d && bytes[dataStart + 1] === 0x0a) {
      dataStart += 2;
    } else if (bytes[dataStart] === 0x0a || bytes[dataStart] === 0x0d) {
      dataStart += 1;
    } else {
      cursor = dataStart;
      continue;
    }

    const endIdx = latin1.indexOf("endstream", dataStart);
    if (endIdx === -1) break;

    let dataEnd = endIdx;
    while (
      dataEnd > dataStart &&
      (bytes[dataEnd - 1] === 0x0a || bytes[dataEnd - 1] === 0x0d)
    ) {
      dataEnd -= 1;
    }

    let decompressedMatched = false;
    if (dataEnd > dataStart) {
      const slice = bytes.subarray(dataStart, dataEnd);
      for (const inflateFn of [inflateSync, inflateRawSync]) {
        try {
          const out = inflateFn(slice, {
            maxOutputLength: MAX_DECOMPRESSED_STREAM_BYTES,
          });
          if (hasDangerousPdfTokens(out.toString("latin1"))) {
            return false;
          }
          decompressedMatched = true;
          break;
        } catch (err) {
          const msg = err instanceof Error ? err.message.toLowerCase() : "";
          if (
            msg.includes("buffer") ||
            msg.includes("output length") ||
            msg.includes("limit")
          ) {
            return false;
          }
        }
      }
    }

    cursor = decompressedMatched ? endIdx + 9 : streamIdx + 6;
  }

  return true;
}

function stripJpegMetadata(bytes: Uint8Array): Buffer | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }

  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  let sawEoi = false;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    while (offset + 1 < bytes.length && bytes[offset + 1] === 0xff) {
      offset += 1;
    }
    if (offset + 1 >= bytes.length) {
      return null;
    }

    const marker = bytes[offset + 1];
    // Standalone markers (TEM, RST0-RST7, SOI, EOI)
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      parts.push(bytes.subarray(offset, offset + 2));
      offset += 2;
      if (marker === 0xd9) {
        sawEoi = true;
        break;
      }
      continue;
    }

    // Start of Scan: copy SOS header + entropy-coded scan data, then continue for progressive scans / EOI
    if (marker === 0xda) {
      if (offset + 3 >= bytes.length) {
        return null;
      }
      const sosLength = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (sosLength < 2 || offset + 2 + sosLength > bytes.length) {
        return null;
      }
      const scanStart = offset + 2 + sosLength;
      let scanPos = scanStart;
      while (scanPos < bytes.length) {
        if (bytes[scanPos] !== 0xff) {
          scanPos += 1;
          continue;
        }
        if (scanPos + 1 >= bytes.length) {
          return null;
        }
        const nextByte = bytes[scanPos + 1];
        // Byte-stuffing (0xFF 0x00), fill bytes (0xFF 0xFF), or restart markers (RST0-RST7) stay inside scan
        if (
          nextByte === 0x00 ||
          nextByte === 0xff ||
          (nextByte >= 0xd0 && nextByte <= 0xd7)
        ) {
          scanPos += 2;
          continue;
        }
        break;
      }
      parts.push(bytes.subarray(offset, scanPos));
      offset = scanPos;
      continue;
    }

    if (offset + 3 >= bytes.length) {
      return null;
    }

    const segLength = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segLength < 2 || offset + 2 + segLength > bytes.length) {
      return null;
    }

    const totalLen = 2 + segLength;
    // Strip APP1..APP15 (EXIF/XMP/ICC/IPTC) and COM (0xFE) comments; keep APP0 (JFIF)
    const shouldStrip = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!shouldStrip) {
      parts.push(bytes.subarray(offset, offset + totalLen));
    }
    offset += totalLen;
  }

  if (!sawEoi) return null;
  return Buffer.concat(parts);
}

const STRIPPED_PNG_CHUNKS = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

function stripPngMetadata(bytes: Uint8Array): Buffer | null {
  if (bytes.length < 8) return null;
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  let sawIend = false;

  while (offset + 12 <= bytes.length) {
    const length =
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0;
    const totalLen = 12 + length;
    if (offset + totalLen > bytes.length) {
      return null;
    }

    const chunkType = Buffer.from(
      bytes.subarray(offset + 4, offset + 8),
    ).toString("ascii");
    if (!STRIPPED_PNG_CHUNKS.has(chunkType)) {
      parts.push(bytes.subarray(offset, offset + totalLen));
    }
    offset += totalLen;
    if (chunkType === "IEND") {
      sawIend = true;
      break;
    }
  }

  if (!sawIend) return null;
  return Buffer.concat(parts);
}

function stripWebpMetadata(bytes: Uint8Array): Buffer | null {
  if (bytes.length < 12) return null;
  const chunks: Buffer[] = [];
  let offset = 12;

  while (offset + 8 <= bytes.length) {
    const fourCc = Buffer.from(bytes.subarray(offset, offset + 4)).toString(
      "ascii",
    );
    const chunkSize =
      (bytes[offset + 4] |
        (bytes[offset + 5] << 8) |
        (bytes[offset + 6] << 16) |
        (bytes[offset + 7] << 24)) >>>
      0;
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalLen = 8 + paddedSize;

    if (offset + 8 + chunkSize > bytes.length) {
      return null;
    }

    const chunkEnd = Math.min(offset + totalLen, bytes.length);
    if (fourCc !== "EXIF" && fourCc !== "XMP ") {
      const chunkCopy = Buffer.from(bytes.subarray(offset, chunkEnd));
      if (fourCc === "VP8X" && chunkCopy.length >= 12) {
        // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) metadata flags
        chunkCopy[8] = chunkCopy[8] & ~0x0c;
      }
      chunks.push(chunkCopy);
    }

    offset += totalLen;
  }

  if (offset < bytes.length || chunks.length === 0) {
    return null;
  }

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.byteLength, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}

export function stripImageMetadata(
  bytes: Uint8Array,
  mime: "image/jpeg" | "image/png" | "image/webp" | "application/pdf",
): Buffer | null {
  switch (mime) {
    case "image/jpeg":
      return stripJpegMetadata(bytes);
    case "image/png":
      return stripPngMetadata(bytes);
    case "image/webp":
      return stripWebpMetadata(bytes);
    default:
      return Buffer.from(bytes);
  }
}

export async function readFormDataWithByteLimit(
  request: Request,
  maxBytes: number,
): Promise<
  | { ok: true; formData: FormData }
  | { ok: false; status: 400 | 413; error: string }
> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Ukuran total payload melebihi batas.",
      };
    }
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!request.body) {
    try {
      const formData = await request.formData();
      return { ok: true, formData };
    } catch {
      return {
        ok: false,
        status: 400,
        error: "Format payload upload tidak valid.",
      };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return {
            ok: false,
            status: 413,
            error: "Ukuran total payload melebihi batas.",
          };
        }
        chunks.push(value);
      }
    }
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Gagal membaca payload upload.",
    };
  }

  const combined = Buffer.concat(chunks, total);
  try {
    const formData = await new Response(combined, {
      headers: contentType ? { "content-type": contentType } : undefined,
    }).formData();
    return { ok: true, formData };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Format payload laporan tidak valid.",
    };
  }
}
