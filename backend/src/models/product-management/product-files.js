import { Buffer } from 'node:buffer';

import { fieldError } from './field-rules.js';

const MIB = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const GROUPS = new Map([
  ['image', { label: 'Ảnh đại diện', maxMb: 5, types: IMAGE_TYPES, errorCode: 'INVALID_IMAGE' }],
  ['vetCertificate', { label: 'Giấy kiểm dịch thú y', maxMb: 10, types: DOCUMENT_TYPES, errorCode: 'INVALID_DOCUMENT', documentType: 'kiểm dịch thú y' }],
  ['foodSafetyCertificate', { label: 'Giấy chứng nhận an toàn thực phẩm', maxMb: 10, types: DOCUMENT_TYPES, errorCode: 'INVALID_DOCUMENT', documentType: 'an toàn thực phẩm' }],
]);
const PNG_HEADER = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const PNG_END = Buffer.from('0000000049454e44ae426082', 'hex');
const WEBP_CHUNKS = ['VP8 ', 'VP8L', 'VP8X'];

// Xác minh dấu hiệu định dạng trong nội dung, không dựa vào đuôi tệp hay MIME do client khai.
// Đây là kiểm tra định dạng cơ bản, không phải giải mã ảnh hay quét mã độc.
function detectMimeType(bytes) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (data.length >= 5 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff &&
      data.at(-2) === 0xff && data.at(-1) === 0xd9) return 'image/jpeg';
  if (data.length >= 45 && data.subarray(0, PNG_HEADER.length).equals(PNG_HEADER) &&
      data.subarray(-PNG_END.length).equals(PNG_END)) return 'image/png';
  if (data.length >= 20 && data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP' &&
      data.readUInt32LE(4) === data.length - 8 && WEBP_CHUNKS.includes(data.toString('latin1', 12, 16))) {
    const chunkSize = data.readUInt32LE(16);
    if (chunkSize > 0 && 20 + chunkSize + (chunkSize % 2) <= data.length) return 'image/webp';
  }
  if (/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]$/.test(data.toString('latin1', 0, 9)) &&
      /%%EOF[\t\n\r\f ]*$/.test(data.subarray(-1024).toString('latin1'))) return 'application/pdf';
  return null;
}

// `files` maps multipart group names to a file or an explicit invalid value. Missing groups on
// update mean keep the old file; present empty/null/duplicate groups must not mean deletion.
export function validateProductFiles(files = {}, { creating = false } = {}) {
  const errors = [];
  const value = {};
  if (files === null || typeof files !== 'object' || Array.isArray(files)) {
    return { value: null, errors: [fieldError('files', 'Tệp đính kèm không hợp lệ')] };
  }
  for (const field of Object.keys(files)) {
    if (!GROUPS.has(field)) errors.push(fieldError(field, 'Nhóm tệp không được hỗ trợ'));
  }
  for (const [field, { label, maxMb, types, errorCode, documentType }] of GROUPS) {
    if (!Object.hasOwn(files, field)) {
      if (creating) errors.push(fieldError(field, `Bắt buộc tải lên ${label.toLowerCase()}`));
      continue;
    }

    const file = files[field];
    const { fileName, mimeType, bytes } = file ?? {};
    const invalid = (message) => errors.push(fieldError(field, message, errorCode));
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
      invalid(`${label} phải có đúng một tệp không rỗng`);
      continue;
    }
    if (bytes.byteLength > maxMb * MIB) {
      invalid(`${label} không được vượt quá ${maxMb} MB`);
      continue;
    }
    if (typeof fileName !== 'string' || !fileName.trim() || fileName.length > 255 || /[\\/\p{Cc}]/u.test(fileName)) {
      invalid(`Tên tệp ${label.toLowerCase()} không hợp lệ`);
      continue;
    }

    const detected = detectMimeType(bytes);
    if (!types.includes(detected) || (mimeType && mimeType !== 'application/octet-stream' && mimeType !== detected)) {
      invalid(`Định dạng tệp ${label.toLowerCase()} không hợp lệ`);
      continue;
    }
    value[field] = { fileName, mimeType: detected, sizeBytes: bytes.byteLength, bytes, documentType };
  }
  return { value: errors.length ? null : value, errors };
}
