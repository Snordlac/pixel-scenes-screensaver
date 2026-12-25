# Pixel Scenes Screensaver — Workspace & Build Setup Guide

Prerequisites: **Node.js** (18+) and **Git**. To also build the Windows `.exe` installer, install **Inno Setup 6** (`winget install JRSoftware.InnoSetup --scope user`).

---

## Part 1: Clone & Install Dependencies

```powershell
git clone https://github.com/Snordlac/pixel-scenes-screensaver.git
cd pixel-scenes-screensaver
npm install
```

---

## Part 2: Daily Workflow Commands

Run these inside the project folder whenever you develop or update scenes:

- **`npm run dev`** — Starts the live hot-reloading preview server.
- **`npm run typecheck`** — Runs strict TypeScript checks across all modules.
- **`npm test`** — Runs the automated `vitest` test suite verifying core grid, physics, heightmap, layout, sweep, and settings safety.
- **`npm run build`** — Produces the **100% offline single-file HTML** at `dist/index.html`.
- **`npm run build:scr`** — Compiles the portable 64-bit WebView2 `windows/staging/PixelScenes.scr` for quick local testing (`.\windows\staging\PixelScenes.scr /s` or `/c`).
- **`npm run build:installer`** — Builds the full Windows installer at `release/PixelScenes-Setup-v<version>.exe` (bundling Microsoft's official WebView2 Evergreen Bootstrapper).
- **`npm run backup`** — Creates a local timestamped `.zip`, standalone HTML, and `.exe` snapshot inside `backups/` (ignored by Git).

---

## Part 3: WebView2 Vendor Binaries (One-Time Setup for Windows Installer Builds)

Because third-party Microsoft binaries are kept out of Git (`windows/vendor/` is gitignored), download them once before running `npm run build:installer` on a fresh clone:

```powershell
New-Item -ItemType Directory -Force windows\vendor | Out-Null
Invoke-WebRequest -Uri "https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.2903.40" -OutFile "windows\vendor\webview2.nupkg.zip"
Expand-Archive -Force -Path windows\vendor\webview2.nupkg.zip -DestinationPath windows\vendor\nupkg
Invoke-WebRequest -Uri "https://go.microsoft.com/fwlink/p/?LinkId=2124703" -OutFile "windows\vendor\MicrosoftEdgeWebview2Setup.exe"
```

---

## Part 4: Standalone HTML Usage (Optional)

If you prefer running the HTML directly without the `.exe` installer, run `npm run build` and open `dist/index.html` in any modern browser or point a WebView2 screensaver wrapper directly to `<your-project-folder>\dist\index.html`.
