; Reusable, parameterized Inno Setup 6 script for Pixel Screensavers
; Driven entirely by /D defines from windows/build-installer.mjs + windows/screensaver.config.json
; so every seasonal fork (Winter, Autumn, Spring, Summer) builds its own .exe installer unchanged.

#ifndef AppName
  #error AppName must be defined via /DAppName=...
#endif
#ifndef AppVersion
  #error AppVersion must be defined via /DAppVersion=...
#endif
#ifndef ScrBaseName
  #error ScrBaseName must be defined via /DScrBaseName=...
#endif
#ifndef AppIdGuid
  #error AppIdGuid must be defined via /DAppIdGuid=...
#endif
#ifndef RegistryKey
  #error RegistryKey must be defined via /DRegistryKey=...
#endif
#ifndef Publisher
  #define Publisher "Pixel Screensavers"
#endif
#ifndef AppDescription
  #define AppDescription "Retro pixel-art WebView2 Windows screensaver."
#endif
#ifndef DefaultTimeoutSec
  #define DefaultTimeoutSec "300"
#endif
#ifndef DefaultTimeoutMin
  #define DefaultTimeoutMin "5"
#endif
#ifndef DefaultExitOnMouseMove
  #define DefaultExitOnMouseMove "0"
#endif
#ifndef DefaultMultiMonitorMode
  #define DefaultMultiMonitorMode "span"
#endif
#ifndef DefaultRotationMode
  #define DefaultRotationMode "auto-date"
#endif
#ifndef DefaultSceneId
  #define DefaultSceneId "winter"
#endif
#ifndef DefaultRotationIntervalMinutes
  #define DefaultRotationIntervalMinutes "10"
#endif

