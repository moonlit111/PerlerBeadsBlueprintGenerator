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
        await click('#exportBtn');
        const download = page.waitForEvent('download', { timeout: 15000 });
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
    assert.ok(await page.evaluate(() => document.fonts.check('16px "Pixel"') && document.fonts.check('700 16px "Pixel"')));
    const open = await layout();
    assert.ok(open.width >= 940 && open.height >= 700 && open.left <= 210 && open.right <= 235);
    const reference = await exportHash();
    const sheetLabels = await page.evaluate(() => {
        const p = BeadProject.create('作品名.png', 16, 12, BeadColors.ids);
        const opts = { grid: true, coords: true };
        const layout = BeadSheet.layout(p, opts, 0);
        const ctx = BeadFiles.canvas(layout.w, layout.h).getContext('2d');
        const labels = [];
        ctx.fillText = value => labels.push(value);
        BeadSheet.paint(ctx, p, [], layout, opts);
        return labels;
    });
    assert.ok(sheetLabels.includes('拼豆图纸工坊'));
    assert.ok(!sheetLabels.some(label => label.includes('作品名')));
    assert.ok(sheetLabels.includes('https://moonlit111.github.io/PerlerBeadsBlueprintGenerator/'));
    const sheets = await page.evaluate(() => {
        // Check all three stationery scales, with and without coordinates or a legend.
        return [[16, 12, false, true], [52, 29, true, false], [76, 12, true, true]].map(([w, h, coords, stats]) => {
            const p = BeadProject.create('花园'.repeat(45), w, h, BeadColors.ids);
            for (let i = 0; i < p.cells.length; i++) p.cells[i] = 1 + i % 15;
            const source = PatternView.renderExport(p, { grid: true, coords, stats, codes: true });
            const data = source.getContext('2d').getImageData(0, 0, source.width, source.height);
            const grid = BeadGeneration.scan({ source, data, allowed: p.allowed }, 'chart');
            const pixels = BeadGrid.sample(data, grid, 'chart');
            return grid.cols === w && grid.rows === h && pixels.every((rgb, i) =>
                rgb === parseInt(BeadColors.palette[p.cells[i]].hex.slice(1), 16));
        });
    });
    assert.deepEqual(sheets, [true, true, true]);
    const whiteBeads = await page.evaluate(() => [false, true].map(codes => {
        const p = BeadProject.create('White', 8, 6, BeadColors.ids);
        const white = BeadColors.byCode.get('T1');
        p.cells[1] = p.cells[29] = white;
        p.cells[26] = 8;
        const source = PatternView.renderExport(p, { grid:true, codes });
        const data = source.getContext('2d').getImageData(0, 0, source.width, source.height);
        const d = { source, data, allowed:p.allowed, brand:p.brand, w:p.w, h:p.h };
        d.grid = BeadGeneration.scan(d,'chart');
        return BeadGeneration.compute(d,BeadColors.palette).cells.every((id,i) => id === p.cells[i]);
    }));
    assert.deepEqual(whiteBeads, [true,true]);
    await click('#boardSettings');
    const mode = el('#content select').first(), paper = el('#content select').last();
    assert.equal(await mode.inputValue(), 'Clear');
    assert.equal(await paper.inputValue(), 'Theme');
    await mode.selectOption('Preview');
    assert.ok(await paper.isDisabled());
    await mode.selectOption('Clear');
    await paper.selectOption('Custom');
    await el('#content input[type=color]').fill('#162238');
    await click('#dialogActions .gold');
    await click('[data-ws=build]');
    await click('#boardSettings');
    assert.equal(await paper.inputValue(), 'Auto');
    await click('#closeModal');
    await click('[data-ws=editing]');
    await click('#boardSettings');
    assert.equal(await paper.inputValue(), 'Custom');
    await click('#closeModal');
    const guides = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 120;
        c.height = 60;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const dark = BeadColors.byCode.get('H7'), light = BeadColors.byCode.get('H1');
        const p = { w: 6, h: 3, cells: new Uint16Array(18) };
        p.cells.set([dark, dark, light, light], 7);
        const red = (x, y) => ctx.getImageData(x, y, 1, 1).data[0];
        const options = { grid: true, paper: '#162238' };
        PatternView.draw(ctx, p, 0, 0, 20, options);
        const result = {
            outline: red(20, 30) > red(40, 30),
            darkGrid: red(40, 30) > red(35, 30),
            lightGrid: red(80, 30) < red(75, 30),
            dot: red(10, 30) > red(6, 30),
        };
        PatternView.draw(ctx, p, 0, 0, 20, { ...options, grid: false });
        result.noGrid = red(40, 30) === red(35, 30) && red(10, 30) === red(6, 30);
        return result;
    });
    assert.deepEqual(guides, { outline: true, darkGrid: true, lightGrid: true, dot: true, noGrid: true });
    const scenes = new Set();
    const boards = new Set();
    const allSkins = ['sv-spring', 'sv-beach', 'sv-autumn', 'sv-winter', 'sv-mines', 'sv-island'];
    for (const name of allSkins) {
        await choose(name);
        boards.add(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--board').trim()));
        scenes.add(await el('#scenery').evaluate((canvas) => canvas.toDataURL()));
        await click('#themeToggle');
        boards.add(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--board').trim()));
        scenes.add(await el('#scenery').evaluate((canvas) => canvas.toDataURL()));
        assert.ok(await el('#undoBtn').isDisabled());
    }
    assert.equal(scenes.size, 12);
    assert.equal(boards.size, 12);
    assert.equal(await exportHash(), reference);
    await click('#boardSettings');
    await paper.selectOption('Theme');
    await click('#dialogActions .gold');
    // Verify cell fills never bleed across snapped grid seams at fractional zoom.
    const aligned = await page.evaluate(() => {
        const c = document.getElementById('mainCanvas');
        const ctx = c.getContext('2d');
        const p = BeadProject.create('chk', 10, 10, [1, 2]);
        const dark = BeadColors.byCode.get('H7');
        for (let j = 0; j < 10; j++)
            for (let i = 0; i < 10; i++)
                if ((i + j) % 2 === 0) p.cells[j * 10 + i] = dark;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const s = 11.636;
        const snap = (v) => Math.round(v * dpr) / dpr;
        const ox = snap(20.3), oy = snap(20.7);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
        PatternView.draw(ctx, p, ox, oy, s, {
            paper: '#ffffff', line: '#888888', grid: true, dpr,
            viewportWidth: c.clientWidth, viewportHeight: c.clientHeight,
        });
        const img = ctx.getImageData(0, 0, c.width, c.height).data;
        const pxAt = (px, py) => img[(py * c.width + px) * 4];
        const oxPx = Math.round(ox * dpr), oyPx = Math.round(oy * dpr);
        let bleed = 0;
        for (let j = 0; j < 10; j++) {
            const y0 = oyPx + Math.round(j * s * dpr), y1 = oyPx + Math.round((j + 1) * s * dpr);
            const cy = Math.floor((y0 + y1) / 2);
            for (let i = 0; i < 10; i++) {
                if ((i + j) % 2 === 0) continue;
                const x0 = oxPx + Math.round(i * s * dpr), x1 = oxPx + Math.round((i + 1) * s * dpr);
                if (i > 0 && pxAt(x0 + 1, cy) < 100) bleed++;
                if (i < 9 && pxAt(x1 - (dpr === 2 ? 2 : 1), cy) < 100) bleed++;
            }
        }
        return bleed;
    });
    assert.equal(aligned, 0);
    // Toggle once more so sv-island is in dark mode for the reload persistence assertion below.
    await click('#themeToggle');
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
    assert.ok(await el('body.dark[data-skin=sv-island]').isVisible());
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
    await choose('sv-beach');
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

async function testPrompts(browser) {
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 932, height: 710 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.context().setOffline(true);
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText: async (text) => { window.copied = text; } },
        });
    });
    const el = (selector) => page.locator(selector);
    const click = (selector) => el(selector).click();
    const copied = () => page.evaluate(() => window.copied);
    const select = async (button, ids) => {
        await click(button);
        await page.getByRole('button', { name: '取消全选', exact: true }).first().click();
        for (const id of ids) await click('#colorSelectList [data-id="' + id + '"]');
        await click('#dialogActions .gold');
    };
    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);
    await click('#copyPromptBtn');
    assert.equal(await el('#promptCols').inputValue(), '58');
    assert.equal(await el('#promptRows').inputValue(), '58');
    const initial = await el('#promptText').inputValue();
    assert.match(initial, /^按附图绘制/);
    assert.match(initial, /58 列 × 58 行/);
    assert.equal(initial.match(/#[0-9A-F]{6}/g), null);
    await click('#confirmCopyPromptBtn');
    assert.equal(await copied(), initial);
    assert.ok(await el('#undoBtn').isDisabled());

    await select('#managePaletteBtn', [1, 8]);
    await click('#copyPromptBtn');
    await el('#promptUsePalette').check();
    const restricted = await el('#promptText').inputValue();
    assert.match(restricted, /A1=#FAF4C8 A8=#FFDA45/);
    assert.equal(restricted.match(/#/g).length, 2);
    await click('#confirmCopyPromptBtn');
    assert.equal(await copied(), restricted);

    await click('[data-ws=generation]');
    await click('[data-preset="29"]');
    await el('#draftBrand').selectOption('COCO');
    await select('#selectColorsBtnTop', [2, 8, 10]);
    await el('#limit').fill('1');
    await click('#copyDraftPromptBtn');
    const draft = await el('#promptText').inputValue();
    assert.match(draft, /29 列 × 26 行/);
    assert.match(draft, /单色剪影/);
    assert.match(draft, /E01=#FFFFD5 E08=#FFDA45 D07=#F77C31/);
    await click('[data-prompt-bg="scene"]');
    assert.match(await el('#promptText').inputValue(), /包含完整背景并铺满全部方格/);
    assert.ok(await el('#promptConnected').isDisabled());
    await click('[data-prompt-bg="transparent"]');
    await el('#promptInput').fill('抱着草莓的小水獭');
    const preview = await el('#promptText').inputValue();
    assert.match(preview, /^请将「抱着草莓的小水獭」绘制/);
    await click('#confirmCopyPromptBtn');
    assert.equal(await copied(), preview);
    await click('#cancelDraft');

    const padded = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 40;
        canvas.height = 30;
        const ctx = canvas.getContext('2d');
        ctx.fillRect(16, 9, 5, 3);
        ctx.clearRect(18, 10, 1, 1);
        return canvas.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#imageInput', {
        name: 'padded.png', mimeType: 'image/png', buffer: Buffer.from(padded, 'base64'),
    });
    await el('#applyPromptSize').waitFor();
    const outputSize = () => page.evaluate(() => ['pixelGridCols', 'pixelGridRows'].map(
        (id) => document.getElementById(id).valueAsNumber
    ));
    assert.deepEqual(await outputSize(), [5, 3]);
    await click('#applyPromptSize');
    assert.deepEqual(await outputSize(), [29, 26]);
    await click('#restoreCanvas');
    await page.locator('#candidates button', { hasText: '40×30' }).click();
    assert.deepEqual(await outputSize(), [40, 30]);
    await click('#cancelDraft');

    // A prompt-sized integer enlargement preserves padding and samples the entire canvas.
    const aligned = await page.evaluate(() => {
        const canvas = BeadFiles.canvas(29 * 4, 26 * 4);
        canvas.getContext('2d').fillRect(4, 4, 27 * 4, 24 * 4);
        return canvas.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#imageInput', {
        name: 'aligned.png', mimeType: 'image/png', buffer: Buffer.from(aligned, 'base64'),
    });
    await click('#applyPromptSize');
    assert.deepEqual(await outputSize(), [29,26]);
    assert.equal(await el('#gridColsInput').inputValue(), '4');
    assert.equal(await el('#gridRowsInput').inputValue(), '4');
    assert.ok(await el('#undoImageBtn').isDisabled());
    await click('#cancelDraft');

    await page.setViewportSize({ width: 320, height: 648 });
    await click('[data-ws=generation]');
    await el('#mobilePalette').tap();
    await page.waitForFunction(() => !document.querySelector('#applyPixelGridBtn').disabled);
    assert.ok(await el('#applyPixelGridBtn').evaluate(b => {
        const rect = b.getBoundingClientRect();
        return rect.y > 0 && rect.bottom <= innerHeight && b.closest('#inspector') === document.activeElement;
    }));
    await page.keyboard.press('Tab');
    assert.ok(await el('#draftBrand').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await el('#applyPixelGridBtn').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Tab');
    assert.ok(await el('#draftBrand').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Escape');
    assert.ok(await el('#mobilePalette').evaluate(el => el === document.activeElement));
    await click('[data-ws=editing]');
    await page.evaluate(() => {
        navigator.clipboard.writeText = async () => { throw new Error('denied'); };
    });
    await el('#mobileToggle').tap();
    await el('#copyPromptBtn').tap();
    await click('#confirmCopyPromptBtn');
    assert.ok(await el('#promptText').evaluate((area) =>
        area.selectionStart === 0 && area.selectionEnd === area.value.length && area.getBoundingClientRect().right <= innerWidth
    ));
    await click('#closeModal');
    assert.deepEqual(errors, []);
    console.log('Offline prompt modal, customization, palette toggle and mobile fallback passed');
    await page.close();
}

async function testProjectLifecycle(browser) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const el = (selector) => page.locator(selector);
    const click = (selector) => el(selector).click();
    const ok = () => click('#dialogActions .gold');
    const saved = async () => {
        await page.waitForFunction(() => document.querySelector('#saved').textContent === i18n.t('saved'));
        return page.evaluate(() => BeadFiles.local());
    };
    const preview = () => page.waitForFunction(() => !document.querySelector('#applyPixelGridBtn').disabled);
    const language = async (name) => {
        await click('#languageBtn');
        await page.getByRole('button', { name, exact: true }).click();
    };
    // Simulate an initial storage failure. A later edit must retry without reloading.
    await page.addInitScript(() => {
        const open = indexedDB.open.bind(indexedDB);
        indexedDB.open = (...args) => {
            indexedDB.open = open;
            throw Error('Transient error');
        };
    });
    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);
    assert.equal(await el('#saved').textContent(), '未自动保存');
    await click('[data-ws=generation]');
    await preview();
    await language('English');
    assert.equal(await el('#saved').textContent(), 'Not saved');
    assert.match(await el('#draftInfo').textContent(), /Colors/);
    assert.equal(await el('#mainCanvas').getAttribute('aria-label'), 'Bead pattern');
    await language('日本語');
    await language('繁體中文（臺灣）');
    await language('繁體中文（香港）');
    await language('简体中文');
    await el('#limit').fill('292');
    await page.waitForFunction(() => document.querySelector('#draftInfo').textContent.includes('291'));
    assert.ok(await el('#applyPixelGridBtn').isDisabled());
    await el('#limit').fill('0');
    await preview();
    await click('[data-ws=editing]');
    await click('#rename');
    await el('#content input').fill('进度测试');
    await ok();
    await el('#colorSystem').selectOption('COCO');
    await click('[data-ws=build]');
    await el('#boardSize').fill('20');
    await el('#boardSize').press('Enter');
    await click('#complete');
    const before = await saved();
    assert.equal(before.size, 20);
    assert.deepEqual(before.done, [0]);
    await click('[data-ws=generation]');
    assert.equal(await el('#draftBrand').inputValue(), 'COCO');
    await click('#applyPixelGridBtn');
    await ok();
    assert.deepEqual(await saved(), before);

    // A completed board changes only after the stroke commits. Undo restores progress.
    const rect = await el('#mainCanvas').boundingBox();
    await page.mouse.click(rect.x + rect.width / 2 - 180, rect.y + rect.height / 2 - 180);
    assert.deepEqual((await saved()).done, []);
    await click('#undoBtn');
    assert.deepEqual(await saved(), before);
    const download = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file = await download;
    assert.equal(file.suggestedFilename(), '进度测试.beads.json');
    const buffer = await readFile(await file.path());
    assert.deepEqual(JSON.parse(buffer.toString()), before);
    await el('#projectInput').setInputFiles({
        name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 99}'),
    });
    await el('#toast').waitFor({ state: 'visible' });
    assert.match(await el('#toast').textContent(), /原图纸已保留/);
    assert.deepEqual(await saved(), before);
    await click('#redoBtn');
    assert.deepEqual((await saved()).done, []);
    await el('#projectInput').setInputFiles({
        name: file.suggestedFilename(), mimeType: 'application/json', buffer,
    });
    await ok();
    assert.deepEqual(await saved(), before);
    assert.ok(await el('#undoBtn').isDisabled());
    await click('[data-ws=generation]');
    await click('[data-preset="29"]');
    await click('#rotateRightBtn');
    await click('#undoImageBtn');
    await preview();
    assert.equal(await el('#pixelGridCols').inputValue(), '29');
    assert.equal(await el('#pixelGridRows').inputValue(), '26');
    await click('#cropBtn');
    const canvas = await el('#mainCanvas').boundingBox();
    const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
    await page.mouse.move(x - 90, y - 90);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 90);
    await page.mouse.up();
    await click('#confirmCropBtn');
    await preview();
    assert.ok(Number(await el('#pixelGridCols').inputValue()) < 29);
    await click('#cancelDraft');
    assert.deepEqual(await saved(), before);
    await click('[data-ws=identify]');
    await click('#mainCanvas');
    assert.match(await el('#pickedColorInfo').textContent(), /^#[0-9A-F]{6}$/);
    assert.equal(await el('#similarColorsList button').count(), 10);
    await el('#similarColorsList button').first().click();
    assert.equal(await el('#workspace').getAttribute('data-mode'), 'editing');
    await click('[data-tab=all]');
    const firstColor = el('#paletteUsed .swatch').first();
    await firstColor.click();
    assert.ok(await firstColor.evaluate((button) => document.activeElement === button));
    assert.equal(await firstColor.getAttribute('aria-pressed'), 'true');
    await click('#managePaletteBtn');
    await el('#colorSelectList .swatch').first().click();
    await ok();
    const restricted = await saved();
    assert.equal(restricted.allowed.length, before.allowed.length - 1);
    assert.deepEqual(restricted.cells, before.cells);
    await click('#undoBtn');
    assert.deepEqual(await saved(), before);
    assert.deepEqual(errors, []);
    console.log('Storage retry, five languages, draft isolation, board progress and project round-trip passed');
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
    const download = page.waitForEvent('download', { timeout: 15000 });
    await ok();
    const path = await (await download).path();
    await page.setInputFiles('#imageInput', path);
    await page.waitForSelector('#workspace[data-mode=generation]');
    await page.waitForFunction(() => !document.querySelector('#applyPixelGridBtn').disabled);
    assert.equal(await el('[data-kind=chart]').getAttribute('aria-pressed'), 'true');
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
    await page.emulateMedia({ media: 'print' });
    assert.ok(await el('#workspace').isHidden());
    assert.ok(await el('#print').isVisible());
    await page.emulateMedia({ media: 'screen' });
    await click('#exportBtn');
    await click('#dialogActions button:has-text("打印当前板")');
    assert.equal(await el('#print canvas').count(), 1);
    assert.match(await el('#print h3').first().textContent(), /#2 \/ 4/);
    await click('#statsBtn');
    const csv = page.waitForEvent('download');
    await click('#dialogActions .gold');
    const rows = (await readFile(await (await csv).path(), 'utf8')).trim().split(/\r?\n/);
    assert.equal(rows.shift(), 'MARD,System,Code,HEX,Count');
    assert.equal(rows.reduce((sum, row) => sum + Number(row.split(',').at(-1)), 0), 464);
    await click('#closeModal');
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

async function testNewWorkflows(browser) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.context().setOffline(true);
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText: async (text) => { window.copied = text; } },
        });
    });
    const el = (selector) => page.locator(selector);
    const click = (selector) => el(selector).click();
    const ok = () => click('#dialogActions .gold');
    const preview = () => page.waitForFunction(() => !document.querySelector('#applyPixelGridBtn').disabled);
    const saved = async () => {
        await page.waitForFunction(() => document.querySelector('#saved').textContent === '已保存');
        return page.evaluate(() => BeadFiles.local());
    };

    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);

    // 1. Perceptual matching, comparison modal, diff review bar, pins and undo.
    await click('[data-ws=generation]');
    await preview();
    await el('#limit').fill('12');
    await preview();
    await click('#compareColors');
    assert.equal(await el('.compareCard').count(), 2);
    assert.ok(await el('#showDifferences').isEnabled());
    await click('#showDifferences');
    assert.ok(await el('#reviewBar').isVisible());
    const firstMark = await el('#reviewText').textContent();
    assert.match(firstMark, /差异格 1\/.*→/);
    await click('#nextMark');
    assert.notEqual(await el('#reviewText').textContent(), firstMark);
    await page.keyboard.press('Escape');
    assert.ok(await el('#reviewBar').isHidden());

    await click('#compareColors');
    await click('.compareCard[data-choice=perceptual]');
    await preview();
    assert.equal(await el('[data-strategy=perceptual]').getAttribute('aria-pressed'), 'true');
    await click('#pinColors');
    await click('#colorSelectList [data-id="1"]');
    await ok();
    await preview();
    assert.match(await el('#pinColors').textContent(), /· 1$/);
    await click('#applyPixelGridBtn');
    await ok();
    const perceptualSaved = await saved();
    assert.equal(perceptualSaved.config.strategy, 'perceptual');
    assert.deepEqual(perceptualSaved.config.pins, ['A1']);
    await click('#undoBtn');
    assert.equal((await saved()).config.strategy, 'rgb');

    // 2. Edit inspection + drifted pixel art import + local grid correction.
    await click('#inspectEdit');
    assert.ok(await el('[data-issue=detached]').isEnabled());
    await click('[data-issue=detached]');
    assert.ok(await el('#reviewBar').isVisible());
    assert.match(await el('#reviewText').textContent(), /主图以外的格子 1\//);
    await click('#stopReview');
    assert.ok(await el('#reviewBar').isHidden());

    const driftedPng = await page.evaluate(() => {
        const c = BeadFiles.canvas(40, 20);
        const pen = c.getContext('2d');
        for (let y = 0; y < 20; y++) {
            const inset = y < 10 ? 4 : 0;
            for (let x = 0; x < 40; x++) {
                if (x < 10 + inset || x >= 20 - inset) {
                    pen.fillStyle = '#ffffff';
                    pen.fillRect(x, y, 1, 1);
                }
            }
        }
        return c.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#imageInput', {
        name: 'drifted.png',
        mimeType: 'image/png',
        buffer: Buffer.from(driftedPng, 'base64'),
    });
    await preview();
    await click('#advanced summary');
    await el('#gridColsInput').fill('10');
    await el('#gridRowsInput').fill('10');
    await el('#gridOffsetXInput').fill('0');
    await el('#gridOffsetYInput').fill('0');
    await click('#applyGridSettingsBtn');
    await preview();
    assert.match(await el('#draftInfo').textContent(), /疑似错位格 3/);
    await click('#inspectDraft');
    assert.ok(await el('[data-issue=drift]').isEnabled());
    await click('[data-issue=drift]');
    assert.equal(await el('#viewLabel').textContent(), '原图');
    await click('#stopReview');
    await el('#correctGrid').check();
    await preview();
    await click('#applyPixelGridBtn');
    await ok();
    const corrected = await saved();
    assert.equal(corrected.config.correct, true);
    assert.equal(corrected.cells[1], null);

    // 3. Per-board color progress, partial edit invalidation and legacy v1 import.
    const twoBoard = await page.evaluate(() => {
        const p = BeadProject.create('two-boards', 10, 5, [1, 2, 3]);
        p.size = 5;
        p.cells[0] = 1;
        p.cells[1] = 2;
        p.cells[2] = 3;
        p.cells[5] = 1;
        p.cells[6] = 2;
        return BeadFiles.pack(p);
    });
    // Strip new fields to verify legacy v1 project compatibility.
    const legacy = { ...twoBoard, done: [1] };
    delete legacy.doneColors;
    await el('#projectInput').setInputFiles({
        name: 'legacy.beads.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(legacy)),
    });
    await ok();
    const restoredLegacy = await saved();
    assert.deepEqual(restoredLegacy.done, [1]);
    assert.deepEqual(restoredLegacy.doneColors, {});

    await click('[data-ws=build]');
    assert.match(await el('#colorProgress').textContent(), /0 \/ 3/);
    assert.ok(await el('#finishColor').isDisabled());
    assert.equal(await el('#finishColor svg').count(), 1);
    await click('#nextColor');
    assert.ok(await el('#finishColor').isEnabled());
    const selectedCode = await el('#boardColor').inputValue();
    assert.notEqual(selectedCode, '0');
    await click('#finishColor');
    assert.match(await el('#colorProgress').textContent(), /1 \/ 3/);
    assert.equal(await el('#finishColor svg').count(), 1);
    assert.match(await el('#finishColor').textContent(), /取消此色完成/);
    assert.equal(await el('#paletteUsed .swatch.finished').count(), 1);
    const partialSaved = await saved();
    assert.equal(partialSaved.doneColors['0'].length, 1);
    assert.deepEqual(partialSaved.done, [1]);

    // 4. Personal color cards, stock, shortage order and local-only persistence.
    await click('[data-ws=editing]');
    await click('#supplies');
    await click('.cards summary');
    await el('#cardName').fill('测试色卡');
    await click('#saveCard');
    assert.match(await el('.cards').textContent(), /测试色卡 · MARD · 3/);
    assert.ok(await el('#copyOrder').isDisabled());
    await el('#stock-A1').fill('0');
    await el('#stock-A2').fill('50');
    // Leave A3 blank (unknown): only A1 should appear in the copied order.
    await el('#packSize').fill('100');
    assert.ok(await el('#copyOrder').isEnabled());
    await click('#copyOrder');
    const orderText = await page.evaluate(() => window.copied);
    assert.equal(orderText, 'MARD · 每包颗数 100\nA1 × 1 包');
    await click('#closeModal');

    // Reload and verify localStorage kept cards/stock while project export excludes them.
    await page.reload();
    await page.waitForFunction(() => !document.body.inert);
    const afterReload = await saved();
    assert.equal(afterReload.cards, undefined);
    assert.equal(afterReload.stock, undefined);
    assert.deepEqual(afterReload.doneColors, partialSaved.doneColors);

    await click('#supplies');
    assert.equal(await el('#stock-A1').inputValue(), '0');
    assert.equal(await el('#stock-A3').inputValue(), '');
    await click('.cards summary');
    await el('.cards .useCard').click();
    assert.ok(await el('#modal').isHidden());
    await click('#supplies');
    await click('.cards summary');
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('.cards button', { hasText: '删除' }).click();
    assert.doesNotMatch(await el('.cards').textContent(), /测试色卡/);
    await click('#closeModal');

    assert.deepEqual(errors, []);
    console.log('Perceptual compare, inspection/drift, per-color build progress and supplies passed');
    await page.close();
}

