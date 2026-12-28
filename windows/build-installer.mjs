import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePixelIcoBuffer } from './generate-icon.mjs';

const windowsDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(windowsDir, '..');
const hostDir = resolve(windowsDir, 'host');
const vendorDir = resolve(windowsDir, 'vendor');
const stagingDir = resolve(windowsDir, 'staging');
const releaseDir = resolve(rootDir, 'release');

const scrOnly = process.argv.includes('--scr-only');
const skipWebBuild = process.argv.includes('--skip-web-build');

const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const config = JSON.parse(readFileSync(resolve(windowsDir, 'screensaver.config.json'), 'utf8'));

const appName = config.appName;
const scrBaseName = config.scrBaseName;
if (!/^[A-Za-z0-9_-]+$/.test(scrBaseName)) {
  throw new Error(
    `Invalid scrBaseName "${scrBaseName}" in windows/screensaver.config.json: Windows .scr filenames must not contain spaces or special characters.`,
  );
}
const appVersion = pkg.version;
const registryKey = config.registryKey;
const virtualHost = config.virtualHost;
const publisher = config.publisher ?? 'Pixel Screensavers';
const description = config.description ?? pkg.description ?? '';
const defaultExitOnMouseMove = Boolean(config.defaultExitOnMouseMove);
const defaultMultiMonitorMode = config.defaultMultiMonitorMode === 'primary' ? 'primary' : 'span';
const defaultRotationMode = ['auto-date', 'fixed', 'on-reset', 'timed'].includes(
  String(config.defaultRotationMode ?? '').toLowerCase(),
)
  ? String(config.defaultRotationMode).toLowerCase()
  : 'auto-date';
const defaultSceneId = String(config.defaultSceneId ?? 'winter').toLowerCase();
const defaultRotationIntervalMinutes = Number(config.defaultRotationIntervalMinutes ?? 10);
const defaultTimeoutSeconds = Number(config.defaultTimeoutSeconds ?? 300);
const defaultTimeoutMinutes = Math.max(1, Math.round(defaultTimeoutSeconds / 60));
const appIdGuid = String(config.appId ?? '').replace(/^\{|\}$/g, '');
const iconPreset = config.iconPreset ?? 'christmas';

function run(exe, args, label) {
  console.log(`\n▶ ${label}`);
  execFileSync(exe, args, { cwd: rootDir, stdio: 'inherit' });
}

