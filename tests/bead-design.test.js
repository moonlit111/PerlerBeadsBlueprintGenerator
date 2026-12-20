const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { render, parse, prompt, maxLength } = require('../bead-design.js');
const files = require('../files.js');
const { i18n } = require('../i18n.js');
const spec = require('../examples/target.json');
const sample = readFileSync(resolve(__dirname, '../examples/strawberry-bunny.json'), 'utf8');
const base = { w: 5, h: 5, palette: { A1: '#FAF4C8', A8: '#FFDA45' } };
const draw = (data, rules) => render(JSON.stringify({ name:'Test', ...data }), { ...base, ...rules });
const layer = (ops, rules) => draw({ layers:[{ops}] }, rules);
const rows = (rows, rules) => draw({ key:{ A:'A1', B:'A8' }, rows }, { format:'rows', ...rules });

test('example keeps a fixed canvas, occupied bounds, palette and transparent cells on project round trip', async () => {
    const { project: p, stats } = render('```json\n' + sample + '\n```', spec);
    assert.deepEqual(stats, { width:50, height:56, gap:1, count:2304, colors:12, components:1 });
    assert.deepEqual([p.w,p.h,p.cells.length], [58,58,3364]);
    assert.equal(p.source, null);
    assert.equal(p.locked.some(Boolean), false);
    assert.deepEqual(await files.unpack(files.pack(p)), p);
});

test('inclusive shapes, layer outlines, overwrites and row boundaries use the same integer grid', () => {
    const { project } = draw({ layers:[
        { outline:'A8', ops:[['box','A1',1,1,2,3], ['line','A1',3,1,3,3]] },
        { ops:[['dots','A8',2,2]] },
    ]});
    assert.deepEqual(project.cells, rows(['.BBB.','BAAAB','BABAB','BAAAB','.BBB.']).project.cells);
    const oval = layer([['oval','A1',0,0,3,3]]);
    assert.deepEqual(oval.project.cells, rows(['.AA..','AAAA.','AAAA.','.AA..','.....']).project.cells);
    assert.equal(layer([['oval','A1',0,0,49,1]], {w:50, h:2}).stats.width, 50);
    const poly = layer([['poly','A1',0,0,4,0,0,4]]);
    assert.deepEqual(poly.project.cells, rows(['AAAAA','AAAA.','AAA..','AA...','A....']).project.cells);
});

test('pixel matrix distinguishes codes with identical RGB values, including when the display brand changes', () => {
    const { project, stats } = draw({ key:{ a:'R11', b:'Q4' }, rows:['ab'] },
        { format:'rows', brand:'COCO', w:2, h:1, palette:{ R11:'#FFEBFA', Q4:'#FFEBFA' } });
    assert.equal(stats.colors, 2);
    assert.equal(project.brand, 'COCO');
    assert.deepEqual(files.pack(project).cells, ['R11','Q4']);
});

test('a drawing cannot override the target or run code, exceed drawing budgets or use unknown colors', () => {
    assert.throws(() => parse('{"name":"test"} trailing'), /designJSON/);
    assert.throws(() => parse(' '.repeat(maxLength+1)), /designBudget/);
    const dot = ['dots','A1',1,1];
    for (const extra of [{ w:2 }, { palette:base.palette }, { connected:false }, { name:'\n' }])
        assert.throws(() => draw({ layers:[{ops:[dot]}], ...extra }), /designFormat/);
    for (const cmd of [['eval','A1',0,0], ['box','A1',3,2,1,1], ['poly','A8',0,0,1,1], ['line','A8',0,0]])
        assert.throws(() => layer([cmd]), /designOp/);
    for (const x of [5, -1, 1.5, [0], '1', null])
        assert.throws(() => layer([['dots','A1',x,0]]), /designCoord/);
    assert.throws(() => draw({ layers:[{ outline:'A1', ops:[['dots','A8',0,2]] }] }), /designCoord/);
    assert.throws(() => layer([['dots','F11',0,0]]), /designInk/);
    assert.throws(() => layer(Array(5001).fill(dot)), /designBudget/);
    assert.throws(() => layer(Array(321).fill(['box','A1',0,0,999,99]), {w:1000,h:100}), /designBudget/);
});

test('invalid dimensions, palette and conflicting constraints are rejected before drawing', () => {
    for (const rules of [{w:320,h:320}, {w:1.5}, {w:0}, {h:2001}])
        assert.throws(() => render(sample,{...spec,...rules}), /msg_grid_limit/);
    assert.throws(() => render(sample, {...spec,margin:29}), /designMarginInvalid/);
    assert.throws(() => render(sample, {...spec,margin:2}), /designSizeInvalid/);
    assert.throws(() => render(sample, {...spec,palette:{A1:'#FFFFFF'}}), /invalidPalette/);
    assert.throws(() => render(sample, {...spec,maxColors:-1}), /invalidLimit/);
});

test('check the actual rendered extent, margin, visible colors and edge connectivity', () => {
    const ops = [['dots','A1',0,0,1,1]];
    assert.throws(() => layer(ops), /designBroken/);
    assert.equal(layer(ops, { connected:false }).stats.components, 2);
    assert.throws(() => layer(ops, { margin:1 }), /designMarginError/);
    assert.throws(() => layer(ops, { occupied:[3,3] }), /designBoundsError/);
    const mixed = [['dots','A1',0,0],['dots','A8',1,0]];
    assert.throws(() => layer(mixed, { maxColors:1 }), /designLimitError/);
    assert.equal(layer([...mixed, ['dots','A1',1,0]], { maxColors:1 }).stats.colors, 1);
});

test('matrix reports the exact malformed row and coordinate without trimming blanks', () => {
    const rules = {w:3,h:2};
    assert.throws(() => rows(['AAA'],rules), /designRows/);
    assert.throws(() => rows(['AAA','..'],rules), {message:'designCols',params:{ y:2, got:2, w:3 }});
    assert.throws(() => rows(['AAA',' C.'],rules), {message:'designSymbol',params:{x:0,y:1}});
    assert.throws(() => rows(['...','...'],rules), /designEmpty/);
});

test('all translated prompts describe the locked format and palette', () => {
    for (const currentLang of Object.keys(i18n.languages)) {
        const t = i18n.t.bind({currentLang});
        const text = prompt({...base,format:'rows',occupied:[2,3]}, 'Star', t);
        for (const value of ['Star','2 × 3','"rows"','A1=#FAF4C8','A8=#FFDA45']) assert.ok(text.includes(value));
        assert.doesNotMatch(text, /\{\w+\}|designGoal|F11=/);
        assert.match(prompt(spec,'',t), /"layers"/);
    }
});
