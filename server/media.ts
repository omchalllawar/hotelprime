import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export interface DetectedImageFormat {
  ext: 'jpg' | 'png' | 'webp' | 'gif';
  mime: string;
}

/**
 * Verifies real binary magic bytes so SVG, HTML, scripts, and disguised binaries are rejected.
 */
export function detectImageFormat(buf: Buffer): DetectedImageFormat | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // GIF: GIF87a / GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

/**
 * Validates user-supplied image URLs: allows empty string, app-relative paths, or http/https URLs.
 * Blocks javascript:, data:, vbscript:, and protocol-relative URLs.
 */
export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function saveUploadedImage(dataUrl: string): { url: string; filename: string; bytes: number } {
  const match = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Please upload a valid JPG, PNG, WebP, or GIF image.');
  }
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be 3 MB or smaller.');
  }
  const format = detectImageFormat(buffer);
  if (!format) {
    throw new Error('File content is not a supported JPG, PNG, WebP, or GIF image.');
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${format.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.writeFileSync(targetPath, buffer);
  return {
    url: `/api/uploads/${filename}`,
    filename,
    bytes: buffer.length,
  };
}

export function resolveUploadedImage(filename: string): { filePath: string; mime: string } | null {
  if (!SAFE_FILENAME_RE.test(filename)) return null;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  const ext = filename.split('.').pop() || '';
  const mime = EXT_TO_MIME[ext];
  if (!mime) return null;
  return { filePath: resolved, mime };
}