function escapeCSharp(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function findCscExe() {
  const candidates = [
    'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',
    'C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe',
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Built-in .NET Framework csc.exe not found under C:\\Windows\\Microsoft.NET\\.');
}

function findIsccExe() {
  const localAppData = process.env.LOCALAPPDATA ?? '';
  const candidates = [
    resolve(localAppData, 'Programs', 'Inno Setup 6', 'ISCC.exe'),
    'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe',
    'C:\\Program Files\\Inno Setup 6\\ISCC.exe',
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error(
    'Inno Setup 6 compiler (ISCC.exe) not found. Install it via: winget install JRSoftware.InnoSetup --scope user',
  );
}

// 1. Build fresh offline single-file HTML bundle (dist/index.html)
if (!skipWebBuild) {
  run(process.execPath, [resolve(rootDir, 'node_modules/typescript/bin/tsc'), '--noEmit'], 'Typechecking web app');
  run(process.execPath, [resolve(rootDir, 'node_modules/vite/bin/vite.js'), 'build'], 'Building offline dist/index.html');
}

const distHtml = resolve(rootDir, 'dist', 'index.html');
if (!existsSync(distHtml)) {
  throw new Error('dist/index.html not found. Run `npm run build` first.');
}

// 2. Verify required official Microsoft WebView2 vendor binaries exist
const webViewCoreDll = resolve(vendorDir, 'nupkg/lib/net462/Microsoft.Web.WebView2.Core.dll');
const webViewWinFormsDll = resolve(vendorDir, 'nupkg/lib/net462/Microsoft.Web.WebView2.WinForms.dll');
const webViewLoaderDll = resolve(vendorDir, 'nupkg/runtimes/win-x64/native/WebView2Loader.dll');
const webViewBootstrapper = resolve(vendorDir, 'MicrosoftEdgeWebview2Setup.exe');

for (const reqFile of [webViewCoreDll, webViewWinFormsDll, webViewLoaderDll]) {
  if (!existsSync(reqFile)) {
    throw new Error(
      `Missing WebView2 vendor file: ${reqFile}\nDownload & extract Microsoft.Web.WebView2 NuGet package into windows/vendor/nupkg/.`,
    );
  }
}

if (!scrOnly && !existsSync(webViewBootstrapper)) {
  throw new Error(
    `Missing WebView2 Evergreen Bootstrapper: ${webViewBootstrapper}\nDownload from https://go.microsoft.com/fwlink/p/?LinkId=2124703`,
  );
}

// 3. Stage files, generate crisp pixel .ico, and emit BuildMetadata.g.cs
mkdirSync(stagingDir, { recursive: true });
mkdirSync(releaseDir, { recursive: true });

const iconPath = resolve(stagingDir, 'app.ico');
writeFileSync(iconPath, generatePixelIcoBuffer(iconPreset));

const metadataCsPath = resolve(stagingDir, 'BuildMetadata.g.cs');
const metadataCs = `// Auto-generated by windows/build-installer.mjs from package.json & windows/screensaver.config.json
using System.Reflection;

[assembly: AssemblyTitle("${escapeCSharp(appName)} Screensaver")]
[assembly: AssemblyDescription("${escapeCSharp(description)}")]
[assembly: AssemblyCompany("${escapeCSharp(publisher)}")]
[assembly: AssemblyProduct("${escapeCSharp(appName)}")]
[assembly: AssemblyVersion("${escapeCSharp(appVersion)}.0")]
[assembly: AssemblyFileVersion("${escapeCSharp(appVersion)}.0")]

namespace PixelScreensaverHost
{
    internal static class BuildMetadata
    {
        public const string AppName = "${escapeCSharp(appName)}";
        public const string AppVersion = "${escapeCSharp(appVersion)}";
        public const string AppDescription = "${escapeCSharp(description)}";
        public const string ScrBaseName = "${escapeCSharp(scrBaseName)}";
        public const string RegistryKey = "${escapeCSharp(registryKey)}";
        public const string VirtualHost = "${escapeCSharp(virtualHost)}";
        public const bool DefaultExitOnMouseMove = ${defaultExitOnMouseMove ? 'true' : 'false'};
        public const string DefaultMultiMonitorMode = "${escapeCSharp(defaultMultiMonitorMode)}";
        public const string DefaultRotationMode = "${escapeCSharp(defaultRotationMode)}";
        public const string DefaultSceneId = "${escapeCSharp(defaultSceneId)}";
        public const int DefaultRotationIntervalMinutes = ${defaultRotationIntervalMinutes};
    }
}
`;
writeFileSync(metadataCsPath, metadataCs, 'utf8');

// 4. Compile 64-bit native Windows .scr via built-in .NET Framework 4.x csc.exe
const cscExe = findCscExe();
const scrOutput = resolve(stagingDir, `${scrBaseName}.scr`);
const cscArgs = [
  '/nologo',
  '/target:winexe',
  '/platform:x64',
  '/optimize+',
  '/warn:4',
  `/out:${scrOutput}`,
  `/win32icon:${iconPath}`,
  `/win32manifest:${resolve(hostDir, 'app.manifest')}`,
  '/r:System.dll',
  '/r:System.Core.dll',
  '/r:System.Drawing.dll',
  '/r:System.Windows.Forms.dll',
  `/r:${webViewCoreDll}`,
  `/r:${webViewWinFormsDll}`,
  metadataCsPath,
  resolve(hostDir, 'HostConfig.cs'),
  resolve(hostDir, 'ScreensaverForm.cs'),
  resolve(hostDir, 'SettingsForm.cs'),
  resolve(hostDir, 'Program.cs'),
];

run(cscExe, cscArgs, `Compiling ${scrBaseName}.scr (64-bit .NET Framework + WebView2)`);

// Stage runtime companion files right beside .scr (also enables portable testing directly from windows/staging!)
copyFileSync(distHtml, resolve(stagingDir, 'index.html'));
copyFileSync(webViewCoreDll, resolve(stagingDir, 'Microsoft.Web.WebView2.Core.dll'));
copyFileSync(webViewWinFormsDll, resolve(stagingDir, 'Microsoft.Web.WebView2.WinForms.dll'));
copyFileSync(webViewLoaderDll, resolve(stagingDir, 'WebView2Loader.dll'));

console.log(`✓ Staged portable screensaver in: ${stagingDir}`);

if (scrOnly) {
  console.log(`\nDone (--scr-only). Test directly with:\n  "${scrOutput}" /s\n  "${scrOutput}" /c`);
  process.exit(0);
}

// 5. Compile single-file Windows .exe installer via Inno Setup 6
const isccExe = findIsccExe();
const outputBaseFilename = `${scrBaseName}-Setup-v${appVersion}`;
const issPath = resolve(windowsDir, 'installer', 'setup.iss');

const isccArgs = [
  `/DAppName=${appName}`,
  `/DAppVersion=${appVersion}`,
  `/DScrBaseName=${scrBaseName}`,
  `/DAppIdGuid=${appIdGuid}`,
  `/DRegistryKey=${registryKey}`,
  `/DPublisher=${publisher}`,
  `/DAppDescription=${description}`,
  `/DDefaultTimeoutSec=${defaultTimeoutSeconds}`,
  `/DDefaultTimeoutMin=${defaultTimeoutMinutes}`,
  `/DDefaultExitOnMouseMove=${defaultExitOnMouseMove ? '1' : '0'}`,
  `/DDefaultMultiMonitorMode=${defaultMultiMonitorMode}`,
  `/DDefaultRotationMode=${defaultRotationMode}`,
  `/DDefaultSceneId=${defaultSceneId}`,
  `/DDefaultRotationIntervalMinutes=${defaultRotationIntervalMinutes}`,
  `/DStagingDir=${stagingDir}`,
  `/DVendorDir=${vendorDir}`,
  `/DIconFile=${iconPath}`,
  `/DOutputDir=${releaseDir}`,
  `/DOutputBaseFilename=${outputBaseFilename}`,
  issPath,
];

run(isccExe, isccArgs, `Packaging ${outputBaseFilename}.exe via Inno Setup 6`);

const finalExe = resolve(releaseDir, `${outputBaseFilename}.exe`);
console.log(`\n✓ Built Windows installer: ${finalExe}`);