[Setup]
AppId={{{#AppIdGuid}}
AppName={#AppName} Screensaver
AppVersion={#AppVersion}
AppVerName={#AppName} Screensaver v{#AppVersion}
AppPublisher={#Publisher}
DefaultDirName={autopf}\{#AppName}
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=admin
UsedUserAreasWarning=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
SetupIconFile={#IconFile}
UninstallDisplayIcon={sys}\{#ScrBaseName}.scr
UninstallDisplayName={#AppName} Screensaver
OutputDir={#OutputDir}
OutputBaseFilename={#OutputBaseFilename}
VersionInfoVersion={#AppVersion}.0
VersionInfoDescription={#AppName} Screensaver Installer

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
SelectTasksLabel2=Select the additional tasks you would like Setup to perform while installing [name], then click Next.%n%nNote: The idle wait timer can be adjusted anytime in Windows Screen Saver Settings later.

[Tasks]
Name: "activatesaver"; Description: "Set as active screensaver (starts after {#DefaultTimeoutMin} minutes idle)"; GroupDescription: "Windows Screen Saver Settings:"

[Files]
; Dedicated screensaver binary in 64-bit System32 so Windows Screen Saver Settings discovers it natively
Source: "{#StagingDir}\{#ScrBaseName}.scr"; DestDir: "{sys}"; Flags: ignoreversion restartreplace
; Supporting offline HTML5 bundle & WebView2 host DLLs stored cleanly in Program Files
Source: "{#StagingDir}\index.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StagingDir}\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StagingDir}\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StagingDir}\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
; Official Microsoft Edge WebView2 Evergreen Bootstrapper (extracted & run ONLY if WebView2 Runtime is missing)
Source: "{#VendorDir}\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: not IsWebView2Installed

[Registry]
; Machine-wide install path read by System32\<ScrBaseName>.scr to load index.html & WebView2 DLLs
Root: HKLM; Subkey: "Software\{#RegistryKey}"; ValueType: string; ValueName: "InstallDir"; ValueData: "{app}"; Flags: uninsdeletekey
Root: HKLM; Subkey: "Software\{#RegistryKey}"; ValueType: string; ValueName: "Version"; ValueData: "{#AppVersion}"
; Default per-user host settings (preserve existing choices on upgrades)
Root: HKCU; Subkey: "Software\{#RegistryKey}"; ValueType: dword; ValueName: "ExitOnMouseMove"; ValueData: "{#DefaultExitOnMouseMove}"; Flags: createvalueifdoesntexist uninsdeletekey
Root: HKCU; Subkey: "Software\{#RegistryKey}"; ValueType: string; ValueName: "MultiMonitorMode"; ValueData: "{#DefaultMultiMonitorMode}"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\{#RegistryKey}"; ValueType: string; ValueName: "RotationMode"; ValueData: "{#DefaultRotationMode}"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\{#RegistryKey}"; ValueType: string; ValueName: "SelectedSceneId"; ValueData: "{#DefaultSceneId}"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\{#RegistryKey}"; ValueType: dword; ValueName: "RotationIntervalMinutes"; ValueData: "{#DefaultRotationIntervalMinutes}"; Flags: createvalueifdoesntexist
; Optional: set as active Windows screensaver right away
Root: HKCU; Subkey: "Control Panel\Desktop"; ValueType: string; ValueName: "SCRNSAVE.EXE"; ValueData: "{sys}\{#ScrBaseName}.scr"; Tasks: activatesaver
Root: HKCU; Subkey: "Control Panel\Desktop"; ValueType: string; ValueName: "ScreenSaveActive"; ValueData: "1"; Tasks: activatesaver
Root: HKCU; Subkey: "Control Panel\Desktop"; ValueType: string; ValueName: "ScreenSaveTimeOut"; ValueData: "{#DefaultTimeoutSec}"; Tasks: activatesaver

[Run]
; Install Microsoft Edge WebView2 Runtime silently only when not already present on the PC
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Installing Microsoft Edge WebView2 Runtime..."; Flags: waituntilterminated; Check: not IsWebView2Installed
; Finish-page user actions (run under original desktop user token, not elevated admin)
Filename: "{sys}\{#ScrBaseName}.scr"; Parameters: "/s"; Description: "Preview {#AppName} Screensaver now (press any key to exit)"; Flags: nowait postinstall skipifsilent runasoriginaluser
Filename: "control.exe"; Parameters: "desk.cpl,,@screensaver"; Description: "Open Windows Screen Saver Settings"; Flags: nowait postinstall skipifsilent unchecked runasoriginaluser

[UninstallDelete]
Type: filesandordirs; Name: "{localappdata}\{#RegistryKey}"

[Code]
const
  SPI_SETSCREENSAVETIMEOUT = $000F;
  SPI_SETSCREENSAVEACTIVE  = $0011;
  SPIF_UPDATEINIFILE       = $0001;
  SPIF_SENDCHANGE          = $0002;

function SystemParametersInfo(uiAction: UINT; uiParam: UINT; pvParam: LongInt; fWinIni: UINT): BOOL;
  external 'SystemParametersInfoW@user32.dll stdcall';

function IsWebView2Installed: Boolean;
var
  Pv: String;
begin
  Result := False;
  if RegQueryStringValue(HKEY_LOCAL_MACHINE,
    'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'pv', Pv) and (Pv <> '') and (Pv <> '0.0.0.0') then
  begin
    Result := True;
    Exit;
  end;
  if RegQueryStringValue(HKEY_LOCAL_MACHINE,
    'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'pv', Pv) and (Pv <> '') and (Pv <> '0.0.0.0') then
  begin
    Result := True;
    Exit;
  end;
  if RegQueryStringValue(HKEY_CURRENT_USER,
    'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'pv', Pv) and (Pv <> '') and (Pv <> '0.0.0.0') then
  begin
    Result := True;
    Exit;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and WizardIsTaskSelected('activatesaver') then
  begin
    SystemParametersInfo(SPI_SETSCREENSAVETIMEOUT, {#DefaultTimeoutSec}, 0, SPIF_UPDATEINIFILE or SPIF_SENDCHANGE);
    SystemParametersInfo(SPI_SETSCREENSAVEACTIVE, 1, 0, SPIF_UPDATEINIFILE or SPIF_SENDCHANGE);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  CurrentSaver: String;
  TargetSuffix: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    if RegQueryStringValue(HKEY_CURRENT_USER, 'Control Panel\Desktop', 'SCRNSAVE.EXE', CurrentSaver) then
    begin
      TargetSuffix := LowerCase('{#ScrBaseName}.scr');
      if Pos(TargetSuffix, LowerCase(CurrentSaver)) > 0 then
      begin
        RegDeleteValue(HKEY_CURRENT_USER, 'Control Panel\Desktop', 'SCRNSAVE.EXE');
        SystemParametersInfo(SPI_SETSCREENSAVEACTIVE, 0, 0, SPIF_UPDATEINIFILE or SPIF_SENDCHANGE);
      end;
    end;
  end;
end;
