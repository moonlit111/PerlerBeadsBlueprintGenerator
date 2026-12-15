// Optional diagnostic. No timing thresholds in the test suite.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

async function benchmark(browser, path) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(resolve(path)).href);
    await page.waitForFunction(() => !document.body.inert);
    const results = await page.evaluate(() => {
        let seed = 1;
        const pixels = Int32Array.from({ length: 100_000 }, () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
            return seed >>> 8;
        });
        const { palette, ids } = BeadFiles;
        return [0, 12].map((limit) => {
            const times = [];
            for (let i = 0; i < 8; i++) {
                const start = performance.now();
                BeadGrid.match(pixels, palette, ids, limit);
                if (i) times.push(performance.now() - start);
            }
            return {
                cells: pixels.length,
                palette: ids.length,
                limit: limit || 'all',
                medianMs: Number(times.sort((a, b) => a - b)[3].toFixed(1)),
            };
        });
    });
    console.log(path);
    console.table(results);
    await page.close();
}

(async () => {
    const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
    try {
        const paths = process.argv.slice(2);
        if (!paths.length) paths.push(resolve(__dirname, '../index.html'));
        for (const path of paths) await benchmark(browser, path);
    } finally {
        await browser.close();
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
