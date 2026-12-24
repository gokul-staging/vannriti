// Keep indexing, sitemap and social links aligned with the live host.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';

const pages = 'https://gokul-staging.github.io/vannriti/';
const custom = 'https://vannriti.shop/';
const mode = process.argv[2];
if (!['pages', 'custom'].includes(mode)) throw new Error('Choose pages or custom.');
const base = mode === 'custom' ? custom : pages;
const path = file => new URL('../docs/' + file, import.meta.url);
for (const name of ['index.html', 'robots.txt', 'sitemap.xml']) {
  const file = path(name);
  const text = readFileSync(file, 'utf8');
  writeFileSync(file, text.replaceAll(mode === 'custom' ? pages : custom, base));
}
const config = path('CNAME');
if (mode === 'custom') writeFileSync(config, new URL(base).hostname + '\n');
else if (existsSync(config) && readFileSync(config, 'utf8').trim() === new URL(custom).hostname) unlinkSync(config);
console.log('Site address set to', base);
