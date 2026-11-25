// In-page checks for a generated reading page. Runs in any browser that can execute
// JavaScript in the page: Playwright (scripts/check.cjs), the app's built-in browser,
// or Claude in Chrome. Paste this whole file into the page; the last line runs the
// checks and returns a report. To run only the narrow-screen check after resizing the
// window to about 375 px, call htmlArtifactCheck({ only: ['narrow'] }).
//
// Report: { passed, failed, skipped, lines: ['PASS  name — detail', ...] }.
// The page's reading settings and scroll position are restored afterwards.
(() => {
  const settingNames = ['style', 'appearance', 'size'];
  const input = (name, value) => document.querySelector(`#settings input[name="${name}"][value="${value}"]`);

  // Applies reading settings the way a reader would, by checking the radio buttons.
  function apply(settings) {
    for (const [name, value] of Object.entries(settings)) {
      const radio = input(name, value);
      if (!radio || radio.checked) continue;
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function current() {
    return Object.fromEntries(settingNames.map(name => [name, document.querySelector(`#settings input[name="${name}"]:checked`)?.value]).filter(([, v]) => v));
  }

  // Colors as sRGB through a canvas, so oklch(), light-dark(), and color-mix() all resolve.
  const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function rgba(color) {
    brush.clearRect(0, 0, 1, 1);
    brush.fillStyle = 'rgba(0,0,0,0)';
    brush.fillStyle = color;
    brush.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }
  const over = (top, bottom) => top.slice(0, 3).map((c, i) => c * top[3] + bottom[i] * (1 - top[3]));
  function luminance(rgb) {
    const [r, g, b] = rgb.map(c => c / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => m - n); return (y + .05) / (x + .05); };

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

  // Every text against the surface actually behind it. 4.5:1, or 3:1 for large text.
  function contrastAudit() {
    const failures = [], seen = new Set();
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
      if (value < need && !seen.has(label)) { seen.add(label); failures.push({ value, label }); }
    }
    failures.sort((a, b) => a.value - b.value);
    return failures;
  }

  const visibleHeadings = () => [...document.querySelectorAll('main :is(h2,h3,h4,h5,h6)')]
    .filter(h => h.textContent.trim() && !h.closest('.card,[data-entry],[data-toc-skip]'));

  const checks = {
    basics(report) {
      const title = document.title.trim(), h1 = document.querySelector('h1')?.textContent.trim();
      report(!!title && !!h1, 'Title and main heading', title ? '' : 'empty <title>');
      const placeholders = (document.documentElement.outerHTML.match(/\{\{[\w.]+\}\}/g) || []).slice(0, 5);
      report(!placeholders.length, 'No unfilled placeholders', placeholders.join(', '));
      const headings = visibleHeadings().length, links = document.querySelectorAll('nav.rail a').length;
      if (headings >= 2) report(links === headings, 'Contents list', `${links} links for ${headings} headings`);
      else report(true, 'Contents list', 'hidden: fewer than two headings');
    },
    contrast(report) {
      for (const style of ['paper', 'box']) {
        for (const appearance of ['light', 'dark']) {
          apply({ style, appearance });
          const failures = contrastAudit();
          report(!failures.length, `Text contrast on surfaces in ${style} ${appearance}`, failures.length
            ? `${failures.length} below the minimum; lowest: ${failures.slice(0, 4).map(f => `${f.value.toFixed(2)} "${f.label}"`).join(', ')}`
            : 'every text passes');
        }
      }
    },
    glossary(report) {
      const terms = Object.keys(JSON.parse(document.getElementById('glossary-data')?.textContent || '{}'));
      if (!terms.length) return;
      const marked = new Set([...document.querySelectorAll('.gl')].map(el => el.dataset.k));
      const missing = terms.filter(term => !marked.has(term));
      report(!missing.length, 'Glossary terms found in text', missing.length ? 'not found: ' + missing.join(', ') : `${terms.length} terms`);
      const first = document.querySelector('.gl');
      if (!first) return;
      // A click opens and pins the card. Focus would also open it, but a background tab
      // or an unfocused app pane never fires focus events.
      first.click();
      const pop = document.getElementById('glossary-popup');
      const opened = !!pop && !pop.hidden && !!pop.querySelector('strong')?.textContent.trim();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const closed = !pop || pop.hidden;
      report(opened && closed, 'Glossary card opens and closes', opened ? (closed ? '' : 'Escape did not close it') : 'card did not open');
    },
    search(report) {
      const field = document.querySelector('main [data-search] input');
      if (!field) return;
      const type = value => { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); };
      const status = () => document.querySelector('main [data-search] [role=status]')?.textContent || '';
      const results = () => document.querySelectorAll('.search-results > *');
      const entry = document.querySelector('main [data-entry]');
      const name = entry.dataset.name || entry.querySelector('h3,h4,h5,h6,dt,.k,strong')?.textContent || entry.textContent;
      const word = name.trim().split(/\s+/)[0];
      type(word);
      const box = results()[0]?.getBoundingClientRect();
      const visible = !!box && box.top < innerHeight && box.bottom > 0;
      report(results().length > 0 && !!document.querySelector('main [data-search-hidden]') && visible,
        `Search finds "${word}"`, `${results().length} result(s); ${status()}`);
      type('zzqxjv');
      report(results().length === 0 && !!status(), 'Search shows an empty state', status());
      type('');
      const select = document.querySelector('main [data-search] select');
      if (select) {
        const names = [...select.options].slice(1).map(o => o.value), empty = [];
        for (const value of names) {
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          if (!results().length) empty.push(value);
        }
        select.value = '';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        report(!empty.length, 'Every category filter finds entries', empty.length ? 'empty: ' + empty.join(', ') : `${names.length} categories`);
      }
      type('x');
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      report(!document.querySelector('main [data-search-hidden]') && !results().length, 'Escape clears the search and restores the page');
    },
    offline(report) {
      const here = location.origin;
      const remote = new Set(performance.getEntriesByType('resource').map(r => r.name)
        .filter(url => /^https?:/.test(url) && !url.startsWith(here)));
      for (const el of document.querySelectorAll('img[src],script[src],link[href][rel~="stylesheet"],iframe[src],video[src],audio[src],source[src]')) {
        const url = el.getAttribute('src') || el.getAttribute('href');
        if (/^https?:/.test(url)) remote.add(url);
      }
      report(!remote.size, 'Works offline', remote.size ? 'loads: ' + [...remote].slice(0, 3).join(', ') : '');
    },
    narrow(report) {
      if (innerWidth > 420) {
        report(null, 'No horizontal scroll at 375 px with large text', `skipped at ${innerWidth} px; resize to about 375 px and run htmlArtifactCheck({ only: ['narrow'] })`);
        return;
      }
      apply({ size: 'large' });
      const width = document.documentElement.clientWidth;
      const extra = document.documentElement.scrollWidth - width;
      // Name the outermost elements that stick out, skipping ones inside a scroll container.
      const culprits = [];
      for (const el of document.querySelectorAll('.wrap *')) {
        if (el.getBoundingClientRect().right <= width + 1 || culprits.some(c => c.el.contains(el))) continue;
        if (el.closest('.fig,.tablewrap,.formula,pre') && !el.matches('.fig,.tablewrap,.formula,pre')) continue;
        const text = el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
        culprits.push({ el, label: `<${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}> "${text}"` });
      }
      report(extra <= 1, `No horizontal scroll at ${innerWidth} px with large text`,
        extra > 1 ? `${extra}px too wide; widest: ${culprits.slice(0, 3).map(c => c.label).join(', ')}` : '');
    }
  };

  async function htmlArtifactCheck(options = {}) {
    const only = options.only || Object.keys(checks);
    const saved = current(), scroll = [scrollX, scrollY];
    const results = [];
    const report = (ok, name, detail = '') => results.push({ ok, name, detail });
    try {
      for (const name of only) {
        try { await checks[name](report); }
        catch (error) { report(false, `Check "${name}" ran`, error.message); }
      }
    } finally {
      apply(saved);
      scrollTo(...scroll);
    }
    const lines = results.map(r => `${r.ok === null ? 'SKIP' : r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
    return {
      passed: results.filter(r => r.ok === true).length,
      failed: results.filter(r => r.ok === false).length,
      skipped: results.filter(r => r.ok === null).length,
      lines
    };
  }
  htmlArtifactCheck.apply = apply;
  htmlArtifactCheck.checks = Object.keys(checks);
  globalThis.htmlArtifactCheck = htmlArtifactCheck;
})();

// Pasted into a browser tool, this line runs every check and returns the report.
// scripts/check.cjs sets htmlArtifactCheckManual first and calls the checks itself.
globalThis.htmlArtifactCheckManual ? undefined : htmlArtifactCheck();
