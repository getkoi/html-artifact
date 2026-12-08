const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const templatePath = resolve(__dirname, '../templates/artifact.html');
const dictionaries = {
  'pt-BR': require('../locales/pt-BR.json'),
  'en-US': require('../locales/en-US.json')
};
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const htmlFields = ['SECTIONS_HTML', 'SOURCES_HTML'];
// IDs the template already uses. Article markup must not repeat them.
const reservedIds = ['content', 'settings', 'glossary-data', 'glossary-popup', 'search-labels'];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => entities[char]);
}

// Content files use camelCase names. Each internal key matches a template placeholder.
// Older files may still use the uppercase names or the original Portuguese ones.
const fieldNames = {
  LANGUAGE: ['language', 'IDIOMA'],
  TITLE: ['title', 'TITULO'],
  TYPE_AND_DATE: ['typeAndDate', 'TIPO_E_DATA'],
  INTRO: ['intro', 'ABERTURA'],
  INTRO_HTML: ['introHtml'],
  SECTIONS_HTML: ['sectionsHtml', 'SECOES_HTML'],
  SOURCES_HTML: ['sourcesHtml', 'FONTES_HTML'],
  GLOSSARY_JSON: ['glossary', 'GLOSSARIO_JSON']
};
const nameOf = key => fieldNames[key][0];

// Resolves field names, the default language, and HTML written as a list of lines.
function normalizeFields(input) {
  if (!isObject(input)) throw new Error('Expected a JSON object.');
  const fields = {};
  for (const [key, [name, ...legacy]] of Object.entries(fieldNames)) {
    const found = [name, key, ...legacy].find(candidate => Object.hasOwn(input, candidate));
    if (found !== undefined) fields[key] = input[found];
  }
  if (fields.LANGUAGE === undefined) fields.LANGUAGE = 'pt-BR';
  if (typeof fields.LANGUAGE !== 'string' || !Object.hasOwn(dictionaries, fields.LANGUAGE)) {
    throw new Error('language must be pt-BR or en-US.');
  }
  for (const key of htmlFields) {
    const value = fields[key];
    if (Array.isArray(value)) {
      if (!value.every(line => typeof line === 'string')) throw new Error(nameOf(key) + ' must be a string or a list of strings.');
      fields[key] = value.join('\n');
    }
  }
  const glossary = fields.GLOSSARY_JSON;
  if (!isObject(glossary)) throw new Error('glossary must be an object.');
  for (const [term, entry] of Object.entries(glossary)) {
    if (!term.trim() || !isObject(entry) || !['x', 'd', 's'].every(key => typeof entry[key] === 'string')) {
      throw new Error('Invalid glossary term: ' + JSON.stringify(term) + '. Use the text fields x, d, and s.');
    }
  }
  // introHtml, when given, replaces the plain-text intro with markup such as <strong>.
  if (fields.INTRO_HTML !== undefined) {
    if (typeof fields.INTRO_HTML !== 'string') throw new Error('introHtml must be a string.');
    fields.INTRO = fields.INTRO ?? '';
  }
  for (const key of ['TITLE', 'TYPE_AND_DATE', 'INTRO', ...htmlFields]) {
    if (typeof fields[key] !== 'string') throw new Error(nameOf(key) + ' must be a string.');
  }
  return fields;
}

function generateHtml(input) {
  const fields = normalizeFields(input);
  const labels = dictionaries[fields.LANGUAGE];
  const template = readFileSync(templatePath, 'utf8');
  return template.replace(/\{\{(ui\.)?(\w+)\}\}/g, (_, ui, key) => {
    if (ui) {
      if (!Object.hasOwn(labels, key)) throw new Error('Missing label: ' + key);
      return escapeHtml(labels[key]);
    }
    if (key === 'LANGUAGE') return fields.LANGUAGE;
    if (key === 'GLOSSARY_JSON') return JSON.stringify(fields.GLOSSARY_JSON).replace(/</g, '\\u003c');
    if (htmlFields.includes(key)) return fields[key];
    if (key === 'INTRO' && fields.INTRO_HTML !== undefined) return fields.INTRO_HTML;
    return escapeHtml(fields[key]);
  });
}

