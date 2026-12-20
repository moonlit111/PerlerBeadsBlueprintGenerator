#!/usr/bin/env node
// Node 22+ (zlib.crc32). No browser, native libraries or network required.
const fs = require('node:fs');
const path = require('node:path');
const { crc32, deflateSync } = require('node:zlib');
const design = require('../../../bead-design.js');
const files = require('../../../files.js');
const { i18n } = require('../../../i18n.js');

function uint(n) {
    const value = Buffer.alloc(4);
    value.writeUInt32BE(n);
    return value;
}
function chunk(type, data) {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
}
function png({ w, h, cells }, scale) {
    const width = w * scale, height = h * scale;
    if (!Number.isInteger(scale) || !files.validImage(width, height)) throw Error('imageLimit');
    const rgba = files.palette.map(c => c ? parseInt(c.hex.slice(1) + 'ff', 16) : 0);
    const stride = 1 + width * 4;
    const raw = Buffer.alloc(height * stride); // filter 0, RGBA8, non-interlaced
    for (let y = 0; y < height; y++) {
        const row = Math.floor(y / scale) * w;
        for (let x = 0; x < width; x++)
            raw.writeUInt32BE(rgba[cells[row + Math.floor(x / scale)]], y * stride + 1 + 4 * x);
    }
    const header = Buffer.concat([uint(width), uint(height), Buffer.from([8,6,0,0,0])]);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'), chunk('IHDR',header),
        chunk('IDAT',deflateSync(raw)), chunk('IEND',Buffer.alloc(0))]);
}
function read(file) {
    if (fs.statSync(file).size > design.maxLength) throw Error('designBudget');
    return fs.readFileSync(file, 'utf8');
}
try {
    const [target, drawing, folder] = process.argv.slice(2);
    if (!target || !drawing || !folder) throw Error('Usage: node render.cjs target.json design.json output-directory');
    const spec = design.parse(read(target));
    const { project, stats } = design.render(read(drawing), spec);
    const scale = spec.previewScale ?? Math.max(1, Math.min(16, Math.floor(1024 / Math.max(project.w, project.h))));
    const output = {
        'result.beads.json': JSON.stringify(files.pack(project)),
        'native.png': png(project, 1),
        'preview.png': png(project, scale),
    };
    fs.mkdirSync(folder, {recursive:true});
    for (const [name, data] of Object.entries(output)) fs.writeFileSync(path.join(folder, name), data);
    console.log(JSON.stringify({ grid: [project.w,project.h], ...stats, scale }));
} catch (err) {
    console.error(i18n.t(err.message, err.params));
    process.exitCode = 1;
}
