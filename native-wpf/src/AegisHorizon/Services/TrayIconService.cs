using System;
using System.Runtime.InteropServices;
using Drawing = System.Drawing;
using Drawing2D = System.Drawing.Drawing2D;
using Forms = System.Windows.Forms;

namespace AegisHorizon.Services
{
    public enum TrayShieldState
    {
        Protected,
        Warning,
        Action
    }

    public sealed class TrayIconService : IDisposable
    {
        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool DestroyIcon(IntPtr handle);

        private readonly Forms.NotifyIcon _notifyIcon;
        private readonly Forms.ContextMenuStrip _menu;
        private IntPtr _currentHIcon = IntPtr.Zero;
        private bool _disposed;

        public event Action? OpenRequested;
        public event Action? ScanRequested;
        public event Action? BrowserShieldRequested;
        public event Action? PrivacyHardeningRequested;
        public event Action? RollbackRequested;
        public event Action? ExitRequested;

        public TrayIconService()
        {
            _menu = new Forms.ContextMenuStrip();
            _menu.BackColor = Drawing.Color.FromArgb(15, 23, 42);
            _menu.ForeColor = Drawing.Color.WhiteSmoke;
            _menu.ShowImageMargin = false;

            var openItem = new Forms.ToolStripMenuItem("AegisHorizon öffnen");
            openItem.Font = new Drawing.Font(openItem.Font, Drawing.FontStyle.Bold);
            openItem.Click += (_, _) => OpenRequested?.Invoke();

            var scanItem = new Forms.ToolStripMenuItem("System & Browser jetzt prüfen");
            scanItem.Click += (_, _) => ScanRequested?.Invoke();

            var browserItem = new Forms.ToolStripMenuItem("Zero-RAM Browser-Shield anwenden");
            browserItem.Click += (_, _) => BrowserShieldRequested?.Invoke();

            var privacyItem = new Forms.ToolStripMenuItem("BSI/CIS Datenschutz anwenden");
            privacyItem.Click += (_, _) => PrivacyHardeningRequested?.Invoke();

            var rollbackItem = new Forms.ToolStripMenuItem("Rollback-Center öffnen");
            rollbackItem.Click += (_, _) => RollbackRequested?.Invoke();

            var exitItem = new Forms.ToolStripMenuItem("AegisHorizon komplett beenden");
            exitItem.Click += (_, _) => ExitRequested?.Invoke();

            _menu.Items.Add(openItem);
            _menu.Items.Add(new Forms.ToolStripSeparator());
            _menu.Items.Add(scanItem);
            _menu.Items.Add(browserItem);
            _menu.Items.Add(privacyItem);
            _menu.Items.Add(rollbackItem);
            _menu.Items.Add(new Forms.ToolStripSeparator());
            _menu.Items.Add(exitItem);

            _notifyIcon = new Forms.NotifyIcon
            {
                Text = "AegisHorizon Native – Bereit",
                ContextMenuStrip = _menu,
                Visible = true
            };

            _notifyIcon.DoubleClick += (_, _) => OpenRequested?.Invoke();
            _notifyIcon.MouseClick += (_, e) =>
            {
                if (e.Button == Forms.MouseButtons.Left)
                {
                    OpenRequested?.Invoke();
                }
            };

            SetStatus(TrayShieldState.Protected, "AegisHorizon Native – Aktiv im Hintergrund");
        }

        public void SetStatus(TrayShieldState state, string tooltip)
        {
            if (_disposed) return;

            Drawing.Color dotColor = state switch
            {
                TrayShieldState.Protected => Drawing.Color.FromArgb(255, 52, 211, 153),
                TrayShieldState.Warning   => Drawing.Color.FromArgb(255, 251, 191, 36),
                _                         => Drawing.Color.FromArgb(255, 56, 189, 248)
            };

            IntPtr oldHandle = _currentHIcon;
            var newIcon = CreateShieldIcon(dotColor, out IntPtr newHandle);
            _currentHIcon = newHandle;

            var oldIcon = _notifyIcon.Icon;
            _notifyIcon.Icon = newIcon;
            oldIcon?.Dispose();
            if (oldHandle != IntPtr.Zero) DestroyIcon(oldHandle);

            _notifyIcon.Text = tooltip.Length > 63 ? tooltip.Substring(0, 63) : tooltip;
        }

        public void ShowBalloon(string title, string message, Forms.ToolTipIcon icon = Forms.ToolTipIcon.Info)
        {
            if (_disposed) return;
            _notifyIcon.ShowBalloonTip(3500, title, message, icon);
        }

        private static Drawing.Icon CreateShieldIcon(Drawing.Color statusDot, out IntPtr hIcon)
        {
            using var bmp = new Drawing.Bitmap(32, 32, Drawing.Imaging.PixelFormat.Format32bppArgb);
            using var g = Drawing.Graphics.FromImage(bmp);
            g.SmoothingMode = Drawing2D.SmoothingMode.AntiAlias;
            g.Clear(Drawing.Color.Transparent);

            using var path = new Drawing2D.GraphicsPath();
            path.AddPolygon(new[]
            {
                new Drawing.PointF(16, 2),
                new Drawing.PointF(29, 7),
                new Drawing.PointF(27, 20),
                new Drawing.PointF(16, 30),
                new Drawing.PointF(5, 20),
                new Drawing.PointF(3, 7)
            });

            using var fill = new Drawing2D.LinearGradientBrush(
                new Drawing.Rectangle(0, 0, 32, 32),
                Drawing.Color.FromArgb(255, 14, 165, 233),
                Drawing.Color.FromArgb(255, 79, 70, 229),
                45f);
            g.FillPath(fill, path);

            using var border = new Drawing.Pen(Drawing.Color.FromArgb(255, 224, 242, 254), 1.6f);
            g.DrawPath(border, path);

            using var coreBrush = new Drawing.SolidBrush(Drawing.Color.Black);
            g.FillEllipse(coreBrush, 11, 10, 10, 10);

            using var dotBrush = new Drawing.SolidBrush(statusDot);
            g.FillEllipse(dotBrush, 20, 20, 10, 10);
            using var dotBorder = new Drawing.Pen(Drawing.Color.FromArgb(255, 15, 23, 42), 1.5f);
            g.DrawEllipse(dotBorder, 20, 20, 10, 10);

            hIcon = bmp.GetHicon();
            return Drawing.Icon.FromHandle(hIcon);
        }

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            try
            {
                _notifyIcon.Visible = false;
                _notifyIcon.Icon?.Dispose();
                _notifyIcon.Dispose();
                _menu.Dispose();
                if (_currentHIcon != IntPtr.Zero)
                {
                    DestroyIcon(_currentHIcon);
                    _currentHIcon = IntPtr.Zero;
                }
            }
            catch { }
        }
    }
}
