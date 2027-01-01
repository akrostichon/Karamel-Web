import { countInRemaining, usesCountdown } from '../../core/dist/index.js';
const approachMs = 1500;
export function createCountIn(content, accent, options) {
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
    return {
        resize(em) {
            rail.style.fontSize = em + 'px';
        },
        update(ms, gap, slot, anchor, reduced) {
            const remaining = gap && slot ? countInRemaining(gap, ms, options) : 0;
            rail.hidden = bar.hidden = remaining === 0;
            bar.style.transform = 'scaleX(' + (reduced && remaining ? 1 : remaining) + ')';
            if (remaining && slot && rail.parentElement !== slot)
                slot.append(rail);
            entry.hidden = true;
            if (anchor && gap && options !== false && !usesCountdown(gap, options) && gap.end - ms <= approachMs) {
                const seconds = reduced ? 0 : (gap.end - ms) / 1000;
                const travel = Math.min(seconds * 0.8, Math.max(0, anchor.room - 0.8));
                const distance = anchor.rtl ? 0.1 + travel : -0.75 - travel;
                const x = `calc(${anchor.x}px + ${distance}em)`;
                const y = `calc(${anchor.y}px - ${anchor.room < 0.8 ? 1.2 : 0.41}em)`;
                entry.style.transform = `translate(${x},${y}) scaleX(${anchor.rtl ? -1 : 1})`;
                entry.hidden = false;
            }
        },
    };
}
