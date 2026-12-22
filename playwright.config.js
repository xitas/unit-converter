'use strict';
// Browser tests: Chromium and Firefox, each from file:// and from the local
// server that behaves like GitHub Pages (tools/server.js).
const path = require('path');
const { pathToFileURL } = require('url');
const { defineConfig } = require('@playwright/test');

const PORT = 4173;
const FILE_URL = pathToFileURL(path.join(__dirname, 'index.html')).href;
const SERVER_URL = 'http://127.0.0.1:' + PORT + '/unit-converter/';

// Over file:// only what can differ there runs: loading the scripts, the
// policy, storage, links (and, later, the service worker being absent).
// Everything else depends only on the page, so it runs over the server.
const FILE_SPECS = ['app.spec.js', 'privacy.spec.js', 'theme.spec.js', 'link.spec.js', 'pairs.spec.js', 'offline.spec.js', 'console.spec.js'];

const project = (browserName, where) => ({
  name: browserName + '-' + where,
  use: { browserName, baseURL: where === 'file' ? FILE_URL : SERVER_URL },
  ...(where === 'file' ? { testMatch: FILE_SPECS } : {})
});

module.exports = defineConfig({
  testDir: 'tests/browser',
  outputDir: 'test-results',
  timeout: 15000,
  expect: { timeout: 5000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  // Kept only for failing tests; CI uploads them from test-results/.
  // Service workers are blocked, so they can't change what other tests
  // see; the offline, update and install tests allow them with
  // test.use({ serviceWorkers: 'allow' }).
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', serviceWorkers: 'block' },
  webServer: {
    command: 'node tools/server.js ' + PORT,
    url: SERVER_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  },
  projects: [
    project('chromium', 'file'),
    project('chromium', 'server'),
    project('firefox', 'file'),
    project('firefox', 'server')
  ]
});
