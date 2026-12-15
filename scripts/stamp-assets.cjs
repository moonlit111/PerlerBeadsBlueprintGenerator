#!/usr/bin/env node
// Stamps local stylesheet, script and font URLs with a short content hash (?v=...)
// so browsers never serve stale cached JS/CSS/themes after updates while still working on file://.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const hashOf = (rel) =>
    crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex').slice(0, 8);

const stylePath = path.join(root, 'style.css');
const styleBefore = fs.readFileSync(stylePath, 'utf8');
const styleAfter = styleBefore.replace(
    /url\((assets\/fusion\.woff2)(?:\?v=[a-f0-9]+)?\)/g,
    (_, file) => `url(${file}?v=${hashOf(file)})`
);
if (styleAfter !== styleBefore) fs.writeFileSync(stylePath, styleAfter, 'utf8');

const htmlPath = path.join(root, 'index.html');
const htmlBefore = fs.readFileSync(htmlPath, 'utf8');
const htmlAfter = htmlBefore.replace(
    /((?:href|src)=")([^"?]+\.(?:css|js))(?:\?v=[a-f0-9]+)?(")/g,
    (_, pre, file, post) => `${pre}${file}?v=${hashOf(file)}${post}`
);
if (htmlAfter !== htmlBefore) fs.writeFileSync(htmlPath, htmlAfter, 'utf8');

console.log('Stamped cache-busting hashes in index.html and style.css');
