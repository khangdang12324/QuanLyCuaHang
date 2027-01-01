import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const BASE_URL = 'http://127.0.0.1:3005'
const OUT_DIR = path.resolve('artifacts/screenshots/ui-fixes')
fs.mkdirSync(OUT_DIR, { recursive: true })

function findChromeExecutable() {
  const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local')
  const msPlaywright = path.join(localAppData, 'ms-playwright')
  if (!fs.existsSync(msPlaywright)) return undefined
  const candidates = []
  for (const dir of fs.readdirSync(msPlaywright)) {
    if (!dir.startsWith('chromium-')) continue
    for (const sub of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
      const full = path.join(msPlaywright, dir, sub)
      if (fs.existsSync(full)) candidates.push(full)
    }
  }
  return candidates.sort().reverse()[0]
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 307 || res.status === 302) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 400))
  }
  return false
}

async function run() {
  const up = await waitForServer(`${BASE_URL}/login`)
  if (!up) throw new Error('Server không phản hồi tại ' + BASE_URL)

  const executablePath = findChromeExecutable()
  console.log('Using browser:', executablePath || 'playwright default')
  const browser = await chromium.launch({ executablePath, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  const consoleErrors = []
  const failedRequests = []
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/favicon.ico')) {
      failedRequests.push(`${r.status()} ${r.url()}`)
    }
  })

  // 1. Login page & check role labels
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' })
  const loginText = await page.textContent('body')
  const hasRoleLabels = loginText?.includes('Admin') && loginText?.includes('Quản lý') && loginText?.includes('Nhân viên')
  console.log('Login role labels present:', hasRoleLabels)
  await page.screenshot({ path: path.join(OUT_DIR, 'login.png') })

  await page.getByRole('button', { name: /Admin/i }).first().click()
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 })
  await page.waitForLoadState('networkidle')

  // 2. Dashboard screenshot & perf
  const dashStart = Date.now()
  const dashRes = await page.evaluate(async () => {
    const t0 = performance.now()
    const r = await fetch('/api/dashboard')
    await r.json()
    return { status: r.status, ms: Math.round(performance.now() - t0) }
  })
  console.log('API /api/dashboard:', dashRes, 'nav ms:', Date.now() - dashStart)
  await page.screenshot({ path: path.join(OUT_DIR, 'dashboard.png') })

  // 3. Navigate to /direct & measure performance
  const tDirect = Date.now()
  await page.goto(`${BASE_URL}/direct`, { waitUntil: 'networkidle' })
  const directLoadMs = Date.now() - tDirect

  const apiTimings = await page.evaluate(async () => {
    const measure = async (u) => {
      const t0 = performance.now()
      const r = await fetch(u)
      const j = await r.json()
      return { url: u, status: r.status, ms: Math.round(performance.now() - t0), total: j?.data?.total ?? 0 }
    }
    return [
      await measure('/api/direct?page=1&pageSize=25'),
      await measure('/api/direct?status=ORDERED&page=1&pageSize=25'),
      await measure('/api/direct?status=INVOICED&page=1&pageSize=25'),
      await measure('/api/direct?status=SYNC_ERROR&page=1&pageSize=25'),
      await measure('/api/direct?q=Brother&page=1&pageSize=25'),
    ]
  })
  console.log('DIRECT page load ms:', directLoadMs)
  console.log('DIRECT API timings:', JSON.stringify(apiTimings, null, 2))

  // Click first row to open Detail Drawer
  await page.locator('table.erp-table tbody tr').first().click()
  await page.waitForSelector('[role="dialog"]', { timeout: 5000 })
  await page.waitForTimeout(250)

  // Verify Drawer stacking mathematically using elementFromPoint & computed z-index
  const layerCheck = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]')
    const header = document.querySelector('header')
    const th = document.querySelector('table.erp-table thead th')
    const dr = dialog.getBoundingClientRect()
    // Sample a point inside the right drawer at the top (overlapping header height) and at table header Y
    const topEl = document.elementFromPoint(dr.left + dr.width / 2, 24)
    const midY = th ? Math.max(80, th.getBoundingClientRect().top + 10) : 320
    const midEl = document.elementFromPoint(dr.left + dr.width / 2, midY)
    return {
      dialogParentIsBody: dialog.parentElement?.parentElement === document.body,
      dialogZ: getComputedStyle(dialog).zIndex,
      headerZ: header ? getComputedStyle(header).zIndex : null,
      thZ: th ? getComputedStyle(th).zIndex : null,
      topHitInsideDrawer: dialog.contains(topEl),
      midHitInsideDrawer: dialog.contains(midEl),
      drawerRightClipped: dr.right > window.innerWidth + 1,
      pageHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    }
  })
  console.log('Layer/Stacking Check (1440x900):', JSON.stringify(layerCheck, null, 2))
  await page.screenshot({ path: path.join(OUT_DIR, 'direct-drawer-after.png') })

  // 4. Nested modal check from inside Drawer
  const actionBtn = page.locator('[role="dialog"] button', { hasText: /Đã đặt nhà cung cấp|Nhập hàng|Chuyển hóa đơn|Thanh toán|Từ chối/i }).first()
  if (await actionBtn.isVisible()) {
    await actionBtn.click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(OUT_DIR, 'direct-nested-modal.png') })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
  }

  // 5. Laptop viewport (1366x768)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(OUT_DIR, 'direct-drawer-laptop.png') })

  // 6. Dark mode check
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(OUT_DIR, 'direct-dark-mode.png') })
  await page.evaluate(() => document.documentElement.classList.remove('dark'))

  // 7. Mobile viewport (390x844)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  console.log('Mobile horizontal overflow:', mobileOverflow)
  await page.screenshot({ path: path.join(OUT_DIR, 'direct-drawer-mobile.png') })

  // 8. Close drawer & check /purchases
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.keyboard.press('Escape')
  await page.goto(`${BASE_URL}/purchases`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(OUT_DIR, 'purchases.png') })

  await browser.close()
  console.log('Console errors:', consoleErrors.length, consoleErrors)
  console.log('Failed requests:', failedRequests.length, failedRequests)
  if (!layerCheck.topHitInsideDrawer || !layerCheck.midHitInsideDrawer || layerCheck.drawerRightClipped) {
    process.exitCode = 1
  }
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
