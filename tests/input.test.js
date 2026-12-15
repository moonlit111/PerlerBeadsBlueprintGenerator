const { test } = require('node:test');
const assert = require('node:assert/strict');
const { bind, position } = require('../input.js');

const bounds = { x: 10, y: 20, w: 5, h: 4, s: 8 };

test('hit testing uses half-open cells and clamps crop corners to the image', () => {
    assert.deepEqual(position(bounds, { x: 10, y: 20 }), { x: 0, y: 0, cell: 0 });
    assert.deepEqual(position(bounds, { x: 49.9, y: 51.9 }), { x: 5, y: 4, cell: 19 });
    assert.deepEqual(position(bounds, { x: 50, y: 20 }), { x: 5, y: 0, cell: -1 });
    assert.deepEqual(position(bounds, { x: -100, y: 100 }), { x: 0, y: 4, cell: -1 });
});

function setup() {
    const surface = new EventTarget();
    surface.setPointerCapture = () => {};
    surface.getBoundingClientRect = () => ({ left: 1, top: 2 });
    const calls = [];
    const input = bind(surface, {
        geometry: () => bounds,
        begin: ({ cell }) => {
            calls.push(['start', cell]);
            return {
                move: ({ cell }) => calls.push(['move', cell]),
                end: ({ cell }) => calls.push(['end', cell]),
                cancel: () => calls.push(['cancel']),
            };
        },
        hover: () => {},
        zoom: (...args) => calls.push(['zoom', ...args]),
        pan: (...args) => calls.push(['pan', ...args]),
    });
    function send(type, id, x) {
        surface.dispatchEvent(Object.assign(new Event(type), {
            clientX: x + 1, clientY: 22, pointerId: id, button: 0, pointerType: 'touch',
        }));
    }
    return { calls, send, input };
}

test('a pinch cancels an open stroke and one remaining finger can only pan', () => {
    const { calls, send, input } = setup();
    send('pointerdown', 1, 10);
    send('pointerdown', 2, 20);
    send('pointermove', 2, 30);
    send('pointerup', 2, 30);
    send('pointermove', 1, 13);
    send('pointerup', 1, 13);
    assert.deepEqual(calls, [['start', 0], ['cancel'], ['zoom', 2, 15, 20], ['pan', 5, 0], ['pan', 3, 0]]);
    assert.ok(!input.active);
});

test('capture loss, browser cancellation and workspace changes leave no pending edits', () => {
    const { calls, send, input } = setup();
    for (const cancel of ['lostpointercapture', 'pointercancel', 'workspace']) {
        send('pointerdown', 1, 10);
        if (cancel === 'workspace') input.cancel();
        else send(cancel, 1, 10);
        send('pointerup', 1, 10);
        assert.ok(!input.active);
    }
    assert.equal(calls.filter(([name]) => name === 'cancel').length, 3);
    assert.equal(calls.filter(([name]) => name === 'end').length, 0);
    send('pointerdown', 2, 10);
    send('pointermove', 2, 18);
    send('pointerup', 2, 26);
    send('lostpointercapture', 2, 26);
    assert.deepEqual(calls.slice(-3), [['start', 0], ['move', 1], ['end', 2]]);
});
