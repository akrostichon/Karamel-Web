"""Generate and check the two local 10-second test pairs. No external audio."""
from array import array
from math import exp, sin, tau
from pathlib import Path
from subprocess import check_output, run
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).parent
RATE = 48000
TONES = {'a': 2300, 'b': 750}
SAMPLES = 1200


def events(name):
    song = ET.parse(ROOT / f'Test - {name}.kara.xml')
    result = {}
    for track in song.iterfind('.//{*}track'):
        for cue in track.iterfind('.//{*}syllable'):
            ms = int(cue.attrib['start'])
            if ms % 125 or ms >= 10000:
                raise ValueError('Keep fixture starts on the 125 ms grid shared by audio and 24 fps video')
            result.setdefault(ms, set()).update(track.attrib['voices'].split())
    return result


def generate(path, schedule):
    pcm = array('h', [0]) * (10 * RATE)
    for ms, voices in schedule.items():
        for voice in voices:
            for i in range(SAMPLES):
                pcm[ms * 48 + i] += round(14000 * exp(-i / 230) * sin(tau * TONES[voice] * i / RATE))
    if sys.byteorder != 'little':
        pcm.byteswap()
    run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1',
         '-i', '-', '-b:a', '128k', str(path)], input=pcm.tobytes(), check=True)


def verify(path, schedule):
    data = check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-vn', '-ac', '1',
                         '-ar', str(RATE), '-f', 's16le', '-'])
    pcm = array('h', data)
    if sys.byteorder != 'little':
        pcm.byteswap()
    # Group above-threshold samples into transients, including unexpected clicks in rests.
    starts = []
    last = -RATE
    for i, value in enumerate(pcm):
        if abs(value) > 2000:
            if i - last > SAMPLES:
                starts.append(i)
            last = i
    if len(starts) != len(schedule):
        raise ValueError(f'{path.name}: {len(starts)} clicks, expected {len(schedule)}')
    for start, ms in zip(starts, sorted(schedule)):
        if abs(start - ms * 48) > 48:
            raise ValueError(f'{path.name}: click at {start / 48} ms, expected {ms}')
        # Correlate with each click separately, including simultaneous entries.
        heard = set()
        for voice, hz in TONES.items():
            score = sum(pcm[ms * 48 + i] * sin(tau * hz * i / RATE) for i in range(SAMPLES))
            if score > 600000:
                heard.add(voice)
        if heard != schedule[ms]:
            raise ValueError(f'{path.name}: wrong voices at {ms} ms')
    print(path.name, len(starts), 'onsets within 1 ms, correct voices')


if __name__ == '__main__':
    combined = {}
    for offset, name in [(0, 'First'), (10000, 'Second')]:
        path = ROOT / f'Test - {name}.mp3'
        schedule = events(name)
        if '--generate' in sys.argv:
            generate(path, schedule)
        verify(path, schedule)
        combined.update({offset + ms: voices for ms, voices in schedule.items()})
    if '--generate' not in sys.argv:
        verify(ROOT / 'KaraXML-Preview.mp4', combined)
