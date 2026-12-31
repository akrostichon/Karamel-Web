# KaraXML perception check

Pending human acceptance. Use Windows PowerShell, Git, .NET SDK 10,
Chrome or Edge, wired audio and ports 5001 and 5245 available. From
the Karamel-Web PR checkout root in two PowerShell windows run

```powershell
# Window 1
$demo = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("KaraXML-" + [guid]::NewGuid()))
Copy-Item tools/karaxml/*.kara.xml, 'tools/karaxml/Test - First.mp3' -Destination $demo.FullName
Copy-Item 'tools/karaxml/Test - First.mp3' (Join-Path $demo.FullName 'Test - Second.mp3')
$demo.FullName
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project Karamel.Backend --no-launch-profile --urls http://localhost:5001
```

```powershell
# Window 2
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project Karamel.Web --no-launch-profile --urls http://localhost:5245
```

1. Open http://localhost:5245. Select Library Folder and choose the printed
   directory. Expect exactly two songs.
2. Disable Require singer name, enter 5 seconds between songs and start the
   session. Acknowledge the main tab warning, open Singer View and click
   Start Singing in the main tab. Expect the waiting screen.
3. In Singer View select Test and add First then Second. Return to the main
   tab. Expect First to play after the countdown. From normal viewing
   distance follow One through Eight. Each click should match the newly
   underlined word. The dot should be easy to follow, the next word visible
   and the scroll comfortable. After Eight both indicators should disappear.
4. Let playback finish. Expect a single countdown and Second starting with
   Start, with no overlapping sound or old marker. With reduced motion
   enabled in the OS the dot should stay still during a cue.
5. Stop both servers with Ctrl+C. Pass only if all expectations hold.
   Report the song, word, browser, display resolution and any perceived
   early or late change on failure.

The CC0 [synthetic clicks](https://github.com/akrostichon/KaraXML/tree/aee6797b5f236cf19a7b890a88973f73ba0bb76eb863d184f8c3174a0efc4a76/apps/demo)
were created for KaraXML #3. The original count was converted with the
KaraXML CLI for this pilot. Second replaces One with Start. These files
stay outside wwwroot.
