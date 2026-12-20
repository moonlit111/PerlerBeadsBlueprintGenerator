// Data-only import. The same renderer and limits apply in the app and in the skill.
const BeadDesign = (() => {
    const colors = typeof module === 'undefined' ? BeadColors : require('./colors.js');
    const project = typeof module === 'undefined' ? BeadProject : require('./project.js');
    const painter = typeof module === 'undefined' ? BeadPainter : require('./bead-painter.js');
    const { check, target, validate } = typeof module === 'undefined' ? BeadValidator : require('./bead-validator.js');
    const maxLength = 2_000_000;
    const record = obj => !!obj && typeof obj === 'object' && !Array.isArray(obj);
    const fields = (obj, allowed) => record(obj) && Object.keys(obj).every(k => allowed.includes(k));

    function parse(text) {
        check(typeof text === 'string' && text.length <= maxLength, 'designBudget');
        const clean = text.trim();
        const block = /^```(?:json)?([\s\S]*)```$/i.exec(clean);
        try {
            return JSON.parse(block ? block[1] : clean);
        } catch {
            throw Error('designJSON');
        }
    }

    function layers(data, { w, h }, ink) {
        check(fields(data, ['name','layers']) && Array.isArray(data.layers) && data.layers.length, 'designFormat');
        check(data.layers.length <= 128, 'designBudget');
        // Bound total pixel visits even for many overlapping polygons on a large canvas.
        let remaining = 32_000_000, commands = 0;
        return data.layers.map((layer, n) => {
            const at = { layer: n + 1, op: 1 };
            check(fields(layer, ['ops','outline']) && Array.isArray(layer.ops) && layer.ops.length,
                'designOp', at);
            const outline = layer.outline === undefined ? 0 : ink(layer.outline, at);
            const pad = outline ? 1 : 0;
            const ops = layer.ops.map((cmd, j) => {
                at.op = j + 1;
                check(++commands <= 5000, 'designBudget');
                check(Array.isArray(cmd) && cmd.length >= 4 && cmd.length <= 258 && !(cmd.length % 2),
                    'designOp', at);
                const [op, code, ...xy] = cmd;
                const shape = op === 'box' || op === 'oval';
                check(shape ? xy.length === 4 :
                    op === 'dots' || (op === 'line' && xy.length >= 4) || (op === 'poly' && xy.length >= 6),
                    'designOp', at);
                let l = w, r = 0, t = h, b = 0;
                for (let i = 0; i < xy.length; i += 2) {
                    const x = xy[i], y = xy[i+1];
                    check(Number.isInteger(x) && Number.isInteger(y) && x >= pad && x < w - pad &&
                        y >= pad && y < h - pad, 'designCoord', { ...at, pad, x: w - pad - 1, y: h - pad - 1 });
                    l = Math.min(l,x); r = Math.max(r,x);
                    t = Math.min(t,y); b = Math.max(b,y);
                }
                if (shape) check(xy[0] <= xy[2] && xy[1] <= xy[3], 'designOp', at);
                const area = (r - l + 1) * (b - t + 1);
                remaining -= op === 'dots' ? xy.length :
                    shape ? area : (op === 'poly' ? area : 0) + xy.length * (r - l + b - t + 2);
                check(remaining >= 0, 'designBudget');
                return [op, ink(code, at), ...xy];
            });
            return { ops, outline };
        });
    }

    function matrix(data, { w, h }, ink) {
        check(fields(data,['name','key','rows']) && record(data.key) && Array.isArray(data.rows), 'designFormat');
        const map = new Map([['.',0]]);
        for (const [symbol, code] of Object.entries(data.key)) {
            check(/^[A-Za-z0-9]$/.test(symbol), 'designFormat');
            map.set(symbol, ink(code, { layer: 0, op: 0 }));
        }
        check(data.rows.length === h, 'designRows', { got: data.rows.length, h });
        const cells = new Uint16Array(w*h);
        data.rows.forEach((line, y) => {
            check(typeof line === 'string' && line.length === w, 'designCols',
                { y: y + 1, got: typeof line === 'string' ? line.length : 0, w });
            for (let x = 0; x < w; x++) {
                const id = map.get(line[x]);
                check(id !== undefined, 'designSymbol', { x, y });
                cells[y*w + x] = id;
            }
        });
        return cells;
    }

    function render(text, spec) {
        const rules = target(spec);
        const { w, h, allowed, brand, format } = rules;
        const data = parse(text);
        check(record(data) && typeof data.name === 'string' && data.name.trim() &&
            data.name.length <= 90 && !/[\u0000-\u001f]/.test(data.name), 'designFormat');
        const available = new Set(allowed);
        function ink(code, at) {
            const id = colors.byCode.get(code);
            check(available.has(id), 'designInk', { ...at, code: typeof code === 'string' ? code.slice(0,20) : '?' });
            return id;
        }
        const cells = format === 'rows' ? matrix(data, rules, ink) : painter.paint(w, h, layers(data, rules, ink));
        const p = project.create(data.name.trim(), w, h, allowed, brand, cells);
        return { project: p, stats: validate(p, rules) };
    }

    function prompt(spec, subject, t) {
        const rules = target(spec);
        const { w, h, connected, margin, occupied, maxColors, allowed, format } = rules;
        const count = Math.min(maxColors || allowed.length, allowed.length, format === 'rows' ? 62 : Infinity);
        const first = colors.palette[allowed[0]].id;
        const sample = format === 'rows' ? { name:'Art', key:{ A:first }, rows:['.A.', 'AAA'] } :
            { name:'Art', layers:[{ outline:first, ops:[['box',first,1,1,3,3]] }] };
        return [
            t('designGoal', { subject: subject.trim() || t('designReference') }),
            t('designRules', { w, h, x:w-1, y:h-1, count, margin }),
            occupied && t('designExact', { size: occupied.join(' × ') }),
            connected && t('designConnect'),
            t(format === 'rows' ? 'designRowRules' : 'designLayerRules'),
            t('designExample') + ' ' + JSON.stringify(sample),
            'MARD  ' + Object.entries(spec.palette).map(([code, hex]) => code + '=' + hex).join(' '),
        ].filter(Boolean).join('\n');
    }
    return { render, parse, prompt, maxLength };
})();
if (typeof module !== 'undefined') module.exports = BeadDesign;
