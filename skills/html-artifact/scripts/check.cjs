// Checks a generated page in a headless Chromium-based browser: offline load, contents list,
// themes and contrast, glossary, narrow layout, and the built-in search.
// Usage: node check.cjs page.html [--screenshots dir]
// It uses a browser already on the system when it finds one. To pick one, set
// CHECK_BROWSER to a channel (chrome, msedge) or to the path of a Chromium-based executable.
const { createRequire } = require('node:module');
const { existsSync, mkdirSync } = require('node:fs');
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

function contrast(a, b) {
  const luminance = rgb => {
    const [r, g, bl] = rgb.map(c => c / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * bl;
  };
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + .05) / (low + .05);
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
      'The check then uses Chrome, Edge, Brave, Vivaldi, or Chromium if one is installed, with no browser download.');
    process.exitCode = 2;
    return;
  }
  if (shots) mkdirSync(shots, { recursive: true });

  const results = [];
  const report = (ok, name, detail = '') => results.push({ ok, name, detail });
  const { browser, name: browserName, failures } = await launchBrowser(playwright.chromium);
  if (!browser) {
    const chosen = process.env.CHECK_BROWSER || process.env.PLAYWRIGHT_CHANNEL;
    console.error(chosen ? `Could not launch ${failures[0]}` : browserHint);
    process.exitCode = 2;
    return;
  }
  console.log(`Browser: ${browserName}\n`);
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
    // Full-page captures would paint fixed layers (edge blur, settings button) mid-page.
    const snap = async name => {
      const style = await page.addStyleTag({ content: '.rail-scrim, #settings, .rail { visibility:hidden !important; }' });
      await page.screenshot({ path: join(shots, name), fullPage: true });
      await style.evaluate(node => node.remove());
    };

    const basics = await page.evaluate(() => ({
      title: document.title.trim(),
      h1: document.querySelector('h1')?.textContent.trim() || '',
      placeholders: (document.documentElement.outerHTML.match(/\{\{[\w.]+\}\}/g) || []).slice(0, 5),
      headings: [...document.querySelectorAll('main :is(h2,h3,h4,h5,h6)')]
        .filter(h => h.textContent.trim() && !h.closest('.card,[data-entry],[data-toc-skip]')).length,
      links: document.querySelectorAll('nav.rail a').length,
      terms: Object.keys(JSON.parse(document.getElementById('glossary-data').textContent)),
      marked: [...new Set([...document.querySelectorAll('.gl')].map(el => el.dataset.k))],
      search: !!document.querySelector('main [data-search] input')
    }));
    report(!!basics.title && !!basics.h1, 'Title and main heading', basics.title ? '' : 'empty <title>');
    report(!basics.placeholders.length, 'No unfilled placeholders', basics.placeholders.join(', '));
    if (basics.headings >= 2) report(basics.links === basics.headings, 'Contents list', `${basics.links} links for ${basics.headings} headings`);
    else report(true, 'Contents list', 'hidden: fewer than two headings');

    // Each theme and color mode: every text against the surface actually behind it,
    // including SVG labels on diagram shapes. 4.5:1, or 3:1 for large text.
    for (const style of ['paper', 'box']) {
      for (const appearance of ['light', 'dark']) {
        const audit = await page.evaluate(([style, appearance]) => {
          for (const [name, value] of [['style', style], ['appearance', appearance]]) {
            const input = document.querySelector(`#settings input[name="${name}"][value="${value}"]`);
            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
          const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          const rgba = color => {
            brush.clearRect(0, 0, 1, 1); brush.fillStyle = 'rgba(0,0,0,0)'; brush.fillStyle = color; brush.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data;
            return [r, g, b, a / 255];
          };
          const over = (top, bottom) => top.slice(0, 3).map((c, i) => c * top[3] + bottom[i] * (1 - top[3]));
          const lum = rgb => {
            const [r, g, b] = rgb.map(c => c / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
            return .2126 * r + .7152 * g + .0722 * b;
          };
          const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => m - n); return (y + .05) / (x + .05); };
          // Background behind an HTML element: composite translucent layers up to the body.
          function htmlBackground(el) {
            const layers = [];
            for (let node = el; node; node = node.parentElement) {
              const c = rgba(getComputedStyle(node).backgroundColor);
              if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
            }
            let base = [255, 255, 255];
            for (const layer of layers.reverse()) base = over(layer, base);
            return base;
          }
          // Background behind an SVG label: the last filled shape painted under its center.
          function svgBackground(text) {
            const svg = text.ownerSVGElement, box = text.getBoundingClientRect();
            const x = box.left + box.width / 2, y = box.top + box.height / 2;
            let fill = null;
            for (const shape of svg.querySelectorAll('rect,circle,ellipse,path,polygon')) {
              if (shape.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_PRECEDING) break;
              const f = getComputedStyle(shape).fill;
              if (!f || f === 'none' || f.startsWith('url')) continue;
              const r = shape.getBoundingClientRect();
              if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) fill = rgba(f);
            }
            const base = htmlBackground(svg);
            return fill ? over(fill, base) : base;
          }
          const failures = [];
          const seen = new Set();
          for (const el of document.querySelectorAll('.wrap *, .gl-pop')) {
            if (!el.getClientRects().length) continue;
            const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
            if (!own || el.closest('script,style,.sr-only,[aria-hidden="true"]')) continue;
            const cs = getComputedStyle(el);
            if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
            const isSvg = el instanceof SVGElement;
            const fg = rgba(isSvg ? cs.fill : cs.color);
            if (fg[3] === 0) continue;
            const bg = isSvg ? svgBackground(el) : htmlBackground(el);
            const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700;
            const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
            const value = ratio(over(fg, bg), bg);
            const label = el.textContent.trim().replace(/\s+/g, ' ').slice(0, 30);
            if (value < need && !seen.has(label)) {
              seen.add(label);
              failures.push({ value, text: `${value.toFixed(2)} "${label}"` });
            }
          }
          failures.sort((a, b) => a.value - b.value);
          return { count: failures.length, worst: failures.slice(0, 4).map(f => f.text) };
        }, [style, appearance]);
        report(!audit.count, `Text contrast on surfaces in ${style} ${appearance}`,
          audit.count ? `${audit.count} below the minimum; lowest: ${audit.worst.join(', ')}` : 'every text passes');
        if (shots) await snap(`${style}-${appearance}.png`);
      }
    }
    await page.evaluate(() => {
      for (const [name, value] of [['style', 'paper'], ['appearance', 'system']]) {
        const input = document.querySelector(`#settings input[name="${name}"][value="${value}"]`);
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    // Glossary: every term appears in the text, and a card opens and closes.
    if (basics.terms.length) {
      const missing = basics.terms.filter(term => !basics.marked.includes(term));
      report(!missing.length, 'Glossary terms found in text', missing.length ? 'not found: ' + missing.join(', ') : `${basics.terms.length} terms`);
      if (basics.marked.length) {
        await page.locator('.gl').first().focus();
        const opened = await page.evaluate(() => {
          const pop = document.getElementById('glossary-popup');
          return !pop.hidden && pop.querySelector('strong').textContent.trim().length > 0;
        });
        await page.keyboard.press('Escape');
        const closed = await page.evaluate(() => document.getElementById('glossary-popup').hidden);
        report(opened && closed, 'Glossary card opens and closes', opened ? (closed ? '' : 'Escape did not close it') : 'card did not open');
      }
    }

    // Search: a real term finds entries, a nonsense term finds none, Escape restores the page.
    if (basics.search) {
      const input = page.locator('main [data-search] input');
      const word = await page.evaluate(() => {
        const entry = document.querySelector('main [data-entry]');
        const name = entry.dataset.name || entry.querySelector('h3,h4,h5,h6,dt,.k,strong')?.textContent || entry.textContent;
        return name.trim().split(/\s+/)[0];
      });
      await input.fill(word);
      const found = await page.evaluate(() => ({
        results: document.querySelectorAll('.search-results > *').length,
        status: document.querySelector('main [data-search] [role=status]').textContent,
        hidden: document.querySelectorAll('main [data-search-hidden]').length,
        visible: (() => { const r = document.querySelector('.search-results > *')?.getBoundingClientRect(); return !!r && r.top < innerHeight && r.bottom > 0; })()
      }));
      report(found.results > 0 && found.hidden > 0 && found.visible, `Search finds "${word}"`, `${found.results} result(s); ${found.status}`);
      await input.fill('zzqxjv');
      const none = await page.evaluate(() => ({
        results: document.querySelectorAll('.search-results > *').length,
        status: document.querySelector('main [data-search] [role=status]').textContent
      }));
      report(none.results === 0 && !!none.status, 'Search shows an empty state', none.status);
      await input.fill('');
      const select = page.locator('main [data-search] select');
      if (await select.count()) {
        const empty = [];
        const names = await select.evaluate(s => [...s.options].slice(1).map(o => o.value));
        for (const name of names) {
          await select.selectOption(name);
          if (!await page.evaluate(() => document.querySelectorAll('.search-results > *').length)) empty.push(name);
        }
        await select.selectOption('');
        report(!empty.length, 'Every category filter finds entries', empty.length ? 'empty: ' + empty.join(', ') : `${names.length} categories`);
      }
      await input.fill('x');
      await input.press('Escape');
      const restored = await page.evaluate(() => !document.querySelector('main [data-search-hidden]') && !document.querySelector('.search-results > *'));
      report(restored, 'Escape clears the search and restores the page');
    }

    // Narrow screen with large text: no sideways page scroll.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => {
      const input = document.querySelector('#settings input[name="size"][value="large"]');
      if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const extra = document.documentElement.scrollWidth - width;
      // Name the outermost elements that stick out, skipping ones inside a scroll container.
      const culprits = [];
      for (const el of document.querySelectorAll('.wrap *')) {
        const box = el.getBoundingClientRect();
        if (box.right <= width + 1 || culprits.some(c => c.el.contains(el))) continue;
        if (el.closest('.fig,.tablewrap,.formula,pre') && !el.matches('.fig,.tablewrap,.formula,pre')) continue;
        const text = el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
        culprits.push({ el, label: `<${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''}> "${text}"` });
      }
      return { extra, culprits: culprits.slice(0, 3).map(c => c.label) };
    });
    report(overflow.extra <= 1, 'No horizontal scroll at 375 px with large text',
      overflow.extra > 1 ? `${overflow.extra}px too wide; widest: ${overflow.culprits.join(', ')}` : '');
    if (shots) await snap('narrow.png');

    report(!remote.length, 'Works offline', remote.length ? 'blocked: ' + [...new Set(remote)].slice(0, 3).join(', ') : '');
    report(!errors.length, 'No script errors', errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
  }

  for (const { ok, name, detail } of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  const failed = results.filter(r => !r.ok).length;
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
