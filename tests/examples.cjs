// Generates each bundled example with no warnings allowed, then runs the skill's
// browser check on it. Run from the repository root after installing Playwright.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readdirSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { tmpdir } = require('node:os');
const { generateHtml, lintContent } = require('../skills/html-artifact/scripts/generate.cjs');

const skill = resolve(__dirname, '../skills/html-artifact');
const out = mkdtempSync(join(tmpdir(), 'examples-'));
let failed = 0;
for (const name of readdirSync(join(skill, 'examples')).filter(file => file.endsWith('.json'))) {
  const content = require(join(skill, 'examples', name));
  const warnings = lintContent(content);
  if (warnings.length) {
    failed++;
    console.error(`${name}: ${warnings.join(' | ')}`);
    continue;
  }
  const page = join(out, name.replace(/\.json$/, '.html'));
  writeFileSync(page, generateHtml(content));
  try {
    execFileSync(process.execPath, [join(skill, 'scripts/check.cjs'), page], { stdio: 'pipe', env: process.env });
    console.log(`${name}: all checks passed`);
  } catch (error) {
    failed++;
    console.error(`${name}:\n${error.stdout}${error.stderr}`);
  }
}
if (failed) process.exitCode = 1;
