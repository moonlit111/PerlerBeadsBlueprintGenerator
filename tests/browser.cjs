// Optional integration suite. Requires Playwright and its Chromium browser.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');

const url = pathToFileURL(process.argv[2] || resolve(__dirname, '../index.html')).href;

async function testAppearance(browser) {
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (req) => {
        if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    await page.context().setOffline(true);
    const el = (selector) => page.locator(selector);
    const click = (selector) => el(selector).click();
    const layout = () => page.evaluate(() => new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve({
            width: document.querySelector('#mainCanvas').clientWidth,
            height: document.querySelector('#mainCanvas').clientHeight,
            left: document.querySelector('#editToolbar').clientWidth,
            right: document.querySelector('#palettePanel').clientWidth,
        })))
    ));
    const exportHash = async () => {
        const download = page.waitForEvent('download');
        await click('#exportBtn');
        await click('#dialogActions .gold');
        const file = await (await download).path();
        return createHash('sha256').update(await readFile(file)).digest('hex');
    };
    const choose = async (name) => {
        await click('#skinBtn');
        await click('.theme-card[data-skin="' + name + '"]');
        assert.equal(await el('body').getAttribute('data-skin'), name);
    };

    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);
    await page.evaluate(() => document.fonts.ready);
    const open = await layout();
    assert.ok(open.width >= 940 && open.height >= 700 && open.left <= 210 && open.right <= 235);
    const reference = await exportHash();
    const scenes = new Set();
    for (const name of ['farm', 'blocks', 'coast', 'arcade', 'garden']) {
        await choose(name);
        await click('#themeToggle');
        scenes.add(await el('#scenery').evaluate((canvas) => canvas.toDataURL()));
        assert.equal(await exportHash(), reference);
        assert.ok(await el('#undoBtn').isDisabled());
    }
    assert.equal(scenes.size, 5);
    await click('#leftPanelToggle');
    const leftClosed = await layout();
    assert.ok(leftClosed.width > open.width && !leftClosed.left && leftClosed.right);
    await click('#rightPanelToggle');
    const closed = await layout();
    assert.ok(closed.width > leftClosed.width && !closed.left && !closed.right);
    await click('[data-ws=generation]');
    assert.ok(await el('#genToolbar').isVisible());
    assert.ok(await el('#gridSettingsSection').isVisible());
    await click('#rightPanelToggle');
    await click('[data-ws=editing]');
    assert.deepEqual(await layout(), closed);
    await page.reload();
    await page.waitForFunction(() => !document.body.inert);
    assert.deepEqual(await layout(), closed);
    assert.ok(await el('body.dark[data-skin=garden]').isVisible());
    await click('#expand');
    assert.ok(await el('#scenery').isHidden());
    await page.keyboard.press('Escape');
    assert.deepEqual(await layout(), closed);
    await click('#leftPanelToggle');
    assert.ok(await el('#editToolbar').isVisible() && await el('#palettePanel').isHidden());
    await click('[data-ws=generation]');
    assert.ok(await el('#genToolbar').isVisible() && await el('#gridSettingsSection').isHidden());
    await click('[data-ws=editing]');
    await page.setViewportSize({ width: 320, height: 640 });
    assert.ok(await el('#rightPanelToggle').isHidden());
    await choose('blocks');
    await el('#mobilePalette').tap();
    await click('[data-tab=all]');
    await el('#search').fill('A15');
    await el('#paletteUsed .swatch').first().tap();
    assert.ok(await el('#inspector').isHidden());
    await page.setViewportSize({ width: 1440, height: 900 });
    assert.ok(await el('#palettePanel').isHidden());
    await click('#rightPanelToggle');
    await el('#search').fill('');
    assert.ok(await el('#paletteUsed').evaluate((div) => div.clientHeight > 100 && div.scrollHeight > div.clientHeight));
    await el('#paletteUsed .swatch').last().click();
    assert.ok(await el('#statsBtn').evaluate((button) => button.getBoundingClientRect().bottom <= innerHeight));
    assert.deepEqual(errors, []);
    console.log('Offline themes, PNG equality, panel preferences and mobile palette passed', open, closed);
    await page.close();
}

