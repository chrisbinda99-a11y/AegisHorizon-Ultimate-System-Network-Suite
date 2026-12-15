using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AegisHorizon.Launcher;

internal static class Program
{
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
    private static void Main()
    {
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, args) => HandleFatalException("UI-Thread", args.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
            HandleFatalException("AppDomain", args.ExceptionObject as Exception);
        TaskScheduler.UnobservedTaskException += (_, args) =>
        {
            WriteCrashLog("UnobservedTask", args.Exception);
            args.SetObserved();
        };

        try
        {
            Directory.CreateDirectory(AppLocalDataDir);
            ApplicationConfiguration.Initialize();
            Application.Run(new MainWindow(AppVersion));
        }
        catch (Exception ex)
        {
            HandleFatalException("Startup", ex);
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
}

internal sealed class MainWindow : Form
{
    private readonly WebView2 _webView = new() { Dock = DockStyle.Fill };
    private readonly string _appVersion;

    public MainWindow(string appVersion)
    {
        _appVersion = appVersion;
        Text = $"AegisHorizon — Ultimate System & Network Suite v{_appVersion}";
        Width = 1360;
        Height = 860;
        MinimumSize = new Size(960, 640);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(2, 6, 23);

        TryLoadIcon();
        Controls.Add(_webView);
        Load += OnFormLoad;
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
            if (!IsDisposed) Close();
        }
    }

    private string ResolveOrExtractWwwRoot()
    {
        string extractRoot = Path.Combine(Program.AppLocalDataDir, "ui", _appVersion);
        Directory.CreateDirectory(extractRoot);
        string extractRootFull = Path.GetFullPath(extractRoot);

        var asm = Assembly.GetExecutingAssembly();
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

            using var fs = File.Create(targetPath);
            resStream.CopyTo(fs);
            extractedCount++;
        }

        string extractedIndex = Path.Combine(extractRootFull, "index.html");
        if (extractedCount > 0 && File.Exists(extractedIndex))
        {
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
