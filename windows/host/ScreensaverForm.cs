using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace PixelScreensaverHost
{
    internal sealed class ScreensaverForm : Form
    {
        private const int GWL_STYLE = -16;
        private const int WS_CHILD = 0x40000000;
        private const uint SWP_SHOWWINDOW = 0x0040;
        private const uint SWP_NOACTIVATE = 0x0010;
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetWindowPos(
            IntPtr hWnd,
            IntPtr hWndInsertAfter,
            int X,
            int Y,
            int cx,
            int cy,
            uint uFlags);

        [DllImport("user32.dll")]
        private static extern bool IsWindow(IntPtr hWnd);

        private readonly bool _isPreview;
        private readonly IntPtr _previewParentHwnd;
        private readonly HostSettings _settings;
        private readonly string _installDir;
        private readonly Stopwatch _uptime = new Stopwatch();

        private WebView2 _webView;
        private Timer _previewWatchTimer;
        private bool _closing;

        public ScreensaverForm(HostSettings settings, string installDir, IntPtr previewParentHwnd)
        {
            _settings = settings;
            _installDir = installDir;
            _previewParentHwnd = previewParentHwnd;
            _isPreview = previewParentHwnd != IntPtr.Zero;

            Text = BuildMetadata.AppName + " Screensaver";
            BackColor = Color.Black;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            KeyPreview = true;
            DoubleBuffered = true;

            if (_isPreview)
            {
                TopMost = false;
                Bounds = new Rectangle(0, 0, 152, 112);
            }
            else
            {
                TopMost = true;
                Rectangle targetBounds = ResolveTargetBounds(settings.MultiMonitorMode);
                Bounds = targetBounds;
            }

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.Black;
            _webView.KeyDown += OnAnyKeyDown;
            Controls.Add(_webView);

            KeyDown += OnAnyKeyDown;
            Load += OnFormLoad;
            Shown += OnFormShown;
            FormClosing += OnFormClosing;
        }

        private static Rectangle ResolveTargetBounds(string mode)
        {
            if (mode == "primary" && Screen.PrimaryScreen != null)
            {
                return Screen.PrimaryScreen.Bounds;
            }

            Rectangle vs = SystemInformation.VirtualScreen;
            if (vs.Width > 0 && vs.Height > 0)
            {
                return vs;
            }

            return Screen.PrimaryScreen != null
                ? Screen.PrimaryScreen.Bounds
                : new Rectangle(0, 0, 1920, 1080);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);

            if (_isPreview && _previewParentHwnd != IntPtr.Zero)
            {
                SetParent(Handle, _previewParentHwnd);
                int style = GetWindowLong(Handle, GWL_STYLE);
                SetWindowLong(Handle, GWL_STYLE, style | WS_CHILD);

                RECT rect;
                if (GetClientRect(_previewParentHwnd, out rect))
                {
                    int w = Math.Max(1, rect.Right - rect.Left);
                    int h = Math.Max(1, rect.Bottom - rect.Top);
                    SetWindowPos(Handle, IntPtr.Zero, 0, 0, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
                }

                _previewWatchTimer = new Timer();
                _previewWatchTimer.Interval = 400;
                _previewWatchTimer.Tick += OnPreviewWatchTick;
                _previewWatchTimer.Start();
            }
        }

        private void OnPreviewWatchTick(object sender, EventArgs e)
        {
            if (!IsWindow(_previewParentHwnd))
            {
                SafeExit();
            }
        }

        private void OnFormShown(object sender, EventArgs e)
        {
            if (!_isPreview)
            {
                Rectangle bounds = ResolveTargetBounds(_settings.MultiMonitorMode);
                SetWindowPos(
                    Handle,
                    HWND_TOPMOST,
                    bounds.Left,
                    bounds.Top,
                    bounds.Width,
                    bounds.Height,
                    SWP_SHOWWINDOW);
                Activate();
                Focus();
            }
        }

        private async void OnFormLoad(object sender, EventArgs e)
        {
            _uptime.Start();

            try
            {
                string indexPath = Path.Combine(_installDir, "index.html");
                if (!File.Exists(indexPath))
                {
                    if (!_isPreview)
                    {
                        MessageBox.Show(
                            string.Format(
                                "{0} could not find its scene file:\n{1}\n\nPlease reinstall {0}.",
                                BuildMetadata.AppName,
                                indexPath),
                            BuildMetadata.AppName,
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error);
                    }
                    SafeExit();
                    return;
                }

                await InitializeWebViewWithFallbackAsync(HostConfig.GetWebView2UserDataFolder(_isPreview));
                if (_closing || IsDisposed || _webView.CoreWebView2 == null) return;

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsBuiltInErrorPageEnabled = false;

                core.SetVirtualHostNameToFolderMapping(
                    BuildMetadata.VirtualHost,
                    _installDir,
                    CoreWebView2HostResourceAccessKind.Allow);

                // Inject Windows Settings scene & rotation preferences for both fullscreen and tiny preview panes
                await core.AddScriptToExecuteOnDocumentCreatedAsync(BuildHostConfigScript(_settings));

                if (!_isPreview)
                {
                    core.WebMessageReceived += OnWebMessageReceived;
                    await core.AddScriptToExecuteOnDocumentCreatedAsync(BuildExitHookScript(_settings.ExitOnMouseMove));
                }

                core.Navigate("https://" + BuildMetadata.VirtualHost + "/index.html");
                if (!_isPreview)
                {
                    _webView.Focus();
                }
            }
            catch (WebView2RuntimeNotFoundException)
            {
                if (!_isPreview)
                {
                    MessageBox.Show(
                        string.Format(
                            "{0} requires the Microsoft Edge WebView2 Runtime.\n\nPlease re-run the {0} installer while connected to the internet to install WebView2 automatically.",
                            BuildMetadata.AppName),
                        BuildMetadata.AppName,
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning);
                }
                SafeExit();
            }
            catch (Exception ex)
            {
                if (!_isPreview)
                {
                    MessageBox.Show(
                        string.Format("Unable to start {0}:\n{1}", BuildMetadata.AppName, ex.Message),
                        BuildMetadata.AppName,
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
                }
                SafeExit();
            }
        }

        private async System.Threading.Tasks.Task InitializeWebViewWithFallbackAsync(string primaryUserDataDir)
        {
            bool needsFallback = false;
            try
            {
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, primaryUserDataDir);
                if (_closing || IsDisposed) return;
                await _webView.EnsureCoreWebView2Async(env);
            }
            catch (COMException comEx)
            {
                if (comEx.ErrorCode != unchecked((int)0x8007139F))
                {
                    throw;
                }
                needsFallback = true;
            }

            if (!needsFallback || _closing || IsDisposed) return;

            RecreateWebViewControl();

            CoreWebView2Environment fallbackEnv =
                await CoreWebView2Environment.CreateAsync(null, HostConfig.GetWebView2FallbackFolder());
            if (_closing || IsDisposed) return;
            await _webView.EnsureCoreWebView2Async(fallbackEnv);
        }

        private void RecreateWebViewControl()
        {
            if (_webView != null)
            {
                _webView.KeyDown -= OnAnyKeyDown;
                Controls.Remove(_webView);
                try { _webView.Dispose(); } catch { }
            }

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.Black;
            _webView.KeyDown += OnAnyKeyDown;
            Controls.Add(_webView);
        }

        private static string BuildHostConfigScript(HostSettings settings)
        {
            string mode = HostConfig.NormalizeRotationMode(settings.RotationMode);
            string sceneId = HostConfig.NormalizeSceneId(settings.SelectedSceneId);
            int interval = HostConfig.NormalizeRotationInterval(settings.RotationIntervalMinutes);

            return string.Format(
                CultureInfo.InvariantCulture,
                "window.__PIXEL_SCENES_HOST__={{isWindowsHost:true,rotationMode:'{0}',selectedSceneId:'{1}',rotationIntervalMinutes:{2}}};",
                mode,
                sceneId,
                interval);
        }

        private static string BuildExitHookScript(bool exitOnMouseMove)
        {
            string script =
                "(function(){" +
                "var startMs=Date.now();" +
                "var exited=false;" +
                "function triggerExit(){" +
                "  if(exited) return;" +
                "  if(Date.now()-startMs < 450) return;" +
                "  exited=true;" +
                "  if(window.chrome && window.chrome.webview){ window.chrome.webview.postMessage('exit'); }" +
                "}" +
                "window.addEventListener('keydown', function(e){ e.preventDefault(); triggerExit(); }, true);";

            if (exitOnMouseMove)
            {
                script +=
                    "var originX=null, originY=null;" +
                    "window.addEventListener('mousemove', function(e){" +
                    "  if(Date.now()-startMs < 650) return;" +
                    "  if(originX===null){ originX=e.screenX; originY=e.screenY; return; }" +
                    "  if(Math.abs(e.screenX-originX)+Math.abs(e.screenY-originY) > 18){ triggerExit(); }" +
                    "}, true);" +
                    "window.addEventListener('mousedown', function(){ triggerExit(); }, true);";
            }

            script += "})();";
            return script;
        }

        private void OnWebMessageReceived(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (_isPreview) return;
            try
            {
                string msg = e.TryGetWebMessageAsString();
                if (msg == "exit")
                {
                    SafeExit();
                    return;
                }

                // Two-way sync: persist Scene Selector & Rotation changes made inside the in-canvas Controls drawer
                if (!string.IsNullOrEmpty(msg) && msg.StartsWith("sceneSettings|", StringComparison.Ordinal))
                {
                    string[] parts = msg.Split('|');
                    if (parts.Length >= 4)
                    {
                        _settings.RotationMode = HostConfig.NormalizeRotationMode(parts[1]);
                        _settings.SelectedSceneId = HostConfig.NormalizeSceneId(parts[2]);
                        int parsedInterval;
                        if (int.TryParse(parts[3], NumberStyles.Integer, CultureInfo.InvariantCulture, out parsedInterval))
                        {
                            _settings.RotationIntervalMinutes = HostConfig.NormalizeRotationInterval(parsedInterval);
                        }
                        HostConfig.SaveSettings(_settings);
                    }
                }
            }
            catch
            {
                // Ignore non-string or malformed messages
            }
        }

        private void OnAnyKeyDown(object sender, KeyEventArgs e)
        {
            if (_isPreview) return;
            if (_uptime.ElapsedMilliseconds < 450) return;
            SafeExit();
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (!_isPreview && _uptime.ElapsedMilliseconds >= 450)
            {
                SafeExit();
                return true;
            }
            return base.ProcessCmdKey(ref msg, keyData);
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            _closing = true;
            if (_previewWatchTimer != null)
            {
                _previewWatchTimer.Stop();
                _previewWatchTimer.Dispose();
                _previewWatchTimer = null;
            }
        }

        private void SafeExit()
        {
            if (_closing || IsDisposed) return;
            _closing = true;
            try
            {
                Close();
            }
            catch
            {
                Application.Exit();
            }
        }
    }
}
