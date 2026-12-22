'use strict';
// Link previews, structured data, robots.txt and sitemap.xml. They are for
// sharing and search only: the service worker doesn't keep them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const build = require('../../tools/build-sw.js');
const og = require('../../tools/make-og-image.js');

const ROOT = path.resolve(__dirname, '../..');
const SITE = 'https://xitas.github.io/unit-converter/';
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const meta = (attr, name) => {
  const m = html.match(new RegExp('<meta ' + attr + '="' + name.replace(/[:.]/g, '\\$&') + '" content="([^"]*)">'));
  return m && m[1];
};

test('a canonical link and Open Graph and Twitter tags with the full image address', () => {
  assert.match(html, new RegExp('<link rel="canonical" href="' + SITE + '">'));
  assert.equal(meta('property', 'og:url'), SITE);
  assert.equal(meta('property', 'og:type'), 'website');
  assert.equal(meta('property', 'og:title'), 'Unit Converter');
  assert.ok(meta('property', 'og:description').length > 50);
  assert.equal(meta('property', 'og:image'), SITE + og.FILE);
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '630');
  assert.equal(meta('property', 'og:image:alt'), og.ALT);
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  assert.equal(meta('name', 'description'), meta('property', 'og:description'));
});

test('og-image.png is a 1200 × 630 PNG', () => {
  const b = fs.readFileSync(path.join(ROOT, og.FILE));
  assert.equal(b.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [og.WIDTH, og.HEIGHT]);
  assert.ok(b.length < 300 * 1024, 'small enough for link previews');
});

test('WebApplication structured data that parses, matching the page', () => {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'JSON-LD present');
  const data = JSON.parse(m[1]);
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'WebApplication');
  assert.equal(data.name, 'Unit Converter');
  assert.equal(data.url, SITE);
  assert.equal(data.image, SITE + og.FILE);
  assert.equal(data.description, meta('name', 'description'));
  assert.equal(data.license, 'https://polyformproject.org/licenses/noncommercial/1.0.0/');
  assert.ok(Array.isArray(data.featureList) && data.featureList.length >= 5);
  // Data only: it never runs, and comes after the policy like everything else.
  assert.ok(html.indexOf('http-equiv="Content-Security-Policy"') < m.index);
});

test('robots.txt allows everything and points to the sitemap, which lists the site', () => {
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, new RegExp('^Sitemap: ' + SITE + 'sitemap\\.xml$', 'm'));
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.deepEqual(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (x) => x[1]), [SITE]);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

test('the service worker keeps none of these, nor the README media', () => {
  const kept = build.files();
  for (const f of ['og-image.png', 'robots.txt', 'sitemap.xml', 'README.md', 'LICENSE']) assert.ok(!kept.includes(f), f);
  assert.ok(!kept.some((f) => f.startsWith('media/')));
});