async function testSimplify(browser) {
    const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    page.setDefaultTimeout(5000);
    const el = selector => page.locator(selector);
    await page.goto(url);
    const data = await page.evaluate(() => {
        const p = BeadProject.create('Small shades', 12, 12, BeadColors.ids);
        const id = name => BeadColors.byCode.get(name);
        for (let i = 0; i < p.cells.length; i++) {
            const x = i % p.w, y = Math.floor(i / p.w);
            if ((x - 5.5) ** 2 + (y - 5.5) ** 2 < 30) p.cells[i] = id(y < 7 ? 'H2' : 'F2');
        }
        p.cells[50] = id('T1');
        p.cells[52] = id('H7');
        p.cells[55] = id('H7');
        p.cells[102] = id('F4');
        return BeadFiles.pack(p);
    });
    await page.setInputFiles('#projectInput', {
        name: 'rare.beads.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
    });
    await page.waitForFunction(() => document.getElementById('colorCountInfo').textContent === '5');
    await el('#statsBtn').click();
    await el('#content select').selectOption('rareOnly');
    assert.equal(await el('.material').count(), 3);
    await el('#dialogActions button').first().click();
    assert.ok(await el('.simplePreview').isVisible());
    assert.equal(await el('.simpleLine input:checked').count(), 2);
    await el('.simpleLine input:checked').first().uncheck();
    await el('.simplePreview button').last().click();
    await el('#closeModal').click();
    assert.equal(await el('#colorCountInfo').innerText(), '5');
    await el('#simplifyBtn').click();
    await page.setViewportSize({ width: 375, height: 720 });
    assert.ok(await el('.simplePreview').isVisible());
    assert.ok(await el('#content').evaluate(e => e.scrollWidth <= e.clientWidth));
    await el('#dialogActions .gold').click();
    assert.equal(await el('#colorCountInfo').innerText(), '3');
    await page.setViewportSize({ width: 1360, height: 820 });
    await el('#undoBtn').click();
    assert.equal(await el('#colorCountInfo').innerText(), '5');
    await page.close();
}

