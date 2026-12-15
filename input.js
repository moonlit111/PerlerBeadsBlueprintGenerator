// A gesture owns one pointer until release. A second finger cancels the pending
// edit and turns both pointers into a pan/zoom gesture until the last one lifts.
const BeadInput = (() => {
    function position({ x, y, s, w, h }, point) {
        const col = (point.x - x) / s;
        const row = (point.y - y) / s;
        return {
            cell: col < 0 || row < 0 || col >= w || row >= h ? -1 : Math.floor(col) + w * Math.floor(row),
            x: Math.min(w, Math.max(0, Math.round(col))),
            y: Math.min(h, Math.max(0, Math.round(row))),
        };
    }

    function bind(screen, { geometry, begin, pan, zoom, hover }) {
        const pointers = new Map();
        let gesture;
        function point(e) {
            const r = screen.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        }
        function pinch() {
            const [a, b] = pointers.values();
            return {
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
                d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
            };
        }
        function cancel() {
            gesture?.cancel?.();
            gesture = null;
            pointers.clear();
            hover(-1);
        }
        screen.addEventListener('pointerdown', (e) => {
            const bounds = geometry();
            if (!bounds || e.button > 1) return;
            e.preventDefault();
            screen.setPointerCapture(e.pointerId);
            const pos = point(e);
            pointers.set(e.pointerId, pos);
            if (pointers.size > 1) {
                gesture?.cancel?.();
                gesture = null;
            } else {
                // Middle button, pan tool and read-only views have no edit gesture.
                gesture = e.button === 1 ? null : begin(position(bounds, pos));
            }
        });
        screen.addEventListener('pointermove', (e) => {
            const bounds = geometry();
            if (!bounds) return;
            const pos = point(e);
            const prev = pointers.get(e.pointerId);
            if (!prev) {
                if (e.pointerType === 'mouse') hover(position(bounds, pos).cell);
                return;
            }
            const before = pointers.size > 1 && pinch();
            pointers.set(e.pointerId, pos);
            if (before) {
                const after = pinch();
                zoom(after.d / before.d, before.x, before.y);
                pan(after.x - before.x, after.y - before.y);
            } else if (!gesture) pan(pos.x - prev.x, pos.y - prev.y);
            else gesture.move?.(position(bounds, pos));
        });
        function release(e) {
            if (!pointers.delete(e.pointerId)) return;
            const active = gesture;
            gesture = null;
            const bounds = geometry();
            if (e.type === 'pointerup' && bounds) active?.end(position(bounds, point(e)));
            else active?.cancel?.();
            hover(-1);
        }
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
            screen.addEventListener(type, release);
        screen.addEventListener('pointerleave', () => hover(-1));
        screen.addEventListener('wheel', (e) => {
            e.preventDefault();
            const { x, y } = point(e);
            zoom(Math.exp(-e.deltaY * 0.0018), x, y);
        }, { passive: false });
        return { cancel, get active() { return pointers.size > 0; } };
    }
    return { bind, position };
})();
if (typeof module !== 'undefined') module.exports = BeadInput;
