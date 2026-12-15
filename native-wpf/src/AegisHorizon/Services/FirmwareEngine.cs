using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Win32;
using Forms = System.Windows.Forms;

namespace AegisHorizon.Services
{
    public sealed class HardwareComponentItem
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Vendor { get; set; } = "";
        public string Category { get; set; } = ""; // SSD | GPU | Network | BIOS | PnP | Critical
        public string DeviceClassLabel { get; set; } = "";
        public string CurrentVersion { get; set; } = "";
        public string PnpDeviceId { get; set; } = "";
        public int ConfigManagerErrorCode { get; set; }
        public string RiskLevel { get; set; } = "Niedrig";
        public bool IsSelectable { get; set; } = true;
        public bool IsSelected { get; set; }
        public string OfficialSource { get; set; } = "Microsoft Update (WHQL)";
        public string OfficialSupportUrl { get; set; } = "https://catalog.update.microsoft.com";
        public string Finding { get; set; } = "";
        public string RecommendedStep { get; set; } = "";
        public string VersionAndRiskDisplay => $"{DeviceClassLabel}  |  Stand: {CurrentVersion}  |  Risiko: {RiskLevel}  |  Code {ConfigManagerErrorCode}";
    }

    public sealed class PowerGuardStatus
    {
        public bool HasBattery { get; init; }
        public bool OnAcPower { get; init; }
        public int BatteryPercent { get; init; }
        public string SummaryText => HasBattery
            ? (OnAcPower ? $"Netzteil angeschlossen (Akku {BatteryPercent} %)" : $"Akkubetrieb ({BatteryPercent} % — High-Risk Firmware gesperrt!)")
            : "Desktop / Dauerstrom (AC)";
    }

    public static class FirmwareEngine
    {
        private static readonly string[] AllowedOfficialHosts =
        {
            "catalog.update.microsoft.com",
            "support.microsoft.com",
            "learn.microsoft.com",
            "semiconductor.samsung.com",
            "nvidia.com",
            "amd.com",
            "intel.com",
            "asus.com",
            "msi.com",
            "gigabyte.com",
            "support.lenovo.com",
            "dell.com",
            "support.hp.com"
        };

        public static bool IsAllowedOfficialUrl(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return false;
            if (!uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase)) return false;
            string host = uri.Host.ToLowerInvariant();
            return AllowedOfficialHosts.Any(h => host == h || host.EndsWith("." + h, StringComparison.Ordinal));
        }

        public static PowerGuardStatus CheckPowerGuard()
        {
            try
            {
                var ps = Forms.SystemInformation.PowerStatus;
                bool hasBattery = (ps.BatteryChargeStatus & Forms.BatteryChargeStatus.NoSystemBattery) == 0;
                bool onAc = ps.PowerLineStatus == Forms.PowerLineStatus.Online || !hasBattery;
                int pct = hasBattery ? (int)Math.Clamp(Math.Round(ps.BatteryLifePercent * 100f), 0, 100) : 100;
                return new PowerGuardStatus { HasBattery = hasBattery, OnAcPower = onAc, BatteryPercent = pct };
            }
            catch
            {
                return new PowerGuardStatus { HasBattery = false, OnAcPower = true, BatteryPercent = 100 };
            }
        }

        public static string ResolvePowerShellPath()
        {
            string ps = Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe");
            return File.Exists(ps) ? ps : "powershell.exe";
        }

        public static async Task<List<HardwareComponentItem>> ScanHardwareAsync()
        {
            var items = new List<HardwareComponentItem>();

            // Fast PowerShell inventory (Win32_BIOS, PhysicalDisk/StorageFirmwareInformation, VideoController, NetAdapter, PnP errors)
            const string psScript = @"
$out = @()
try {
  $bios = Get-CimInstance Win32_BIOS -ErrorAction SilentlyContinue
  if ($bios) {
    $out += [PSCustomObject]@{ Id='hw-bios'; Name=($bios.Manufacturer + ' ' + $bios.Name).Trim(); Vendor=$bios.Manufacturer; Cat='BIOS'; Cls='Mainboard / UEFI-BIOS'; Ver=$bios.SMBIOSBIOSVersion; Pnp='ACPI\UEFI_BIOS'; Err=0; Risk='Hochrisiko (UEFI)' }
  }
} catch {}
try {
  Get-PhysicalDisk -ErrorAction SilentlyContinue | ForEach-Object {
    $fw = $_ | Get-StorageFirmwareInformation -ErrorAction SilentlyContinue
    $ver = if ($_.FirmwareVersion) { $_.FirmwareVersion } else { 'Unbekannt' }
    $slot = if ($fw -and $fw.SupportsUpdate) { 'Update-fähig' } else { 'Read-Only' }
    $out += [PSCustomObject]@{ Id=('hw-disk-' + $_.DeviceId); Name=$_.FriendlyName; Vendor='Storage Controller'; Cat='SSD'; Cls=('Datenträger (' + $_.MediaType + ')'); Ver=($ver + ' (' + $slot + ')'); Pnp=$_.UniqueId; Err=0; Risk='Mittel' }
  }
} catch {}
try {
  Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object {
    $out += [PSCustomObject]@{ Id=('hw-gpu-' + $_.DeviceID); Name=$_.Name; Vendor=$_.AdapterCompatibility; Cat='GPU'; Cls='Grafikkarte (GPU)'; Ver=$_.DriverVersion; Pnp=$_.PNPDeviceID; Err=[int]$_.ConfigManagerErrorCode; Risk='Niedrig' }
  }
} catch {}
try {
  Get-CimInstance Win32_NetworkAdapter -Filter 'PhysicalAdapter=True' -ErrorAction SilentlyContinue | ForEach-Object {
    $out += [PSCustomObject]@{ Id=('hw-net-' + $_.DeviceID); Name=$_.Name; Vendor=$_.Manufacturer; Cat='Network'; Cls='Netzwerkadapter (LAN/WLAN)'; Ver=if ($_.DriverVersion) { $_.DriverVersion } else { 'Windows PnP' }; Pnp=$_.PNPDeviceID; Err=[int]$_.ConfigManagerErrorCode; Risk='Niedrig' }
  }
} catch {}
try {
  Get-CimInstance Win32_PnPEntity -Filter 'ConfigManagerErrorCode <> 0' -ErrorAction SilentlyContinue | Select-Object -First 8 | ForEach-Object {
    $out += [PSCustomObject]@{ Id=('hw-pnp-' + $_.DeviceID.GetHashCode()); Name=$_.Name; Vendor=$_.Manufacturer; Cat='PnP'; Cls='PnP-Gerät (Fehler erkannt)'; Ver='PnP-Statusprüfung'; Pnp=$_.PNPDeviceID; Err=[int]$_.ConfigManagerErrorCode; Risk='Niedrig' }
  }
} catch {}
$out | ConvertTo-Json -Depth 3 -Compress
";
            try
            {
                string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(psScript));
                string jsonRaw = await RunRawPowerShellAsync($"-NoProfile -NonInteractive -EncodedCommand {encoded}");
                if (!string.IsNullOrWhiteSpace(jsonRaw))
                {
                    string trimmed = jsonRaw.Trim();
                    if (trimmed.StartsWith("{", StringComparison.Ordinal)) trimmed = "[" + trimmed + "]";
                    if (trimmed.StartsWith("[", StringComparison.Ordinal))
                    {
                        using var doc = JsonDocument.Parse(trimmed);
                        foreach (var el in doc.RootElement.EnumerateArray())
                        {
                            string cat = el.TryGetProperty("Cat", out var c) ? (c.GetString() ?? "PnP") : "PnP";
                            string name = el.TryGetProperty("Name", out var n) ? (n.GetString() ?? "Unbekanntes Gerät") : "Unbekanntes Gerät";
                            string vendor = el.TryGetProperty("Vendor", out var v) ? (v.GetString() ?? "Unbekannt") : "Unbekannt";
                            bool isCritical = IsCriticalKernelName(name);
                            var (src, url) = ResolveOfficialSource(cat, vendor, name);

                            items.Add(new HardwareComponentItem
                            {
                                Id = el.TryGetProperty("Id", out var idProp) ? (idProp.GetString() ?? Guid.NewGuid().ToString("N")) : Guid.NewGuid().ToString("N"),
                                Name = name,
                                Vendor = vendor,
                                Category = isCritical ? "Critical" : cat,
                                DeviceClassLabel = isCritical ? "Kritisches Systemgerät (Gesperrt)" : (el.TryGetProperty("Cls", out var cl) ? (cl.GetString() ?? cat) : cat),
                                CurrentVersion = el.TryGetProperty("Ver", out var vr) ? (vr.GetString() ?? "-") : "-",
                                PnpDeviceId = el.TryGetProperty("Pnp", out var pnp) ? (pnp.GetString() ?? "") : "",
                                ConfigManagerErrorCode = el.TryGetProperty("Err", out var er) && er.TryGetInt32(out int ec) ? ec : 0,
                                RiskLevel = isCritical ? "Gesperrt" : (el.TryGetProperty("Risk", out var rk) ? (rk.GetString() ?? "Niedrig") : "Niedrig"),
                                IsSelectable = !isCritical,
                                IsSelected = !isCritical && cat != "BIOS",
                                OfficialSource = src,
                                OfficialSupportUrl = url,
                                Finding = isCritical
                                    ? "Schutzsperre: Systemkern-Gerät wird niemals automatisch verändert."
                                    : (cat == "BIOS" ? "Hochrisiko-Firmware: Geschützt durch Anti-Brick-Dialog." : "Bereit zur Firmware-/Treiber-Suche."),
                                RecommendedStep = isCritical
                                    ? "Gesperrt (Sicherheit)."
                                    : "„Firmware suchen“ ausführen."
                            });
                        }
                    }
                }
            }
            catch { }

            if (items.Count == 0)
            {
                items.Add(ReadBiosFallbackFromRegistry());
            }

            // Always show TPM safety-lock awareness if not already listed
            if (!items.Any(i => i.Category == "Critical"))
            {
                items.Add(new HardwareComponentItem
                {
                    Id = "hw-sys-tpm",
                    Name = "Trusted Platform Module / ACPI-Systemkern",
                    Vendor = "Microsoft Platform Core",
                    Category = "Critical",
                    DeviceClassLabel = "Kritisches Systemgerät (Gesperrt)",
                    CurrentVersion = "Systemgeschützt",
                    ConfigManagerErrorCode = 0,
                    RiskLevel = "Gesperrt",
                    IsSelectable = false,
                    IsSelected = false,
                    OfficialSource = "Microsoft System Core",
                    OfficialSupportUrl = "https://learn.microsoft.com/windows/security/hardware-security/tpm/",
                    Finding = "Schutzsperre aktiv: BitLocker-/Kernel-Komponenten werden nicht direkt manipuliert.",
                    RecommendedStep = "Keine Aktion erforderlich."
                });
            }

            return items;
        }

        public static async Task<string> SearchOfficialFirmwareAsync(List<HardwareComponentItem> selected)
        {
            if (selected.Count == 0) return "Keine anwählbare Hardware ausgewählt.";

            var sb = new StringBuilder();
            sb.AppendLine($"Prüfe {selected.Count} ausgewählte Komponente(n) gegen offizielle Quellen (Microsoft Update Agent WHQL & lokale Firmware-Slots)...");

            const string wuaScript = @"
try {
  $s = New-Object -ComObject Microsoft.Update.Session
  $r = $s.CreateUpdateSearcher().Search(""IsInstalled=0 and Type='Driver'"")
  $titles = @($r.Updates | ForEach-Object { $_.Title })
  if ($titles.Count -eq 0) { 'NO_PENDING_WHQL_DRIVERS' } else { ($titles -join '; ') }
} catch { 'WUA_UNAVAILABLE' }
";
            string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(wuaScript));
            string wuaResult = (await RunRawPowerShellAsync($"-NoProfile -NonInteractive -EncodedCommand {encoded}")).Trim();
            sb.AppendLine($"Windows Update (WHQL): {wuaResult}");

            foreach (var hw in selected)
            {
                if (hw.Category == "BIOS")
                {
                    hw.Finding = $"Aktuelle Version {hw.CurrentVersion}. Hochrisiko: Ausschließlich über Windows Update UEFI-Capsule oder verifizierte Hersteller-Seite prüfen.";
                    hw.RecommendedStep = $"Anti-Brick-Dialog & Support-URL: {hw.OfficialSupportUrl}";
                }
                else if (hw.Category == "SSD")
                {
                    hw.Finding = $"Firmware-Stand {hw.CurrentVersion}. Offizieller Storage-Hersteller-Abgleich empfohlen.";
                    hw.RecommendedStep = "Vor Update Backup prüfen & Hersteller-Tool verwenden.";
                }
                else if (hw.ConfigManagerErrorCode != 0)
                {
                    hw.Finding = $"PnP-Fehlercode {hw.ConfigManagerErrorCode} aktiv. WHQL-Abgleich & sicherer Geräte-Reset verfügbar.";
                    hw.RecommendedStep = "„Auswahl sicher fixen“ ausführen.";
                }
                else
                {
                    hw.Finding = $"WHQL-Prüfung abgeschlossen ({wuaResult}).";
                    hw.RecommendedStep = "Optional sicherer Adapter-/Treiber-Abgleich über WHQL.";
                }
                sb.AppendLine($"  • [{hw.DeviceClassLabel}] {hw.Name}: {hw.Finding}");
            }

            return sb.ToString();
        }

        public static async Task<string> ExecuteSafeFixAsync(List<HardwareComponentItem> selected)
        {
            var sb = new StringBuilder();
            sb.AppendLine("Erstelle Windows-Wiederherstellungspunkt vor Hardware-Eingriff (Anti-Brick Backup)...");
            await SecurityEngine.RunSystemCommandAsync(
                ResolvePowerShellPath(),
                "-NoProfile -Command \"Checkpoint-Computer -Description 'AegisHorizon Pre-HardwareFix' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction SilentlyContinue\""
            );

            foreach (var hw in selected)
            {
                if (!hw.IsSelectable) continue;

                if (hw.Category == "BIOS" || hw.Category == "SSD")
                {
                    sb.AppendLine($"[ANTI-BRICK] {hw.Name}: Kein blindes Auto-Flashen! Öffne verifizierte Support-Quelle ({hw.OfficialSupportUrl}) oder nutze Windows Update Firmware.");
                    if (IsAllowedOfficialUrl(hw.OfficialSupportUrl))
                    {
                        try
                        {
                            Process.Start(new ProcessStartInfo { FileName = hw.OfficialSupportUrl, UseShellExecute = true });
                        }
                        catch { }
                    }
                    continue;
                }

                if (hw.ConfigManagerErrorCode != 0 && !string.IsNullOrWhiteSpace(hw.PnpDeviceId))
                {
                    string safeId = hw.PnpDeviceId.Replace("'", "''");
                    string res = await SecurityEngine.RunSystemCommandAsync(
                        ResolvePowerShellPath(),
                        $"-NoProfile -Command \"Get-PnpDevice -InstanceId '{safeId}' -ErrorAction SilentlyContinue | Disable-PnpDevice -Confirm:$false; Start-Sleep -Milliseconds 600; Get-PnpDevice -InstanceId '{safeId}' -ErrorAction SilentlyContinue | Enable-PnpDevice -Confirm:$false\""
                    );
                    sb.AppendLine($"[PnP-FIX] {hw.Name}: Geräte-Reset ausgeführt. {res.Trim()}");
                }
                else if (hw.Category == "Network")
                {
                    string res = await SecurityEngine.RunSystemCommandAsync(
                        ResolvePowerShellPath(),
                        "-NoProfile -Command \"Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Restart-NetAdapter -Confirm:$false -ErrorAction SilentlyContinue\""
                    );
                    sb.AppendLine($"[NETZ-FIX] {hw.Name}: Adapter sauber neu initialisiert. {res.Trim()}");
                }
                else
                {
                    string res = await SecurityEngine.RunSystemCommandAsync(
                        ResolvePowerShellPath(),
                        "-NoProfile -Command \"pnputil /scan-devices\""
                    );
                    sb.AppendLine($"[WHQL-SCAN] {hw.Name}: PnP-Gerätescan abgeschlossen. {res.Trim()}");
                }
            }

            return sb.ToString();
        }

        private static HardwareComponentItem ReadBiosFallbackFromRegistry()
        {
            string vendor = "OEM";
            string ver = "Unbekannt";
            try
            {
                using var k = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\BIOS");
                if (k != null)
                {
                    vendor = k.GetValue("BIOSVendor")?.ToString() ?? vendor;
                    ver = k.GetValue("BIOSVersion")?.ToString() ?? ver;
                }
            }
            catch { }

            var (_, url) = ResolveOfficialSource("BIOS", vendor, vendor);
            return new HardwareComponentItem
            {
                Id = "hw-bios-reg",
                Name = $"{vendor} System / UEFI-BIOS",
                Vendor = vendor,
                Category = "BIOS",
                DeviceClassLabel = "Mainboard / UEFI-BIOS",
                CurrentVersion = ver,
                ConfigManagerErrorCode = 0,
                RiskLevel = "Hochrisiko (UEFI)",
                IsSelectable = true,
                IsSelected = false,
                OfficialSource = "OEM Support · Windows Update UEFI",
                OfficialSupportUrl = url,
                Finding = "Aus Registry gelesen. Hochrisiko-Firmware: Kein unkontrolliertes Flashen.",
                RecommendedStep = "Über Anti-Brick-Dialog prüfen."
            };
        }

        private static bool IsCriticalKernelName(string name)
        {
            return name.Contains("Trusted Platform Module", StringComparison.OrdinalIgnoreCase)
                || name.Contains("TPM 2.0", StringComparison.OrdinalIgnoreCase)
                || name.Contains("ACPI-Schalter", StringComparison.OrdinalIgnoreCase)
                || name.Contains("Systemzeitgeber", StringComparison.OrdinalIgnoreCase);
        }

        private static (string Source, string Url) ResolveOfficialSource(string category, string vendor, string name)
        {
            string combined = $"{vendor} {name}".ToLowerInvariant();
            if (combined.Contains("samsung")) return ("Samsung Magician / Storage Firmware", "https://semiconductor.samsung.com/consumer-storage/support/tools/");
            if (combined.Contains("nvidia")) return ("Microsoft WHQL · NVIDIA Official", "https://www.nvidia.com/Download/index.aspx");
            if (combined.Contains("amd") || combined.Contains("radeon")) return ("Microsoft WHQL · AMD Support", "https://www.amd.com/en/support");
            if (combined.Contains("intel")) return ("Microsoft WHQL · Intel Support", "https://www.intel.com/content/www/us/en/support/detect.html");
            if (combined.Contains("asus")) return ("Windows Update UEFI · ASUS Support", "https://www.asus.com/support/");
            if (combined.Contains("msi") || combined.Contains("micro-star")) return ("Windows Update UEFI · MSI Support", "https://www.msi.com/support");
            if (combined.Contains("gigabyte")) return ("Windows Update UEFI · Gigabyte Support", "https://www.gigabyte.com/Support");
            if (combined.Contains("lenovo")) return ("Windows Update UEFI · Lenovo Support", "https://support.lenovo.com/");
            if (combined.Contains("dell")) return ("Windows Update UEFI · Dell Support", "https://www.dell.com/support/home/");
            if (combined.Contains("hewlett") || combined.Contains("hp")) return ("Windows Update UEFI · HP Support", "https://support.hp.com/");
            if (category == "BIOS") return ("Windows Update UEFI Firmware", "https://support.microsoft.com/windows");
            return ("Microsoft Update Catalog (WHQL)", "https://catalog.update.microsoft.com");
        }

        private static async Task<string> RunRawPowerShellAsync(string arguments)
        {
            var psi = new ProcessStartInfo
            {
                FileName = ResolvePowerShellPath(),
                Arguments = arguments,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true
            };
            try
            {
                using var proc = Process.Start(psi);
                if (proc == null) return "";
                string stdout = await proc.StandardOutput.ReadToEndAsync();
                await proc.WaitForExitAsync();
                return stdout;
            }
            catch
            {
                return "";
            }
        }
    }
}
