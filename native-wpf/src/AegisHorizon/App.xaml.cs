using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;

namespace AegisHorizon
{
    public partial class App : Application
    {
        private const string MutexName = "Local\\AegisHorizon_Native_WPF_Mutex_v1";
        private const string WakeEventName = "Local\\AegisHorizon_Native_WPF_WakeEvent_v1";

        private Mutex? _singleInstanceMutex;
        private EventWaitHandle? _wakeEvent;
        private MainWindow? _mainWindow;
        private volatile bool _exiting;

        private static string LocalDataDir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "AegisHorizon");

        private static string CrashLogPath => Path.Combine(LocalDataDir, "crash.log");

        protected override void OnStartup(StartupEventArgs e)
        {
            DispatcherUnhandledException += (_, args) =>
            {
                WriteCrashLog("WPF-Dispatcher", args.Exception);
                ShowFatalError("WPF-UI", args.Exception);
                args.Handled = true;
                Shutdown(1);
            };
            AppDomain.CurrentDomain.UnhandledException += (_, args) =>
            {
                var ex = args.ExceptionObject as Exception;
                WriteCrashLog("AppDomain", ex);
            };
            TaskScheduler.UnobservedTaskException += (_, args) =>
            {
                WriteCrashLog("UnobservedTask", args.Exception);
                args.SetObserved();
            };

            base.OnStartup(e);

            try
            {
                Directory.CreateDirectory(LocalDataDir);

                _singleInstanceMutex = new Mutex(true, MutexName, out bool isFirstInstance);
                if (!isFirstInstance)
                {
                    try
                    {
                        using var existingEvent = EventWaitHandle.OpenExisting(WakeEventName);
                        existingEvent.Set();
                    }
                    catch { }
                    Shutdown();
                    return;
                }

                _wakeEvent = new EventWaitHandle(false, EventResetMode.AutoReset, WakeEventName);
                var listenerThread = new Thread(() =>
                {
                    try
                    {
                        while (!_exiting && _wakeEvent != null && _wakeEvent.WaitOne())
                        {
                            if (_exiting) break;
                            Dispatcher.BeginInvoke(new Action(() => _mainWindow?.RestoreFromTray()));
                        }
                    }
                    catch (ObjectDisposedException) { }
                })
                {
                    IsBackground = true
                };
                listenerThread.Start();

                bool startMinimized = e.Args.Any(a => a.Equals("--minimized", StringComparison.OrdinalIgnoreCase));
                _mainWindow = new MainWindow(startMinimized);
                MainWindow = _mainWindow;

                if (!startMinimized)
                {
                    _mainWindow.Show();
                }
            }
            catch (Exception ex)
            {
                WriteCrashLog("Startup", ex);
                ShowFatalError("Startup", ex);
                Shutdown(1);
            }
        }

        private static void WriteCrashLog(string source, Exception? ex)
        {
            try
            {
                Directory.CreateDirectory(LocalDataDir);
                var sb = new StringBuilder();
                sb.AppendLine($"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] [NativeWPF:{source}] {ex?.GetType().FullName}: {ex?.Message}");
                if (ex != null)
                {
                    sb.AppendLine($"HResult: 0x{ex.HResult:X8}");
                    sb.AppendLine(ex.ToString());
                }
                sb.AppendLine(new string('-', 60));
                File.AppendAllText(CrashLogPath, sb.ToString(), new UTF8Encoding(false));
            }
            catch { }
        }

        private static void ShowFatalError(string source, Exception? ex)
        {
            string details = ex?.Message ?? "Unbekannter Fehler";
            string logHint = File.Exists(CrashLogPath) ? $"\n\nProtokoll gespeichert unter:\n{CrashLogPath}" : "";
            MessageBox.Show(
                $"AegisHorizon (Native WPF) konnte nicht korrekt ausgeführt werden ({source}).\n\nFehler: {details}{logHint}",
                "AegisHorizon — Fehler",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }

        protected override void OnExit(ExitEventArgs e)
        {
            _exiting = true;
            try { _wakeEvent?.Set(); } catch { }
            _wakeEvent?.Dispose();
            _singleInstanceMutex?.Dispose();
            base.OnExit(e);
        }
    }
}
