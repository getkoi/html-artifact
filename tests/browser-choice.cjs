const assert = require('node:assert/strict');
const test = require('node:test');
const { launchBrowser } = require('../skills/html-artifact/scripts/check.cjs');

// A stand-in for playwright.chromium that launches only what `works` accepts.
function fakeChromium(works) {
  const tried = [];
  return {
    tried,
    async launch(options) {
      tried.push(options.channel || options.executablePath || 'bundled');
      if (works(options)) return { options };
      throw new Error('not available\nsecond line');
    }
  };
}

function withEnv(values, run) {
  const saved = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  return Promise.resolve(run()).finally(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
}

const noChoice = { CHECK_BROWSER: undefined, PLAYWRIGHT_CHANNEL: undefined };

test('prefers Chrome, then Edge, before anything else', () => withEnv(noChoice, async () => {
  const chromium = fakeChromium(options => options.channel === 'msedge');
  const { name } = await launchBrowser(chromium);
  assert.equal(name, 'Microsoft Edge');
  assert.deepEqual(chromium.tried.slice(0, 2), ['chrome', 'msedge']);
}));

test("falls back to Playwright's own Chromium last", () => withEnv(noChoice, async () => {
  const chromium = fakeChromium(options => !options.channel && !options.executablePath);
  const { name } = await launchBrowser(chromium);
  assert.equal(name, "Playwright's Chromium");
  assert.equal(chromium.tried.at(-1), 'bundled');
}));

test('reports every failure when nothing launches', () => withEnv(noChoice, async () => {
  const { browser, failures } = await launchBrowser(fakeChromium(() => false));
  assert.equal(browser, undefined);
  assert.match(failures[0], /^Google Chrome: not available$/);
}));

test('CHECK_BROWSER picks a channel or a path, and nothing else is tried', async () => {
  await withEnv({ CHECK_BROWSER: 'msedge', PLAYWRIGHT_CHANNEL: undefined }, async () => {
    const chromium = fakeChromium(() => true);
    await launchBrowser(chromium);
    assert.deepEqual(chromium.tried, ['msedge']);
  });
  await withEnv({ CHECK_BROWSER: '/opt/brave/brave', PLAYWRIGHT_CHANNEL: undefined }, async () => {
    const chromium = fakeChromium(() => false);
    const { failures } = await launchBrowser(chromium);
    assert.deepEqual(chromium.tried, ['/opt/brave/brave']);
    assert.equal(failures.length, 1);
  });
});
