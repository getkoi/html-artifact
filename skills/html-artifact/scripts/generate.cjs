const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const templatePath = resolve(__dirname, '../templates/artifact.html');
const dictionaries = {
  'pt-BR': require('../locales/pt-BR.json'),
  'en-US': require('../locales/en-US.json')
};
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => entities[char]);
}

// Existing article JSON can use the original Portuguese field names.
const legacyFields = {
  LANGUAGE: 'IDIOMA', TITLE: 'TITULO', TYPE_AND_DATE: 'TIPO_E_DATA', INTRO: 'ABERTURA',
  SECTIONS_HTML: 'SECOES_HTML', SOURCES_HTML: 'FONTES_HTML', GLOSSARY_JSON: 'GLOSSARIO_JSON'
};

function generateHtml(input) {
  if (!isObject(input)) throw new Error('Expected a JSON object.');
  const fields = { ...input };
  for (const [key, previous] of Object.entries(legacyFields)) {
    if (!Object.hasOwn(fields, key)) fields[key] = input[previous];
  }
  const language = fields.LANGUAGE === undefined ? 'pt-BR' : fields.LANGUAGE;
  if (typeof language !== 'string' || !Object.hasOwn(dictionaries, language)) {
    throw new Error('LANGUAGE must be pt-BR or en-US.');
  }
  const labels = dictionaries[language];
  const glossary = fields.GLOSSARY_JSON;
  if (!isObject(glossary)) throw new Error('GLOSSARY_JSON must be an object.');
  for (const [term, entry] of Object.entries(glossary)) {
    if (!term.trim() || !isObject(entry) || !['x', 'd', 's'].every(key => typeof entry[key] === 'string')) {
      throw new Error('Invalid glossary term: ' + JSON.stringify(term) + '. Use the text fields x, d, and s.');
    }
  }
  const template = readFileSync(templatePath, 'utf8');
  return template.replace(/\{\{(ui\.)?(\w+)\}\}/g, (_, ui, key) => {
    if (ui) {
      if (!Object.hasOwn(labels, key)) throw new Error('Missing label: ' + key);
      return escapeHtml(labels[key]);
    }
    if (key === 'LANGUAGE') return language;
    if (key === 'GLOSSARY_JSON') return JSON.stringify(glossary).replace(/</g, '\\u003c');
    const value = fields[key];
    if (typeof value !== 'string') throw new Error(key + ' must be a string.');
    if (key === 'SECTIONS_HTML' || key === 'SOURCES_HTML') return value;
    return escapeHtml(value);
  });
}

if (require.main === module) {
  try {
    const [input, output] = process.argv.slice(2);
    if (process.argv.length !== 4) throw new Error('Usage: node generate.cjs content.json page.html');
    const html = generateHtml(JSON.parse(readFileSync(input, 'utf8')));
    writeFileSync(output, html, 'utf8');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { generateHtml };
