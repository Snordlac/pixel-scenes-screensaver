using System;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace PixelScreensaverHost
{
    internal static class NativeLoader
    {
        private static string _installDir;

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SetDllDirectory(string lpPathName);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("shcore.dll")]
        private static extern int SetProcessDpiAwareness(int value);

        public static void EnablePerMonitorV2Dpi()
        {
            try
            {
                // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
                if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch
            {
                // Older Windows 10 builds fall through to shcore
            }

            try
            {
                // PROCESS_PER_MONITOR_DPI_AWARE = 2
                SetProcessDpiAwareness(2);
            }
            catch
            {
                // Ignore on unsupported OS
            }
        }

        public static void ConfigureAssemblyPaths(string installDir)
        {
            _installDir = installDir;
            try
            {
                if (!string.IsNullOrEmpty(installDir) && Directory.Exists(installDir))
                {
                    SetDllDirectory(installDir);
                }
            }
            catch
            {
                // Ignore if SetDllDirectory is unavailable
            }

            AppDomain.CurrentDomain.AssemblyResolve += OnAssemblyResolve;
        }

        private static Assembly OnAssemblyResolve(object sender, ResolveEventArgs args)
        {
            if (string.IsNullOrEmpty(_installDir)) return null;
            try
            {
                string simpleName = new AssemblyName(args.Name).Name;
                string candidate = Path.Combine(_installDir, simpleName + ".dll");
                if (File.Exists(candidate))
                {
                    return Assembly.LoadFrom(candidate);
                }
            }
            catch
            {
                // Let CLR continue standard probing
            }
            return null;
        }
    }

    internal static class SaverRunner
    {
        [MethodImpl(MethodImplOptions.NoInlining)]
        public static void RunFullScreen(string installDir)
        {
            bool createdNew;
            string mutexName = "Local\\" + BuildMetadata.RegistryKey + "_ScreenSaverMutex";
            using (Mutex mutex = new Mutex(true, mutexName, out createdNew))
            {
                if (!createdNew) return;
                HostSettings settings = HostConfig.LoadSettings();
                Application.Run(new ScreensaverForm(settings, installDir, IntPtr.Zero));
                GC.KeepAlive(mutex);
            }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        public static void RunPreview(string installDir, IntPtr parentHwnd)
        {
            HostSettings settings = HostConfig.LoadSettings();
            Application.Run(new ScreensaverForm(settings, installDir, parentHwnd));
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        public static void RunSettings()
        {
            HostSettings settings = HostConfig.LoadSettings();
            Application.Run(new SettingsForm(settings));
        }
    }

    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            NativeLoader.EnablePerMonitorV2Dpi();
            string installDir = HostConfig.ResolveInstallDir();
            NativeLoader.ConfigureAssemblyPaths(installDir);

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string mode = "c";
            IntPtr previewHwnd = IntPtr.Zero;

            if (args != null && args.Length > 0)
            {
                string first = (args[0] ?? string.Empty).Trim();
                string second = args.Length > 1 ? (args[1] ?? string.Empty).Trim() : string.Empty;

                // Handle /c:12345 or /p:12345 syntax used by Windows desk.cpl
                int colonIdx = first.IndexOf(':');
                if (colonIdx > 0)
                {
                    second = first.Substring(colonIdx + 1).Trim();
                    first = first.Substring(0, colonIdx).Trim();
                }

                string normalized = first.TrimStart('/', '-').ToLowerInvariant();
                if (normalized == "s")
                {
                    mode = "s";
                }
                else if (normalized == "p")
                {
                    mode = "p";
                    long hwndVal;
                    if (long.TryParse(second, NumberStyles.Integer, CultureInfo.InvariantCulture, out hwndVal))
                    {
                        previewHwnd = new IntPtr(hwndVal);
                    }
                }
                else
                {
                    mode = "c";
                }
            }

            if (mode == "s")
            {
                SaverRunner.RunFullScreen(installDir);
            }
            else if (mode == "p" && previewHwnd != IntPtr.Zero)
            {
                SaverRunner.RunPreview(installDir, previewHwnd);
            }
            else
            {
                SaverRunner.RunSettings();
            }
        }
    }
}
