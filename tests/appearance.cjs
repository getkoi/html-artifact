// Na raiz do projeto: npm install --no-save --package-lock=false playwright
// npx playwright install chromium && node tests/appearance.cjs
// Para usar o Chrome já instalado: PLAYWRIGHT_CHANNEL=chrome node tests/appearance.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { generateHtml } = require('../skills/html-artifact/scripts/generate.cjs');

const roles = ['primary', 'secondary', 'attention', 'neutral', 'critical'];
const rows = roles.map(role => `<tr><th>Categoria</th><td><span class="tag" data-tone="${role}">${role}</span></td></tr>`);
const bars = roles.map((_, i) => `<rect data-tone="series-${i + 1}" x="${12 * i}" width="10" height="10"/>`);
const lines = roles.map((_, i) => `<polyline data-tone="series-${i + 1}" points="0,${i} 10,${i}"/>`);
const codeSample = 'function exemplo() {\n  return "' + 'abc'.repeat(80) + '";\n}';
const fields = {
  TITLE: 'Guia de comandos', TYPE_AND_DATE: 'Guia', INTRO: 'Consulta rápida.',
  SECTIONS_HTML: `<section><h2>Uso</h2><p>Digite <code>ajuda</code>.</p><pre><code>${codeSample}</code></pre>` +
    `<div class="tablewrap"><table>${rows.join('')}</table></div>` +
    `<svg class="diagram-bars" viewBox="0 0 60 10">${bars.join('')}<rect data-tone="primary" fill="none" stroke="none"/></svg>` +
    `<svg class="diagram-lines" viewBox="0 0 10 5">${lines.join('')}</svg>` +
    '<div class="formula"><math display="block"><mfrac><mi>API</mi><mn>2</mn></mfrac></math></div>' +
    `<div class="formula"><math display="block"><mfrac><msqrt><mi>x</mi></msqrt><msup><mi>y</mi><mn>2</mn></msup></mfrac><mo>=</mo><mi>${'x'.repeat(160)}</mi></math></div></section>` +
    '<section><h2>Referência</h2><p>O Terminal exibe a saída no terminal. A API consulta outra API.</p></section>' +
    '<section><h2>Detalhes</h2><p>Use o terminal.</p><div class="search"><input type="search"><select><option>Todos</option></select><button>Limpar</button></div></section>',
  SOURCES_HTML: '<p>Documentação.</p>',
  GLOSSARY_JSON: {
    terminal: { x: 'Terminal', d: 'Interface para executar comandos.', s: 'Manual de uso.' },
    API: { x: 'Interface', d: 'Comunicação entre programas.', s: 'Manual de uso.' }
  }
};
const html = generateHtml(fields);

async function palette(page) {
  return page.evaluate(() => {
    const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    function rgb(element, property) {
      brush.clearRect(0, 0, 1, 1);
      brush.fillStyle = getComputedStyle(element)[property];
      brush.fillRect(0, 0, 1, 1);
      return [...brush.getImageData(0, 0, 1, 1).data];
    }
    const tags = [...document.querySelectorAll('table .tag')];
    const bars = document.querySelectorAll('.diagram-bars rect:not([fill])');
    const lines = document.querySelectorAll('.diagram-lines polyline');
    const marks = tags.map((tag, i) => ({
      surface: rgb(tag, 'backgroundColor'), label: rgb(tag, 'color'),
      border: rgb(tag, 'borderInlineStartColor'), bar: rgb(bars[i], 'fill'), line: rgb(lines[i], 'stroke')
    }));
    const explicit = getComputedStyle(document.querySelector('.diagram-bars rect[fill="none"]'));
    return { background: rgb(document.body, 'backgroundColor'), text: rgb(document.body, 'color'), marks, explicit: [explicit.fill, explicit.stroke] };
  });
}

function contrast(a, b) {
  function luminance([r, g, b]) {
    const linear = [r, g, b].map(channel => channel / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  }
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + .05) / (low + .05);
}

