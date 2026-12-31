import { createTimeline } from '../../core/dist/index.js';
function resolveStyle(documentStyle, options) {
    const style = { color: 'inherit', font: 'sans-serif', align: 'center', marker: 'underline' };
    for (const layer of [documentStyle, options.host, options.user]) {
        if (!layer)
            continue;
        const { color, font, align, marker } = layer;
        if (typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color))
            style.color = color;
        if (font === 'serif' || font === 'sans-serif' || font === 'monospace')
            style.font = font;
        if (align === 'start' || align === 'center' || align === 'end')
            style.align = align;
        if (marker === 'underline' || marker === 'highlight' || marker === 'none')
            style.marker = marker;
    }
    return style;
}
/** The host owns transport and calls renderAt() on its own frame schedule. */
export function createRenderer(host, song, durationMs, clock, options = {}) {
    const timeline = createTimeline(song, durationMs);
    const viewport = document.createElement('div');
    viewport.style.cssText =
        'height:100%;overflow:auto;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:2;container-type:size;scroll-behavior:auto;overflow-anchor:none';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Lyrics');
    const content = document.createElement('div');
    content.style.cssText = 'position:relative;font-size:clamp(16px,min(5cqw,8cqh),120px);padding-block:.5em';
    const dot = document.createElement('div');
    dot.dataset.marker = '';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText =
        'position:absolute;top:0;left:0;width:.26em;height:.26em;border-radius:50%;background:currentColor;pointer-events:none';
    content.append(dot);
    viewport.append(content);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const styles = new Map(song.styles.map((style) => [style.id, style]));
    const tracks = new Map(song.tracks.map((track) => [track, resolveStyle(styles.get(track.style ?? ''), options)]));
    const labels = new Map(song.voices.map((v) => [v.id, v.label]));
    const nodes = new Map();
    const lines = song.tracks.flatMap((track) => track.lines.map((line) => ({ track, line })));
    lines.sort((a, b) => a.line.spans[0].start - b.line.spans[0].start);
    for (const { track, line } of lines) {
        const row = document.createElement('div');
        const style = tracks.get(track);
        row.style.color = style.color;
        row.style.fontFamily = style.font;
        row.style.textAlign = style.align;
        row.dataset.indicator = style.marker;
        row.dir = 'auto';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', track.voices.map((id) => labels.get(id)).join(', '));
        for (const span of line.spans) {
            const node = document.createElement('span');
            node.textContent = span.text;
            nodes.set(span.path, node);
            row.append(node);
        }
        content.append(row);
    }
    let disposed = false;
    let sample = clock();
    let active = [];
    const positions = new Map();
    function renderAt(ms = clock()) {
        if (disposed)
            return;
        const state = timeline.stateAt(ms);
        sample = ms;
        const next = state.active.map((cue) => nodes.get(cue.path));
        for (const node of active) {
            if (next.includes(node))
                continue;
            node.removeAttribute('aria-current');
            node.style.textDecoration = '';
            node.style.backgroundColor = '';
        }
        for (const node of next) {
            if (active.includes(node))
                continue;
            node.setAttribute('aria-current', 'true');
            const mode = node.parentElement.dataset.indicator;
            node.style.textDecoration = mode === 'underline' ? 'underline double' : 'underline';
            if (mode === 'highlight')
                node.style.backgroundColor = 'rgba(255,195,0,.35)';
        }
        active = next;
        const target = active[0] ?? nodes.get(state.upcoming[0]?.path ?? '');
        const cue = state.active[0];
        const parts = target && positions.get(target);
        const progress = cue ? (ms - cue.start) / (cue.end - cue.start) : 0;
        const point = parts?.[motion.matches ? 0 : Math.floor(progress * parts.length)];
        const top = point?.top ?? Number.MAX_SAFE_INTEGER;
        if (top !== lastTop) {
            viewport.scrollTop = top;
            lastTop = top;
        }
        const row = target?.parentElement;
        dot.hidden = !cue || !point || row?.dataset.indicator === 'none';
        if (point && !dot.hidden) {
            const lift = motion.matches ? 0 : Math.sin(Math.PI * progress) * 0.22;
            dot.style.color = row.style.color;
            dot.style.transform = `translate(calc(${point.x}px - 50%),calc(${point.y}px - 100% - ${lift}em))`;
        }
    }
    let lastTop;
    function measure() {
        if (disposed)
            return;
        const inset = viewport.clientHeight / 3;
        const origin = content.getBoundingClientRect();
        for (const node of nodes.values()) {
            positions.set(node, Array.from(node.getClientRects(), (rect) => {
                const y = rect.top - origin.top;
                return { x: rect.left - origin.left + rect.width / 2, y, top: Math.max(0, y - inset) };
            }));
        }
        lastTop = undefined;
        renderAt(sample);
    }
    const refresh = () => renderAt(sample);
    motion.addEventListener('change', refresh);
    host.append(viewport);
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    document.fonts.addEventListener('loadingdone', measure);
    measure();
    return {
        renderAt,
        dispose() {
            disposed = true;
            observer.disconnect();
            motion.removeEventListener('change', refresh);
            document.fonts.removeEventListener('loadingdone', measure);
            viewport.remove();
        },
    };
}
