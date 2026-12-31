# KaraXML perception check

[Download the 20-second Chromium preview](https://raw.githubusercontent.com/akrostichon/Karamel-Web/feature/karaxml-player/tools/karaxml/KaraXML-Preview.mp4).
Play the MP4 at normal speed. First begins at 0 s, Second at 10 s.
Check the handoffs at 5.5 and 12.5 s. Fail if a bar and an entry marker
appear together. The preview uses the same original fixtures and click track.

Pending human acceptance. Use Windows PowerShell, Git, .NET SDK 10,
Chrome or Edge, standard motion settings, wired audio and ports 5001 and 5245 available. From
a fresh working directory run the following in two PowerShell windows.
Use the same parent directory in each.

```powershell
# Window 1
git clone --branch feature/karaxml-player --single-branch https://github.com/akrostichon/Karamel-Web.git Karamel-Preview
Set-Location Karamel-Preview
$demo = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("KaraXML-" + [guid]::NewGuid()))
Copy-Item tools/karaxml/*.kara.xml, 'tools/karaxml/Test - First.mp3' -Destination $demo.FullName
Copy-Item 'tools/karaxml/Test - First.mp3' (Join-Path $demo.FullName 'Test - Second.mp3')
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
   from seconds 1 to 3, with two words per second. During the vocal rest
   from 3 to 7, clicks continue. A compact rail drains from second 4.
   At 5.5 the rail disappears and a cyan marker approaches Back. It vanishes at 7
   as Back on the beat starts. Each click aligns with every other word.
4. Expect one transition to Second. At 2.5 seconds the lower bar gives
   way to a pink marker. At 3.5 both markers are visible without any bars.
   At 4 both voices start.
   At 6 We sing as one fills in both lanes, with no new marker, third lane
   or position change. At 8 only A sings Home.
5. Stop both servers with Ctrl+C. Pass only if all expectations hold.
   Report song, timestamp, browser, resolution and observed problem on failure.

The CC0 [synthetic clicks](https://github.com/akrostichon/KaraXML/tree/da8b2abb9cc1344a1ddc4e954e3c234f601c287b3c736fef3f1f8ec29e41fb2c/apps/demo)
were created for KaraXML #3. Both original XML fixtures use the same
click track. These files stay outside wwwroot.
