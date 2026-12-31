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
    const used = song.voices.filter((v) => song.tracks.some((t) => t.voices.includes(v.id)));
    if (used.length > 2)
        throw new RangeError('Renderer supports at most two visible voices');
    const timeline = createTimeline(song, durationMs);
    const initial = clock();
    const frames = (ms) => ({
        ...timeline.stateAt(ms),
        bars: timeline.countInsAt(ms, options.countIn),
    });
    const first = frames(initial);
    if (used.length < 2) {
        const lane = createLane(host, song, options, initial, first);
        return {
            renderAt(ms = clock()) {
                lane.update(ms, frames(ms));
            },
            dispose: () => lane.dispose(),
        };
    }
    const stage = document.createElement('div');
    stage.style.cssText = 'height:100%;position:relative';
    host.append(stage);
    const groups = used.map((v) => [v]);
    if (song.tracks.some((t) => t.voices.length === 2))
        groups.push(used);
    const lanes = groups.map((group, index) => {
        const shared = group.length === 2;
        const panel = document.createElement('div');
        panel.dataset.lane = group.map((v) => v.id).join(' ');
        panel.style.cssText =
            'position:absolute;inset-inline:0;display:grid;grid-template-rows:auto minmax(0,1fr)';
        // Keep solo text stationary when a shared cue enters the preview.
        panel.style.height = shared ? '30%' : groups.length === 3 ? '35%' : '50%';
        if (index === 1)
            panel.style.bottom = '0';
        else
            panel.style.top = shared ? '35%' : '0';
        const title = document.createElement('div');
        title.textContent = group.map((v) => v.label).join(' + ');
        title.style.cssText = 'font:bold 1em sans-serif;text-align:center;overflow-wrap:anywhere';
        title.style.color = ['#36d6ff', '#ff86d8', '#ffdb66'][index];
        const body = document.createElement('div');
        panel.append(title, body);
        stage.append(panel);
        const tracks = song.tracks.filter((t) => t.voices.length === group.length && t.voices.includes(group[0].id));
        const lane = createLane(body, { ...song, tracks }, options, initial, first, title.style.color, shared ? null : group[0].id);
        return { panel, shared, lane };
    });
    function show(ms, frame) {
        const together = [...frame.active, ...frame.upcoming].some((c) => c.voiceIds.length === 2);
        for (const { panel, shared, lane } of lanes) {
            panel.style.visibility = shared && !together ? 'hidden' : 'visible';
            lane.update(ms, frame);
        }
    }
    show(initial, first);
    return {
        renderAt(ms = clock()) {
            show(ms, frames(ms));
        },
        dispose() {
            for (const { lane } of lanes)
                lane.dispose();
            stage.remove();
        },
    };
}
function createLane(host, song, options, initial, first, accent = '#36d6ff', voice) {
    const viewport = document.createElement('div');
    viewport.style.cssText =
        'height:100%;overflow:auto;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:2;container-type:size;scroll-behavior:auto;overflow-anchor:none';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Lyrics');
    const content = document.createElement('div');
    content.style.cssText = 'position:relative;font-size:clamp(16px,min(5cqw,14cqh),120px);padding-block:.5em';
    if (voice === undefined)
        content.style.fontSize = 'clamp(16px,min(5cqw,8cqh),120px)';
    content.style.setProperty('--accent', accent);
    const strip = document.createElement('div');
    strip.style.cssText = 'position:sticky;top:0;height:0;z-index:1;pointer-events:none';
    const bar = document.createElement('div');
    bar.style.cssText = 'height:5px;background:currentColor;transform-origin:left';
    bar.style.backgroundColor = accent;
    bar.dataset.countIn = '';
    bar.setAttribute('aria-hidden', 'true');
    strip.append(bar);
    viewport.append(strip, content);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(forced-colors: active)');
    const styles = new Map(song.styles.map((style) => [style.id, style]));
    const tracks = new Map(song.tracks.map((track) => [track, resolveStyle(styles.get(track.style ?? ''), options)]));
    const labels = new Map(song.voices.map((v) => [v.id, v.label]));
    const nodes = new Map();
    const ordered = [];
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
            if (style.marker !== 'none')
                ordered.push({ start: span.start, node });
            row.append(node);
        }
        content.append(row);
    }
    let disposed = false;
    let sample = initial;
    let frame = first;
    let active = [];
    ordered.sort((a, b) => a.start - b.start);
    let cursor = 0;
    const positions = new Map();
    function paint(node, fraction) {
        if (node.parentElement.dataset.indicator === 'none')
            return;
        if (fraction === null || contrast.matches) {
            node.style.removeProperty('--progress');
            node.style.backgroundImage = '';
            node.style.backgroundClip = '';
            node.style.webkitTextFillColor = '';
            return;
        }
        if (!node.style.backgroundImage) {
            node.style.backgroundImage =
                'linear-gradient(var(--direction), var(--accent) var(--progress), currentColor var(--progress))';
            node.style.backgroundClip = 'text';
            node.style.webkitTextFillColor = 'transparent';
        }
        node.style.setProperty('--progress', fraction * 100 + '%');
    }
    function update(ms, current) {
        if (disposed)
            return;
        frame = current;
        const state = {
            active: frame.active.filter((c) => nodes.has(c.path)),
            upcoming: frame.upcoming.filter((c) => nodes.has(c.path)),
        };
        const countdown = frame.bars.find((b) => voice === undefined || b.voiceId === voice);
        bar.hidden = !countdown;
        if (countdown)
            bar.style.transform = 'scaleX(' + (motion.matches ? 1 : countdown.remaining) + ')';
        sample = ms;
        const next = state.active.map((cue) => nodes.get(cue.path));
        // Only visit crossed onsets, including skipped cues and backward seeks.
        while (cursor < ordered.length && ordered[cursor].start <= ms)
            paint(ordered[cursor++].node, 1);
        while (cursor && ordered[cursor - 1].start > ms)
            paint(ordered[--cursor].node, null);
        for (const node of active) {
            if (next.includes(node))
                continue;
            if (node.style.backgroundImage)
                paint(node, 1);
            node.removeAttribute('aria-current');
            node.style.textDecoration = '';
            node.style.backgroundColor = '';
        }
        for (const cue of state.active) {
            const node = nodes.get(cue.path);
            paint(node, motion.matches ? 1 : (ms - cue.start) / (cue.end - cue.start));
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
        const point = parts?.find((part) => progress < part.end) ?? parts?.at(-1);
        const top = point?.top ?? Number.MAX_SAFE_INTEGER;
        if (top !== lastTop) {
            viewport.scrollTop = top;
            lastTop = top;
        }
    }
    let lastTop;
    function measure() {
        if (disposed)
            return;
        const inset = viewport.clientHeight / 3;
        const origin = content.getBoundingClientRect();
        for (const node of nodes.values()) {
            const rects = Array.from(node.getClientRects());
            const width = rects.reduce((sum, rect) => sum + rect.width, 0);
            let offset = 0;
            node.style.setProperty('--direction', getComputedStyle(node).direction === 'rtl' ? 'to left' : 'to right');
            positions.set(node, rects.map((rect) => {
                offset += rect.width;
                return { end: width ? offset / width : 1, top: Math.max(0, rect.top - origin.top - inset) };
            }));
        }
        lastTop = undefined;
        update(sample, frame);
    }
    const refresh = () => update(sample, frame);
    function refreshContrast() {
        for (let i = 0; i < cursor; i++)
            paint(ordered[i].node, 1);
        refresh();
    }
    contrast.addEventListener('change', refreshContrast);
    motion.addEventListener('change', refresh);
    host.append(viewport);
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    document.fonts.addEventListener('loadingdone', measure);
    measure();
    return {
        update,
        dispose() {
            disposed = true;
            observer.disconnect();
            contrast.removeEventListener('change', refreshContrast);
            motion.removeEventListener('change', refresh);
            document.fonts.removeEventListener('loadingdone', measure);
            viewport.remove();
        },
    };
}
