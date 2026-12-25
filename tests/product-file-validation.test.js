import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';

import { validateProductFiles } from '../backend/src/models/product-management/product-files.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');
const WEBP = Buffer.from('5249464610000000574542505650384c040000002f000000', 'hex');
const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const file = (bytes, fileName = 'upload', mimeType) => ({ bytes, fileName, mimeType });

const complete = {
  image: file(PNG, 'photo.png', 'image/png'),
  vetCertificate: file(PDF, 'kiem-dich.pdf', 'application/pdf'),
  foodSafetyCertificate: file(JPEG, 'attp.jpg', 'image/jpeg'),
};

test('uploads use the detected format and require three groups on creation', () => {
  const created = validateProductFiles(complete, { creating: true });
  assert.deepEqual(created.errors, []);
  assert.equal(created.value.image.mimeType, 'image/png');
  assert.equal(created.value.image.bytes, PNG);
  assert.equal(created.value.vetCertificate.documentType, 'kiểm dịch thú y');
  assert.equal(created.value.foodSafetyCertificate.documentType, 'an toàn thực phẩm');
  assert.equal(created.value.foodSafetyCertificate.sizeBytes, JPEG.length);

  assert.equal(validateProductFiles({ image: file(WEBP, 'photo.webp', 'application/octet-stream') }).value.image.mimeType, 'image/webp');
  assert.equal(validateProductFiles({ foodSafetyCertificate: file(PNG) }).value.foodSafetyCertificate.mimeType, 'image/png');
  assert.deepEqual(validateProductFiles(), { value: {}, errors: [] });
  assert.deepEqual(
    validateProductFiles({}, { creating: true }).errors.map(({ field, code }) => [field, code]),
    Object.keys(complete).map((field) => [field, 'INVALID_INPUT']),
  );
});

test('uploads reject invalid content even with an allowed filename or client MIME', () => {
  const oversizedWebpChunk = Buffer.from(WEBP);
  oversizedWebpChunk.writeUInt32LE(100, 16);
  const cases = [
    ['image', file(Buffer.from('not a PNG'), 'fake.png', 'image/png'), 'INVALID_IMAGE'],
    ['image', file(PNG.subarray(0, 30)), 'INVALID_IMAGE'],
    ['image', file(WEBP.subarray(0, -1)), 'INVALID_IMAGE'],
    ['image', file(oversizedWebpChunk), 'INVALID_IMAGE'],
    ['image', file(PDF), 'INVALID_IMAGE'],
    ['image', file(PNG, 'photo.jpg', 'image/jpeg'), 'INVALID_IMAGE'],
    ['vetCertificate', file(WEBP), 'INVALID_DOCUMENT'],
    ['foodSafetyCertificate', file(Buffer.from('%PDF-1.7\nno end marker'), 'truncated.pdf'), 'INVALID_DOCUMENT'],
  ];
  for (const [field, upload, code] of cases) {
    const result = validateProductFiles({ [field]: upload });
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ field: actual, code: actualCode }) => [actual, actualCode]), [[field, code]]);
  }
});

test('updates reject empty, duplicate, extra and oversized uploads without dropping fields', () => {
  const invalid = validateProductFiles({
    image: null,
    vetCertificate: [complete.vetCertificate, complete.vetCertificate],
    foodSafetyCertificate: file(new Uint8Array()),
    unexpected: complete.image,
  });
  assert.equal(invalid.value, null);
  assert.deepEqual(invalid.errors.map(({ field, code }) => [field, code]), [
    ['unexpected', 'INVALID_INPUT'], ['image', 'INVALID_IMAGE'],
    ['vetCertificate', 'INVALID_DOCUMENT'], ['foodSafetyCertificate', 'INVALID_DOCUMENT'],
  ]);
  assert.equal(validateProductFiles({ image: '' }).errors[0].code, 'INVALID_IMAGE');
  assert.equal(validateProductFiles({ image: file(PNG, '../photo.png') }).errors[0].code, 'INVALID_IMAGE');
  assert.equal(validateProductFiles(null).errors[0].field, 'files');
  const oversized = validateProductFiles({
    image: file(new Uint8Array(5 * 1024 * 1024 + 1)),
    foodSafetyCertificate: file(new Uint8Array(10 * 1024 * 1024 + 1)),
  });
  assert.deepEqual(oversized.errors.map(({ message }) => message.includes('MB')), [true, true]);
});
