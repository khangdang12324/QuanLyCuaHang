import { chromium } from '@playwright/test'
import fs from 'fs'
import path from 'path'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000'
const OUT_DIR = path.resolve('docs/screenshots')
fs.mkdirSync(OUT_DIR, { recursive: true })

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '390x844', width: 390, height: 844 },
]

const PAGES = [
  { slug: 'dashboard', path: '/' },
  { slug: 'pos', path: '/pos' },
  { slug: 'sales', path: '/sales' },
  { slug: 'products', path: '/products' },
  { slug: 'inventory', path: '/inventory' },
  { slug: 'serials', path: '/serials' },
  { slug: 'purchases', path: '/purchases' },
  { slug: 'repairs', path: '/repairs' },
  { slug: 'warranty', path: '/warranty' },
  { slug: 'pc-builder', path: '/pc-builder' },
  { slug: 'directory', path: '/directory' },
  { slug: 'b2b', path: '/b2b' },
  { slug: 'crm', path: '/crm' },
  { slug: 'finance', path: '/finance' },
  { slug: 'reports', path: '/reports' },
  { slug: 'admin', path: '/admin' },
  { slug: 'audit', path: '/audit' },
  { slug: 'settings', path: '/settings' },
]

async function findChromium() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (!fs.existsSync(base)) return undefined
  const dirs = fs.readdirSync(base).filter((d) => d.startsWith('chromium-')).sort().reverse()
  for (const d of dirs) {
    const exe = path.join(base, d, 'chrome-win64', 'chrome.exe')
    if (fs.existsSync(exe)) return exe
    const exe2 = path.join(base, d, 'chrome-win', 'chrome.exe')
    if (fs.existsSync(exe2)) return exe2
  }
  return undefined
}

async function main() {
  const executablePath = await findChromium()
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  const consoleErrors = []
  const pageErrors = []
  const overflows = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(`[${page.url()}] ${msg.text()}`)
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(`[${page.url()}] ${err.message}`)
  })

  // 1. Login page screenshot
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(OUT_DIR, 'login-1440x900.png'), fullPage: true })

  // 2. Authenticate as OWNER
  await page.fill('input[type="email"]', 'admin@demo.local')
  await page.fill('input[type="password"]', 'Demo@2026!')
  await page.click('button[type="submit"]')
  await page.waitForURL(`${BASE_URL}/`, { timeout: 15000 })
  await page.waitForTimeout(1800)

  // 3. Screenshot Dashboard across all 5 viewports & check overflow
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.waitForTimeout(450)
    const ov = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }))
    if (ov.scrollW > ov.innerW + 2) {
      overflows.push({ page: 'dashboard', viewport: vp.name, ...ov })
    }
    await page.screenshot({ path: path.join(OUT_DIR, `dashboard-${vp.name}.png`), fullPage: false })
  }

  // 4. Test Dark Mode screenshot on Dashboard
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.click('button[aria-label="Đổi chế độ sáng tối"]')
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT_DIR, 'dashboard-dark-1440x900.png'), fullPage: false })
  // Switch back to light mode
  await page.click('button[aria-label="Đổi chế độ sáng tối"]')
  await page.waitForTimeout(300)

  // 5. Visit every ERP page at 1440x900, verify no overflow & capture key screenshots
  for (const p of PAGES) {
    await page.goto(`${BASE_URL}${p.path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    const ov = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }))
    if (ov.scrollW > ov.innerW + 2) {
      overflows.push({ page: p.slug, viewport: '1440x900', ...ov })
    }
    await page.screenshot({ path: path.join(OUT_DIR, `${p.slug}-1440x900.png`), fullPage: false })
  }

  // 6. Test RBAC isolation with SALES account
  const salesCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const salesPage = await salesCtx.newPage()
  await salesPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' })
  await salesPage.fill('input[type="email"]', 'sales1@demo.local')
  await salesPage.fill('input[type="password"]', 'Demo@2026!')
  await salesPage.click('button[type="submit"]')
  await salesPage.waitForURL(`${BASE_URL}/`, { timeout: 15000 })
  await salesPage.waitForTimeout(1000)
  const navText = await salesPage.textContent('nav')
  const rbacOk =
    !navText?.includes('Phân quyền') &&
    !navText?.includes('Nhật ký hoạt động') &&
    !navText?.includes('Lợi nhuận')

  await salesCtx.close()
  await browser.close()

  const summary = {
    consoleErrors,
    pageErrors,
    overflows,
    rbacSalesRestrictedOk: rbacOk,
    screenshotCount: fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png')).length,
  }
  console.log(JSON.stringify(summary, null, 2))
  if (pageErrors.length > 0 || !rbacOk) {
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
