/** Membership in a normalized half-open cue interval, in milliseconds. */
export function isActiveAt(start, end, now) {
    return start <= now && now < end;
}
export const KARAOKE_SUFFIX = '.kara.xml';
/** Resolve a canonical karaoke basename to its local MP3 companion. */
export function companionMp3Name(filename) {
    if (!filename.endsWith(KARAOKE_SUFFIX) || filename.length === KARAOKE_SUFFIX.length) {
        return undefined;
    }
    return filename.slice(0, -KARAOKE_SUFFIX.length) + '.mp3';
}
export { validate } from "./validate.js";
export { usesCountdown, countInRemaining, createTimeline, } from "./timeline.js";