async function testImageAccuracy(browser) {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    await page.context().setOffline(true);
    const workers = [];
    page.on('worker', worker => workers.push(worker.url()));
    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);
    const native = await page.evaluate(() => {
        const photo = canvas => canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
        const original = studioCat(), w = original.width, h = original.height;
        const cat = BeadGeneration.compute({
            name:'Cat', source:original, data:photo(original), brand:'MARD', allowed:BeadColors.ids,
            w,h,kind:'pixel',grid:BeadGeneration.regular(original,w,h),method:'dominant',limit:0,
        },BeadColors.palette);
        const source = PatternView.renderExport(cat,{grid:true,coords:true,codes:true,stats:true});
        const d = { source, data:photo(source), allowed:cat.allowed, brand:cat.brand, w,h };
        d.grid = BeadGeneration.scan(d,'chart');
        const recovered = BeadGeneration.compute(d,BeadColors.palette);
        const dense = BeadProject.create('Dense',100,1000,BeadColors.ids);
        for (let i = 0; i < dense.cells.length; i++) dense.cells[i] = 1 + i % 12;
        const chart = PatternView.renderExport(dense,{grid:true,coords:true,stats:true,codes:false});
        const grid = BeadSheet.readGrid(photo(chart));
        return {
            beads: recovered.cells.filter(Boolean).length,
            same: recovered.cells.every((id,i) => id === cat.cells[i]),
            dense: [grid?.cols,grid?.rows],
        };
    });
    assert.deepEqual(native, {beads:950, same:true, dense:[100,1000]});
    const raster = await page.evaluate(() => {
        const canvas = BeadFiles.canvas(1280,1280), ctx = canvas.getContext('2d');
        for (let x = 0; x < 320; x++) for (let y = 0; y < 320; y++) {
            ctx.fillStyle = (x+y)%2 ? '#000' : '#fff';
            ctx.fillRect(x*4,y*4,4,4);
        }
        return canvas.toDataURL().split(',')[1];
    });
    const file = {name:'large.png', mimeType:'image/png', buffer:Buffer.from(raster,'base64')};
    await page.setInputFiles('#imageInput',file);
    await page.waitForSelector('#workspace[data-mode=generation]');
    assert.equal(workers.length,1);
    const status = await page.textContent('#pixelGridStatus');
    assert.match(status, /320 × 320/);
    assert.doesNotMatch(status, /100%/);
    await page.click('#cancelDraft');
    await page.evaluate(() => { window.Worker = class extends Worker { postMessage() {} }; });
    await page.setInputFiles('#imageInput',file);
    await page.click('#dialogActions button');
    assert.equal(await page.getAttribute('#workspace','data-mode'),'editing');
    await page.evaluate(() => { window.Worker = undefined; });
    await page.setInputFiles('#imageInput',file);
    await page.waitForSelector('#workspace[data-mode=generation]');
    assert.equal(await page.textContent('#pixelGridStatus'), status);
    await page.close();
}

