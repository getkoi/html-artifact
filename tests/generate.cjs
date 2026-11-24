const assert = require('node:assert/strict');
const test = require('node:test');
const { generateHtml } = require('../skills/html-artifact/scripts/generate.cjs');

const fields = {
  title: 'A & B < C', typeAndDate: 'Guia', intro: 'Use "{{TITLE}}".',
  sectionsHtml: '<section><h2>Uso</h2></section>', sourcesHtml: '<p>Manual</p>',
  glossary: { HTML: { x: 'HTML', d: 'Texto literal </script>', s: 'Manual' } }
};

test('escapa texto, preserva os fragmentos e embute o glossário em uma única passagem', () => {
  const html = generateHtml(fields);
  assert.equal(html.match(/A &amp; B &lt; C/g).length, 2);
  assert.ok(html.includes('Use &quot;{{TITLE}}&quot;.'));
  assert.ok(html.includes(fields.sectionsHtml) && html.includes(fields.sourcesHtml));
  const json = html.match(/<script id="glossary-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(json), fields.glossary);
  assert.doesNotMatch(json, /</);
});

test('informa o campo inválido e aceita o glossário vazio', () => {
  assert.throws(() => generateHtml({ ...fields, title: undefined }), /title/);
  assert.throws(() => generateHtml({ ...fields, glossary: '[]' }), /glossary/);
  assert.throws(() => generateHtml({ ...fields, glossary: { HTML: {} } }), /HTML/);
  assert.doesNotThrow(() => generateHtml({ ...fields, glossary: {} }));
});

test('usa português por padrão e inclui apenas os rótulos do idioma escolhido', () => {
  const pt = generateHtml(fields);
  assert.equal(pt, generateHtml({ ...fields, language: 'pt-BR' }));
  assert.match(pt, /<html lang="pt-BR">/);
  assert.match(pt, /aria-label="Ajustes de leitura"/);
  assert.doesNotMatch(pt, /Reading settings/);
  const en = generateHtml({ ...fields, language: 'en-US', intro: '{{ui.skip}}' });
  assert.match(en, /<html lang="en-US">/);
  assert.match(en, /aria-label="Reading settings"/);
  assert.match(en, /<h2>Sources<\/h2>/);
  assert.match(en, /<p class="lede">{{ui.skip}}<\/p>/);
  assert.doesNotMatch(en, /Ajustes de leitura|lang="pt-BR"|\{\{ui\.settings\}\}/);
  assert.throws(() => generateHtml({ ...fields, language: 'fr-FR' }), /language/);
});

test('accepts legacy JSON and gives explicit English fields precedence', () => {
  const previous = {
    IDIOMA:'en-US', TITULO:fields.title, TIPO_E_DATA:fields.typeAndDate, ABERTURA:fields.intro,
    SECOES_HTML:fields.sectionsHtml, FONTES_HTML:fields.sourcesHtml, GLOSSARIO_JSON:fields.glossary
  };
  assert.equal(generateHtml(previous), generateHtml({ ...fields, language:'en-US' }));
  assert.match(generateHtml({ ...previous, title:'New title' }), /<h1>New title<\/h1>/);
});

const { lintContent } = require('../skills/html-artifact/scripts/generate.cjs');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

test('accepts HTML fields as lists of lines', () => {
  const html = generateHtml({ ...fields, sectionsHtml: ['<section>', '<h2>Uso</h2>', '</section>'] });
  assert.ok(html.includes('<section>\n<h2>Uso</h2>\n</section>'));
  assert.throws(() => generateHtml({ ...fields, sectionsHtml: ['<p>', 1] }), /sectionsHtml/);
});

test('warns about common authoring mistakes', () => {
  const warnings = lintContent({
    ...fields,
    sectionsHtml: '<section><p>Sem título</p></section><section id="a"><h2>A</h2><p id="a">x</p>' +
      '<svg viewBox="0 0 1 1"></svg><img src="https://example.com/x.png"><div class="search" data-search></div></section>',
    glossary: { CDN: { x: 'Content delivery network', d: 'Rede de entrega.', s: 'Manual' } }
  }).join('\n');
  assert.match(warnings, /Section 1 does not start with an <h2>/);
  assert.match(warnings, /fewer than two headings/);
  assert.match(warnings, /"a" appears 2 times/);
  assert.match(warnings, /"CDN" does not appear/);
  assert.match(warnings, /<svg> lacks role="img"/);
  assert.match(warnings, /remote resource/);
  assert.match(warnings, /no elements with data-entry/);
  assert.deepEqual(lintContent({ ...fields, sectionsHtml: '<section><h2>A</h2><h3>HTML</h3></section>' }), []);
});

test('bundled examples generate without warnings', () => {
  const dir = join(__dirname, '../skills/html-artifact/examples');
  for (const name of readdirSync(dir).filter(file => file.endsWith('.json'))) {
    const content = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    assert.deepEqual(lintContent(content), [], name);
    assert.doesNotThrow(() => generateHtml(content), name);
  }
});

test('accepts the uppercase field names, with camelCase taking precedence', () => {
  const upper = {
    TITLE: fields.title, TYPE_AND_DATE: fields.typeAndDate, INTRO: fields.intro,
    SECTIONS_HTML: fields.sectionsHtml, SOURCES_HTML: fields.sourcesHtml, GLOSSARY_JSON: fields.glossary
  };
  assert.equal(generateHtml(upper), generateHtml(fields));
  assert.match(generateHtml({ ...upper, title: 'Camel' }), /<h1>Camel<\/h1>/);
});

test('introHtml keeps markup in the opening and still requires a string', () => {
  const html = generateHtml({ ...fields, intro: undefined, introHtml: 'Read <strong>this</strong>.' });
  assert.match(html, /<p class="lede">Read <strong>this<\/strong>.<\/p>/);
  assert.throws(() => generateHtml({ ...fields, introHtml: 1 }), /introHtml/);
});

test('warns when a caption points to a part of a figure by color', () => {
  const caption = text => lintContent({ ...fields, sectionsHtml: `<section><h2>A</h2><h3>HTML</h3><figure><figcaption>${text}</figcaption></figure></section>` });
  assert.match(caption('O pedaço vermelho sai das reservas.').join('\n'), /names the color "vermelho"/);
  assert.match(caption('The <b>green</b> bars grow.').join('\n'), /names the color "green"/);
  assert.deepEqual(caption('O pedaço de cima sai das reservas. Greenfield projects.'), []);
});
