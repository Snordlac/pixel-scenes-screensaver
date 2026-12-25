using System;
using System.Diagnostics;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;

namespace PixelScreensaverHost
{
    internal sealed class SettingsForm : Form
    {
        private readonly HostSettings _settings;
        private readonly RadioButton _rbKeyOnly;
        private readonly RadioButton _rbMouseOrKey;
        private readonly RadioButton _rbSpanAll;
        private readonly RadioButton _rbPrimaryOnly;

        public SettingsForm(HostSettings settings)
        {
            _settings = settings;

            SuspendLayout();

            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoSize = true;
            AutoSizeMode = AutoSizeMode.GrowAndShrink;

            Text = string.Format("{0} Screensaver — Settings", BuildMetadata.AppName);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(15, 23, 42);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            Padding = new Padding(22, 18, 22, 18);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            }
            catch
            {
                // Ignore if icon extraction fails
            }

            const int ContentWidth = 468;

            TableLayoutPanel root = new TableLayoutPanel();
            root.ColumnCount = 1;
            root.RowCount = 6;
            root.AutoSize = true;
            root.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            root.Dock = DockStyle.Fill;
            root.Margin = Padding.Empty;
            root.Padding = Padding.Empty;
            root.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));

            Label titleLabel = new Label();
            titleLabel.Text = string.Format("{0} Screensaver  v{1}", BuildMetadata.AppName, BuildMetadata.AppVersion);
            titleLabel.Font = new Font("Segoe UI", 13f, FontStyle.Bold);
            titleLabel.ForeColor = Color.FromArgb(103, 232, 249);
            titleLabel.AutoSize = true;
            titleLabel.Margin = new Padding(0, 0, 0, 4);
            root.Controls.Add(titleLabel, 0, 0);

            Label subtitleLabel = new Label();
            subtitleLabel.Text = BuildMetadata.AppDescription;
            subtitleLabel.ForeColor = Color.FromArgb(148, 163, 184);
            subtitleLabel.AutoSize = true;
            subtitleLabel.MaximumSize = new Size(ContentWidth, 0);
            subtitleLabel.Margin = new Padding(0, 0, 0, 14);
            root.Controls.Add(subtitleLabel, 0, 1);

            _rbKeyOnly = CreateRadio(
                "Exit on key press only (lets you use mouse Controls)",
                !_settings.ExitOnMouseMove,
                ContentWidth - 28);
            _rbMouseOrKey = CreateRadio(
                "Exit on mouse move or key press (classic screensaver)",
                _settings.ExitOnMouseMove,
                ContentWidth - 28);
            GroupBox exitGroup = CreateRadioGroup("Exit Behavior", ContentWidth, _rbKeyOnly, _rbMouseOrKey);
            root.Controls.Add(exitGroup, 0, 2);

            _rbSpanAll = CreateRadio(
                "Span seamlessly across all monitors (recommended)",
                _settings.MultiMonitorMode != "primary",
                ContentWidth - 28);
            _rbPrimaryOnly = CreateRadio(
                "Show on primary monitor only",
                _settings.MultiMonitorMode == "primary",
                ContentWidth - 28);
            GroupBox displayGroup = CreateRadioGroup("Multi-Monitor Display", ContentWidth, _rbSpanAll, _rbPrimaryOnly);
            root.Controls.Add(displayGroup, 0, 3);

            Label tipLabel = new Label();
            tipLabel.Text = "Tip: Move your mouse while the screensaver runs to open Controls (Weather Moods, Wind, Pixel Scale, and scene options) — press any key to exit.";
            tipLabel.ForeColor = Color.FromArgb(148, 163, 184);
            tipLabel.Font = new Font("Segoe UI", 8.5f, FontStyle.Regular);
            tipLabel.AutoSize = true;
            tipLabel.MaximumSize = new Size(ContentWidth, 0);
            tipLabel.Margin = new Padding(0, 4, 0, 16);
            root.Controls.Add(tipLabel, 0, 4);

            TableLayoutPanel btnBar = new TableLayoutPanel();
            btnBar.ColumnCount = 4;
            btnBar.RowCount = 1;
            btnBar.AutoSize = true;
            btnBar.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            btnBar.Dock = DockStyle.Fill;
            btnBar.Margin = Padding.Empty;
            btnBar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            btnBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100f));
            btnBar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            btnBar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));

            Button previewBtn = CreateButton("Preview Now", 126, false);
            previewBtn.Margin = new Padding(0);
            previewBtn.Click += OnPreviewClick;
            btnBar.Controls.Add(previewBtn, 0, 0);

            Button saveBtn = CreateButton("Save", 90, true);
            saveBtn.Margin = new Padding(0, 0, 10, 0);
            saveBtn.Click += OnSaveClick;
            btnBar.Controls.Add(saveBtn, 2, 0);

            Button cancelBtn = CreateButton("Cancel", 90, false);
            cancelBtn.Margin = new Padding(0);
            cancelBtn.Click += delegate { Close(); };
            btnBar.Controls.Add(cancelBtn, 3, 0);

            root.Controls.Add(btnBar, 0, 5);
            Controls.Add(root);

            AcceptButton = saveBtn;
            CancelButton = cancelBtn;

            ResumeLayout(true);
        }

        private static GroupBox CreateRadioGroup(string title, int width, RadioButton first, RadioButton second)
        {
            GroupBox gb = new GroupBox();
            gb.Text = title;
            gb.ForeColor = Color.FromArgb(103, 232, 249);
            gb.BackColor = Color.FromArgb(20, 30, 50);
            gb.AutoSize = true;
            gb.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            gb.MinimumSize = new Size(width, 0);
            gb.Padding = new Padding(14, 10, 14, 12);
            gb.Margin = new Padding(0, 0, 0, 12);

            FlowLayoutPanel stack = new FlowLayoutPanel();
            stack.FlowDirection = FlowDirection.TopDown;
            stack.WrapContents = false;
            stack.AutoSize = true;
            stack.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            stack.Dock = DockStyle.Fill;
            stack.Margin = Padding.Empty;
            stack.Padding = Padding.Empty;

            first.Margin = new Padding(0, 2, 0, 6);
            second.Margin = new Padding(0, 0, 0, 2);
            stack.Controls.Add(first);
            stack.Controls.Add(second);
            gb.Controls.Add(stack);

            return gb;
        }

        private static RadioButton CreateRadio(string text, bool isChecked, int maxWidth)
        {
            RadioButton rb = new RadioButton();
            rb.Text = text;
            rb.ForeColor = Color.FromArgb(226, 232, 240);
            rb.AutoSize = true;
            rb.MaximumSize = new Size(maxWidth, 0);
            rb.Checked = isChecked;
            return rb;
        }

        private static Button CreateButton(string text, int minWidth, bool primary)
        {
            Button btn = new Button();
            btn.Text = text;
            btn.AutoSize = true;
            btn.MinimumSize = new Size(minWidth, 34);
            btn.Padding = new Padding(12, 4, 12, 4);
            btn.FlatStyle = FlatStyle.Flat;
            btn.Cursor = Cursors.Hand;
            if (primary)
            {
                btn.BackColor = Color.FromArgb(14, 165, 233);
                btn.ForeColor = Color.White;
                btn.FlatAppearance.BorderColor = Color.FromArgb(56, 189, 248);
            }
            else
            {
                btn.BackColor = Color.FromArgb(30, 41, 59);
                btn.ForeColor = Color.FromArgb(226, 232, 240);
                btn.FlatAppearance.BorderColor = Color.FromArgb(71, 85, 105);
            }
            return btn;
        }

        private void ApplyControlsToSettings()
        {
            _settings.ExitOnMouseMove = _rbMouseOrKey.Checked;
            _settings.MultiMonitorMode = _rbPrimaryOnly.Checked ? "primary" : "span";
            HostConfig.SaveSettings(_settings);
        }

        private void OnSaveClick(object sender, EventArgs e)
        {
            ApplyControlsToSettings();
            Close();
        }

        private void OnPreviewClick(object sender, EventArgs e)
        {
            ApplyControlsToSettings();
            try
            {
                string exePath = Assembly.GetExecutingAssembly().Location;
                Process.Start(new ProcessStartInfo(exePath, "/s"));
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Unable to start preview:\n" + ex.Message,
                    BuildMetadata.AppName + " Screensaver",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }
        }
    }
}
