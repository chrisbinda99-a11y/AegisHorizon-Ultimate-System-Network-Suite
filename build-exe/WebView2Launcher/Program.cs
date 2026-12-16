using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AegisHorizon.Launcher;

internal static class Program
{
    private const string MutexName = "Local\\AegisHorizon_WebView2_Mutex_v1";
    private const string WakeEventName = "Local\\AegisHorizon_WebView2_WakeEvent_v1";

    private static readonly string AppVersion =
        typeof(Program).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?
            .InformationalVersion?.Split('+')[0] ?? "1.0.0";

    internal static string AppLocalDataDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AegisHorizon"
    );

    internal static string CrashLogPath => Path.Combine(AppLocalDataDir, "crash.log");

    [STAThread]
    private static void Main(string[] args)
    {
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, e) => HandleFatalException("UI-Thread", e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
            HandleFatalException("AppDomain", e.ExceptionObject as Exception);
        TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            WriteCrashLog("UnobservedTask", e.Exception);
            e.SetObserved();
        };

        Mutex? singleInstanceMutex = null;
        EventWaitHandle? wakeEvent = null;
        bool exiting = false;

        try
        {
            bool startMinimized = false;
            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--extract-only", StringComparison.OrdinalIgnoreCase))
                {
                    string targetDir = (i + 1 < args.Length && !args[i + 1].StartsWith('-'))
                        ? args[i + 1]
                        : Path.Combine(AppLocalDataDir, "ui", AppVersion);
                    string extracted = ExtractEmbeddedWwwRoot(targetDir, forceOverwrite: true);
                    Console.WriteLine($"AegisHorizon UI/Docs/Rules extracted to: {extracted}");
                    return;
                }
                if (string.Equals(args[i], "--minimized", StringComparison.OrdinalIgnoreCase))
                {
                    startMinimized = true;
                }
            }

            Directory.CreateDirectory(AppLocalDataDir);

            singleInstanceMutex = new Mutex(true, MutexName, out bool isFirstInstance);
            if (!isFirstInstance)
            {
                try
                {
                    using var existingWake = EventWaitHandle.OpenExisting(WakeEventName);
                    existingWake.Set();
                }
                catch
                {
                    // Existing instance may still be initializing or shutting down
                }
                return;
            }

            ApplicationConfiguration.Initialize();
            var mainWindow = new MainWindow(AppVersion, startMinimized);

            wakeEvent = new EventWaitHandle(false, EventResetMode.AutoReset, WakeEventName);
            var wakeThread = new Thread(() =>
            {
                try
                {
                    while (!exiting && wakeEvent.WaitOne())
                    {
                        if (exiting) break;
                        if (!mainWindow.IsDisposed && mainWindow.IsHandleCreated)
                        {
                            try
                            {
                                mainWindow.BeginInvoke(new Action(mainWindow.RestoreFromTaskbar));
                            }
                            catch
                            {
                                // Ignore if window is closing
                            }
                        }
                    }
                }
                catch (ObjectDisposedException)
                {
                    // Normal on shutdown
                }
            })
            {
                IsBackground = true
            };
            wakeThread.Start();

            Application.Run(mainWindow);
        }
        catch (Exception ex)
        {
            HandleFatalException("Startup", ex);
        }
        finally
        {
            exiting = true;
            try { wakeEvent?.Set(); } catch { }
            try { wakeEvent?.Dispose(); } catch { }
            try { singleInstanceMutex?.Dispose(); } catch { }
        }
    }

    internal static void WriteCrashLog(string source, Exception? ex)
    {
        try
        {
            Directory.CreateDirectory(AppLocalDataDir);
            var sb = new StringBuilder();
            sb.AppendLine($"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] [{source}] {ex?.GetType().FullName}: {ex?.Message}");
            if (ex != null)
            {
                sb.AppendLine($"HResult: 0x{ex.HResult:X8}");
                sb.AppendLine(ex.ToString());
            }
            sb.AppendLine(new string('-', 60));
            File.AppendAllText(CrashLogPath, sb.ToString(), new UTF8Encoding(false));
        }
        catch
        {
            // Never throw from logger
        }
    }

    internal static void HandleFatalException(string source, Exception? ex)
    {
        WriteCrashLog(source, ex);
        string details = ex?.Message ?? "Unbekannter Fehler";
        string logHint = File.Exists(CrashLogPath) ? $"\n\nProtokoll gespeichert unter:\n{CrashLogPath}" : "";
        MessageBox.Show(
            $"AegisHorizon konnte nicht korrekt gestartet werden ({source}).\n\nFehler: {details}{logHint}\n\nTipp: Falls die WebView2-Laufzeit auf diesem System fehlt, nutze alternativ AegisHorizon_v{AppVersion}_NativeWPF_x64.exe (0 % Browser / 0 % WebView2).",
            "AegisHorizon — Startfehler",
            MessageBoxButtons.OK,
            MessageBoxIcon.Error
        );
    }

    internal static string ExtractEmbeddedWwwRoot(string extractRoot, bool forceOverwrite = false)
    {
        Directory.CreateDirectory(extractRoot);
        string extractRootFull = Path.GetFullPath(extractRoot);

        var asm = Assembly.GetExecutingAssembly();
        string mvid = asm.ManifestModule.ModuleVersionId.ToString("N");
        string stampFile = Path.Combine(extractRootFull, ".mvid_stamp");
        string extractedIndex = Path.Combine(extractRootFull, "index.html");

        if (!forceOverwrite &&
            File.Exists(extractedIndex) &&
            File.Exists(stampFile) &&
            string.Equals(File.ReadAllText(stampFile).Trim(), mvid, StringComparison.OrdinalIgnoreCase))
        {
            return extractRootFull;
        }

        string[] resourceNames = asm.GetManifestResourceNames();
        int extractedCount = 0;

        foreach (string resName in resourceNames)
        {
            string normalized = resName.Replace('\\', '/');
            if (!normalized.StartsWith("wwwroot/", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            string rel = normalized.Substring("wwwroot/".Length).TrimStart('/');
            if (string.IsNullOrWhiteSpace(rel)) continue;

            string relativeOsPath = rel.Replace('/', Path.DirectorySeparatorChar);
            string targetPath = Path.GetFullPath(Path.Combine(extractRootFull, relativeOsPath));
            if (!targetPath.StartsWith(extractRootFull + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            string? parentDir = Path.GetDirectoryName(targetPath);
            if (!string.IsNullOrEmpty(parentDir))
            {
                Directory.CreateDirectory(parentDir);
            }

            using var resStream = asm.GetManifestResourceStream(resName);
            if (resStream == null) continue;

            string tempPath = targetPath + $".{Environment.ProcessId}.tmp";
            using (var fs = File.Create(tempPath))
            {
                resStream.CopyTo(fs);
            }

            try
            {
                File.Move(tempPath, targetPath, overwrite: true);
            }
            catch (IOException) when (File.Exists(targetPath))
            {
                try { File.Delete(tempPath); } catch { }
            }
            extractedCount++;
        }

        if (extractedCount > 0 && File.Exists(extractedIndex))
        {
            try
            {
                File.WriteAllText(stampFile, mvid, new UTF8Encoding(false));
            }
            catch
            {
                // Non-fatal if another process wrote stamp concurrently
            }
            return extractRootFull;
        }

        string baseWwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (Directory.Exists(baseWwwroot) && File.Exists(Path.Combine(baseWwwroot, "index.html")))
        {
            return baseWwwroot;
        }

        throw new DirectoryNotFoundException(
            $"Eingebettete UI-Dateien (wwwroot/index.html) nicht gefunden. Geprüft: '{extractRootFull}' und '{baseWwwroot}'."
        );
    }
}

internal sealed class MainWindow : Form
{
    private readonly WebView2 _webView = new() { Dock = DockStyle.Fill };
    private readonly string _appVersion;
    private NotifyIcon? _trayIcon;
    private ContextMenuStrip? _trayMenu;
    private Font? _boldMenuFont;
    private bool _allowExit;
    private bool _minimizedHintShown;

    public MainWindow(string appVersion, bool startMinimized = false)
    {
        _appVersion = appVersion;
        Text = $"AegisHorizon — Ultimate System & Network Suite v{_appVersion}";
        Width = 1360;
        Height = 860;
        MinimumSize = new Size(960, 640);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(2, 6, 23);
        ShowInTaskbar = true;

        if (startMinimized)
        {
            WindowState = FormWindowState.Minimized;
        }

        TryLoadIcon();
        InitializeTrayIcon();
        Controls.Add(_webView);
        Load += OnFormLoad;
    }

    private void InitializeTrayIcon()
    {
        try
        {
            _trayMenu = new ContextMenuStrip
            {
                BackColor = Color.FromArgb(15, 23, 42),
                ForeColor = Color.WhiteSmoke,
                ShowImageMargin = false
            };

            var openItem = new ToolStripMenuItem("AegisHorizon öffnen");
            _boldMenuFont = new Font(openItem.Font, FontStyle.Bold);
            openItem.Font = _boldMenuFont;
            openItem.Click += (_, _) => RestoreFromTaskbar();

            var minimizeItem = new ToolStripMenuItem("In Taskleiste minimieren");
            minimizeItem.Click += (_, _) => MinimizeToTaskbar(showHint: false);

            var exitItem = new ToolStripMenuItem("AegisHorizon vollständig beenden");
            exitItem.Click += (_, _) => ExitApplication();

            _trayMenu.Items.Add(openItem);
            _trayMenu.Items.Add(minimizeItem);
            _trayMenu.Items.Add(new ToolStripSeparator());
            _trayMenu.Items.Add(exitItem);

            _trayIcon = new NotifyIcon
            {
                Icon = Icon ?? SystemIcons.Shield,
                Text = "AegisHorizon – Aktiv in der Taskleiste",
                ContextMenuStrip = _trayMenu,
                Visible = true
            };

            _trayIcon.DoubleClick += (_, _) => RestoreFromTaskbar();
            _trayIcon.MouseClick += (_, e) =>
            {
                if (e.Button == MouseButtons.Left)
                {
                    RestoreFromTaskbar();
                }
            };
        }
        catch
        {
            // Non-fatal in headless or restricted shell environments
            CleanupTray();
        }
    }

    private void MinimizeToTaskbar(bool showHint)
    {
        if (IsDisposed) return;

        ShowInTaskbar = true;
        WindowState = FormWindowState.Minimized;

        if (showHint && !_minimizedHintShown && _trayIcon != null)
        {
            _minimizedHintShown = true;
            try
            {
                _trayIcon.ShowBalloonTip(
                    3000,
                    "AegisHorizon läuft weiter",
                    "Minimiert in der Taskleiste aktiv. Rechtsklick auf das Tasksymbol zum vollständigen Beenden.",
                    ToolTipIcon.Info
                );
            }
            catch
            {
                // Ignore balloon notification errors on restricted environments
            }
        }
    }

    public void RestoreFromTaskbar()
    {
        if (IsDisposed) return;

        if (!Visible)
        {
            Show();
        }

        ShowInTaskbar = true;
        if (WindowState == FormWindowState.Minimized)
        {
            WindowState = FormWindowState.Normal;
        }

        Activate();
        BringToFront();
    }

    private void ExitApplication()
    {
        _allowExit = true;
        CleanupTray();
        if (!IsDisposed)
        {
            Close();
        }
        Application.Exit();
    }

    private void CleanupTray()
    {
        try
        {
            if (_trayIcon != null)
            {
                _trayIcon.Visible = false;
                _trayIcon.Icon = null;
                _trayIcon.Dispose();
                _trayIcon = null;
            }
        }
        catch
        {
            // Ignore cleanup errors
        }

        try
        {
            _trayMenu?.Dispose();
            _trayMenu = null;
        }
        catch
        {
            // Ignore cleanup errors
        }

        try
        {
            _boldMenuFont?.Dispose();
            _boldMenuFont = null;
        }
        catch
        {
            // Ignore cleanup errors
        }
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!_allowExit && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            MinimizeToTaskbar(showHint: true);
            return;
        }

        CleanupTray();
        base.OnFormClosing(e);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            CleanupTray();
        }
        base.Dispose(disposing);
    }

    private void TryLoadIcon()
    {
        try
        {
            var asm = Assembly.GetExecutingAssembly();
            using var stream = asm.GetManifestResourceStream("aegishorizon.ico");
            if (stream != null)
            {
                Icon = new Icon(stream);
                return;
            }
        }
        catch
        {
            // Fallback below
        }

        try
        {
            string? exe = Environment.ProcessPath ?? Process.GetCurrentProcess().MainModule?.FileName;
            if (!string.IsNullOrWhiteSpace(exe) && File.Exists(exe))
            {
                Icon = Icon.ExtractAssociatedIcon(exe);
            }
        }
        catch
        {
            // Non-fatal: default icon remains
        }
    }

    private async void OnFormLoad(object? sender, EventArgs e)
    {
        try
        {
            try
            {
                _ = CoreWebView2Environment.GetAvailableBrowserVersionString();
            }
            catch (Exception runtimeEx)
            {
                Program.WriteCrashLog("WebView2RuntimeCheck", runtimeEx);
                MessageBox.Show(
                    "Microsoft Edge WebView2 Runtime ist auf diesem System nicht installiert oder nicht erreichbar.\n\nBitte installiere die Evergreen WebView2 Runtime (winget install Microsoft.EdgeWebView2Runtime) oder starte die 100 % native Variante AegisHorizon_v1.0.0_NativeWPF_x64.exe.",
                    "WebView2 Runtime erforderlich",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                _allowExit = true;
                Close();
                return;
            }

            string userDataDir = Path.Combine(Program.AppLocalDataDir, "WebView2Data");
            Directory.CreateDirectory(userDataDir);

            string uiRoot = ResolveOrExtractWwwRoot();

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            if (IsDisposed) return;

            await _webView.EnsureCoreWebView2Async(env);
            if (IsDisposed || _webView.CoreWebView2 == null) return;

            _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "aegishorizon.local",
                uiRoot,
                CoreWebView2HostResourceAccessKind.Allow
            );

            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.Navigate("https://aegishorizon.local/index.html");
        }
        catch (Exception ex)
        {
            Program.HandleFatalException("WebView2Init", ex);
            _allowExit = true;
            if (!IsDisposed) Close();
        }
    }

    private string ResolveOrExtractWwwRoot()
    {
        string extractRoot = Path.Combine(Program.AppLocalDataDir, "ui", _appVersion);
        return Program.ExtractEmbeddedWwwRoot(extractRoot, forceOverwrite: false);
    }
}
