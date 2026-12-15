const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../project.js');

function pattern() {
    const p = P.create('demo', 11, 6, [1, 2]);
    return { ...p, size: 5, done: [0, 1, 2, 3, 4, 5] };
}

test('creation enforces grid limits before allocating cells', () => {
    for (const [w, h] of [[2001, 1], [1, -1], [1000, 101], [1.5, 9]])
        assert.throws(() => P.create('bad', w, h, [1]), /msg_grid_limit/);
});

test('a private edit invalidates only changed boards, including partial edges', () => {
    const p = pattern();
    const edit = P.editable(p);
    assert.equal(P.finishEdit(p, edit), p);
    edit.cells[10] = 2;
    edit.cells[60] = 1;
    edit.locked[65] = 1;
    const next = P.finishEdit(p, edit);
    assert.deepEqual(next.done, [0, 1, 3, 5]);
    assert.equal(next.locked[65], 1);
    assert.deepEqual(p, pattern());
});

test('changing a manual lock without changing a bead is undoable and keeps progress', () => {
    const p = pattern();
    const edit = P.editable(p);
    edit.locked[1] = 1;
    const next = P.finishEdit(p, edit);
    assert.notEqual(next, p);
    assert.deepEqual(next.done, p.done);
});

test('regeneration keeps live project metadata and progress on identical boards', () => {
    const p = pattern();
    const preview = P.create('stale name', p.w, p.h, [2]);
    preview.brand = 'COCO';
    preview.cells[65] = 1;
    const next = P.regenerate(p, preview);
    assert.equal(next.name, p.name);
    assert.equal(next.size, 5);
    assert.equal(next.brand, 'COCO');
    assert.deepEqual(next.allowed, [2]);
    assert.deepEqual(next.done, [0, 1, 2, 3, 4]);
    assert.deepEqual(P.regenerate(p, P.create('resized', 6, 11, [1])).done, []);
    assert.deepEqual(p, pattern());
});

test('history retains 50 steps, discards redo on divergence and clears across projects', () => {
    const history = P.history();
    let p = pattern();
    for (let i = 1; i <= 55; i++) p = history.commit(p, { ...p, name: String(i) });
    for (let i = 0; i < 50; i++) p = history.undo(p);
    assert.equal(p.name, '5');
    assert.equal(history.canUndo, false);
    assert.equal(history.undo(p), p);
    p = history.redo(p);
    assert.equal(p.name, '6');
    assert.equal(history.canRedo, true);
    p = history.commit(p, { ...p, name: 'branch' });
    assert.equal(history.canRedo, false);
    history.clear();
    assert.equal(history.canUndo, false);
});

test('history budgets source pixels by identity across edits and regenerations', () => {
    const history = P.history();
    const image = () => ({ width: 4000, height: 4000 });
    const first = { ...pattern(), source: image() };
    const second = history.commit(first, { ...first, source: image() });
    const edited = history.commit(second, { ...second, name: 'edited' });
    const third = history.commit(edited, { ...edited, source: image() });
    assert.equal(history.undo(third), edited);
    assert.equal(history.undo(edited), second);
    assert.equal(history.canUndo, false);
});

test('per-board color progress tracks independently, promotes to complete and invalidates only affected colors', () => {
    const p = P.create('boards', 10, 5, [1, 2, 3]);
    p.size = 5;
    // Board 0 (x 0..4): colors 1, 2, 3. Board 1 (x 5..9): colors 1, 2.
    p.cells[0] = 1;
    p.cells[1] = 2;
    p.cells[2] = 3;
    p.cells[5] = 1;
    p.cells[6] = 2;

    // Marking an unused color is a no-op.
    assert.equal(P.mark(p, 0, [1, 2, 3], 9), p);

    // Same color on different boards is tracked independently.
    let s = P.mark(p, 0, [1, 2, 3], 1);
    assert.deepEqual(P.completedColors(s, 0, [1, 2, 3]), [1]);
    assert.deepEqual(P.completedColors(s, 1, [1, 2]), []);
    s = P.mark(s, 1, [1, 2], 1);
    s = P.mark(s, 1, [1, 2], 2);
    assert.deepEqual(s.done, [1]);
    assert.equal(s.doneColors[1], undefined);

    // Unchecking one color on a completed board demotes it to partial progress.
    const reopened = P.mark(s, 1, [1, 2], 2);
    assert.deepEqual(reopened.done, []);
    assert.deepEqual(reopened.doneColors[1], [1]);

    // Complete board 0, then change one cell of color 2 -> color 3 on board 0:
    // color 1 stays completed on board 0, colors 2 & 3 are invalidated, board 1 stays done.
    const bothDone = P.mark(s, 0, [1, 2, 3]);
    assert.deepEqual(bothDone.done.sort(), [0, 1]);
    const edit = P.editable(bothDone);
    edit.cells[1] = 3;
    const afterEdit = P.finishEdit(bothDone, edit);
    assert.deepEqual(afterEdit.done, [1]);
    assert.deepEqual(afterEdit.doneColors, { 0: [1] });

    // Erasing the only remaining unfinished color promotes the board back to done.
    const eraseLast = P.editable(reopened);
    eraseLast.cells[6] = 0;
    const promoted = P.finishEdit(reopened, eraseLast);
    assert.deepEqual(promoted.done, [1]);
    assert.equal(promoted.doneColors[1], undefined);
});
