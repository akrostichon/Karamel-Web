# KaraXML perception check

Pending human acceptance. Use Windows PowerShell, Git, .NET SDK 10,
Chrome or Edge, wired audio and ports 5001 and 5245 available. From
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
   tab. Expect First to play after the countdown. From normal viewing
   distance follow One through Eight. Each click should match the newly
   underlined word. Expect a smooth cyan sweep across each word with
   completed text staying cyan. No ball. The underline ends at 9 seconds.
4. Expect one transition to Second. From 1 to 4 seconds A sings above
   B's shrinking bar. At 4 seconds both lanes highlight independently
   in cyan and pink. At 6 seconds Together appears active once in gold
   between them. At 8 seconds only Home is active. The roles should stay
   in place, the next entry readable and the timing comfortable.
5. Stop both servers with Ctrl+C. Pass only if all expectations hold.
   Report song, timestamp, browser, resolution and observed problem on failure.

The CC0 [synthetic clicks](https://github.com/akrostichon/KaraXML/tree/ec4e83565525ccb8f5b4e99c92994eb8728c48b6286c6114856f662f3c528d40/apps/demo)
were created for KaraXML #3. The original count was converted with the
KaraXML CLI for this pilot. Second is an original synthetic duet using the same click track. These files
stay outside wwwroot.
