export function linePositions(rects, origin, reserved) {
    const width = rects.reduce((sum, rect) => sum + rect.width, 0);
    const { inset, lineHeight } = origin;
    let offset = 0;
    return rects.map((rect) => {
        offset += rect.width;
        return {
            end: width ? offset / width : 1,
            top: Math.max(0, rect.top -
                origin.top -
                (reserved ? Math.max(inset, lineHeight + (lineHeight - rect.height) / 2) : inset)),
        };
    });
}
export function scrollTopAt(parts, progress) {
    const point = parts?.find((part) => progress < part.end) ?? parts?.at(-1);
    return point?.top ?? Number.MAX_SAFE_INTEGER;
}
export function measureLayout(viewport, content, spans) {
    const style = getComputedStyle(content);
    const em = parseFloat(style.fontSize);
    const origin = content.getBoundingClientRect();
    const metrics = {
        top: origin.top,
        inset: viewport.clientHeight / 3,
        lineHeight: parseFloat(style.lineHeight),
    };
    const positions = new Map();
    const anchors = new Map();
    const rtlSpans = new Set();
    for (const span of spans) {
        const rects = Array.from(span.node.getClientRects());
        const rtl = getComputedStyle(span.node).direction === 'rtl';
        if (rtl)
            rtlSpans.add(span);
        const first = rects[0];
        if (first && span.first && span.marker !== 'none') {
            const x = (rtl ? first.right : first.left) - origin.left;
            const room = (rtl ? origin.width - x : x) / em;
            anchors.set(span, {
                x: Math.min(origin.width - em, Math.max(em, x)),
                y: first.top - origin.top + first.height / 2,
                rtl,
                room,
            });
        }
        positions.set(span, linePositions(rects, metrics, span.slot !== undefined));
    }
    // All geometry and computed style reads precede any DOM writes.
    for (const span of positions.keys()) {
        span.node.style.setProperty('--direction', rtlSpans.has(span) ? 'to left' : 'to right');
    }
    return { positions, anchors, em };
}
