// Smoke-test: khởi động BE (Source_BE:4000) + Storefront (Source_Storefront:5174),
// gọi các endpoint chính của cả module shop (Dungpt) lẫn catalog/storefront (AnhNN),
// kiểm tra Vite proxy, in báo cáo rồi tự tắt toàn bộ server đã khởi chạy.
// Cách chạy: node scripts/smoke.mjs   (hoặc: npm run smoke nếu thêm script)
import { spawn, spawnSync } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const IS_WIN = process.platform === 'win32'
const BE = 'http://localhost:4000'
const SHOP = 'http://localhost:5174'

function isPortOpen(port, host) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host })
    const done = (open) => {
      socket.removeAllListeners()
      socket.destroy()
      resolve(open)
    }
    socket.setTimeout(400)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

async function isListening(port) {
  return (await isPortOpen(port, '127.0.0.1')) || (await isPortOpen(port, '::1'))
}

async function waitForPort(port, timeoutMs) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await isListening(port)) return true
    await new Promise((r) => setTimeout(r, 300))
  }
  return false
}

function startService(tag, args, cwd, log) {
  const child = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
  const pipe = (stream) => {
    let buf = ''
    stream.on('data', (chunk) => {
      buf += chunk.toString()
      const lines = buf.split(/\r?\n/)
      buf = lines.pop() ?? ''
      for (const line of lines) if (line.trim()) log.push(`[${tag}] ${line}`)
    })
  }
  pipe(child.stdout)
  pipe(child.stderr)
  child.on('exit', (code) => log.push(`[${tag}] process exited, code=${code}`))
  return child
}

async function get(url, timeoutMs = 8000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    const text = await res.text()
    let body
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
    return { status: res.status, ok: res.ok, body }
  } catch (err) {
    return { status: 0, ok: false, body: String(err?.cause ?? err?.message ?? err) }
  }
}

function describe(r) {
  const b = r.body
  if (typeof b === 'string') return b.replace(/\s+/g, ' ').slice(0, 90)
  if (Array.isArray(b)) return `array[${b.length}]`
  const parts = Object.entries(b)
    .slice(0, 7)
    .map(([k, v]) => {
      if (Array.isArray(v)) return `${k}: array[${v.length}]`
      if (v && typeof v === 'object') return `${k}: object`
      return `${k}: ${JSON.stringify(v)?.slice(0, 24)}`
    })
  return `{ ${parts.join(', ')} }`
}

const results = []
async function check(name, url, expect = 200, extra) {
  const r = await get(url)
  const statusOk = r.status === expect
  const extraOk = extra ? extra(r) : true
  const pass = statusOk && extraOk
  results.push({ name, pass, r, note: extraOk ? '' : ' (nội dung không như mong đợi)' })
  return r
}

async function main() {
  const log = []
  const spawned = []

  const beAlready = await isListening(4000)
  const shopAlready = await isListening(5174)
  if (beAlready) console.log('BE đã chạy sẵn ở cổng 4000 -> dùng lại (không khởi chạy mới)')
  else spawned.push(startService('BE', ['src/server.js'], path.join(ROOT, 'Source_BE'), log))
  if (shopAlready) console.log('Storefront đã chạy sẵn ở cổng 5174 -> dùng lại (không khởi chạy mới)')
  else spawned.push(startService('VITE', ['node_modules/vite/bin/vite.js', '--port', '5174'], path.join(ROOT, 'Source_Storefront'), log))

  const beReady = await waitForPort(4000, 20000)
  const shopReady = await waitForPort(5174, 30000)
  if (!beReady || !shopReady) {
    console.log('\n--- Log của các server ---')
    for (const line of log.slice(-15)) console.log(line)
  }

  console.log('\n=== SMOKE TEST FreshMeat (BE:%s | Storefront:%s) ===', beReady ? 'UP' : 'DOWN', shopReady ? 'UP' : 'DOWN')

  if (beReady) {
    await check('1. GET /api/health (kết nối SQL Server)', `${BE}/api/health`)
    const shopProducts = await check('2. GET /api/shop/products (module shop của Dungpt)', `${BE}/api/shop/products`)
    await check('3. GET /api/shop/catalog (module shop của Dungpt)', `${BE}/api/shop/catalog`)
    const firstId =
      shopProducts.body?.products?.[0]?.id ?? shopProducts.body?.items?.[0]?.id ?? shopProducts.body?.[0]?.id
    if (firstId != null) {
      await check(`4. GET /api/shop/products/${firstId} (chi tiết sản phẩm)`, `${BE}/api/shop/products/${firstId}`)
    } else {
      results.push({ name: '4. GET /api/shop/products/:id', pass: false, r: shopProducts, note: ' (không tìm được id mẫu trong danh sách)' })
    }
    await check('5. GET /api/catalog/products (module catalog của AnhNN)', `${BE}/api/catalog/products`)
    await check('6. GET /api/storefront/home (module storefront của AnhNN)', `${BE}/api/storefront/home`)
  }

  if (shopReady) {
    await check('7. GET / (Storefront trả HTML)', `${SHOP}/`, 200, (r) =>
      typeof r.body === 'string' && r.body.includes('id="root"'),
    )
    await check('8. GET /api/shop/catalog qua Vite proxy (5174 -> 4000)', `${SHOP}/api/shop/catalog`)
    await check('9. GET /api/storefront/home qua Vite proxy (5174 -> 4000)', `${SHOP}/api/storefront/home`)
  }

  console.log('\nKết quả chi tiết:')
  let failed = 0
  for (const { name, pass, r, note } of results) {
    if (!pass) failed++
    const mark = pass ? '✓' : '✗'
    console.log(`  ${mark} ${name}${note}`)
    console.log(`      -> HTTP ${r.status} ${describe(r)}`)
  }

  console.log(
    '\nTổng: %d/%d check PASS%s',
    results.length - failed,
    results.length,
    failed === 0 ? ' — KHÔNG CÒ LỖI GÌ' : ` — ${failed} FAIL`,
  )

  // Dọn dẹp: chỉ tắt các server do script này khởi chạy
  for (const child of spawned) {
    if (!child.pid) continue
    if (IS_WIN) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
