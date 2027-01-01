import { usesCountdown, countInRemaining, createTimeline, } from '../../core/dist/index.js';
const approachMs = 1500;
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
    const frames = timeline.stateAt;
    const first = frames(initial);
    if (used.length < 2) {
        const lane = createLane(host, song, options, timeline, initial, first);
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
    const lanes = used.map((voice, index) => {
        const panel = document.createElement('div');
        panel.dataset.lane = voice.id;
        panel.style.cssText =
            'position:absolute;inset-inline:0;display:grid;grid-template-rows:auto minmax(0,1fr)';
        panel.style.height = '50%';
        panel.style.top = index === 0 ? '0' : '50%';
        const title = document.createElement('div');
        title.textContent = voice.label;
        title.style.cssText = 'font:bold 1em sans-serif;text-align:center;overflow-wrap:anywhere';
        title.style.color = index === 0 ? '#36d6ff' : '#ff86d8';
        const body = document.createElement('div');
        panel.append(title, body);
        stage.append(panel);
        const tracks = song.tracks.filter((t) => t.voices.includes(voice.id));
        return createLane(body, { ...song, tracks }, options, timeline, initial, first, title.style.color, voice.id);
    });
    function show(ms, frame) {
        for (const lane of lanes)
            lane.update(ms, frame);
    }
    show(initial, first);
    return {
        renderAt(ms = clock()) {
            show(ms, frames(ms));
        },
        dispose() {
            for (const lane of lanes)
                lane.dispose();
            stage.remove();
        },
    };
}
function createLane(host, song, options, timeline, initial, first, accent = '#36d6ff', voice) {
    const viewport = document.createElement('div');
    viewport.style.cssText =
        'height:100%;overflow:auto;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:2;container-type:size;scroll-behavior:auto;overflow-anchor:none';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Lyrics');
    const content = document.createElement('div');
    content.style.cssText =
        'position:relative;font-size:clamp(16px,min(5cqw,14cqh),120px);padding:.5em min(2em,12cqw)';
    if (voice === undefined)
        content.style.fontSize = 'clamp(16px,min(5cqw,8cqh),120px)';
    else
        viewport.style.lineHeight = '1.5';
    content.style.setProperty('--accent', accent);
    const slots = new Map();
    const rail = document.createElement('div');
    rail.style.cssText =
        'width:min(7.5em,64cqw);margin:auto;height:clamp(5px,.25em,14px);background:#8886;border-radius:1em;overflow:hidden';
    const bar = document.createElement('div');
    bar.style.cssText = 'height:100%;transform-origin:left;border-radius:inherit';
    const entry = document.createElement('div');
    entry.dataset.entry = '';
    entry.style.cssText =
        'position:absolute;pointer-events:none;width:.65em;height:.82em;top:0;left:0;background:linear-gradient(to right,transparent,currentColor);border-radius:.08em';
    entry.setAttribute('aria-hidden', 'true');
    bar.style.backgroundColor = entry.style.color = accent;
    bar.dataset.countIn = '';
    rail.setAttribute('aria-hidden', 'true');
    rail.append(bar);
    content.append(entry, rail);
    viewport.append(content);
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
        // Reserve the line before measuring. The rail can disappear without shifting lyrics.
        if (options.countIn !== false &&
            line.spans.some((span) => timeline
                .countInsAt(span.start - 1, options.countIn)
                .some((b) => voice === undefined || b.voiceId === voice))) {
            const slot = document.createElement('div');
            slot.style.cssText = 'height:1lh;display:flex;align-items:center;pointer-events:none';
            slot.setAttribute('aria-hidden', 'true');
            slots.set(row, slot);
            content.append(slot);
        }
        content.append(row);
    }
    const anchors = new Map();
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
            upcoming: frame.upcoming.filter((c) => nodes.has(c.path)).sort((a, b) => a.start - b.start),
        };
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
        const gap = frame.gaps.find((g) => voice === undefined || g.voiceId === voice);
        const anchor = target && anchors.get(target);
        const remaining = gap && target && !cue ? countInRemaining(gap, ms, options.countIn) : 0;
        rail.hidden = bar.hidden = remaining === 0;
        bar.style.transform = 'scaleX(' + (motion.matches && remaining ? 1 : remaining) + ')';
        if (remaining && target) {
            const slot = slots.get(target.parentElement);
            if (slot && rail.parentElement !== slot)
                slot.append(rail);
        }
        entry.hidden = true;
        if (!cue &&
            anchor &&
            gap &&
            options.countIn !== false &&
            !usesCountdown(gap, options.countIn) &&
            gap.end - ms <= approachMs) {
            const seconds = motion.matches ? 0 : (gap.end - ms) / 1000;
            const travel = Math.min(seconds * 0.8, Math.max(0, anchor.room - 0.8));
            const distance = anchor.rtl ? 0.1 + travel : -0.75 - travel;
            const x = `calc(${anchor.x}px + ${distance}em)`;
            const y = `calc(${anchor.y}px - ${anchor.room < 0.8 ? 1.2 : 0.41}em)`;
            entry.style.transform = `translate(${x},${y}) scaleX(${anchor.rtl ? -1 : 1})`;
            entry.hidden = false;
        }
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
        const lineHeight = parseFloat(getComputedStyle(content).lineHeight);
        const inset = viewport.clientHeight / 3;
        const origin = content.getBoundingClientRect();
        const em = parseFloat(getComputedStyle(content).fontSize);
        rail.style.fontSize = em + 'px';
        anchors.clear();
        for (const node of nodes.values()) {
            const rects = Array.from(node.getClientRects());
            const first = rects[0];
            if (first &&
                node === node.parentElement.firstElementChild &&
                node.parentElement.dataset.indicator !== 'none') {
                const rtl = getComputedStyle(node).direction === 'rtl';
                const x = (rtl ? first.right : first.left) - origin.left;
                const room = (rtl ? origin.width - x : x) / em;
                anchors.set(node, {
                    x: Math.min(origin.width - em, Math.max(em, x)),
                    y: first.top - origin.top + first.height / 2,
                    rtl,
                    room,
                });
            }
            const reserved = slots.has(node.parentElement);
            const width = rects.reduce((sum, rect) => sum + rect.width, 0);
            let offset = 0;
            node.style.setProperty('--direction', getComputedStyle(node).direction === 'rtl' ? 'to left' : 'to right');
            positions.set(node, rects.map((rect) => {
                offset += rect.width;
                return {
                    end: width ? offset / width : 1,
                    top: Math.max(0, rect.top -
                        origin.top -
                        (reserved ? Math.max(inset, lineHeight + (lineHeight - rect.height) / 2) : inset)),
                };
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
