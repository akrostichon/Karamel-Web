import { companionMp3Name } from '../../core/dist/index.js';
import { parse } from '../../core/dist/browser.js';
export { attachLyrics } from "./index.js";
/** Accept a single local selection. Leave media and object URLs to the host. */
export async function readPair(files) {
    const xml = files.find((file) => companionMp3Name(file.name));
    const expected = xml && companionMp3Name(xml.name);
    const mp3 = files.find((file) => file.name === expected);
    if (files.length !== 2 || !xml || !mp3)
        throw new Error('Select one .kara.xml and its matching MP3 companion' + (expected ? ' (' + expected + ')' : ''));
    if (xml.size > 1024 * 1024)
        throw new RangeError('XML_LIMIT');
    const source = new TextDecoder('utf-8', { fatal: true }).decode(await xml.arrayBuffer());
    const result = parse(source);
    if (!result.ok)
        throw new Error(result.error.code + ' ' + result.error.path);
    return { song: result.value, mp3 };
}
