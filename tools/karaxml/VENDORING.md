# KaraXML browser modules

KaraXML owns the JavaScript under `Karamel.Web/wwwroot/lib/karaxml`.
Keep it generated. The copy ships inside Karamel-Web for local playback.
Only maintenance and CI need access to GitHub and the npm registry.

## Verify

From the repository root in PowerShell with Node 24, npm and Git supporting
SHA-256 repositories, run

```powershell
node tools/karaxml/vendor.mjs check
```

The command fetches the exact commit linked in the
[KaraXML notice](../../THIRD-PARTY-NOTICES.md#karaxml) into a temporary directory.
It uses `npm ci --ignore-scripts` and the upstream player build, then runs the
vendor tests. The pinned TypeScript compiler follows static imports and
re-exports from `player/dist/host.js`. Unsupported imports fail the check.
CI requires an exact match for every reachable module and `LICENSES/MIT.txt`
and rejects stale files. A successful run prints the file count and revision.

## Refresh

1. Review the upstream commit, license, build scripts and lockfile before
   running them. Replace the full 64-character commit ID in the KaraXML
   notice link. Keep the vendor directory clean.
2. Run the following in PowerShell. Sync removes obsolete generated files.

   ```powershell
   node tools/karaxml/vendor.mjs sync
   git add -- THIRD-PARTY-NOTICES.md Karamel.Web/wwwroot/lib/karaxml
   git diff --cached --stat
   ```

3. Review the staged diff, including the license. The revision and generated
   files belong in one change. CI repeats verification from a clean checkout.
   For playback changes follow the [testing guide](TESTING.md).
