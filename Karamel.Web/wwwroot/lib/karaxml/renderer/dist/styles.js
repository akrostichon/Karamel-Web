export function resolveStyle(documentStyle, options) {
    const style = {
        color: 'inherit',
        font: 'sans-serif',
        align: 'center',
        marker: 'underline',
    };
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
