import { createTimeline } from '../../core/dist/index.js';
import { createLane } from "./lane.js";
/** The host owns transport and calls renderAt() on its own frame schedule. */
export function createRenderer(host, song, durationMs, clock, options = {}) {
    const used = song.voices.filter((v) => song.tracks.some((t) => t.voices.includes(v.id)));
    if (used.length > 2)
        throw new RangeError('Renderer supports at most two visible voices');
    const timeline = createTimeline(song, durationMs);
    const initial = clock();
    const context = { song, options, timeline, initial, first: timeline.stateAt(initial) };
    const stage = used.length === 2 ? document.createElement('div') : undefined;
    if (stage) {
        stage.style.cssText = 'height:100%;position:relative';
        host.append(stage);
    }
    const lanes = stage
        ? used.map((voice, index) => {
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
            return createLane(body, context, voice.id, title.style.color);
        })
        : [createLane(host, context, used[0]?.id)];
    return {
        renderAt(ms = clock()) {
            const frame = timeline.stateAt(ms);
            for (const lane of lanes)
                lane.update(ms, frame);
        },
        dispose() {
            for (const lane of lanes)
                lane.dispose();
            stage?.remove();
        },
    };
}