async function run(browser) {
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const el = (selector) => page.locator(selector);
    const click = (selector) => el(selector).click();
    const ok = () => click('#dialogActions .gold');
    const expectCount = async (n) =>
        page.waitForFunction(
            (expected) => document.querySelector('#beadCount').textContent.replace(/\D/g, '') === String(expected),
            n
        );
    const saved = async () => {
        await page.waitForFunction(() => document.querySelector('#saved').textContent === '已保存');
        return page.evaluate(() => BeadFiles.local());
    };
    await page.goto(url);
    await expectCount(950);
    const first = await el('#mainCanvas').boundingBox();
    const y = first.y + 35;
    await page.mouse.move(first.x + first.width / 2 - 90, y);
    await page.mouse.down();
    await page.mouse.move(first.x + first.width / 2 + 90, y, { steps: 5 });
    await page.mouse.up();
    const edited = await saved();
    assert.ok(edited.locked.filter(Boolean).length > 10);
    await click('#undoBtn');
    await expectCount(950);
    await click('#redoBtn');
    await click('[data-tool=merge]');
    await ok();
    const merged = await saved();
    edited.locked.forEach((lock, i) => {
        if (lock) assert.equal(merged.cells[i], edited.cells[i]);
    });
    await click('[data-ws=generation]');
    await click('[data-preset="29"]');
    await click('#applyPixelGridBtn');
    await ok();
    await page.waitForFunction(() => document.querySelector('#canvasSizeInfo').textContent === '29 × 26');
    await click('#undoBtn');
    assert.deepEqual((await saved()).cells, merged.cells);

    const png = await page.evaluate(() => {
        const src = BeadFiles.canvas(180, 120);
        const pen = src.getContext('2d');
        getAllColors()
            .slice(0, 15)
            .forEach((c, i) => {
                pen.fillStyle = c.hex;
                pen.fillRect(i * 12, 0, 12, 120);
            });
        return src.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#imageInput', {
        name: 'stripes.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png, 'base64'),
    });
    await el('#pixelGridCols').fill('45');
    await click('#applyPixelGridBtn');
    await ok();
    await expectCount(1350);
    assert.ok(await el('#undoBtn').isDisabled());
    const pattern = await saved();
    for (let i = 1; i <= 15; i++) assert.equal(pattern.cells.filter((id) => id === 'A' + i).length, 90);
    await page.reload();
    await expectCount(1350);
    await click('#statsBtn');
    assert.equal(await el('.material').count(), 15);
    await click('#closeModal');
    await click('#exportBtn');
    const download = page.waitForEvent('download');
    await ok();
    const path = await (await download).path();
    await page.setInputFiles('#imageInput', path);
    await click('[data-kind=chart]');
    await click('#applyPixelGridBtn');
    await ok();
    assert.deepEqual((await saved()).cells, pattern.cells);
    await click('[data-ws=build]');
    assert.equal(await el('#boardList option').count(), 4);
    await click('#complete');
    await click('#next');
    await expectCount(464);
    assert.deepEqual((await saved()).done, [0]);
    await page.evaluate(() => {
        window.print = () => {};
    });
    await click('#exportBtn');
    await click('#dialogActions button:has-text("PDF")');
    assert.equal(await el('#print canvas').count(), 4);
    assert.equal(await el('#print p').count(), 15);
    await click('[data-ws=editing]');
    await click('#blankBtn');
    await ok();
    await ok();
    await expectCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await el('#mainCanvas').tap();
    await expectCount(1);
    await click('#mobileToggle');
    await click('[data-tool=eraser]');
    await el('#mainCanvas').tap();
    await expectCount(0);
    await click('#mobileUndo');
    await expectCount(1);
    assert.deepEqual(errors, []);
    console.log('Browser checks passed');
}

(async () => {
    const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
    try {
        await testAppearance(browser);
        await run(browser);
    } finally {
        await browser.close();
    }
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
