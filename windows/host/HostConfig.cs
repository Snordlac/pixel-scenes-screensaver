using System;
using System.IO;
using System.Reflection;
using Microsoft.Win32;

namespace PixelScreensaverHost
{
    internal sealed class HostSettings
    {
        public bool ExitOnMouseMove;
        public string MultiMonitorMode;
        public string RotationMode;
        public string SelectedSceneId;
        public int RotationIntervalMinutes;

        public HostSettings()
        {
            ExitOnMouseMove = BuildMetadata.DefaultExitOnMouseMove;
            MultiMonitorMode = BuildMetadata.DefaultMultiMonitorMode;
            RotationMode = HostConfig.NormalizeRotationMode(BuildMetadata.DefaultRotationMode);
            SelectedSceneId = HostConfig.NormalizeSceneId(BuildMetadata.DefaultSceneId);
            RotationIntervalMinutes = HostConfig.NormalizeRotationInterval(BuildMetadata.DefaultRotationIntervalMinutes);
        }
    }

    internal static class HostConfig
    {
        private static string GetUserRegPath()
        {
            return "Software\\" + BuildMetadata.RegistryKey;
        }

        private static string GetMachineRegPath()
        {
            return "Software\\" + BuildMetadata.RegistryKey;
        }

        public static string NormalizeRotationMode(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "auto-date";
            string normalized = raw.Trim().ToLowerInvariant();
            if (normalized == "auto-date" || normalized == "fixed" || normalized == "on-reset" || normalized == "timed")
            {
                return normalized;
            }
            return "auto-date";
        }

        public static string NormalizeSceneId(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "winter";
            string normalized = raw.Trim().ToLowerInvariant();
            if (normalized == "christmas" || normalized == "winter")
            {
                return normalized;
            }
            return "winter";
        }

        public static int NormalizeRotationInterval(int raw)
        {
            int[] allowed = new int[] { 5, 10, 15, 30 };
            int best = 10;
            int bestDist = int.MaxValue;
            for (int i = 0; i < allowed.Length; i++)
            {
                int dist = Math.Abs(allowed[i] - raw);
                if (dist < bestDist)
                {
                    bestDist = dist;
                    best = allowed[i];
                }
            }
            return best;
        }

        public static string ResolveInstallDir()
        {
            string exeDir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
            if (!string.IsNullOrEmpty(exeDir))
            {
                if (File.Exists(Path.Combine(exeDir, "index.html")) &&
                    File.Exists(Path.Combine(exeDir, "Microsoft.Web.WebView2.Core.dll")))
                {
                    return exeDir;
                }
            }

            string hklmDir = ReadInstallDirFromRoot(Registry.LocalMachine, GetMachineRegPath());
            if (!string.IsNullOrEmpty(hklmDir) && Directory.Exists(hklmDir))
            {
                return hklmDir;
            }

            string hkcuDir = ReadInstallDirFromRoot(Registry.CurrentUser, GetUserRegPath());
            if (!string.IsNullOrEmpty(hkcuDir) && Directory.Exists(hkcuDir))
            {
                return hkcuDir;
            }

            string pfDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                BuildMetadata.AppName);
            if (Directory.Exists(pfDir))
            {
                return pfDir;
            }

            return exeDir ?? AppDomain.CurrentDomain.BaseDirectory;
        }

        private static string ReadInstallDirFromRoot(RegistryKey root, string subKey)
        {
            try
            {
                using (RegistryKey key = root.OpenSubKey(subKey, false))
                {
                    if (key == null) return null;
                    object val = key.GetValue("InstallDir");
                    return val != null ? val.ToString() : null;
                }
            }
            catch
            {
                return null;
            }
        }

        public static string GetWebView2UserDataFolder(bool isPreview)
        {
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string subFolder = isPreview ? "WebView2Preview" : "WebView2";
            string dir = Path.Combine(Path.Combine(localAppData, BuildMetadata.RegistryKey), subFolder);
            try
            {
                Directory.CreateDirectory(dir);
            }
            catch
            {
                // WebView2 will also attempt to create the directory
            }
            return dir;
        }

        public static string GetWebView2FallbackFolder()
        {
            string tempDir = Path.Combine(
                Path.GetTempPath(),
                BuildMetadata.RegistryKey + "_WV2_" + System.Diagnostics.Process.GetCurrentProcess().Id);
            try
            {
                Directory.CreateDirectory(tempDir);
            }
            catch
            {
                // Ignore
            }
            return tempDir;
        }

        public static HostSettings LoadSettings()
        {
            HostSettings settings = new HostSettings();
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(GetUserRegPath(), false))
                {
                    if (key != null)
                    {
                        object exitVal = key.GetValue("ExitOnMouseMove");
                        if (exitVal is int)
                        {
                            settings.ExitOnMouseMove = ((int)exitVal) != 0;
                        }

                        object modeVal = key.GetValue("MultiMonitorMode");
                        if (modeVal != null)
                        {
                            string mode = modeVal.ToString().Trim().ToLowerInvariant();
                            if (mode == "span" || mode == "primary")
                            {
                                settings.MultiMonitorMode = mode;
                            }
                        }

                        object rotVal = key.GetValue("RotationMode");
                        if (rotVal != null)
                        {
                            settings.RotationMode = NormalizeRotationMode(rotVal.ToString());
                        }

                        object sceneVal = key.GetValue("SelectedSceneId");
                        if (sceneVal != null)
                        {
                            settings.SelectedSceneId = NormalizeSceneId(sceneVal.ToString());
                        }

                        object intervalVal = key.GetValue("RotationIntervalMinutes");
                        if (intervalVal is int)
                        {
                            settings.RotationIntervalMinutes = NormalizeRotationInterval((int)intervalVal);
                        }
                    }
                }
            }
            catch
            {
                // Fall back cleanly to compiled defaults
            }
            return settings;
        }

        public static void SaveSettings(HostSettings settings)
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(GetUserRegPath()))
                {
                    if (key != null)
                    {
                        key.SetValue("ExitOnMouseMove", settings.ExitOnMouseMove ? 1 : 0, RegistryValueKind.DWord);
                        key.SetValue("MultiMonitorMode", settings.MultiMonitorMode == "primary" ? "primary" : "span", RegistryValueKind.String);
                        key.SetValue("RotationMode", NormalizeRotationMode(settings.RotationMode), RegistryValueKind.String);
                        key.SetValue("SelectedSceneId", NormalizeSceneId(settings.SelectedSceneId), RegistryValueKind.String);
                        key.SetValue("RotationIntervalMinutes", NormalizeRotationInterval(settings.RotationIntervalMinutes), RegistryValueKind.DWord);
                    }
                }
            }
            catch
            {
                // Ignore restricted registry errors gracefully
            }
        }
    }
}
