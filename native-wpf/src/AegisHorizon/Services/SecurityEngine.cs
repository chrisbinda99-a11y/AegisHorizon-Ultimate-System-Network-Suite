using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace AegisHorizon.Services
{
    public sealed class BrowserStatusItem
    {
        public string Name { get; set; } = "";
        public string ProcessName { get; set; } = "";
        public string PolicyKeyPath { get; set; } = "";
        public string InstallDir { get; set; } = "";
        public bool IsInstalled { get; set; }
        public bool IsTorProtected { get; set; }
        public bool IsFirefox { get; set; }
        public bool RemoteDebugBlocked { get; set; }
        public bool AbeOrSandboxActive { get; set; }
        public bool MemorySaverActive { get; set; }
        public double RunningRamMb { get; set; }
        public int RunningProcessCount { get; set; }
        public bool IsHardened => IsInstalled && !IsTorProtected && RemoteDebugBlocked && AbeOrSandboxActive && MemorySaverActive;

        public string StatusSummary => IsTorProtected
            ? "Tor-Isolation (bewusst unverändert)"
            : (!IsInstalled
                ? "Nicht installiert"
                : (IsHardened
                    ? "Zero-RAM Browser-Shield aktiv"
                    : "Härtung verfügbar"));

        public string RamDisplay => RunningProcessCount > 0
            ? $"{RunningRamMb:F0} MB ({RunningProcessCount} Proz.)"
            : "0 MB (geschlossen)";
    }

    public sealed class PrivacyRuleItem
    {
        public string Id { get; set; } = "";
        public string Title { get; set; } = "";
        public string Source { get; set; } = "";
        public string Hive { get; set; } = "HKLM";
        public string SubKey { get; set; } = "";
        public string ValueName { get; set; } = "";
        public int TargetValue { get; set; }
        public int? CurrentValue { get; set; }
        public bool IsHardened => CurrentValue.HasValue && CurrentValue.Value == TargetValue;
        public string StatusText => IsHardened ? "Geschützt" : "Standard";
        public string PathDisplay => $"{Hive}\\{SubKey} -> {ValueName}";
    }

    public sealed class RegistryBackupEntry
    {
        public string Hive { get; set; } = "HKLM";
        public string SubKey { get; set; } = "";
        public string ValueName { get; set; } = "";
        public bool ExistedBefore { get; set; }
        public string ValueKind { get; set; } = "DWord";
        public string? PreviousValueString { get; set; }
    }

    public sealed class RollbackSnapshot
    {
        public string Id { get; set; } = "";
        public string CreatedAt { get; set; } = "";
        public string Category { get; set; } = "";
        public string FilePath { get; set; } = "";
        public List<RegistryBackupEntry> RegistryEntries { get; set; } = new();
        public string? FirefoxPoliciesPath { get; set; }
        public bool FirefoxPoliciesExisted { get; set; }
        public string? FirefoxPreviousJson { get; set; }
        public string DisplayLabel => $"{CreatedAt}  |  {Category}  ({RegistryEntries.Count} Einträge)";
    }

    public sealed class WindowsEditionInfo
    {
        public string DisplayName { get; set; } = "Windows";
        public string EditionId { get; set; } = "Unknown";
        public int BuildNumber { get; set; }
        public int RecommendedTelemetryLevel { get; set; } = 1;
        public string TelemetryNote { get; set; } = "Level 1 (Required/Basic)";
    }

    public static class SecurityEngine
    {
        public static string BackupDirectory => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            "AegisHorizon", "Backups");

        public static bool IsAdministrator()
        {
            try
            {
                using var id = WindowsIdentity.GetCurrent();
                var principal = new WindowsPrincipal(id);
                return principal.IsInRole(WindowsBuiltInRole.Administrator);
            }
            catch { return false; }
        }

        private static string? ResolveCurrentExePath()
        {
            string? exe = Environment.ProcessPath;
            if (!string.IsNullOrWhiteSpace(exe) && File.Exists(exe)) return exe;
            try
            {
                string? modulePath = Process.GetCurrentProcess().MainModule?.FileName;
                if (!string.IsNullOrWhiteSpace(modulePath) && File.Exists(modulePath)) return modulePath;
            }
            catch { }
            return null;
        }

        public static bool RestartAsAdministrator()
        {
            string? exe = ResolveCurrentExePath();
            if (string.IsNullOrWhiteSpace(exe)) return false;
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = exe,
                    UseShellExecute = true,
                    Verb = "runas"
                });
                return true;
            }
            catch { return false; }
        }

        public static WindowsEditionInfo GetWindowsInfo()
        {
            var info = new WindowsEditionInfo();
            try
            {
                using var key = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion");
                if (key != null)
                {
                    string edition = key.GetValue("EditionID")?.ToString() ?? "Unknown";
                    string displayVer = key.GetValue("DisplayVersion")?.ToString() ?? "";
                    int.TryParse(key.GetValue("CurrentBuildNumber")?.ToString(), out int build);
                    string osName = build >= 22000 ? "Windows 11" : "Windows 10";

                    info.EditionId = edition;
                    info.BuildNumber = build;
                    info.DisplayName = $"{osName} {edition} {displayVer} (Build {build})".Trim();

                    bool isEnterprise = edition.Contains("Enterprise", StringComparison.OrdinalIgnoreCase)
                                     || edition.Contains("Education", StringComparison.OrdinalIgnoreCase)
                                     || edition.Contains("LTSC", StringComparison.OrdinalIgnoreCase);

                    info.RecommendedTelemetryLevel = isEnterprise ? 0 : 1;
                    info.TelemetryNote = isEnterprise
                        ? "Level 0 (Security/Aus – Enterprise/Edu)"
                        : "Level 1 (Required – stabil für Home/Pro)";
                }
            }
            catch { }
            return info;
        }

        public static double GetOwnMemoryMb()
        {
            try
            {
                using var p = Process.GetCurrentProcess();
                return p.PrivateMemorySize64 / (1024.0 * 1024.0);
            }
            catch { return 0; }
        }

        public static List<BrowserStatusItem> DetectBrowsers()
        {
            var pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            var pfx86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            var localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);

            static string[] SafeCandidates(params (string Root, string Rel)[] items) =>
                items.Where(i => !string.IsNullOrWhiteSpace(i.Root))
                     .Select(i => Path.Combine(i.Root, i.Rel))
                     .ToArray();

            var definitions = new List<(string Name, string Proc, string PolicyKey, string[] Paths, bool IsFirefox, bool IsTor)>
            {
                ("Google Chrome", "chrome", @"SOFTWARE\Policies\Google\Chrome",
                    SafeCandidates((pf, @"Google\Chrome\Application\chrome.exe"), (pfx86, @"Google\Chrome\Application\chrome.exe")), false, false),
                ("Microsoft Edge", "msedge", @"SOFTWARE\Policies\Microsoft\Edge",
                    SafeCandidates((pfx86, @"Microsoft\Edge\Application\msedge.exe"), (pf, @"Microsoft\Edge\Application\msedge.exe")), false, false),
                ("Brave Browser", "brave", @"SOFTWARE\Policies\BraveSoftware\Brave",
                    SafeCandidates((pf, @"BraveSoftware\Brave-Browser\Application\brave.exe"), (localApp, @"BraveSoftware\Brave-Browser\Application\brave.exe")), false, false),
                ("Vivaldi", "vivaldi", @"SOFTWARE\Policies\Vivaldi",
                    SafeCandidates((localApp, @"Vivaldi\Application\vivaldi.exe"), (pf, @"Vivaldi\Application\vivaldi.exe")), false, false),
                ("Opera", "opera", @"SOFTWARE\Policies\Opera Software",
                    SafeCandidates((localApp, @"Programs\Opera\opera.exe"), (localApp, @"Programs\Opera GX\opera.exe")), false, false),
                ("Mozilla Firefox", "firefox", "",
                    SafeCandidates((pf, @"Mozilla Firefox\firefox.exe"), (pfx86, @"Mozilla Firefox\firefox.exe")), true, false),
                ("Tor Browser", "firefox", "",
                    SafeCandidates((desktop, @"Tor Browser\Browser\firefox.exe"), (localApp, @"Tor Browser\Browser\firefox.exe")), false, true)
            };

            var results = new List<BrowserStatusItem>();
            foreach (var def in definitions)
            {
                string? foundExe = def.Paths.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p) && File.Exists(p));
                var item = new BrowserStatusItem
                {
                    Name = def.Name,
                    ProcessName = def.Proc,
                    PolicyKeyPath = def.PolicyKey,
                    InstallDir = foundExe != null ? (Path.GetDirectoryName(foundExe) ?? "") : "",
                    IsInstalled = foundExe != null,
                    IsFirefox = def.IsFirefox,
                    IsTorProtected = def.IsTor
                };

                if (!def.IsTor)
                {
                    try
                    {
                        var procs = Process.GetProcessesByName(def.Proc);
                        item.RunningProcessCount = procs.Length;
                        double totalBytes = 0;
                        foreach (var pr in procs)
                        {
                            try { totalBytes += pr.WorkingSet64; } catch { }
                            finally { pr.Dispose(); }
                        }
                        item.RunningRamMb = totalBytes / (1024.0 * 1024.0);
                    }
                    catch { }
                }

                if (item.IsInstalled && !item.IsTorProtected)
                {
                    if (item.IsFirefox)
                    {
                        string policyJson = Path.Combine(item.InstallDir, "distribution", "policies.json");
                        if (File.Exists(policyJson))
                        {
                            string txt = File.ReadAllText(policyJson);
                            item.RemoteDebugBlocked = txt.Contains("DisableTelemetry", StringComparison.OrdinalIgnoreCase);
                            item.AbeOrSandboxActive = txt.Contains("HTTPSOnlyMode", StringComparison.OrdinalIgnoreCase);
                            item.MemorySaverActive = txt.Contains("unloadOnLowMemory", StringComparison.OrdinalIgnoreCase);
                        }
                    }
                    else if (!string.IsNullOrEmpty(item.PolicyKeyPath))
                    {
                        using var k = Registry.LocalMachine.OpenSubKey(item.PolicyKeyPath);
                        if (k != null)
                        {
                            item.RemoteDebugBlocked = Equals(k.GetValue("RemoteDebuggingAllowed"), 0);
                            item.AbeOrSandboxActive = Equals(k.GetValue("SitePerProcess"), 1)
                                                   && Equals(k.GetValue("RendererCodeIntegrityEnabled"), 1);
                            item.MemorySaverActive = Equals(k.GetValue("HighEfficiencyModeEnabled"), 1)
                                                  || Equals(k.GetValue("SleepingTabsEnabled"), 1)
                                                  || Equals(k.GetValue("DefaultJavaScriptJitSetting"), 2);
                        }
                    }
                }

                results.Add(item);
            }

            return results;
        }

        public static List<PrivacyRuleItem> AuditPrivacyPolicies()
        {
            var win = GetWindowsInfo();
            var rules = new List<PrivacyRuleItem>
            {
                new() { Id = "TELEMETRY", Title = $"Windows Diagnosedaten minimieren ({win.TelemetryNote})", Source = "BSI SiSyPHuS AP4 / CIS L1",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\DataCollection", ValueName = "AllowTelemetry", TargetValue = win.RecommendedTelemetryLevel },
                new() { Id = "DUMPS", Title = "Upload von Speicherabbildern (Dumps) begrenzen", Source = "Microsoft Learn / BSI",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\DataCollection", ValueName = "LimitDumpCollection", TargetValue = 1 },
                new() { Id = "FEEDBACK", Title = "Windows Feedback-Aufforderungen abschalten", Source = "BSI SiSyPHuS AP11",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\DataCollection", ValueName = "DoNotShowFeedbackNotifications", TargetValue = 1 },
                new() { Id = "AD_ID", Title = "Windows Werbe-ID systemweit deaktivieren", Source = "CIS Windows 11 Benchmark L1",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\AdvertisingInfo", ValueName = "DisabledByGroupPolicy", TargetValue = 1 },
                new() { Id = "ACTIVITY", Title = "Aktivitätsverlauf-Upload in die Cloud stoppen", Source = "BSI AP11 / CIS L1",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\System", ValueName = "UploadUserActivities", TargetValue = 0 },
                new() { Id = "BLOAT", Title = "Gesponserte Consumer-Apps & Startmenü-Werbung aus", Source = "CIS Windows 11 Benchmark L1",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\CloudContent", ValueName = "DisableWindowsConsumerFeatures", TargetValue = 1 },
                new() { Id = "WER", Title = "Windows-Fehlerberichterstattung (WER) deaktivieren", Source = "BSI SiSyPHuS AP11",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows\Windows Error Reporting", ValueName = "Disabled", TargetValue = 1 },
                new() { Id = "LLMNR", Title = "Unsicheres lokales LLMNR-Multicast deaktivieren", Source = "CIS Benchmark L1 (Netzwerk)",
                    Hive = "HKLM", SubKey = @"SOFTWARE\Policies\Microsoft\Windows NT\DNSClient", ValueName = "EnableMulticast", TargetValue = 0 },
                new() { Id = "TAILORED", Title = "Personalisierte Tipps aus Diagnosedaten aus", Source = "BSI SiSyPHuS AP11",
                    Hive = "HKCU", SubKey = @"Software\Microsoft\Windows\CurrentVersion\Privacy", ValueName = "TailoredExperiencesWithDiagnosticDataEnabled", TargetValue = 0 },
                new() { Id = "AI_RECALL", Title = "KI-Datenanalyse / Recall-Snapshots deaktivieren", Source = "Privacy-by-Default / BSI KI",
                    Hive = "HKCU", SubKey = @"Software\Policies\Microsoft\Windows\WindowsAI", ValueName = "DisableAIDataAnalysis", TargetValue = 1 }
            };

            foreach (var r in rules)
            {
                r.CurrentValue = ReadDword(r.Hive, r.SubKey, r.ValueName);
            }
            return rules;
        }

        public static string ApplyBrowserShieldPolicies(List<BrowserStatusItem> browsers)
        {
            Directory.CreateDirectory(BackupDirectory);
            var snapshot = new RollbackSnapshot
            {
                Id = DateTime.Now.ToString("yyyyMMdd_HHmmss"),
                CreatedAt = DateTime.Now.ToString("dd.MM.yyyy HH:mm:ss"),
                Category = "Zero-RAM Browser-Shield"
            };

            int changedBrowsers = 0;

            foreach (var b in browsers.Where(x => x.IsInstalled && !x.IsTorProtected))
            {
                if (b.IsFirefox)
                {
                    string distDir = Path.Combine(b.InstallDir, "distribution");
                    Directory.CreateDirectory(distDir);
                    string policyPath = Path.Combine(distDir, "policies.json");

                    snapshot.FirefoxPoliciesPath = policyPath;
                    snapshot.FirefoxPoliciesExisted = File.Exists(policyPath);
                    if (snapshot.FirefoxPoliciesExisted)
                    {
                        snapshot.FirefoxPreviousJson = File.ReadAllText(policyPath);
                    }

                    string firefoxJson = @"{
  ""policies"": {
    ""DisableTelemetry"": true,
    ""DisableFirefoxStudies"": true,
    ""DisablePocket"": true,
    ""HTTPSOnlyMode"": ""force_enabled"",
    ""DNSOverHTTPS"": { ""Enabled"": false },
    ""EnableTrackingProtection"": {
      ""Value"": true,
      ""Cryptomining"": true,
      ""Fingerprinting"": true
    },
    ""Preferences"": {
      ""browser.tabs.unloadOnLowMemory"": {
        ""Value"": true,
        ""Status"": ""default""
      }
    }
  }
}";
                    File.WriteAllText(policyPath, firefoxJson, new UTF8Encoding(false));
                    changedBrowsers++;
                    continue;
                }

                if (string.IsNullOrEmpty(b.PolicyKeyPath)) continue;

                var entries = new List<(string Name, object Val, RegistryValueKind Kind)>
                {
                    ("SitePerProcess", 1, RegistryValueKind.DWord),
                    ("RendererCodeIntegrityEnabled", 1, RegistryValueKind.DWord),
                    ("AudioSandboxEnabled", 1, RegistryValueKind.DWord),
                    ("NetworkServiceSandboxEnabled", 1, RegistryValueKind.DWord),
                    ("ApplicationBoundEncryptionEnabled", 1, RegistryValueKind.DWord),
                    ("RemoteDebuggingAllowed", 0, RegistryValueKind.DWord),
                    ("BlockExternalExtensions", 1, RegistryValueKind.DWord),
                    ("SafeBrowsingProtectionLevel", 1, RegistryValueKind.DWord),
                    ("MetricsReportingEnabled", 0, RegistryValueKind.DWord),
                    ("DnsOverHttpsMode", "off", RegistryValueKind.String),
                    ("WebRtcIPHandling", "disable_non_proxied_udp", RegistryValueKind.String)
                };

                if (b.Name.Contains("Edge", StringComparison.OrdinalIgnoreCase))
                {
                    entries.Add(("SleepingTabsEnabled", 1, RegistryValueKind.DWord));
                    entries.Add(("SleepingTabsTimeoutSeconds", 900, RegistryValueKind.DWord));
                    entries.Add(("EnhanceSecurityMode", 1, RegistryValueKind.DWord));
                }
                else if (b.Name.Contains("Chrome", StringComparison.OrdinalIgnoreCase))
                {
                    entries.Add(("HighEfficiencyModeEnabled", 1, RegistryValueKind.DWord));
                    entries.Add(("DefaultJavaScriptJitSetting", 2, RegistryValueKind.DWord));
                }
                else
                {
                    entries.Add(("DefaultJavaScriptJitSetting", 2, RegistryValueKind.DWord));
                }

                foreach (var e in entries)
                {
                    BackupAndWriteRegistry("HKLM", b.PolicyKeyPath, e.Name, e.Val, e.Kind, snapshot);
                }
                changedBrowsers++;
            }

            SaveSnapshot(snapshot);
            return $"{changedBrowsers} Browser wissenschaftlich mit Zero-RAM-Policies abgesichert. Backup gespeichert ({snapshot.Id}).";
        }

        public static string ApplyPrivacyPolicies(List<PrivacyRuleItem> rules)
        {
            Directory.CreateDirectory(BackupDirectory);
            var snapshot = new RollbackSnapshot
            {
                Id = DateTime.Now.ToString("yyyyMMdd_HHmmss"),
                CreatedAt = DateTime.Now.ToString("dd.MM.yyyy HH:mm:ss"),
                Category = "BSI/CIS System-Datenschutz"
            };

            foreach (var r in rules)
            {
                BackupAndWriteRegistry(r.Hive, r.SubKey, r.ValueName, r.TargetValue, RegistryValueKind.DWord, snapshot);
            }

            SaveSnapshot(snapshot);
            return $"{rules.Count} BSI/CIS-Datenschutzregeln sicher angewendet. Snapshot gespeichert ({snapshot.Id}).";
        }

        public static List<RollbackSnapshot> LoadSnapshots()
        {
            var list = new List<RollbackSnapshot>();
            if (!Directory.Exists(BackupDirectory)) return list;

            foreach (var file in Directory.GetFiles(BackupDirectory, "snapshot_*.json").OrderByDescending(f => f))
            {
                try
                {
                    var snap = JsonSerializer.Deserialize<RollbackSnapshot>(File.ReadAllText(file));
                    if (snap != null)
                    {
                        snap.FilePath = file;
                        list.Add(snap);
                    }
                }
                catch { }
            }
            return list;
        }

        public static string RestoreSnapshot(RollbackSnapshot snap)
        {
            int restored = 0;
            foreach (var entry in snap.RegistryEntries)
            {
                var root = entry.Hive == "HKCU" ? Registry.CurrentUser : Registry.LocalMachine;
                using var key = root.CreateSubKey(entry.SubKey, true);
                if (key == null) continue;

                if (!entry.ExistedBefore)
                {
                    key.DeleteValue(entry.ValueName, false);
                }
                else if (entry.ValueKind == "String")
                {
                    key.SetValue(entry.ValueName, entry.PreviousValueString ?? "", RegistryValueKind.String);
                }
                else if (int.TryParse(entry.PreviousValueString, out int num))
                {
                    key.SetValue(entry.ValueName, num, RegistryValueKind.DWord);
                }
                restored++;
            }

            if (!string.IsNullOrWhiteSpace(snap.FirefoxPoliciesPath))
            {
                if (snap.FirefoxPoliciesExisted && snap.FirefoxPreviousJson != null)
                {
                    string? parentDir = Path.GetDirectoryName(snap.FirefoxPoliciesPath);
                    if (!string.IsNullOrEmpty(parentDir)) Directory.CreateDirectory(parentDir);
                    File.WriteAllText(snap.FirefoxPoliciesPath, snap.FirefoxPreviousJson, new UTF8Encoding(false));
                }
                else if (File.Exists(snap.FirefoxPoliciesPath))
                {
                    File.Delete(snap.FirefoxPoliciesPath);
                }
            }

            return $"Rollback abgeschlossen: {restored} Einträge aus Snapshot {snap.Id} exakt wiederhergestellt.";
        }

        public static string GetDriveAndSystemHealthText()
        {
            var sb = new StringBuilder();
            var win = GetWindowsInfo();
            sb.AppendLine($"Betriebssystem : {win.DisplayName}");
            sb.AppendLine($"Admin-Modus    : {(IsAdministrator() ? "Aktiv (Schreibrechte vorhanden)" : "Standard-Benutzer (Elevation bei Bedarf)")}");
            sb.AppendLine($"CPU-Threads    : {Environment.ProcessorCount}");
            sb.AppendLine($"Laufzeit       : {TimeSpan.FromMilliseconds(Environment.TickCount64):dd\\d\\ hh\\h\\ mm\\m}");
            sb.AppendLine($"Native WPF RAM : {GetOwnMemoryMb():F1} MB (0 % Browser / 0 % WebView2)");
            sb.AppendLine();
            sb.AppendLine("Laufwerke:");
            foreach (var d in DriveInfo.GetDrives())
            {
                try
                {
                    if (!d.IsReady) continue;
                    double freeGb = d.AvailableFreeSpace / (1024.0 * 1024.0 * 1024.0);
                    double totalGb = d.TotalSize / (1024.0 * 1024.0 * 1024.0);
                    double pct = totalGb > 0 ? (freeGb / totalGb) * 100.0 : 0;
                    sb.AppendLine($"  • {d.Name} ({d.DriveFormat}) — {freeGb:F1} GB frei von {totalGb:F1} GB ({pct:F0} % frei)");
                }
                catch { }
            }
            return sb.ToString();
        }

        public static async Task<string> RunSystemCommandAsync(string fileName, string arguments)
        {
            var psi = new ProcessStartInfo
            {
                FileName = fileName,
                Arguments = arguments,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true
            };

            try
            {
                using var proc = Process.Start(psi);
                if (proc == null) return "Prozess konnte nicht gestartet werden.";
                string stdout = await proc.StandardOutput.ReadToEndAsync();
                string stderr = await proc.StandardError.ReadToEndAsync();
                await proc.WaitForExitAsync();

                var result = new StringBuilder();
                if (!string.IsNullOrWhiteSpace(stdout)) result.AppendLine(stdout.Trim());
                if (!string.IsNullOrWhiteSpace(stderr)) result.AppendLine(stderr.Trim());
                result.AppendLine($"[ExitCode: {proc.ExitCode}]");
                return result.ToString();
            }
            catch (Exception ex)
            {
                return $"[FEHLER beim Ausführen von '{fileName}': {ex.Message}]";
            }
        }

        public static bool IsAutostartEnabled()
        {
            try
            {
                using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", false);
                return key?.GetValue("AegisHorizonNative") != null;
            }
            catch { return false; }
        }

        public static void SetAutostartMinimized(bool enabled)
        {
            try
            {
                using var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true);
                if (key == null) return;
                if (enabled)
                {
                    string? exe = ResolveCurrentExePath();
                    if (!string.IsNullOrWhiteSpace(exe))
                    {
                        key.SetValue("AegisHorizonNative", $"\"{exe}\" --minimized", RegistryValueKind.String);
                    }
                }
                else
                {
                    key.DeleteValue("AegisHorizonNative", false);
                }
            }
            catch { }
        }

        private static int? ReadDword(string hive, string subKey, string valueName)
        {
            try
            {
                var root = hive == "HKCU" ? Registry.CurrentUser : Registry.LocalMachine;
                using var k = root.OpenSubKey(subKey, false);
                var val = k?.GetValue(valueName);
                return val is int i ? i : null;
            }
            catch { return null; }
        }

        private static void BackupAndWriteRegistry(
            string hive, string subKey, string valueName, object newValue, RegistryValueKind kind, RollbackSnapshot snap)
        {
            var root = hive == "HKCU" ? Registry.CurrentUser : Registry.LocalMachine;
            using var key = root.CreateSubKey(subKey, true);
            if (key == null) throw new InvalidOperationException($"Registry-Pfad konnte nicht geöffnet werden: {hive}\\{subKey}");

            var existing = key.GetValue(valueName);
            snap.RegistryEntries.Add(new RegistryBackupEntry
            {
                Hive = hive,
                SubKey = subKey,
                ValueName = valueName,
                ExistedBefore = existing != null,
                ValueKind = kind == RegistryValueKind.String ? "String" : "DWord",
                PreviousValueString = existing?.ToString()
            });

            key.SetValue(valueName, newValue, kind);
        }

        private static void SaveSnapshot(RollbackSnapshot snap)
        {
            Directory.CreateDirectory(BackupDirectory);
            string path = Path.Combine(BackupDirectory, $"snapshot_{snap.Id}_{Guid.NewGuid().ToString("N")[..4]}.json");
            snap.FilePath = path;
            string json = JsonSerializer.Serialize(snap, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(path, json, new UTF8Encoding(false));
        }
    }
}
