import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const IS_WIN = process.platform === 'win32'

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
}

const SERVICES = [
  {
    id: 'be',
    tag: 'BE  ',
    name: 'Backend API (Source_BE)',
    dir: 'Source_BE',
    devScript: 'dev',
    port: 4000,
    url: 'http://localhost:4000/api/health',
    color: COLORS.cyan,
  },
  {
    id: 'fe',
    tag: 'FE  ',
    name: 'Admin / POS / Shipper (Source_FE)',
    dir: 'Source_FE',
    devScript: 'dev:only',
    port: 5173,
    url: 'http://localhost:5173/',
    color: COLORS.green,
  },
  {
    id: 'shop',
    tag: 'SHOP',
    name: 'Storefront (Source_Storefront)',
    dir: 'Source_Storefront',
    devScript: 'dev:only',
    port: 5174,
    url: 'http://localhost:5174/',
    color: COLORS.yellow,
  },
]

const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s]))

function resolveTargets(args) {
  if (args.has('--fe')) return [SERVICE_BY_ID.be, SERVICE_BY_ID.fe]
  if (args.has('--storefront') || args.has('--shop')) return [SERVICE_BY_ID.be, SERVICE_BY_ID.shop]
  if (args.has('--be')) return [SERVICE_BY_ID.be]
  if (args.has('--web-only')) return [SERVICE_BY_ID.fe, SERVICE_BY_ID.shop]
  return SERVICES
}

function checkProjectDeps(service) {
  const projectDir = path.join(ROOT, service.dir)
  const pkgPath = path.join(projectDir, 'package.json')
  const nodeModulesDir = path.join(projectDir, 'node_modules')

  if (!existsSync(pkgPath)) {
    return { ok: false, missing: ['(không tìm thấy package.json)'], total: 0 }
  }

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  const declared = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  }
  const names = Object.keys(declared)

  if (!existsSync(nodeModulesDir)) {
    return { ok: false, missing: names, total: names.length, noNodeModules: true }
  }

  const missing = names.filter((name) => {
    const depPath = path.join(nodeModulesDir, ...name.split('/'))
    return !existsSync(depPath)
  })

  return { ok: missing.length === 0, missing, total: names.length }
}

function runCheck(targets) {
  console.log(`${COLORS.bold}Kiểm tra thư viện trong project FreshMeat:${COLORS.reset}`)
  let allOk = true
  for (const svc of targets) {
    const res = checkProjectDeps(svc)
    if (res.ok) {
      console.log(`  ${COLORS.green}✓${COLORS.reset} ${svc.dir}: đã cài đủ ${res.total}/${res.total} gói`)
    } else {
      allOk = false
      console.log(`  ${COLORS.red}✗${COLORS.reset} ${svc.dir}: thiếu ${res.missing.length}/${res.total} gói (${res.missing.join(', ')})`)
    }
  }
  if (!allOk) {
    console.log(`\n${COLORS.yellow}Chạy lệnh sau tại thư mục gốc để cài bổ sung:${COLORS.reset} npm run install:all`)
  }
  return allOk
}

function runInstallAll() {
  for (const svc of SERVICES) {
    console.log(`\n${COLORS.bold}>>> Cài thư viện cho ${svc.dir}...${COLORS.reset}`)
    const res = IS_WIN
      ? spawnSync('cmd.exe', ['/d', '/s', '/c', 'npm install'], {
          cwd: path.join(ROOT, svc.dir),
          stdio: 'inherit',
        })
      : spawnSync('npm', ['install'], {
          cwd: path.join(ROOT, svc.dir),
          stdio: 'inherit',
        })
    if (res.status !== 0) {
      process.exit(res.status ?? 1)
    }
  }
  console.log(`\n${COLORS.green}${COLORS.bold}Đã cài xong thư viện cho toàn bộ project!${COLORS.reset}`)
}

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

async function isServiceListening(port) {
  return (await isPortOpen(port, '127.0.0.1')) || (await isPortOpen(port, '::1'))
}

