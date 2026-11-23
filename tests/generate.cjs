const assert = require('node:assert/strict');
const test = require('node:test');
const { generateHtml } = require('../skills/html-artifact/scripts/generate.cjs');

const fields = {
  TITLE: 'A & B < C', TYPE_AND_DATE: 'Guia', INTRO: 'Use "{{TITLE}}".',
  SECTIONS_HTML: '<section><h2>Uso</h2></section>', SOURCES_HTML: '<p>Manual</p>',
  GLOSSARY_JSON: { HTML: { x: 'HTML', d: 'Texto literal </script>', s: 'Manual' } }
};

test('escapa texto, preserva os fragmentos e embute o glossário em uma única passagem', () => {
  const html = generateHtml(fields);
  assert.equal(html.match(/A &amp; B &lt; C/g).length, 2);
  assert.ok(html.includes('Use &quot;{{TITLE}}&quot;.'));
  assert.ok(html.includes(fields.SECTIONS_HTML) && html.includes(fields.SOURCES_HTML));
  const json = html.match(/<script id="glossary-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(json), fields.GLOSSARY_JSON);
  assert.doesNotMatch(json, /</);
});

test('informa o campo inválido e aceita o glossário vazio', () => {
  assert.throws(() => generateHtml({ ...fields, TITLE: undefined }), /TITLE/);
  assert.throws(() => generateHtml({ ...fields, GLOSSARY_JSON: '[]' }), /GLOSSARY_JSON/);
  assert.throws(() => generateHtml({ ...fields, GLOSSARY_JSON: { HTML: {} } }), /HTML/);
  assert.doesNotThrow(() => generateHtml({ ...fields, GLOSSARY_JSON: {} }));
});

test('usa português por padrão e inclui apenas os rótulos do idioma escolhido', () => {
  const pt = generateHtml(fields);
  assert.equal(pt, generateHtml({ ...fields, LANGUAGE: 'pt-BR' }));
  assert.match(pt, /<html lang="pt-BR">/);
  assert.match(pt, /aria-label="Ajustes de leitura"/);
  assert.doesNotMatch(pt, /Reading settings/);
  const en = generateHtml({ ...fields, LANGUAGE: 'en-US', INTRO: '{{ui.skip}}' });
  assert.match(en, /<html lang="en-US">/);
  assert.match(en, /aria-label="Reading settings"/);
  assert.match(en, /<h2>Sources<\/h2>/);
  assert.match(en, /<p class="lede">{{ui.skip}}<\/p>/);
  assert.doesNotMatch(en, /Ajustes de leitura|lang="pt-BR"|\{\{ui\.settings\}\}/);
  assert.throws(() => generateHtml({ ...fields, LANGUAGE: 'fr-FR' }), /LANGUAGE/);
});

test('accepts legacy JSON and gives explicit English fields precedence', () => {
  const previous = {
    IDIOMA:'en-US', TITULO:fields.TITLE, TIPO_E_DATA:fields.TYPE_AND_DATE, ABERTURA:fields.INTRO,
    SECOES_HTML:fields.SECTIONS_HTML, FONTES_HTML:fields.SOURCES_HTML, GLOSSARIO_JSON:fields.GLOSSARY_JSON
  };
  assert.equal(generateHtml(previous), generateHtml({ ...fields, LANGUAGE:'en-US' }));
  assert.match(generateHtml({ ...previous, TITLE:'New title' }), /<h1>New title<\/h1>/);
});
