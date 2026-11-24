// Runs the page checks in a headless Chromium-based browser through Playwright.
// The checks themselves live in check-page.js, which any browser can run; this runner
// adds what needs control from outside the page: blocked network, script errors,
// a 375 px viewport, and screenshots.
// Usage: node check.cjs page.html [--screenshots dir]
// It uses a browser already on the system when it finds one. To pick one, set
// CHECK_BROWSER to a channel (chrome, msedge) or to the path of a Chromium-based executable.
const { createRequire } = require('node:module');
const { existsSync, mkdirSync, readFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');

function loadPlaywright() {
  for (const from of [__filename, join(process.cwd(), 'noop.js')]) {
    try { return createRequire(from)('playwright'); } catch { /* try the next location */ }
  }
  return null;
}

const browserHint = 'No Chromium-based browser was found (Chrome, Edge, Brave, Vivaldi, or Chromium).\n' +
  '  Install one of them, or set CHECK_BROWSER to the path of one you have.\n' +
  '  Otherwise download the Chromium build Playwright expects (about 150 MB): npx playwright install chromium';

// Chromium-based browsers Playwright can drive, found by their usual install paths.
// Safari and the system Firefox are left out: Playwright only drives its own builds of those.
function installedBrowsers() {
  if (process.platform === 'darwin') {
    const apps = [['Brave Browser', 'Brave Browser'], ['Vivaldi', 'Vivaldi'], ['Chromium', 'Chromium'], ['Arc', 'Arc']];
    return ['/Applications', join(homedir(), 'Applications')].flatMap(dir =>
      apps.map(([name, binary]) => [name, join(dir, `${name}.app/Contents/MacOS/${binary}`)]));
  }
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    return roots.flatMap(root => [
      ['Brave Browser', join(root, 'BraveSoftware/Brave-Browser/Application/brave.exe')],
      ['Vivaldi', join(root, 'Vivaldi/Application/vivaldi.exe')],
      ['Chromium', join(root, 'Chromium/Application/chrome.exe')]
    ]);
  }
  return [['Brave Browser', '/usr/bin/brave-browser'], ['Brave Browser', '/usr/bin/brave'], ['Vivaldi', '/usr/bin/vivaldi'],
    ['Chromium', '/usr/bin/chromium'], ['Chromium', '/usr/bin/chromium-browser'], ['Chromium', '/snap/bin/chromium']];
}

// Tries, in order: CHECK_BROWSER or PLAYWRIGHT_CHANNEL, Chrome, Edge, other installed
// Chromium-based browsers, then Playwright's own Chromium. Returns the first that launches.
async function launchBrowser(chromium) {
  const chosen = process.env.CHECK_BROWSER || process.env.PLAYWRIGHT_CHANNEL;
  const attempts = chosen
    ? [[chosen, /[\\/]/.test(chosen) ? { executablePath: chosen } : { channel: chosen }]]
    : [
      ['Google Chrome', { channel: 'chrome' }],
      ['Microsoft Edge', { channel: 'msedge' }],
      ...installedBrowsers().filter(([, path]) => existsSync(path)).map(([name, path]) => [name, { executablePath: path }]),
      ["Playwright's Chromium", {}]
    ];
  const failures = [];
  for (const [name, options] of attempts) {
    try {
      return { browser: await chromium.launch({ ...options, timeout: 20000 }), name };
    } catch (error) {
      failures.push(`${name}: ${error.message.split('\n')[0]}`);
    }
  }
  return { failures };
}


async function main() {
  const args = process.argv.slice(2);
  const shotIndex = args.indexOf('--screenshots');
  const shots = shotIndex >= 0 ? resolve(args[shotIndex + 1] || 'screenshots') : null;
  const file = args.find((arg, i) => !arg.startsWith('--') && (shotIndex < 0 || i !== shotIndex + 1));
  if (!file) throw Object.assign(new Error('Usage: node check.cjs page.html [--screenshots dir]'), { code: 2 });
  const playwright = loadPlaywright();
  if (!playwright) {
    console.error('Playwright is not installed. Install the package:\n' +
      '  npm install --no-save --package-lock=false playwright\n' +
      'The check then uses Chrome, Edge, Brave, Vivaldi, or Chromium if one is installed, with no browser download.\n' +
      'Without Node or Playwright, run scripts/check-page.js in a browser you control instead.');
    process.exitCode = 2;
    return;
  }
  if (shots) mkdirSync(shots, { recursive: true });

  const { browser, name: browserName, failures } = await launchBrowser(playwright.chromium);
  if (!browser) {
    const chosen = process.env.CHECK_BROWSER || process.env.PLAYWRIGHT_CHANNEL;
    console.error(chosen ? `Could not launch ${failures[0]}` : browserHint);
    process.exitCode = 2;
    return;
  }
  console.log(`Browser: ${browserName}\n`);
  const lines = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [], remote = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
      remote.push(url);
      return route.abort();
    });
    await page.goto(pathToFileURL(resolve(file)).href);
    await page.waitForLoadState('load');
    await page.evaluate(() => { globalThis.htmlArtifactCheckManual = true; });
    await page.addScriptTag({ content: readFileSync(join(__dirname, 'check-page.js'), 'utf8') });

    // Full-page captures would paint fixed layers (edge blur, settings button) mid-page.
    const snap = async name => {
      const style = await page.addStyleTag({ content: '.rail-scrim, #settings, .rail { visibility:hidden !important; }' });
      await page.screenshot({ path: join(shots, name), fullPage: true });
      await style.evaluate(node => node.remove());
    };
    // Network is checked here, with requests blocked, instead of by the in-page check.
    const inPage = await page.evaluate(() => htmlArtifactCheck({ only: htmlArtifactCheck.checks.filter(c => c !== 'offline' && c !== 'narrow') }));
    lines.push(...inPage.lines);
    if (shots) {
      for (const style of ['paper', 'box']) {
        for (const appearance of ['light', 'dark']) {
          await page.evaluate(settings => htmlArtifactCheck.apply(settings), { style, appearance });
          await snap(`${style}-${appearance}.png`);
        }
      }
      await page.evaluate(() => htmlArtifactCheck.apply({ style: 'paper', appearance: 'system' }));
    }

    await page.setViewportSize({ width: 375, height: 812 });
    const narrow = await page.evaluate(() => htmlArtifactCheck({ only: ['narrow'] }));
    lines.push(...narrow.lines);
    if (shots) {
      await page.evaluate(() => htmlArtifactCheck.apply({ size: 'large' }));
      await snap('narrow.png');
    }

    const line = (ok, name, detail) => `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`;
    lines.push(line(!remote.length, 'Works offline', remote.length ? 'blocked: ' + [...new Set(remote)].slice(0, 3).join(', ') : ''));
    lines.push(line(!errors.length, 'No script errors', errors.slice(0, 3).join(' | ')));
  } finally {
    await browser.close();
  }

  for (const text of lines) console.log(text);
  const failed = lines.filter(text => text.startsWith('FAIL')).length;
  console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
  if (shots) console.log('Screenshots: ' + shots);
  if (failed) process.exitCode = 1;
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = error.code === 2 ? 2 : 1;
  });
}

module.exports = { launchBrowser, installedBrowsers };
