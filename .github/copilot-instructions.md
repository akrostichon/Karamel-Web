# Karamel-Web Copilot Instructions

## Project context

Karamel-Web is a Blazor WebAssembly frontend and ASP.NET Core backend. Fluxor manages frontend state; JavaScript modules handle browser file access and playback.

## Cross-cutting invariants

- Treat non-main clients as potentially remote devices. Backend APIs and SignalR provide their source-of-truth data; `sessionStorage` and `BroadcastChannel` are same-device mechanisms only.
- Keep directory handles and local file paths in the main tab. Never send or persist file paths in backend metadata or uploads.
- Use backend-created session IDs. Session-scoped pages validate the `?session=` value against active session state; follow the relevant feature spec for any explicit exception.
- A session owns one playlist. See the playlist status instructions for its lifecycle and hub contract.
- Fluxor Effects orchestrate workflows and state changes; services remain focused helpers and do not dispatch actions.
- Theme state is stored in `localStorage`, propagated between same-device tabs, and restored across devices from backend session configuration.
- The backend is single-instance and its SQLite data and in-memory session state are disposable. Check the hosting instructions and ADR before changing persistence or deployment assumptions.
- File System Access API playback is available only in the main tab on supported Chromium browsers.

## Load task-specific guidance

- Playlist state or playback: [.github/instructions/playlist-status-system.instructions.md](instructions/playlist-status-system.instructions.md)
- JavaScript/C# contracts and song metadata: [.github/instructions/serialization.instructions.md](instructions/serialization.instructions.md)
- C# conventions: [.github/instructions/csharp.instructions.md](instructions/csharp.instructions.md)
- Hosting or deployment: [.github/instructions/hosting.instructions.md](instructions/hosting.instructions.md) and the relevant hosting ADR.
- UI styling: [STYLING_GUIDE.md](../STYLING_GUIDE.md)
- Branches, commits, or publishing: use the `git-workflow` skill.

Use the relevant feature spec or linked issue as the change requirements, and ADRs as the authority for architectural decisions. Find build and test commands in the solution, project files, and package scripts; run solution-level .NET commands from the solution root and validate the changed behavior with focused tests.