function checkMarks({ background, marks, explicit }, theme, mode) {
  assert.deepEqual(explicit, ['none', 'none']);
  for (const property of ['surface', 'bar']) {
    const colors = marks.map(mark => mark[property]);
    assert.equal(new Set(colors.map(c => c.join(','))).size, roles.length, `${theme}/${mode}: ${property}`);
    if (theme === 'box') assert.ok(colors.every(([r, g, b, a]) => r === g && g === b && a === 255));
  }
  for (const [i, { surface, label, border, bar, line }] of marks.entries()) {
    const description = `${theme}/${mode}: ${roles[i]}`;
    assert.deepEqual(bar, border, description);
    assert.deepEqual(line, border, description);
    assert.ok(contrast(surface, label) >= 4.5, `${description}, contraste do texto`);
    assert.ok(contrast(background, bar) >= 3, `${description}, contraste da barra`);
  }
}

async function checkCorners(page, theme) {
  const radii = await page.evaluate(() => {
    const selectors = ['pre', 'pre code', 'p code', '.tablewrap', 'table', 'th', 'td'];
    const corners = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'];
    return Object.fromEntries(selectors.map(selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return [selector, corners.map(key => parseFloat(style[key]))];
    }));
  });
  const search = await page.locator('.search > *').evaluateAll(controls => controls.map(el =>
    [el.getBoundingClientRect().height, getComputedStyle(el).borderTopLeftRadius]));
  const control = [44, theme === 'box' ? '0px' : '8px'];
  assert.deepEqual(search, [control, control, control]);
  if (theme === 'box') {
    for (const [selector, values] of Object.entries(radii)) assert.deepEqual(values, [0, 0, 0, 0], selector);
  } else {
    assert.ok(radii['.tablewrap'].every(r => r > 0) && radii['p code'].every(r => r > 0));
  }
}

async function checkGlass(surface, opaque) {
  await surface.waitFor({ state: 'visible' });
  const { alpha, filter } = await surface.evaluate(element => {
    const style = getComputedStyle(element);
    const pixel = document.createElement('canvas').getContext('2d');
    pixel.fillStyle = style.backgroundColor;
    pixel.fillRect(0, 0, 1, 1);
    return { alpha: pixel.getImageData(0, 0, 1, 1).data[3], filter: style.backdropFilter };
  });
  if (opaque) {
    assert.equal(alpha, 255);
    assert.equal(filter, 'none');
  } else {
    assert.ok(Math.abs(alpha / 255 - .65) < .005, 'Opacidade do vidro: ' + alpha / 255);
    assert.match(filter, /\bblur\(12px\)/);
  }
}

async function checkWhiteViewport(page) {
  const clip = { x: page.viewportSize().width - 40, y: 100, width: 1, height: 1 };
  const image = await page.screenshot({ clip });
  const color = await page.evaluate(async src => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const pixel = document.createElement('canvas').getContext('2d');
    pixel.drawImage(img, 0, 0);
    return [...pixel.getImageData(0, 0, 1, 1).data];
  }, 'data:image/png;base64,' + image.toString('base64'));
  assert.deepEqual(color, [255, 255, 255, 255], 'Fundo do Caixa claro com o sumário aberto');
}

async function checkSurfaces(page, { scripts, opaque = false, white = false }) {
  const summary = page.locator('#settings summary');
  await checkGlass(page.locator('#settings .settings-panel'), opaque);
  if (!scripts) return;
  await summary.click();

  const nav = page.getByRole('navigation', { name:'Sumário' });
  await nav.getByRole('button', { name:'Sumário' }).press('Enter');
  await checkGlass(nav, opaque);
  if (white) await checkWhiteViewport(page);
  await page.keyboard.press('Escape');

  await page.locator('main .gl').first().focus();
  await checkGlass(page.getByRole('tooltip'), opaque);
  await page.keyboard.press('Escape');
  await summary.click();
}

async function checkCodeAndMath(page) {
  const pre = page.locator('pre');
  assert.equal(await pre.textContent(), codeSample);
  assert.ok(await pre.evaluate(el => el.scrollWidth <= el.clientWidth));
  const formulas = await page.locator('.formula').evaluateAll(blocks => blocks.map(block => {
    const top = block.getBoundingClientRect().top;
    const bottom = top + block.clientHeight;
    const leaves = [...block.querySelectorAll('mi, mn')];
    return {
      clipped: leaves.some(node => {
        const rect = node.getBoundingClientRect();
        return rect.top < top || rect.bottom > bottom;
      }),
      vertical: block.scrollHeight - block.clientHeight,
      horizontal: block.scrollWidth > block.clientWidth
    };
  }));
  assert.deepEqual(formulas, [
    { clipped:false, vertical:0, horizontal:false },
    { clipped:false, vertical:0, horizontal:true }
  ]);
}

