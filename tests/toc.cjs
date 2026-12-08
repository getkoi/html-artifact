// Na raiz do projeto: npm install --no-save --package-lock=false playwright
// npx playwright install chromium && node tests/toc.cjs
// Para usar o Chrome já instalado: PLAYWRIGHT_CHANNEL=chrome node tests/toc.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { generateHtml } = require('../skills/html-artifact/scripts/generate.cjs');

const topics = [
  'Preparação do material', 'Primeiro passo', 'Análise', 'Primeiro passo', 'Cuidados', 'Próximos passos'
];
function fixture(large, firstHeading = 'Preparação do <em>material</em>') {
  const article = `<section id="preparation" data-toc="Título abreviado">
    <h2>${firstHeading}</h2><h3>Primeiro passo</h3>
    <section id="notes"><h4 id="note #1">Análise</h4><h5>Primeiro passo</h5><h6>Cuidados</h6></section>
    <h3> </h3></section><section><h2>Próximos passos</h2></section>`;
  const extras = large ? Array.from({length:32}, (_, i) => `<section><h2>Entrada ${i + 1}</h2></section>`).join('') : '';
  const fields = {
    title:'Guia', typeAndDate:'Manual', intro:'Consulte as seções.',
    sectionsHtml:article + extras, sourcesHtml:'<p>Manual.</p>', glossary:{}
  };
  return generateHtml(fields);
}

async function run(browser, input) {
  const overflow = input === 'long-list';
  const touch = input === 'touch';
  const fallback = input === 'no-popover';
  const context = await browser.newContext({
    offline:true, hasTouch:touch, reducedMotion:'reduce', viewport:{width:touch ? 390 : 1280, height:800}
  });
  try {
    if (fallback) {
      await context.addInitScript(() => { HTMLElement.prototype.showPopover = undefined; });
    }
    const url = 'https://artefato.test/guia';
    await context.route(url, route => route.fulfill({contentType:'text/html; charset=utf-8', body:fixture(overflow)}));
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    await page.goto(url);
    await page.addStyleTag({content:'main :is(h2,h3,h4,h5,h6) {margin-bottom:60vh;}'});
    const nav = page.getByRole('navigation', {name:'Sumário'});
    const toggle = nav.getByRole('button', {name:'Sumário'});
    await nav.evaluate(el => {
      el.addEventListener('artifact:navigate', ({detail}) => {
        el.dataset.heading = detail.heading.textContent;
        el.dataset.section = detail.section.id;
      });
    });
    const compact = await nav.boundingBox();
    assert.ok(compact.y > 0 && compact.y < 96, 'Traços próximos ao topo');
    assert.equal(await nav.getByRole('link').count(), 0);
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');

    if (touch) {
      const targets = () => page.evaluate(() => ({
        trigger: document.querySelector('.rail-toggle').getBoundingClientRect().width,
        settings: document.querySelector('#settings summary').getBoundingClientRect().width,
        gutter: parseFloat(getComputedStyle(document.querySelector('.wrap')).paddingInlineStart)
      }));
      assert.deepEqual(await targets(), { trigger:44, settings:44, gutter:46 });
      await page.evaluate(() => document.documentElement.style.setProperty('--control-target-size', '48px'));
      assert.deepEqual(await targets(), { trigger:48, settings:48, gutter:50 });
      await page.evaluate(() => document.documentElement.style.removeProperty('--control-target-size'));
      await toggle.tap();
    } else if (input === 'mouse') {
      await page.mouse.move(compact.x + 8, compact.y + 6);
    } else {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      assert.ok(await toggle.evaluate(el => el === document.activeElement));
      await page.keyboard.press('Enter');
    }
    const links = nav.getByRole('link');
    await links.first().waitFor({state:'visible'});
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await nav.getByRole('button').count(), 0);
    assert.equal(await nav.evaluate(el => el.matches(':popover-open')), !fallback);
    const panel = await nav.boundingBox();
    assert.equal(panel.x, compact.x);
    assert.equal(panel.y, compact.y);
    assert.ok(panel.width > compact.width * 2);
    const snapshot = await links.evaluateAll(nodes => nodes.map(a => ({
      name:a.textContent, id:decodeURIComponent(a.hash.slice(1)), level:+a.dataset.level,
      nested:!!a.closest('ol ol')
    })));
    assert.equal(snapshot.length, topics.length + (overflow ? 32 : 0));
    assert.deepEqual(snapshot.slice(0,6).map(l => l.name), topics);
    assert.deepEqual(snapshot.slice(0,6).map(l => l.level), [2,3,4,5,6,2]);
    assert.deepEqual(snapshot.slice(0,6).map(l => l.nested), [false,true,true,true,true,false]);
    assert.equal(new Set(snapshot.map(l => l.id)).size, snapshot.length);
    assert.equal(snapshot[0].id, 'preparation');
    assert.equal(snapshot[2].id, 'note #1');
    assert.equal(snapshot[5].id, 'section-2');

    const index = overflow ? snapshot.length - 1 : 2;
    const link = links.nth(index);
    if (overflow) {
      assert.ok(await nav.evaluate(el => el.scrollHeight > el.clientHeight));
      await link.scrollIntoViewIfNeeded();
      assert.ok(await nav.evaluate(el => el.scrollTop > 0));
      await link.press('Enter');
    } else if (touch) {
      await link.tap();
    } else if (input === 'keyboard' || fallback) {
      assert.ok(await links.first().evaluate(el => el === document.activeElement));
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      assert.ok(await link.evaluate(el => el === document.activeElement));
      await page.keyboard.press('Enter');
    } else {
      await link.hover();
      const transform = await link.locator('.rail-label').evaluate(el => getComputedStyle(el).transform);
      assert.equal(transform, 'none', 'O sumário aberto fica parado');
      await link.click();
    }

    const dest = snapshot[index].id;
    await page.waitForFunction(id => decodeURIComponent(location.hash.slice(1)) === id
      && document.activeElement.id === id && scrollY > 0, dest);
    assert.equal(await nav.locator('.rail-toggle').getAttribute('aria-expanded'), 'true', input + ': fechado após a navegação');
    assert.equal(await nav.getAttribute('data-heading'),snapshot[index].name);
    assert.equal(await nav.getAttribute('data-section'),overflow ? dest : 'notes');
    assert.equal((await nav.boundingBox()).y, compact.y);
    if (input === 'mouse') await page.mouse.move(1100,100);
    else if (touch) await page.touchscreen.tap(385, 750);
    else await page.keyboard.press('Escape');
    await toggle.waitFor({state:'visible'});
    assert.equal(await nav.getByRole('link').count(), 0);
    assert.deepEqual(await nav.boundingBox(), compact);
    if (input === 'keyboard' || overflow || fallback) assert.ok(await toggle.evaluate(el => el === document.activeElement));
  } catch (error) {
    throw new Error(input + ': ' + error.message, {cause:error});
  } finally { await context.close(); }
}