async function testSaveConflicts(browser) {
    const context = await browser.newContext();
    await context.setOffline(true);
    async function open(fail = false) {
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        if (fail) await page.addInitScript(() => {
            const original = indexedDB.open.bind(indexedDB);
            indexedDB.open = () => {
                indexedDB.open = original;
                throw Error('Could not open');
            };
        });
        await page.goto(url);
        await page.waitForFunction(() => !document.body.inert);
        return page;
    }
    async function rename(page, name, key) {
        await page.click('#rename');
        await page.fill('#content input',name);
        await page.click('#dialogActions .gold');
        await page.waitForFunction(key => document.querySelector('#saved').textContent === i18n.t(key),key);
    }
    const active = await open();
    await active.evaluate(() => {
        window.imageWrites = 0;
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function(data,key) {
            if (key === 'currentSource') window.imageWrites++;
            return put.call(this,data,key);
        };
    });
    await rename(active, 'First', 'saved');
    const old = await open();
    await rename(active, 'Second', 'saved');
    assert.equal(await active.evaluate(() => window.imageWrites), 1);
    assert.match(await active.evaluate(async () => (await BeadFiles.local()).source), /^data:image\/png;base64,/);
    await rename(old, 'Stale', 'saveConflict');
    const unread = await open(true);
    await rename(unread, 'Unloaded', 'saveConflict');
    for (const page of [old,unread]) {
        assert.equal(await page.evaluate(async () => (await BeadFiles.local()).name), 'Second');
        await page.click('#projectBtn');
        const downloading = page.waitForEvent('download');
        await page.click('#content button.gold');
        const pack = JSON.parse(await readFile(await (await downloading).path()));
        assert.equal(pack.name, page === old ? 'Stale' : 'Unloaded');
    }
    // A v1 record with the embedded PNG and no local revision must still load.
    await active.evaluate(async () => {
        const packed = await BeadFiles.local();
        await new Promise((resolve,reject) => {
            const req = indexedDB.open('perler-workshop',1);
            req.onsuccess = () => {
                const db = req.result;
                const tx = db.transaction('projects','readwrite');
                const store = tx.objectStore('projects');
                store.delete('currentVersion');
                store.delete('currentSource');
                store.put(packed,'current');
                tx.oncomplete = () => { db.close(); resolve(); };
                tx.onabort = () => reject(tx.error);
            };
            req.onerror = () => reject(req.error);
        });
    });
    const legacy = await open();
    assert.equal(await legacy.textContent('#saved'),'已保存');
    await rename(legacy,'Upgraded','saved');
    assert.equal(await legacy.evaluate(async () => (await BeadFiles.local()).name),'Upgraded');
    await context.close();
}

