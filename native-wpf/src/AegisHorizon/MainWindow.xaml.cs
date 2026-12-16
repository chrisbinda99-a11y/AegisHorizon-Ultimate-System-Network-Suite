using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using AegisHorizon.Services;

namespace AegisHorizon
{
    public partial class MainWindow : Window
    {
        private readonly TrayIconService _tray;
        private readonly DispatcherTimer _ramTimer;
        private List<BrowserStatusItem> _browsers = new();
        private List<PrivacyRuleItem> _privacyRules = new();
        private List<HardwareComponentItem> _hardwareItems = new();
        private bool _forceExit;
        private bool _trayHintShown;

        public MainWindow(bool startMinimized)
        {
            InitializeComponent();

            _tray = new TrayIconService();
            _tray.OpenRequested += () => Dispatcher.Invoke(RestoreFromTray);
            _tray.ScanRequested += () => Dispatcher.Invoke(() => { RestoreFromTray(); RefreshAll(); });
            _tray.BrowserShieldRequested += () => Dispatcher.Invoke(() => { RestoreFromTray(); ApplyBrowserShield(); });
            _tray.PrivacyHardeningRequested += () => Dispatcher.Invoke(() => { RestoreFromTray(); ApplyPrivacy(); });
            _tray.RollbackRequested += () => Dispatcher.Invoke(() => { RestoreFromTray(); SwitchTab("Rollback"); });
            _tray.ExitRequested += () => Dispatcher.Invoke(ForceExitApplication);

            ChkAutostart.IsChecked = SecurityEngine.IsAutostartEnabled();

            _ramTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(4) };
            _ramTimer.Tick += (_, _) => UpdateMemoryMeters();
            _ramTimer.Start();

            SwitchTab("Dashboard");
            RefreshAll();
            AnalyzeDnsSample();
            Loaded += async (_, _) => await RefreshHardwareSafeAsync();
            Log("AegisHorizon Native WPF gestartet (0 % Browser, echtes Windows-Tasksymbol aktiv).");

            if (Application.Current != null)
            {
                Application.Current.SessionEnding += (_, _) => _forceExit = true;
            }

            if (startMinimized)
            {
                ShowInTaskbar = true;
                WindowState = WindowState.Minimized;
                _tray.ShowBalloon("AegisHorizon gestartet", "Läuft minimiert in der Taskleiste weiter.");
            }
        }

        public void RestoreFromTray()
        {
            ShowInTaskbar = true;
            Show();
            if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
            Activate();
            Topmost = true;
            Topmost = false;
            Focus();
        }

        protected override void OnClosing(System.ComponentModel.CancelEventArgs e)
        {
            if (!_forceExit)
            {
                e.Cancel = true;
                ShowInTaskbar = true;
                WindowState = WindowState.Minimized;
                if (!_trayHintShown)
                {
                    _trayHintShown = true;
                    _tray.ShowBalloon("AegisHorizon läuft weiter", "Minimiert in der Taskleiste aktiv. Über „Komplett beenden“ oder Rechtsklick aufs Tasksymbol beendbar.");
                }
                return;
            }
            _ramTimer.Stop();
            _tray.Dispose();
            base.OnClosing(e);
        }

        private void ForceExitApplication()
        {
            _forceExit = true;
            Close();
            Application.Current.Shutdown();
        }

