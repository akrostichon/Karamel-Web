import { afterEach, expect, it, vi } from 'vitest';
import * as player from './player.js';
import { getKaraXmlFiles } from './fileAccess.js';
import { readPair, attachLyrics } from '../lib/karaxml/player/dist/host.js';

vi.mock('./fileAccess.js', () => ({ getKaraXmlFiles: vi.fn() }));
vi.mock('../lib/karaxml/player/dist/host.js', () => ({ readPair: vi.fn(), attachLyrics: vi.fn() }));

afterEach(() => {
    player.dispose();
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

function fixture() {
    const panel = { hidden: true };
    const audio = Object.assign(new EventTarget(), {
        currentTime: 0,
        removeAttribute: vi.fn(),
        load() { this.dispatchEvent(new Event('loadedmetadata')); },
        pause: vi.fn(),
        play: vi.fn().mockResolvedValue(undefined)
    });
    vi.spyOn(document, 'getElementById').mockImplementation(id => id === 'audioPlayer' ? audio : panel);
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const callback = { invokeMethodAsync: vi.fn().mockResolvedValue(undefined) };
    const binding = { dispose: vi.fn() };
    readPair.mockResolvedValue({ mp3: {}, song: {} });
    attachLyrics.mockReturnValue(binding);
    return { audio, panel, callback, binding, create, revoke };
}

it('uses host transport and releases the lyrics, URL and ended callback on disposal', async () => {
    const { audio, panel, callback, binding, revoke } = fixture();
    expect(await player.initializeKaraXmlPlayer('', 'demo.mp3', callback)).toBe(true);
    expect(panel.hidden).toBe(false);
    audio.currentTime = 3;
    expect(player.getPlaybackPosition()).toBe(3);
    player.pausePlayback();
    expect(audio.pause).toHaveBeenCalled();
    player.restartPlayback();
    expect(audio.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalledTimes(2);
    audio.dispatchEvent(new Event('ended'));
    player.dispose();
    audio.dispatchEvent(new Event('ended'));
    expect(callback.invokeMethodAsync).toHaveBeenCalledExactlyOnceWith('OnSongEnded');
    expect(binding.dispose).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:local');
    expect(panel.hidden).toBe(true);
});

it('ignores a stale selection during asynchronous file access', async () => {
    const { create } = fixture();
    const pending = player.initializeKaraXmlPlayer('', 'old.mp3', null);
    player.dispose();
    expect(await pending).toBe(false);
    expect(create).not.toHaveBeenCalled();
});

it('cleans up after failed playback without exposing paths', async () => {
    const { audio, binding, revoke } = fixture();
    audio.play.mockRejectedValue(new Error('private'));
    await expect(player.initializeKaraXmlPlayer('', 'bad.mp3', null)).rejects.toThrow(/^KARAXML_PLAY$/);
    expect(binding.dispose).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledOnce();
});