// Approximates the reader-visible text where the page marks glossary terms.
function visibleText(html) {
  return html
    .replace(/<(svg|math|code|pre|a|abbr|button|script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

// Splits HTML into its top-level <section> elements.
function topLevelSections(html) {
  const sections = [];
  let depth = 0, start = -1;
  for (const match of html.matchAll(/<(\/?)section\b[^>]*>/gi)) {
    if (!match[1]) {
      if (depth === 0) start = match.index + match[0].length;
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) sections.push(html.slice(start, match.index));
    }
  }
  return sections;
}

// Returns warnings about common authoring mistakes. They do not stop generation.
function lintContent(input) {
  const fields = normalizeFields(input);
  const warnings = [];
  const sections = fields.SECTIONS_HTML;
  if (!sections.trim()) warnings.push('sectionsHtml is empty.');
  const tops = topLevelSections(sections);
  if (sections.trim() && !tops.length) warnings.push('sectionsHtml has no <section> elements. Wrap each main topic in <section> with an <h2>.');
  tops.forEach((body, i) => {
    const first = body.replace(/<!--[\s\S]*?-->/g, '').trim().match(/^<([a-z0-9]+)/i);
    if (!first || first[1].toLowerCase() !== 'h2') warnings.push('Section ' + (i + 1) + ' does not start with an <h2>. The contents list and section links rely on it.');
  });
  const headings = (sections.match(/<h[2-6]\b/gi) || []).length;
  if (sections.trim() && headings < 2) warnings.push('The page has fewer than two headings, so the contents list stays hidden.');

  const ids = new Map();
  for (const [, id] of (sections + '\n' + fields.SOURCES_HTML).matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)) {
    ids.set(id, (ids.get(id) || 0) + 1);
  }
  for (const [id, count] of ids) {
    if (count > 1) warnings.push('The id "' + id + '" appears ' + count + ' times.');
    if (reservedIds.includes(id)) warnings.push('The id "' + id + '" is reserved by the template.');
  }

  const text = visibleText((fields.INTRO_HTML ?? escapeHtml(fields.INTRO)) + ' ' + sections);
  for (const term of Object.keys(fields.GLOSSARY_JSON)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp('(?<![\\p{L}\\p{N}_])' + escaped + '(?![\\p{L}\\p{N}_])', 'iu').test(text)) {
      warnings.push('Glossary term "' + term + '" does not appear in the article text. Use the article’s exact spelling as the key; text inside links, code, SVG, and math does not count.');
    }
  }

  for (const [svg] of sections.matchAll(/<svg\b[^>]*>/gi)) {
    if (!/\srole\s*=\s*["']img["']/i.test(svg) || !/\saria-label(ledby)?\s*=/i.test(svg)) {
      warnings.push('An <svg> lacks role="img" or an accessible name: ' + svg.slice(0, 80));
    }
  }
  // The page draws every tone in gray, so a caption that names a color matches nothing in the figure.
  const colorWords = /(?<![\p{L}])(red|green|blue|orange|purple|yellow|teal|pink|violet|vermelh[oa]s?|verdes?|azul|azuis|laranjas?|rox[oa]s?|amarel[oa]s?|lilás)(?![\p{L}])/iu;
  for (const [, caption] of sections.matchAll(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/gi)) {
    const word = visibleText(caption).match(colorWords);
    if (word) warnings.push('A caption names the color "' + word[1] + '". Point to the part by its label or position instead, since the page draws every tone in gray.');
  }
  const remote = sections.match(/<(img|script|link|iframe|video|audio|source)\b[^>]*\s(src|href)\s*=\s*["']https?:/gi);
  if (remote) warnings.push('The page loads ' + remote.length + ' remote resource(s), so it will not work offline.');

  const searchBars = (sections.match(/\sdata-search(?=[\s>=])/g) || []).length;
  const entries = (sections.match(/\sdata-entry(?=[\s>=])/g) || []).length;
  if (searchBars > 1) warnings.push('Only the first data-search bar is used.');
  if (searchBars && !entries) warnings.push('The page has a search bar but no elements with data-entry.');
  if (searchBars && entries && entries < 20) warnings.push('Search works best with about 20 entries or more. This page has ' + entries + '.');
  return warnings;
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const strict = args.includes('--strict');
    const files = args.filter(arg => arg !== '--strict');
    if (files.length !== 2) throw new Error('Usage: node generate.cjs content.json page.html [--strict]');
    const content = JSON.parse(readFileSync(files[0], 'utf8'));
    const warnings = lintContent(content);
    for (const warning of warnings) console.error('warning: ' + warning);
    if (strict && warnings.length) throw new Error(warnings.length + ' warning(s) with --strict. No page written.');
    writeFileSync(files[1], generateHtml(content), 'utf8');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { generateHtml, lintContent };
