import { createCountIn } from "./countin.js";
import { createHighlighting } from "./highlighting.js";
import { measureLayout, scrollTopAt } from "./layout.js";
import { appendLyrics } from "./lyrics.js";
export function createLane(host, { song, options, timeline, initial, first }, voice, duetAccent) {
    const accent = duetAccent ?? '#36d6ff';
    const viewport = document.createElement('div');
    viewport.style.cssText =
        'height:100%;overflow:auto;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:2;container-type:size;scroll-behavior:auto;overflow-anchor:none';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Lyrics');
    const content = document.createElement('div');
    content.style.cssText =
        'position:relative;font-size:clamp(16px,min(5cqw,14cqh),120px);padding:.5em min(2em,12cqw)';
    if (duetAccent === undefined)
        content.style.fontSize = 'clamp(16px,min(5cqw,8cqh),120px)';
    else
        viewport.style.lineHeight = '1.5';
    content.style.setProperty('--accent', accent);
    const countIn = createCountIn(content, accent, options.countIn);
    viewport.append(content);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(forced-colors: active)');
    const nodes = appendLyrics(content, song, voice, options, timeline);
    const highlighting = createHighlighting(nodes.values(), contrast);
    let disposed = false;
    let sample = initial;
    let frame = first;
    let layout;
    let lastTop;
    function update(ms, current) {
        if (disposed)
            return;
        sample = ms;
        frame = current;
        const cue = frame.active.find((c) => nodes.has(c.path));
        const upcoming = frame.upcoming.find((c) => nodes.has(c.path));
        const target = cue ?? upcoming;
        const span = target && nodes.get(target.path);
        const progress = cue ? (ms - cue.start) / (cue.end - cue.start) : 0;
        highlighting.update(ms, cue && span, motion.matches ? 1 : progress);
        const gap = !cue && span ? frame.gaps.find((g) => g.voiceId === voice) : undefined;
        countIn.update(ms, gap, span?.slot, span && layout.anchors.get(span), motion.matches);
        const top = scrollTopAt(span && layout.positions.get(span), progress);
        if (top !== lastTop) {
            viewport.scrollTop = top;
            lastTop = top;
        }
    }
    function measure() {
        if (disposed)
            return;
        layout = measureLayout(viewport, content, nodes.values());
        countIn.resize(layout.em);
        lastTop = undefined;
        update(sample, frame);
    }
    const refresh = () => update(sample, frame);
    function refreshContrast() {
        highlighting.refreshContrast();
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