async function checkWidths(browser) {
  const medium = 'Preparação e organização do material de leitura';
  const long = 'Como preparar e organizar todo o material de leitura para consultar as referências e revisar cada uma das etapas ao longo do projeto';
  const context = await browser.newContext({offline:true, viewport:{width:390, height:800}});
  try {
    const url = 'https://artefato.test';
    await context.route(url + '/**', route => route.fulfill({
      contentType:'text/html; charset=utf-8',
      body:fixture(false, route.request().url().endsWith('/longo') ? long : medium)
    }));
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    await page.goto(url + '/medio');
    await page.evaluate(() => document.fonts.ready);
    const nav = page.getByRole('navigation', {name:'Sumário'});
    const first = nav.getByRole('link', {name:medium, exact:true});
    const compact = await nav.boundingBox();
    await page.mouse.move(compact.x + 8, compact.y + 6);
    await first.waitFor({state:'visible'});
    const rows = await nav.getByRole('link').evaluateAll(links => links.map(link => link.getBoundingClientRect().y));
    // The first topic is the current one and is already ink, so watch the second.
    const second = nav.getByRole('link').nth(1);
    const look = () => second.evaluate(link => {
      const style = getComputedStyle(link);
      return [style.backgroundColor, style.color, getComputedStyle(link.querySelector('.rail-label')).fontSize];
    });
    await nav.getByRole('link').last().hover();
    const resting = await look();
    await second.hover();
    await page.waitForTimeout(250); // the wash fades in over 120 ms
    const hovered = await look();
    assert.notEqual(hovered[0], resting[0], 'A linha sob o ponteiro deve ganhar um fundo');
    assert.notEqual(hovered[1], resting[1], 'A linha sob o ponteiro deve ganhar tinta');
    assert.equal(hovered[2], resting[2], 'O texto não muda de tamanho sob o ponteiro');
    assert.equal(await nav.locator('.rail-name').textContent(), 'Sumário');
    assert.equal(await nav.locator('.rail-count').textContent(), '01 / 06');
    const marker = await nav.locator('.rail-list').evaluate(list => getComputedStyle(list, '::after').height);
    assert.ok(parseFloat(marker) > 20, 'O marcador acompanha o tópico atual: ' + marker);
    const after = await nav.getByRole('link').evaluateAll(links => links.map(link => link.getBoundingClientRect().y));
    assert.ok(after.every((y,i) => Math.abs(y - rows[i]) <= 1), 'O ponteiro deslocou o alvo de um tópico');
    const geometry = await first.locator('.rail-label').evaluate(label => {
      const range = document.createRange();
      range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      const panel = label.closest('nav').getBoundingClientRect();
      return {left:text.left, right:text.right, panelLeft:panel.left, panelRight:panel.right};
    });
    assert.ok(geometry.left >= geometry.panelLeft && geometry.right <= Math.min(geometry.panelRight,390) + 1,
      'Título médio cortado: ' + JSON.stringify(geometry));
    const sizes = [];
    for (const width of [390, 1024, 1600, 2400]) {
      await page.setViewportSize({width, height:800});
      sizes.push(await nav.evaluate(el => parseFloat(getComputedStyle(el).fontSize)));
    }
    assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2], 'O sumário deve crescer com a tela: ' + sizes);
    assert.equal(sizes[2], sizes[3], 'O tamanho do sumário deve parar de crescer em telas largas');

    await page.setViewportSize({width:390,height:800});
    await page.goto(url + '/longo');
    await page.evaluate(() => document.fonts.ready);
    await nav.getByRole('button', {name:'Sumário'}).press('Enter');
    const wrapped = await nav.getByRole('link', {name:long, exact:true}).locator('.rail-label').evaluate(label => {
      const range = document.createRange();
      range.selectNodeContents(label);
      const box = label.getBoundingClientRect();
      const lines = Array.from(range.getClientRects());
      const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
      const fitsWidth = lines.every(line => line.left >= box.left - 1 && line.right <= Math.min(box.right, innerWidth) + 1);
      return {lines:lines.length, fitsWidth, fitsHeight:box.height + 1 >= lines.length * lineHeight};
    });
    assert.ok(wrapped.lines > 1 && wrapped.fitsWidth && wrapped.fitsHeight,
      'O título longo deve aparecer inteiro em várias linhas: ' + JSON.stringify(wrapped));
  } finally { await context.close(); }
}

async function checkLegacyPage(browser) {
  const page = await browser.newPage({ reducedMotion:'reduce' });
  try {
    await page.addInitScript(() => localStorage.setItem('artefatos.leitura.v1:' + location.pathname,
      JSON.stringify({ tamanho:'large', estilo:'box' })));
    await page.route('https://artifact.test/article', route => route.fulfill({
      contentType:'text/html; charset=utf-8', body:fixture(true)
    }));
    await page.goto('https://artifact.test/article#secao-2');
    await page.waitForFunction(() => Math.abs(document.querySelector('#section-2').getBoundingClientRect().top)
      < innerHeight / 2);
    assert.deepEqual(await page.evaluate(() => {
      const { readingSize, style } = document.documentElement.dataset;
      return [readingSize, style];
    }), ['large', undefined]);
    await page.locator('#settings summary').click();
    await page.locator('input[name=size][value=small] + .tile').click();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-reading-size'), 'small');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL});
  try {
    for (const input of ['mouse','keyboard','touch','long-list','no-popover']) await run(browser, input);
    await checkWidths(browser);
    await checkLegacyPage(browser);
    console.log('Títulos, hierarquia H2–H6, navegação, destaque sob o ponteiro e quebras de linha do sumário verificados.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
