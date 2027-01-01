// A timeline rejects overlapping cues for a voice. Only one span per lane can be current.
export function createHighlighting(spans, contrast) {
    const ordered = [...spans].filter((span) => span.marker !== 'none').sort((a, b) => a.start - b.start);
    let cursor = 0;
    let active;
    function paint(node, fraction) {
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
    function update(ms, next, progress) {
        // Only visit crossed onsets, including skipped cues and backward seeks.
        while (cursor < ordered.length && ordered[cursor].start <= ms)
            paint(ordered[cursor++].node, 1);
        while (cursor && ordered[cursor - 1].start > ms)
            paint(ordered[--cursor].node, null);
        if (active && active !== next) {
            const { node, start, marker } = active;
            if (marker !== 'none' && start <= ms)
                paint(node, 1);
            node.removeAttribute('aria-current');
            node.style.textDecoration = '';
            node.style.backgroundColor = '';
        }
        if (next) {
            const { node, marker } = next;
            if (marker !== 'none')
                paint(node, progress);
            if (next !== active) {
                node.setAttribute('aria-current', 'true');
                if (marker !== 'none') {
                    node.style.textDecoration = marker === 'underline' ? 'underline double' : 'underline';
                }
                if (marker === 'highlight')
                    node.style.backgroundColor = 'rgba(255,195,0,.35)';
            }
        }
        active = next;
    }
    return {
        update,
        refreshContrast() {
            for (let i = 0; i < cursor; i++)
                paint(ordered[i].node, 1);
        },
    };
}
