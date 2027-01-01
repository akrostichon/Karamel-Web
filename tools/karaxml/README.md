# KaraXML playback fixtures

This directory contains two synthetic local songs and the tools for checking
Karamel-Web playback. These files stay outside `wwwroot` and are not shipped
with the app.

- **First** checks solo highlighting, an entry marker and a silent rest.
- **Second** checks independent duet cues and a shared line.
- [Testing guide](TESTING.md) covers the preview, local playback, pass criteria
  and how to verify or regenerate the click tracks with `clicks.py`.
- [Vendor guide](VENDORING.md) explains how to verify and refresh the browser
  modules and their license from the pinned KaraXML source.
