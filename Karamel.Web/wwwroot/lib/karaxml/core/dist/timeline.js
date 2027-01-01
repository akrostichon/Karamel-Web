// First onset strictly after the sample, even on a backward seek.
function nextIndex(cues, ms) {
    let low = 0;
    let high = cues.length;
    while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (cues[mid].start <= ms)
            low = mid + 1;
        else
            high = mid;
    }
    return low;
}
/** Index a validated song once media metadata is available. */
export function createTimeline(song, durationMs) {
    if (!Number.isSafeInteger(durationMs) || durationMs < 0) {
        throw new RangeError('Invalid media duration');
    }
    const voices = new Map(song.voices.map(({ id }) => [id, []]));
    for (const track of song.tracks) {
        const voiceIds = Object.freeze([...track.voices]);
        const spans = track.lines.flatMap((line, lineIndex) => line.spans.map((span) => ({ ...span, lineIndex })));
        for (const [i, span] of spans.entries()) {
            // Recompute inferred bounds if metadata changed since validation.
            const end = span.explicitEnd ? span.end : (spans[i + 1]?.start ?? durationMs);
            if (end === null || end <= span.start || end > durationMs) {
                throw new RangeError('Invalid interval at ' + span.path);
            }
            const cue = Object.freeze({ ...span, end, trackId: track.id, voiceIds });
            for (const id of voiceIds)
                voices.get(id).push(cue);
        }
    }
    for (const cues of voices.values()) {
        cues.sort((a, b) => a.start - b.start);
        for (let i = 1; i < cues.length; i++) {
            if (cues[i - 1].end > cues[i].start) {
                throw new RangeError('Voice overlap at ' + cues[i].path);
            }
        }
    }
    function stateAt(mediaMs, deviceOffsetMs = 0) {
        const ms = mediaMs - deviceOffsetMs;
        if (!Number.isFinite(ms))
            throw new RangeError('Invalid timeline sample');
        const active = new Set();
        const upcoming = new Set();
        const gaps = [];
        for (const [voiceId, cues] of voices) {
            const i = nextIndex(cues, ms);
            const previous = cues[i - 1];
            const next = cues[i];
            if (next)
                upcoming.add(next);
            if (previous && ms < previous.end)
                active.add(previous);
            else if (ms >= 0 && ms < durationMs) {
                gaps.push({ voiceId, start: previous?.end ?? 0, end: next?.start ?? durationMs });
            }
        }
        return { active: [...active], upcoming: [...upcoming], gaps };
    }
    function countInsAt(ms, options = {}) {
        return stateAt(ms).gaps.flatMap((gap) => {
            if (gap.end === durationMs)
                return [];
            const remaining = countInRemaining(gap, ms, options);
            return remaining ? [{ voiceId: gap.voiceId, remaining }] : [];
        });
    }
    return { stateAt, countInsAt };
}
/** Select the indicator from the entire gap, even after a seek. */
export function usesCountdown(gap, options = {}) {
    if (options === false)
        return false;
    const { minimumMs = 3000, leadMs = 3000 } = options;
    if (!Number.isFinite(minimumMs) || minimumMs < 0 || !Number.isFinite(leadMs) || leadMs <= 0)
        throw new RangeError('Invalid count-in window');
    return gap.end - gap.start >= minimumMs;
}
export function countInRemaining(gap, ms, options = {}) {
    if (options === false || !usesCountdown(gap, options))
        return 0;
    const from = Math.max(gap.start, gap.end - (options.leadMs ?? 3000));
    return ms >= from && ms < gap.end ? (gap.end - ms) / (gap.end - from) : 0;
}