async function waitForPorts(services, timeoutMs = 20000) {
  const start = Date.now()
  const ready = new Set()
  while (Date.now() - start < timeoutMs) {
    for (const svc of services) {
      if (!ready.has(svc.id) && (await isServiceListening(svc.port))) {
        ready.add(svc.id)
      }
    }
    if (ready.size === services.length) return ready
    await new Promise((r) => setTimeout(r, 350))
  }
  return ready
}

function printBanner(targets, readySet, skippedSet) {
  const line = '='.repeat(68)
  console.log(`\n${COLORS.bold}${COLORS.green}${line}${COLORS.reset}`)
  console.log(`${COLORS.bold}  FreshMeat — Địa chỉ truy cập:${COLORS.reset}`)
  for (const svc of targets) {
    const status = readySet.has(svc.id)
      ? skippedSet.has(svc.id)
        ? `${COLORS.dim}(đã chạy sẵn)${COLORS.reset}`
        : `${COLORS.green}(đang chạy)${COLORS.reset}`
      : `${COLORS.yellow}(đang khởi động...)${COLORS.reset}`
    console.log(`  • ${svc.color}${svc.name.padEnd(35)}${COLORS.reset} ${COLORS.bold}${svc.url}${COLORS.reset} ${status}`)
  }
  console.log(`${COLORS.bold}${COLORS.green}${line}${COLORS.reset}`)
  if (skippedSet.size < targets.length) {
    console.log(`${COLORS.dim}  Nhấn Ctrl+C để dừng toàn bộ các server do lệnh này khởi chạy.${COLORS.reset}\n`)
  }
}

function prefixStream(stream, svc, isErr = false) {
  let buffer = ''
  const prefix = `${svc.color}[${svc.tag}]${COLORS.reset} `
  const out = isErr ? process.stderr : process.stdout
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.trim().length > 0) {
        out.write(`${prefix}${line}\n`)
      }
    }
  })
  stream.on('end', () => {
    if (buffer.trim().length > 0) {
      out.write(`${prefix}${buffer}\n`)
    }
  })
}

async function main() {
  const args = new Set(process.argv.slice(2))

  if (args.has('--install')) {
    runInstallAll()
    return
  }

  if (args.has('--check')) {
    const ok = runCheck(SERVICES)
    process.exit(ok ? 0 : 1)
  }

  const targets = resolveTargets(args)
  const depsOk = runCheck(targets)
  if (!depsOk) {
    process.exit(1)
  }

  const children = []
  const skipped = new Set()

  for (const svc of targets) {
    if (await isServiceListening(svc.port)) {
      skipped.add(svc.id)
      console.log(`${svc.color}[${svc.tag}]${COLORS.reset} Cổng ${svc.port} đã có server đang chạy -> dùng lại ${svc.url}`)
      continue
    }

    const child = IS_WIN
      ? spawn('cmd.exe', ['/d', '/s', '/c', `npm run ${svc.devScript}`], {
          cwd: path.join(ROOT, svc.dir),
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, FORCE_COLOR: '1' },
        })
      : spawn('npm', ['run', svc.devScript], {
          cwd: path.join(ROOT, svc.dir),
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, FORCE_COLOR: '1' },
        })

    prefixStream(child.stdout, svc, false)
    prefixStream(child.stderr, svc, true)

    child.on('exit', (code) => {
      if (!shuttingDown && code !== 0 && code !== null) {
        console.error(`${COLORS.red}[${svc.tag}] Đã dừng với mã lỗi ${code}${COLORS.reset}`)
      }
    })

    children.push({ svc, child })
  }

  let shuttingDown = false
  const shutdown = () => {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`\n${COLORS.yellow}Đang dừng các server đã khởi chạy...${COLORS.reset}`)
    for (const { child } of children) {
      if (!child.pid) continue
      if (IS_WIN) {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        try {
          child.kill('SIGTERM')
        } catch {
          // ignore
        }
      }
    }
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  const ready = await waitForPorts(targets)
  printBanner(targets, ready, skipped)

  if (children.length === 0) {
    console.log(`${COLORS.dim}Tất cả các server cần thiết đã chạy sẵn nên không cần khởi chạy thêm.${COLORS.reset}`)
    process.exit(0)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
