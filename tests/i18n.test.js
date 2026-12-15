const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { translations, i18n } = require('../i18n.js');

test('all languages cover HTML labels and preserve translation placeholders', () => {
    const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
    const labels = [...html.matchAll(/data-i18n(?:-title|-label)?="([^"]+)"/g)].map((match) => match[1]);
    const slots = (s) => (s.match(/\{\w+\}/g) || []).sort();
    for (const lang of Object.keys(i18n.languages)) {
        const dictionary = translations[lang];
        for (const key of labels) assert.ok(dictionary[key], lang + ' ' + key);
        for (const [key, text] of Object.entries(translations['zh-CN'])) {
            assert.ok(dictionary[key], lang + ' ' + key);
            assert.deepEqual(slots(dictionary[key]), slots(text), lang + ' ' + key);
        }
    }
    assert.equal(translations['zh-HK'].tool_eraser, '擦膠');
    assert.equal(translations['zh-TW'].tool_eraser, '橡皮擦');
});
