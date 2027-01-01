import { resolveStyle } from "./styles.js";
export function appendLyrics(content, song, voice, options, timeline) {
    const styles = new Map(song.styles.map((style) => [style.id, style]));
    const labels = new Map(song.voices.map((v) => [v.id, v.label]));
    const nodes = new Map();
    const lines = song.tracks.flatMap((track) => {
        if (!voice || !track.voices.includes(voice))
            return [];
        const style = resolveStyle(styles.get(track.style ?? ''), options);
        return track.lines.map((line) => ({ track, line, style }));
    });
    // Validated lines always have at least one span.
    lines.sort((a, b) => a.line.spans[0].start - b.line.spans[0].start);
    for (const { track, line, style } of lines) {
        const row = document.createElement('div');
        row.style.color = style.color;
        row.style.fontFamily = style.font;
        row.style.textAlign = style.align;
        row.dataset.indicator = style.marker;
        row.dir = 'auto';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', track.voices.map((id) => labels.get(id)).join(', '));
        let slot;
        // Reserve the line before measuring. The rail can disappear without shifting lyrics.
        if (options.countIn !== false &&
            line.spans.some((span) => timeline.countInsAt(span.start - 1, options.countIn).some((b) => b.voiceId === voice))) {
            slot = document.createElement('div');
            slot.style.cssText = 'height:1lh;display:flex;align-items:center;pointer-events:none';
            slot.setAttribute('aria-hidden', 'true');
            content.append(slot);
        }
        for (const [index, span] of line.spans.entries()) {
            const node = document.createElement('span');
            node.textContent = span.text;
            nodes.set(span.path, { node, marker: style.marker, start: span.start, first: index === 0, slot });
            row.append(node);
        }
        content.append(row);
    }
    return nodes;
}
