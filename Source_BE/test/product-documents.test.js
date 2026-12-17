import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../src/config.js'
import { errorHandler } from '../src/middlewares/error.js'
import { createDocumentUpload } from '../src/modules/products/products.documents.js'
import products from '../src/modules/products/products.routes.js'

const route = '/api/products/documents'
const validFiles = [
  ['application/pdf', 'pdf', Buffer.from('%PDF-1.7')],
  ['image/png', 'png', Buffer.from('89504e470d0a1a0a', 'hex')],
  ['image/jpeg', 'jpg', Buffer.from('ffd8ff', 'hex')],
  ['image/webp', 'webp', Buffer.from('RIFF\x04\0\0\0WEBP')],
]
const [pdfType, , pdf] = validFiles[0]

async function start(t, mount) {
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  mount(app)
  app.use(errorHandler)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve())))
  return (body, contentType, headers = {}) => fetch(`http://127.0.0.1:${server.address().port}${route}?filename=..%2Fuser.pdf`, {
    method: 'POST', body, headers: { 'Content-Type': contentType, ...headers },
  })
}

const startUpload = (t, putObject) => start(t, (app) => app.post(route, ...createDocumentUpload({ putObject })))

test('product document route rejects missing auth and customer tokens', async (t) => {
  const send = await start(t, (app) => app.use('/api/products', products))
  const unauthenticated = await send(pdf, pdfType)
  assert.equal(unauthenticated.status, 401)
  await unauthenticated.json()

  const token = jwt.sign({ type: 'customer', sub: '1' }, config.jwt.secret)
  const customer = await send(pdf, pdfType, { Authorization: `Bearer ${token}` })
  assert.equal(customer.status, 403)
  await customer.json()
})

test('uploads supported signatures unchanged with generated keys and returns public URLs', async (t) => {
  const calls = []
  const send = await startUpload(t, async (...args) => calls.push(args))
  for (const [type, extension, body] of validFiles) {
    const response = await send(body, type, { 'Content-Disposition': 'attachment; filename="../user.pdf"' })
    assert.equal(response.status, 201)
    const [bucket, key, storedBytes, length, metadata] = calls.at(-1)
    assert.equal(bucket, config.minio.bucket)
    assert.match(key, new RegExp(`^products/documents/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\\.${extension}$`))
    assert.deepEqual(storedBytes, body)
    assert.equal(length, body.length)
    assert.equal(metadata['Content-Type'], type)
    assert.deepEqual(await response.json(), { url: `${config.minio.publicUrl}/${bucket}/${key}` })
  }
  assert.equal(calls.length, validFiles.length)
})

test('rejects unsupported, empty, mismatched, encoded and oversized bodies before storage', async (t) => {
  const size = 5 * 1024 * 1024
  const calls = []
  const send = await startUpload(t, async (...args) => calls.push(args))
  for (const [body, type, status, message, headers] of [
    [pdf, 'text/plain', 415, /PDF/],
    [Buffer.alloc(0), pdfType, 400, /trống/],
    [pdf, 'image/png', 400, /không khớp/],
    [Buffer.from('RIFF\x04\0\0\0WAVE'), 'image/webp', 400, /không khớp/],
    [pdf, pdfType, 415, /Content-Encoding/, { 'Content-Encoding': 'gzip' }],
    [Buffer.alloc(size + 1), pdfType, 413, /5 MiB/],
  ]) {
    const response = await send(body, type, headers)
    assert.equal(response.status, status)
    assert.match((await response.json()).message, message)
  }
  assert.equal(calls.length, 0)

  const atLimit = Buffer.alloc(size)
  pdf.copy(atLimit)
  const response = await send(atLimit, pdfType)
  assert.equal(response.status, 201)
  await response.json()
  assert.equal(calls.length, 1)
  assert.equal(calls[0][3], size)
})

test('returns a useful error without exposing MinIO error details', async (t) => {
  const send = await startUpload(t, async () => { throw new Error('private storage details') })
  const response = await send(pdf, pdfType)
  assert.equal(response.status, 502)
  const result = await response.json()
  assert.match(result.message, /Không lưu được tài liệu/)
  assert.doesNotMatch(result.message, /private storage details/)
})