async function checkTypeScale(page, select) {
  for (const [width, defaults] of [[320, [18, 18, 24]], [390, [18, 18, 24]], [1280, [19, 21, 28]]]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [option, scale] of [['small', .9], ['normal', 1], ['large', 1.2]]) {
      await select('size', option);
      await checkCodeAndMath(page);
      const sizes = await page.evaluate(() => ['body', '.lede', 'main h2'].map(selector =>
        parseFloat(getComputedStyle(document.querySelector(selector)).fontSize)));
      sizes.forEach((size, i) => assert.ok(Math.abs(size - defaults[i] * scale) < .01,
        `${width}px, ${option}: ${sizes}`));
    }
  }
  await select('size', 'normal');
}

async function run(browser, scripts) {
  const context = await browser.newContext({ javaScriptEnabled: scripts, colorScheme: 'light' });
  try {
    const url = 'https://artefato.test/guia';
    await context.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    const page = await context.newPage();
    await page.goto(url);
    await page.locator('#settings summary').click();
    const select = (name, value) => page.locator(`input[name="${name}"][value="${value}"] + .tile`).click();
    const themeBackgrounds = [];
    for (const theme of ['paper', 'box']) {
      await select('style', theme);
      await checkCorners(page, theme);
      const manual = {};
      for (const mode of ['dark', 'light']) {
        await page.emulateMedia({ colorScheme: mode === 'dark' ? 'light' : 'dark' });
        await select('appearance', mode);
        manual[mode] = await palette(page);
        checkMarks(manual[mode], theme, mode);
        const { background, text } = manual[mode];
        assert.equal(background[3], 255);
        assert.equal(text[3], 255);
        assert.ok(mode === 'dark' ? background[0] + 80 < text[0] : background[0] > text[0] + 80,
          `Modo ${mode}, tema ${theme}, scripts ${scripts}: ${JSON.stringify(manual[mode])}`);
        const white = theme === 'box' && mode === 'light';
        if (white) assert.deepEqual(background, [255, 255, 255, 255]);
        await checkSurfaces(page, { scripts, white });
      }
      themeBackgrounds.push(manual.light.background);
      await select('appearance', 'system');
      for (const mode of ['dark', 'light']) {
        await page.emulateMedia({ colorScheme: mode });
        assert.deepEqual(await palette(page), manual[mode]);
      }
    }
    assert.notDeepEqual(themeBackgrounds[0], themeBackgrounds[1]);
    const media = await context.newCDPSession(page);
    try {
      for (const [name, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more']]) {
        await media.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
        await checkSurfaces(page, { scripts, opaque: true });
      }
    } finally {
      await media.send('Emulation.setEmulatedMedia', { features: [] });
      await media.detach();
    }
    if (scripts) {
      const terms = await page.locator('main .gl').evaluateAll(nodes =>
        nodes.map(node => [node.textContent, node.dataset.k]));
      assert.deepEqual(terms, [['Terminal', 'terminal'], ['API', 'API'], ['API', 'API'], ['terminal', 'terminal']]);

      await checkTypeScale(page, select);
      const families = new Set();
      for (const option of ['serif', 'mono', 'sans']) {
        await select('detailFont', option);
        const [rail, detail, preview] = await page.evaluate(option =>
          ['.rail', '.eyebrow', '.detailFont-' + option].map(selector =>
            getComputedStyle(document.querySelector(selector)).fontFamily), option);
        assert.equal(rail, detail);
        assert.equal(detail, preview);
        families.add(rail);
      }
      assert.equal(families.size, 3);
      await select('appearance', 'dark');
      const saved = await palette(page);
      await page.reload();
      assert.ok(await page.locator('input[name="appearance"][value="dark"]').isChecked());
      assert.deepEqual(await palette(page), saved);
    }
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    for (const scripts of [true, false]) await run(browser, scripts);
    console.log('Modos de cor, fundo branco, persistência, cantos, contraste das cinco categorias e vidro dos três painéis verificados.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