async function testExactDrawing(browser) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.context().setOffline(true);
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => { window.copied = text; } },
    }));
    const el = selector => page.locator(selector);
    const click = selector => el(selector).click();
    const download = async selector => {
        const result = page.waitForEvent('download');
        await click(selector);
        return readFile(await (await result).path());
    };
    const saved = () => page.waitForFunction(() => document.querySelector('#saved').textContent === i18n.t('saved'));
    await page.goto(url);
    await page.waitForFunction(() => !document.body.inert);
    await click('#copyPromptBtn');
    await click('[data-format=layers]');
    await el('#design-fixed').check();
    assert.ok(await el('#designCopy').isDisabled());
    await el('#design-width').fill('50');
    await el('#design-height').fill('56');
    await el('#design-subject').fill('草莓小兔');
    const target = JSON.parse(await download('#designSpec'));
    assert.deepEqual(target.occupied, [50,56]);
    assert.equal(target.maxColors, 12);
    assert.equal(target.margin, 1);
    await click('#designCopy');
    assert.match(await page.evaluate(() => window.copied), /草莓小兔[\s\S]*50 × 56/);
    const path = resolve(__dirname, '../examples/strawberry-bunny.json');
    await page.setInputFiles('#designFile', path);
    await el('#applyDesign:enabled').waitFor();
    assert.match(await el('#designStatus').textContent(), /50 × 56.*12.*2304.*1/);
    assert.deepEqual(await el('.designPreview canvas').evaluate(c => [c.width,c.height]), [58,58]);
    const png = await download('#designNative');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [58,58]);
    await el('#designJSON').fill('{}');
    assert.ok(await el('#applyDesign').isDisabled());
    assert.equal(await el('.designPreview canvas').count(), 0);
    await el('#designStatus.designError').waitFor();
    await page.setInputFiles('#designFile', path);
    await click('#applyDesign');
    await saved();
    const stored = await page.evaluate(() => BeadFiles.local());
    const expected = require('../bead-design.js').render(await readFile(path,'utf8'),target);
    assert.deepEqual(stored, require('../files.js').pack(expected.project));
    await page.reload();
    await saved();
    assert.equal(await el('#colorCountInfo').innerText(), '12');
    await page.setViewportSize({ width: 320, height: 648 });
    await click('#mobileToggle');
    await click('#copyPromptBtn');
    await click('[data-format=rows]');
    assert.ok(await el('#content').evaluate(e => e.scrollWidth <= e.clientWidth));
    await el('#design-w').fill('4');
    await el('#design-h').fill('3');
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('denied'); }; });
    await click('#designCopy');
    assert.ok(await el('#designPrompt').evaluate(e => e.selectionEnd === e.value.length && e.value.length > 0));
    assert.ok(await el('#content .designError').isVisible());
    await click('#designImport');
    const matrix = line => JSON.stringify({name:'Tiny',key:{A:'A8'},rows:['....', line, '....']});
    await el('#designJSON').fill(matrix('.A.'));
    await el('#designStatus.designError').waitFor();
    assert.match(await el('#designStatus').textContent(), /第 2 行.*3.*4/);
    assert.ok(await el('#applyDesign').isDisabled());
    await el('#designJSON').fill(matrix('.AA.'));
    await el('.designPreview canvas').waitFor();
    assert.ok(await el('#content').evaluate(e => e.scrollWidth <= e.clientWidth));
    await click('#applyDesign');
    await click('#closeModal');
    assert.deepEqual(await page.evaluate(() => BeadFiles.local()), stored);
    assert.deepEqual(errors, []);
    await page.close();
}

(async () => {
    const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
    try {
        await testExactDrawing(browser);
        await testSaveConflicts(browser);
        await testImageAccuracy(browser);
        await testSimplify(browser);
        await testAppearance(browser);
        await testPrompts(browser);
        await run(browser);
        await testProjectLifecycle(browser);
        await testNewWorkflows(browser);
    } finally {
        await browser.close();
    }
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
