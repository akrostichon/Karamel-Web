const namespace = 'https://github.com/akrostichon/KaraXML';
const id = /^[A-Za-z_][A-Za-z0-9._-]*$/;
const whitespace = /[ \t\r\n]+/;
const visible = /[^ \t\r\n]/;
const tokens = (s) => s.split(whitespace).filter(Boolean);
const rules = {
    song: { required: ['version'], children: ['styles', 'voices', 'tracks'] },
    styles: { required: [], children: ['style'] },
    style: { required: ['id'], optional: ['color', 'font', 'align', 'marker'], children: [] },
    voices: { required: [], children: ['voice'] },
    voice: { required: ['id', 'label'], children: [] },
    tracks: { required: [], children: ['track'] },
    track: { required: ['id', 'voices'], optional: ['style'], children: ['line'] },
    line: { required: [], children: ['word', 'syllable'] },
    word: { required: [], children: ['syllable'] },
    syllable: { required: ['start'], optional: ['end'], children: [] },
};
const patterns = {
    id,
    style: id,
    label: visible,
    start: /^[0-9]+$/,
    end: /^[0-9]+$/,
    color: /^#[0-9a-fA-F]{6}$/,
    font: /^(serif|sans-serif|monospace)$/,
    align: /^(start|center|end)$/,
    marker: /^(underline|highlight|none)$/,
};
class Failure extends Error {
    detail;
    constructor(detail) {
        super(detail.code);
        this.detail = detail;
    }
}
function fail(stage, code, path) {
    throw new Failure({ stage, code, path });
}
function structure(node, path, paths) {
    paths.set(node, path);
    const { name, attributes, children } = node;
    const rule = rules[name];
    if (node.namespace !== namespace)
        fail('structural', 'UNKNOWN_NAMESPACE', path);
    for (const key of rule.required) {
        if (!Object.hasOwn(attributes, key))
            fail('structural', 'MISSING_' + key.toUpperCase(), path + '/@' + key);
    }
    if (name === 'song' && attributes.version !== '0.1')
        fail('structural', 'UNSUPPORTED_VERSION', '/song/@version');
    for (const [key, value] of Object.entries(attributes)) {
        const at = path + '/@' + key;
        if (!rule.required.includes(key) && !rule.optional?.includes(key))
            fail('structural', 'UNKNOWN_ATTRIBUTE', at);
        if (key === 'voices') {
            const ids = tokens(value);
            if (!ids.length || ids.some((v) => !id.test(v)))
                fail('structural', 'INVALID_VOICES', at);
        }
        else if (patterns[key] && !patterns[key].test(value)) {
            const code = key === 'start' || key === 'end'
                ? 'INVALID_TIME'
                : name === 'style' && key !== 'id'
                    ? 'INVALID_STYLE'
                    : 'INVALID_' + key.toUpperCase();
            fail('structural', code, at);
        }
    }
    const counts = new Map();
    for (const child of children) {
        const index = (counts.get(child.name) ?? 0) + 1;
        counts.set(child.name, index);
        const suffix = name === 'song' ? '' : '[' + index + ']';
        const at = path + '/' + child.name + suffix;
        if (!rule.children.includes(child.name))
            fail('structural', 'UNKNOWN_ELEMENT', at);
        structure(child, at, paths);
    }
    if (name === 'song') {
        const order = children.map((c) => c.name).join(' ');
        if (order !== 'voices tracks' && order !== 'styles voices tracks')
            fail('structural', 'INVALID_ORDER', path);
    }
    if (rule.children.length && !children.length)
        fail('structural', 'MISSING_CHILD', path);
    if (name === 'syllable') {
        if (!visible.test(node.text))
            fail('structural', 'EMPTY_TEXT', path);
    }
    else if (visible.test(node.text))
        fail('structural', 'UNEXPECTED_TEXT', path);
}
// A track shares one inference chain across word and line boundaries.
function normalizeLines(item, paths, duration) {
    let previous;
    const lines = item.children.map((line) => {
        const spans = [];
        let wordIndex = 0;
        for (const group of line.children) {
            const word = group.name === 'word' ? ++wordIndex : null;
            for (const node of word ? group.children : [group]) {
                const at = paths.get(node);
                const start = Number(node.attributes.start);
                const end = node.attributes.end === undefined ? null : Number(node.attributes.end);
                if (!Number.isSafeInteger(start))
                    fail('semantic', 'UNSAFE_TIME', at + '/@start');
                if (end !== null && !Number.isSafeInteger(end))
                    fail('semantic', 'UNSAFE_TIME', at + '/@end');
                if ((end !== null && end <= start) ||
                    (duration !== undefined && (start >= duration || (end ?? duration) > duration))) {
                    fail('semantic', 'INVALID_INTERVAL', at);
                }
                if (previous) {
                    if (previous.start >= start)
                        fail('semantic', 'INVALID_ORDER', at + '/@start');
                    if (previous.end === null)
                        previous.end = start;
                    else if (previous.end > start)
                        fail('semantic', 'OVERLAP', at);
                }
                previous = { start, end, explicitEnd: end !== null, text: node.text, path: at, word };
                spans.push(previous);
            }
        }
        return { spans };
    });
    const last = lines.at(-1).spans.at(-1);
    last.end ??= duration ?? null;
    return lines;
}
function normalize(root, paths, duration) {
    if (duration !== undefined && (!Number.isSafeInteger(duration) || duration < 0)) {
        fail('semantic', 'INVALID_DURATION', '/song');
    }
    const ids = new Map();
    for (const [node, path] of paths) {
        const key = node.attributes.id;
        if (!key)
            continue;
        if (ids.has(key))
            fail('semantic', 'DUPLICATE_ID', path + '/@id');
        ids.set(key, node.name);
    }
    const song = { version: '0.1', styles: [], voices: [], tracks: [] };
    const schedules = new Map();
    let assignments = 0;
    for (const section of root.children) {
        for (const item of section.children) {
            const a = item.attributes;
            if (item.name === 'style') {
                song.styles.push({ ...a });
                continue;
            }
            if (item.name === 'voice') {
                song.voices.push({ id: a.id, label: a.label });
                schedules.set(a.id, []);
                continue;
            }
            const path = paths.get(item);
            const voices = tokens(a.voices);
            if (new Set(voices).size !== voices.length)
                fail('semantic', 'DUPLICATE_VOICE', path + '/@voices');
            if (voices.some((v) => !schedules.has(v)))
                fail('semantic', 'UNKNOWN_VOICE', path + '/@voices');
            if (a.style && ids.get(a.style) !== 'style')
                fail('semantic', 'UNKNOWN_STYLE', path + '/@style');
            const lines = normalizeLines(item, paths, duration);
            for (const { spans } of lines) {
                assignments += voices.length * spans.length;
                if (assignments > 100000)
                    fail('semantic', 'MODEL_LIMIT', path);
                for (const voice of voices)
                    schedules.get(voice).push(...spans);
            }
            song.tracks.push({ id: a.id, voices, style: a.style ?? null, lines });
        }
    }
    for (const schedule of schedules.values()) {
        schedule.sort((a, b) => a.start - b.start);
        for (let i = 1; i < schedule.length; i++) {
            const before = schedule[i - 1];
            const current = schedule[i];
            if (before.start === current.start || (before.end !== null && before.end > current.start)) {
                fail('semantic', 'OVERLAP', current.path);
            }
        }
    }
    return song;
}
/** Validate plain data without retaining or modifying the decoded tree. */
export function validate(root, durationMs) {
    try {
        if (root.name !== 'song')
            fail('structural', 'UNKNOWN_ELEMENT', '/' + root.name);
        const paths = new Map();
        structure(root, '/song', paths);
        return { ok: true, value: normalize(root, paths, durationMs) };
    }
    catch (error) {
        if (error instanceof Failure)
            return { ok: false, error: error.detail };
        throw error;
    }
}