        private void SwitchTab(string tabName)
        {
            ViewDashboard.Visibility = tabName == "Dashboard" ? Visibility.Visible : Visibility.Collapsed;
            ViewBrowser.Visibility   = tabName == "Browser"   ? Visibility.Visible : Visibility.Collapsed;
            ViewPrivacy.Visibility   = tabName == "Privacy"   ? Visibility.Visible : Visibility.Collapsed;
            ViewDns.Visibility       = tabName == "Dns"       ? Visibility.Visible : Visibility.Collapsed;
            ViewDoctor.Visibility    = tabName == "Doctor"    ? Visibility.Visible : Visibility.Collapsed;
            ViewRollback.Visibility  = tabName == "Rollback"  ? Visibility.Visible : Visibility.Collapsed;
            ViewHelp.Visibility      = tabName == "Help"      ? Visibility.Visible : Visibility.Collapsed;

            var activeBrush = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(30, 41, 59));
            var clearBrush = System.Windows.Media.Brushes.Transparent;
            var activeText = System.Windows.Media.Brushes.White;
            var mutedText = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(203, 213, 225));

            var tabs = new (Button Btn, string Key)[]
            {
                (NavDashboard, "Dashboard"),
                (NavBrowser, "Browser"),
                (NavPrivacy, "Privacy"),
                (NavDns, "Dns"),
                (NavDoctor, "Doctor"),
                (NavRollback, "Rollback"),
                (NavHelp, "Help")
            };
            foreach (var (btn, key) in tabs)
            {
                bool active = tabName == key;
                btn.Background = active ? activeBrush : clearBrush;
                btn.Foreground = active ? activeText : mutedText;
            }
        }

        private void RefreshAll()
        {
            var win = SecurityEngine.GetWindowsInfo();
            TxtOsSubtitle.Text = $"{win.DisplayName}  |  Empfohlene Telemetrie: {win.TelemetryNote}";

            bool isAdmin = SecurityEngine.IsAdministrator();
            TxtAdminStatus.Text = isAdmin ? "Administrator" : "Standard-Benutzer";
            BtnElevate.Visibility = isAdmin ? Visibility.Collapsed : Visibility.Visible;

            _browsers = SecurityEngine.DetectBrowsers();
            BrowserListControl.ItemsSource = null;
            BrowserListControl.ItemsSource = _browsers;

            var installedManageable = _browsers.Where(b => b.IsInstalled && !b.IsTorProtected).ToList();
            int hardenedBrowsers = installedManageable.Count(b => b.RemoteDebugBlocked && b.AbeOrSandboxActive && b.MemorySaverActive);
            TxtDashBrowserCount.Text = $"{hardenedBrowsers} / {installedManageable.Count}";

            _privacyRules = SecurityEngine.AuditPrivacyPolicies();
            PrivacyListControl.ItemsSource = null;
            PrivacyListControl.ItemsSource = _privacyRules;
            int hardenedRules = _privacyRules.Count(r => r.IsHardened);
            TxtDashPrivacyCount.Text = $"{hardenedRules} / {_privacyRules.Count}";

            TxtDoctorSummary.Text = SecurityEngine.GetDriveAndSystemHealthText();

            var snaps = SecurityEngine.LoadSnapshots();
            SnapshotListBox.ItemsSource = null;
            SnapshotListBox.ItemsSource = snaps;

            UpdateMemoryMeters();

            bool allGood = (installedManageable.Count == 0 || hardenedBrowsers == installedManageable.Count)
                        && hardenedRules == _privacyRules.Count;
            _tray.SetStatus(
                allGood ? TrayShieldState.Protected : TrayShieldState.Warning,
                allGood ? "AegisHorizon Native – Vollständig geschützt" : "AegisHorizon Native – Härtung verfügbar");

            var power = FirmwareEngine.CheckPowerGuard();
            TxtPowerGuardBanner.Text = $"Strom-/Schutzstatus: {power.SummaryText} · Kritische Kerngeräte gesperrt";
        }

        private void UpdateMemoryMeters()
        {
            double ownMb = SecurityEngine.GetOwnMemoryMb();
            double browserMb = _browsers.Sum(b => b.RunningRamMb);
            TxtOwnRamSidebar.Text = $"AegisHorizon: {ownMb:F1} MB";
            TxtBrowserRamSidebar.Text = $"Browser: {browserMb:F0} MB";
            TxtDashOwnRam.Text = $"{ownMb:F1} MB";
        }

        private void AnalyzeDnsSample()
        {
            string input = (TxtDnsDomain.Text ?? "").Trim();
            if (string.IsNullOrWhiteSpace(input) || !input.Contains('.'))
            {
                TxtDnsResult.Text = "Hinweis: Bitte eine gültige Domain eingeben (z. B. x9k2m8q7p4z1.top oder fritz.box).";
                return;
            }
            var res = EntropyDnsEngine.Analyze(input);
            TxtDnsResult.Text = $"Domain: {res.Domain} | Urteil: {res.Verdict}\nH(X): {res.Entropy:F3} bit | N-Gramm-Anomalie: {res.NgramAnomaly:P0} | Latenz: {res.LatencyMs:F2} ms\n{res.Rationale}";
        }

        private bool EnsureAdminOrPrompt()
        {
            if (SecurityEngine.IsAdministrator()) return true;

            var res = MessageBox.Show(
                "Für echte Windows-System- und Browser-Policies werden Administratorrechte benötigt.\n\nSoll AegisHorizon jetzt als Administrator neu gestartet werden?",
                "Administratorrechte erforderlich",
                MessageBoxButton.YesNo,
                MessageBoxImage.Question);

            if (res == MessageBoxResult.Yes && SecurityEngine.RestartAsAdministrator())
            {
                ForceExitApplication();
            }
            return false;
        }

        private void ApplyBrowserShield()
        {
            if (!EnsureAdminOrPrompt()) return;
            try
            {
                string msg = SecurityEngine.ApplyBrowserShieldPolicies(_browsers);
                Log(msg);
                RefreshAll();
                _tray.SetStatus(TrayShieldState.Action, "AegisHorizon – Browser-Shield angewendet");
                MessageBox.Show(msg, "Browser-Shield aktiv", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            catch (Exception ex)
            {
                Log("FEHLER Browser-Shield: " + ex.Message);
                MessageBox.Show(ex.Message, "Fehler", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private void ApplyPrivacy()
        {
            if (!EnsureAdminOrPrompt()) return;
            try
            {
                string msg = SecurityEngine.ApplyPrivacyPolicies(_privacyRules);
                Log(msg);
                RefreshAll();
                MessageBox.Show(msg, "BSI/CIS Datenschutz aktiv", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            catch (Exception ex)
            {
                Log("FEHLER Datenschutz: " + ex.Message);
                MessageBox.Show(ex.Message, "Fehler", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private void Log(string text)
        {
            string line = $"[{DateTime.Now:HH:mm:ss}] {text}";
            TxtLog.AppendText(line + Environment.NewLine);
            TxtLog.ScrollToEnd();
        }

        private void Nav_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is string tag) SwitchTab(tag);
        }

        private void BtnMinimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
        private void BtnMaximize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
        private void BtnCloseToTray_Click(object sender, RoutedEventArgs e) => Close();
        private void BtnForceExit_Click(object sender, RoutedEventArgs e) => ForceExitApplication();
        private void BtnRefreshAll_Click(object sender, RoutedEventArgs e) { RefreshAll(); Log("Live-Prüfung abgeschlossen."); }
        private void BtnElevate_Click(object sender, RoutedEventArgs e) => EnsureAdminOrPrompt();
        private void BtnApplyBrowserShield_Click(object sender, RoutedEventArgs e) => ApplyBrowserShield();
        private void BtnApplyPrivacy_Click(object sender, RoutedEventArgs e) => ApplyPrivacy();
        private void BtnAnalyzeDns_Click(object sender, RoutedEventArgs e)
        {
            AnalyzeDnsSample();
            Log($"DNS-Analyse: {TxtDnsDomain.Text}");
        }

        private void BtnRunFullAutoPilot_Click(object sender, RoutedEventArgs e)
        {
            if (!EnsureAdminOrPrompt()) return;
            try
            {
                string m1 = SecurityEngine.ApplyBrowserShieldPolicies(_browsers);
                string m2 = SecurityEngine.ApplyPrivacyPolicies(_privacyRules);
                Log(m1);
                Log(m2);
                RefreshAll();
                MessageBox.Show($"{m1}\n\n{m2}", "Auto-Pilot abgeschlossen", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            catch (Exception ex)
            {
                Log("FEHLER Auto-Pilot: " + ex.Message);
                MessageBox.Show(ex.Message, "Fehler", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private async void BtnRunDism_Click(object sender, RoutedEventArgs e)
        {
            if (!EnsureAdminOrPrompt()) return;
            var btn = sender as Button;
            if (btn != null) btn.IsEnabled = false;
            try
            {
                Log("Starte DISM /Online /Cleanup-Image /CheckHealth...");
                string dismExe = Path.Combine(Environment.SystemDirectory, "DISM.exe");
                if (!File.Exists(dismExe)) dismExe = "DISM.exe";
                string output = await SecurityEngine.RunSystemCommandAsync(dismExe, "/Online /Cleanup-Image /CheckHealth");
                Log(output);
            }
            catch (Exception ex)
            {
                Log("FEHLER DISM: " + ex.Message);
            }
            finally
            {
                if (btn != null) btn.IsEnabled = true;
            }
        }

        private async void BtnRunTrim_Click(object sender, RoutedEventArgs e)
        {
            if (!EnsureAdminOrPrompt()) return;
            var btn = sender as Button;
            if (btn != null) btn.IsEnabled = false;
            try
            {
                Log("Starte sicheres SSD-TRIM (Optimize-Volume -DriveLetter C -ReTrim)...");
                string psExe = Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe");
                if (!File.Exists(psExe)) psExe = "powershell.exe";
                string output = await SecurityEngine.RunSystemCommandAsync(psExe, "-NoProfile -Command \"Optimize-Volume -DriveLetter C -ReTrim -Verbose\"");
                Log(output);
            }
            catch (Exception ex)
            {
                Log("FEHLER SSD-TRIM: " + ex.Message);
            }
            finally
            {
                if (btn != null) btn.IsEnabled = true;
            }
        }

        private async System.Threading.Tasks.Task RefreshHardwareSafeAsync()
        {
            try
            {
                _hardwareItems = await FirmwareEngine.ScanHardwareAsync();
                HardwareListControl.ItemsSource = null;
                HardwareListControl.ItemsSource = _hardwareItems;
            }
            catch { }
        }

        private async void BtnScanHardware_Click(object sender, RoutedEventArgs e)
        {
            var btn = sender as Button;
            if (btn != null) btn.IsEnabled = false;
            try
            {
                Log("Scanne lokale Hardware (Win32_BIOS, Get-PhysicalDisk, GPU, Netzwerk, PnP)...");
                await RefreshHardwareSafeAsync();
                Log($"Hardware-Scan abgeschlossen: {_hardwareItems.Count} Komponenten erkannt.");
            }
            catch (Exception ex)
            {
                Log("FEHLER Hardware-Scan: " + ex.Message);
            }
            finally
            {
                if (btn != null) btn.IsEnabled = true;
            }
        }

        private async void BtnSearchFirmware_Click(object sender, RoutedEventArgs e)
        {
            if (_hardwareItems.Count == 0)
            {
                _hardwareItems = await FirmwareEngine.ScanHardwareAsync();
            }
            var selected = _hardwareItems.Where(h => h.IsSelectable && h.IsSelected).ToList();
            if (selected.Count == 0)
            {
                MessageBox.Show("Bitte zuerst mindestens eine sicher anwählbare Komponente markieren.", "Hinweis", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }
            BtnSearchFirmware.IsEnabled = false;
            try
            {
                string summary = await FirmwareEngine.SearchOfficialFirmwareAsync(selected);
                HardwareListControl.ItemsSource = null;
                HardwareListControl.ItemsSource = _hardwareItems;
                Log(summary);
            }
            catch (Exception ex)
            {
                Log("FEHLER Firmware-Suche: " + ex.Message);
            }
            finally
            {
                BtnSearchFirmware.IsEnabled = true;
            }
        }

        private async void BtnFixHardware_Click(object sender, RoutedEventArgs e)
        {
            var selected = _hardwareItems.Where(h => h.IsSelectable && h.IsSelected).ToList();
            if (selected.Count == 0)
            {
                MessageBox.Show("Bitte zuerst mindestens eine Komponente markieren.", "Hinweis", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }

            var power = FirmwareEngine.CheckPowerGuard();
            bool hasHighRiskOrStorage = selected.Any(h => h.Category == "BIOS" || h.Category == "SSD");
            if (hasHighRiskOrStorage && !power.OnAcPower && power.BatteryPercent < 40)
            {
                string blockMsg = $"Anti-Brick Stromschutz: Akku unter 40 % ohne Netzteil ({power.BatteryPercent} %). Bitte zuerst Netzteil anschließen!";
                Log(blockMsg);
                MessageBox.Show(blockMsg, "Anti-Brick Schutz aktiv", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            string names = string.Join("\n• ", selected.Select(s => $"{s.Name} [{s.RiskLevel}]"));
            string prompt =
                $"Anti-Brick Sicherheitsbestätigung\n\nAusgewählte Hardware:\n• {names}\n\n" +
                $"Stromstatus: {power.SummaryText}\n" +
                "Backup: Vor dem Eingriff wird ein Systemwiederherstellungspunkt erstellt.\n" +
                "Hinweis: UEFI/BIOS & SSD-Controller werden NIEMALS blind roh geflasht — es wird ausschließlich der geprüfte offizielle OEM-/Windows-Update-Pfad genutzt (bei BitLocker bitte Recovery-Key bereithalten).\n\nJetzt fortfahren?";

            if (MessageBox.Show(prompt, "Anti-Brick Sicherheitsdialog", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes)
            {
                Log("Hardware-Fix durch Benutzer im Anti-Brick-Dialog abgebrochen.");
                return;
            }

            if (!EnsureAdminOrPrompt()) return;

            BtnFixHardware.IsEnabled = false;
            try
            {
                string logOut = await FirmwareEngine.ExecuteSafeFixAsync(selected);
                Log(logOut);
                _hardwareItems = await FirmwareEngine.ScanHardwareAsync();
                HardwareListControl.ItemsSource = null;
                HardwareListControl.ItemsSource = _hardwareItems;
            }
            catch (Exception ex)
            {
                Log("FEHLER Hardware-Fix: " + ex.Message);
                MessageBox.Show(ex.Message, "Fehler", MessageBoxButton.OK, MessageBoxImage.Error);
            }
            finally
            {
                BtnFixHardware.IsEnabled = true;
            }
        }

        private void BtnRestoreSnapshot_Click(object sender, RoutedEventArgs e)
        {
            if (SnapshotListBox.SelectedItem is not RollbackSnapshot snap)
            {
                MessageBox.Show("Bitte zuerst einen Snapshot in der Liste auswählen.", "Hinweis", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }
            if (!EnsureAdminOrPrompt()) return;
            try
            {
                string msg = SecurityEngine.RestoreSnapshot(snap);
                Log(msg);
                RefreshAll();
                MessageBox.Show(msg, "Rollback erfolgreich", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            catch (Exception ex)
            {
                Log("FEHLER Rollback: " + ex.Message);
                MessageBox.Show(ex.Message, "Rollback-Fehler", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private void BtnOpenBackupFolder_Click(object sender, RoutedEventArgs e)
        {
            try
            {
                Directory.CreateDirectory(SecurityEngine.BackupDirectory);
                string explorerExe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
                if (!File.Exists(explorerExe)) explorerExe = "explorer.exe";
                Process.Start(new ProcessStartInfo { FileName = explorerExe, Arguments = $"\"{SecurityEngine.BackupDirectory}\"", UseShellExecute = true });
            }
            catch (Exception ex)
            {
                Log("FEHLER Backup-Ordner: " + ex.Message);
                MessageBox.Show(ex.Message, "Ordner konnte nicht geöffnet werden", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }

        private void ChkAutostart_Changed(object sender, RoutedEventArgs e)
        {
            if (!IsLoaded) return;
            bool enable = ChkAutostart.IsChecked == true;
            SecurityEngine.SetAutostartMinimized(enable);
            Log(enable ? "Autostart minimiert im Tasksymbol aktiviert." : "Autostart deaktiviert.");
        }
    }
}
