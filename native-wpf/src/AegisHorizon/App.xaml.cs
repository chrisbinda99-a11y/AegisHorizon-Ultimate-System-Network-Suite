using System;
using System.Linq;
using System.Threading;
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

        protected override void OnStartup(StartupEventArgs e)
        {
            base.OnStartup(e);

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
