#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory}"

run_timed() {
  local label="$1"; shift
  printf '[timing] %s\n' "$label" >&2
  /usr/bin/time -p "$@"
}

run_timed "create capture directory" mkdir -p "$CAPTURE_DIR"
run_timed "browser desktop and mobile capture" node --input-type=module - "$CAPTURE_URL" "$CAPTURE_DIR" <<'NODE'
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';

async function main() {
const [url, output] = process.argv.slice(2);
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright');
const require = createRequire(join(runtime, 'package.json'));
let chromium;
try { ({ chromium } = require('playwright')); } catch (error) { console.error(`Browser runtime unavailable: ${error.message}`); process.exit(75); }
let config;
try { config = JSON.parse(await readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8')); }
catch (error) { console.error(`Browser configuration unavailable: ${error.message}`); process.exit(75); }
if (process.platform === 'linux') {
  try { process.env.DISPLAY ||= ':' + (await readFile(join(runtime, 'display'), 'utf8')).trim(); }
  catch (error) { console.error(`Browser display unavailable: ${error.message}`); process.exit(75); }
}
await mkdir(output, { recursive: true });
let browser;
const temporary = error => { console.error(`Temporary browser/navigation failure: ${error.message}`); process.exitCode = 75; };
try {
  try { browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }); }
  catch (error) { temporary(error); return; }
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    let page;
    try { page = await browser.newPage({ viewport: { width, height } }); }
    catch (error) { temporary(error); return; }
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => { if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) failures.push(`HTTP ${response.status()}: ${response.url()}`); });
    let response;
    try { response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); }
    catch (error) { await page.close().catch(()=>{}); temporary(error); return; }
    if (!response?.ok()) {
      await page.close().catch(()=>{});
      const status = response?.status();
      if (!response || [408,429,500,502,503,504].includes(status)) temporary(new Error(`Preview returned HTTP ${status ?? 'no response'}`));
      else { console.error(`Rendering defect: preview returned HTTP ${status}`); process.exitCode = 1; }
      return;
    }
    try {
      await page.locator('body').waitFor({ state:'visible', timeout:15000 });
      await page.waitForFunction(() => document.readyState === 'complete' && document.body && document.body.children.length > 0, { timeout:15000 });
      await page.waitForTimeout(1200);
      const rendered = await page.evaluate(() => !!document.querySelector('#game') && document.querySelector('#game').getBoundingClientRect().width > 0 && document.querySelector('#hud'));
      if (!rendered) throw new Error('Expected game canvas and HUD are not rendered');
      if (failures.length) throw new Error(`Page runtime errors: ${failures.join('; ')}`);
      await page.screenshot({ path: join(output, `final-${name}.png`), timeout:30000 });
    } catch (error) {
      console.error(`Rendering defect (${name}): ${error.message}`);
      process.exitCode = 1;
      await page.close().catch(()=>{});
      return;
    }
    await page.close();
    console.log(`Captured ${name}: ${join(output, `final-${name}.png`)}`);
  }
} finally {
  if (browser) await browser.close().catch(error => { console.error(`Browser close failed: ${error.message}`); process.exitCode ||= 75; });
}
}

await main().catch(error => {
  console.error(`Capture script failure: ${error.stack || error.message}`);
  process.exitCode = 1;
});
NODE
