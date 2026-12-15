#!/usr/bin/env node
// Packs theme background images from assets/themes/<id>.{png,webp,jpg}
// into scenery-assets.js so index.html works offline via file:// without tainting canvas.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'assets', 'themes');
const out = path.join(root, 'scenery-assets.js');
const bases = ['sv-spring', 'sv-beach', 'sv-autumn', 'sv-winter', 'sv-mines', 'sv-island'];
const ids = bases.flatMap((id) => [id, `${id}-night`]);
const mimes = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

const entries = [];
for (const id of ids) {
    let found = null;
    for (const ext of Object.keys(mimes)) {
        const candidate = path.join(dir, id + ext);
        if (fs.existsSync(candidate)) {
            found = { file: candidate, mime: mimes[ext] };
            break;
        }
    }
    if (!found) continue;
    const base64 = fs.readFileSync(found.file).toString('base64');
    entries.push(`    '${id}': 'data:${found.mime};base64,${base64}',`);
}

const content = [
    '// Custom pixel-art scene backgrounds packed as data URLs for offline file:// use.',
    '// Place generated PNG/WebP/JPG images in assets/themes/<skin-id>.* and run:',
    '//   node scripts/pack-themes.cjs',
    'const STUDIO_SCENES = {',
    ...entries,
    '};',
    '',
].join('\n');

fs.writeFileSync(out, content, 'utf8');
console.log(`Packed ${entries.length} / ${ids.length} theme scene(s) into scenery-assets.js`);
