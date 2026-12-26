import test from 'node:test';
import assert from 'node:assert/strict';
import { detectImageFormat, isSafeImageUrl, resolveUploadedImage } from './media.ts';

test('detectImageFormat accepts valid JPEG, PNG, GIF, and WebP magic bytes', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  assert.deepEqual(detectImageFormat(jpeg), { ext: 'jpg', mime: 'image/jpeg' });

  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  assert.deepEqual(detectImageFormat(png), { ext: 'png', mime: 'image/png' });

  const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00', 'binary');
  assert.deepEqual(detectImageFormat(gif), { ext: 'gif', mime: 'image/gif' });

  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
  assert.deepEqual(detectImageFormat(webp), { ext: 'webp', mime: 'image/webp' });
});

test('detectImageFormat rejects SVG, HTML, and plain text payloads', () => {
  assert.equal(detectImageFormat(Buffer.from('<svg onload=alert(1)></svg>')), null);
  assert.equal(detectImageFormat(Buffer.from('hello world 12345')), null);
  assert.equal(detectImageFormat(Buffer.from([0x01, 0x02])), null);
});

test('isSafeImageUrl allows relative and http/https URLs and blocks unsafe schemes', () => {
  assert.equal(isSafeImageUrl(''), true);
  assert.equal(isSafeImageUrl('/api/uploads/test.jpg'), true);
  assert.equal(isSafeImageUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeImageUrl('https://example.com/room.jpg'), true);
  assert.equal(isSafeImageUrl('http://example.com/room.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml,<svg/>'), false);
  assert.equal(isSafeImageUrl('//evil.com/x.jpg'), false);
});

test('resolveUploadedImage blocks path traversal and non-UUID filenames', () => {
  assert.equal(resolveUploadedImage('../../etc/passwd'), null);
  assert.equal(resolveUploadedImage('foo.svg'), null);
  assert.equal(resolveUploadedImage('../hotelprime-db.json'), null);
});
