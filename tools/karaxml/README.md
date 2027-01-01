# KaraXML perception check

[Download the 20-second Chromium preview](https://raw.githubusercontent.com/akrostichon/Karamel-Web/feature/karaxml-player/tools/karaxml/KaraXML-Preview.mp4).
Play the MP4 at normal speed. First begins at 0 s, Second at 10 s.

1. From 0 to 1 s expect only the short marker for the solo intro.
2. From 4 to 7 s expect only the countdown above Back on the beat.
   It drains to zero at the first click after the rest.
3. From 11 to 12 s expect an upper marker and a lower countdown.
   The lower countdown continues alone until B enters at 14 s.

Fail if a voice changes indicator within a gap, if text jumps, or if
either voice misses its onset. A has a bright click, B a low click.
Simultaneous starts have both clicks. Shared rests are silent.

Pending human acceptance. Use Windows PowerShell, Git, .NET SDK 10,
Chrome or Edge, standard motion settings, wired audio and ports 5001 and 5245 available. From
a fresh working directory run the following in two PowerShell windows.
Use the same parent directory in each.

```powershell
# Window 1
git clone --branch feature/karaxml-player --single-branch https://github.com/akrostichon/Karamel-Web.git Karamel-Preview
Set-Location Karamel-Preview
$demo = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("KaraXML-" + [guid]::NewGuid()))
Copy-Item tools/karaxml/*.kara.xml, tools/karaxml/*.mp3 -Destination $demo.FullName
$demo.FullName
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project Karamel.Backend --no-launch-profile --urls http://localhost:5001
```

```powershell
# Window 2
Set-Location Karamel-Preview
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project Karamel.Web --no-launch-profile --urls http://localhost:5245
```

1. Open http://localhost:5245. Select Library Folder and choose the printed
   directory. Expect exactly two songs.
2. Disable Require singer name, enter 5 seconds between songs and start the
   session. Acknowledge the main tab warning, open Singer View and click
   Start Singing in the main tab. Expect the waiting screen.
3. In Singer View select Test and add First then Second. Return to the main
   tab. First should play after the countdown. Expect One two three four
   from seconds 1 to 3, with one click per word at uneven intervals.
   From 3 to 7, expect silence. Only the compact rail appears from 4 to 7.
   Back on the beat starts as it empties. Each click aligns with a word onset.
4. Expect one transition to Second. From 1 to 2 seconds expect a cyan
   marker above and a continuing pink countdown below. A starts at 2.
   The lower bar continues without a marker until B starts at 4.
   At 6 We sing as one fills in both lanes, with no new marker, third lane
   or position change. At 8 only A sings Home.
5. Stop both servers with Ctrl+C. Pass only if all expectations hold.
   Report song, timestamp, browser, resolution and observed problem on failure.

## Fixture verification

These are original synthetic test fixtures outside wwwroot. Each MP3 is
derived from the timed syllables of its own XML. The preview concatenates
both 10-second pairs at 24 fps. For these fixtures only, 125 ms increments
place every onset on an exact video frame.

With Python 3 and FFmpeg on PATH, run `python tools/karaxml/clicks.py`
from the repository root. Expect 8, 16 and 24 distinct onsets respectively.
The check decodes each file, detects extra or missing clicks, checks timing
within 1 ms and tests the two frequencies separately. After editing a
fixture, `python tools/karaxml/clicks.py --generate` rebuilds both MP3s.
Recapture the preview before rerunning verification.
