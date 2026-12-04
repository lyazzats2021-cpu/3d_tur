import assert from 'node:assert/strict';
import test from 'node:test';
import { detectFormat, loadMedia, MAX_BYTES } from '../src/media.js';

test('recognizes image signatures and rejects misleading or incomplete headers', () => {
  const bytes = (...values) => new Uint8Array(values);
  assert.equal(detectFormat(bytes(0xff, 0xd8, 0xff, 0xdb)), 'JPG');
  assert.equal(detectFormat(bytes(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10)), 'PNG');
  assert.equal(detectFormat(bytes(82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80)), 'WebP');
  assert.equal(detectFormat(bytes(82, 73, 70, 70)), null);
  assert.equal(detectFormat(bytes(71, 73, 70, 56, 57, 97)), null);
  assert.equal(detectFormat(bytes()), null);
});

test('rejects excessive byte size before reading the file', async () => {
  await assert.rejects(loadMedia({ size: MAX_BYTES + 1 }), /превышает 25 МБ/);
});

test('rejects unsupported content despite a JPG extension and MIME type', async () => {
  const file = new File(['not an image'], 'test.jpg', { type: 'image/jpeg' });
  await assert.rejects(loadMedia(file), /JPG, PNG или WebP/);
});
