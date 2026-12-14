import assert from 'node:assert/strict'

const API_BASE = 'http://localhost:4000/api'
const APP_BASE = 'http://localhost:5173'
const CDP_BASE = process.env.CDP_BASE ?? 'http://127.0.0.1:9223'
const PASSWORD = 'FreshMeat@123'
const VIEWPORT_WIDTH = Number(process.env.VIEWPORT_WIDTH ?? 1440)
const VIEWPORT_HEIGHT = Number(process.env.VIEWPORT_HEIGHT ?? 900)

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

class Cdp {
  constructor(url) {
    this.nextId = 1
    this.pending = new Map()
    this.listeners = new Set()
    this.ws = new WebSocket(url)
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true })
      this.ws.addEventListener('error', reject, { once: true })
    })
    this.ws.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data)
      if (message.id) {
        const request = this.pending.get(message.id)
        if (!request) return
        this.pending.delete(message.id)
        if (message.error) request.reject(new Error(message.error.message))
        else request.resolve(message.result)
        return
      }
      for (const listener of this.listeners) listener(message)
    })
  }

  send(method, params = {}) {
    const id = this.nextId++
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }))
  }

  close() {
    this.ws.close()
  }
}

async function login(loginName) {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: loginName, password: PASSWORD, remember: true }),
  })
  assert.equal(response.status, 200, `Đăng nhập thất bại: ${loginName}`)
  return response.json()
}

const scenarios = [
  {
    role: 'admin',
    login: 'admin@freshmeat.vn',
    routes: [
      ['/app/categories', 'Cây danh mục sản phẩm'],
      ['/app/storage-types', 'Kiểu bảo quản'],
      ['/app/products', 'Không có quyền truy cập'],
      ['/app/price-lists', 'Không có quyền truy cập'],
    ],
  },
  {
    role: 'owner',
    login: 'phuc@freshmeat.vn',
    routes: [
      ['/app/products', 'Sản phẩm'],
      ['/app/products/new', 'Thêm sản phẩm'],
      ['/app/price-lists', 'Bảng giá'],
      ['/app/categories', 'Cây danh mục sản phẩm'],
      ['/app/storage-types', 'Kiểu bảo quản'],
    ],
  },
  {
    role: 'staff',
    login: 'hoa@freshmeat.vn',
    routes: [
      ['/app/products', 'Sản phẩm'],
      ['/app/price-lists', 'Không có quyền truy cập'],
      ['/app/categories', 'Không có quyền truy cập'],
      ['/app/storage-types', 'Không có quyền truy cập'],
    ],
  },
]

const targets = await fetch(`${CDP_BASE}/json/list`).then((response) => response.json())
const target = targets.find((item) => item.type === 'page')
assert.ok(target?.webSocketDebuggerUrl, 'Không tìm thấy Chrome page target')

const cdp = new Cdp(target.webSocketDebuggerUrl)
await cdp.open()
await Promise.all([
  cdp.send('Page.enable'),
  cdp.send('Runtime.enable'),
  cdp.send('Network.enable'),
])
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: VIEWPORT_WIDTH,
  height: VIEWPORT_HEIGHT,
  deviceScaleFactor: 1,
  mobile: VIEWPORT_WIDTH < 768,
})

const problems = []
const requests = new Map()
let context = 'khởi tạo'
cdp.listeners.add((message) => {
  if (message.method === 'Runtime.exceptionThrown')
    problems.push({ context, type: 'exception', detail: message.params.exceptionDetails?.text })
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error')
    problems.push({ context, type: 'console', detail: message.params.args?.map((arg) => arg.value ?? arg.description).join(' ') })
  if (message.method === 'Network.requestWillBeSent')
    requests.set(message.params.requestId, { url: message.params.request.url, type: message.params.type })
  if (message.method === 'Network.loadingFailed' && !message.params.canceled) {
    const request = requests.get(message.params.requestId)
    if (request?.type !== 'Image')
      problems.push({
        context,
        type: 'network',
        detail: `${message.params.errorText} ${request?.type ?? ''} ${request?.url ?? ''}`.trim(),
      })
  }
  if (message.method === 'Network.responseReceived' && message.params.response.status >= 400)
    problems.push({ context, type: 'http', detail: `${message.params.response.status} ${message.params.response.url}` })
})

try {
  await cdp.send('Page.navigate', { url: APP_BASE })
  await wait(800)

  const results = []
  for (const scenario of scenarios) {
    const { token, user } = await login(scenario.login)
    context = `${scenario.role}:session`
    await cdp.send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('fm.token', ${JSON.stringify(token)});
        localStorage.setItem('fm.profile', ${JSON.stringify(JSON.stringify(user))});
        sessionStorage.clear();
      `,
    })

    for (const [route, expected] of scenario.routes) {
      context = `${scenario.role}:${route}`
      const start = problems.length
      await cdp.send('Page.navigate', { url: `${APP_BASE}${route}` })
      await wait(1200)
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: `({
          href: location.href,
          text: document.body?.innerText ?? '',
          rootChildren: document.querySelector('#root')?.children.length ?? 0,
          brokenImages: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).length
        })`,
        returnByValue: true,
      })
      const page = result.value
      assert.ok(page.rootChildren > 0, `${context}: root rỗng`)
      assert.ok(
        page.text.includes(expected),
        `${context}: thiếu nội dung “${expected}”; href=${page.href}; text=${page.text.slice(0, 500)}`,
      )
      assert.ok(!page.text.includes('Không kết nối được máy chủ'), `${context}: lỗi kết nối API`)
      assert.ok(!page.text.includes('Đã xảy ra lỗi'), `${context}: error boundary`)
      assert.equal(page.brokenImages, 0, `${context}: còn ảnh lỗi không có fallback`)
      results.push({
        role: scenario.role,
        route,
        expected,
        href: page.href,
        problems: problems.slice(start),
      })
    }
  }

  console.log(JSON.stringify({ viewport: [VIEWPORT_WIDTH, VIEWPORT_HEIGHT], results, problems }, null, 2))
  assert.deepEqual(problems, [])
} finally {
  cdp.close()
}
