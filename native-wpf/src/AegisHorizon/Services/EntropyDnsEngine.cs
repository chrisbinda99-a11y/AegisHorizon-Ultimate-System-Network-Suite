using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

namespace AegisHorizon.Services
{
    public sealed class DnsInspectResult
    {
        public string Domain { get; init; } = "";
        public string Label { get; init; } = "";
        public double Entropy { get; init; }
        public double NgramAnomaly { get; init; }
        public string Verdict { get; init; } = "";
        public double LatencyMs { get; init; }
        public string Rationale { get; init; } = "";
    }

    public static class EntropyDnsEngine
    {
        private static readonly HashSet<string> Whitelist = new(StringComparer.OrdinalIgnoreCase)
        {
            "fritz.box", "local", "localhost", "time.windows.com",
            "ocsp.digicert.com", "windowsupdate.microsoft.com", "login.microsoftonline.com"
        };

        private static readonly string[] TrackerDomains =
        {
            "doubleclick.net", "googlesyndication.com", "google-analytics.com",
            "telemetry.microsoft.com", "vortex.data.microsoft.com", "adservice.google.com",
            "pixel.facebook.com", "metrics.icloud.com"
        };

        private static readonly string[] TrackerLabelPrefixes =
        {
            "telemetry.", "tracking.", "beacon.", "adserver.", "analytics."
        };

        private static readonly Dictionary<string, string> KnownCnameCloaks = new(StringComparer.OrdinalIgnoreCase)
        {
            ["metrics.shop-example.de"] = "cname.eulerian.net",
            ["stats.news-portal.example"] = "edge.omtrdc.net"
        };

        private static readonly HashSet<string> CommonBigrams = new(StringComparer.Ordinal)
        {
            "th","he","in","er","an","re","on","at","en","nd","ti","es","or","te","of","ed","is","it",
            "al","ar","st","to","nt","ng","se","ha","as","ou","io","le","ve","co","me","de","hi","ri",
            "ro","ic","ne","ea","ra","ce","li","ch","ll","be","ma","si","om","ur","ca","el","ta","la",
            "ns","di","fo","ho","pe","ec","pr","no","ct","us","ac","ot","il","tr","ly","nc","et","ut",
            "ss","so","rs","un","lo","wa","ge","ie","wh","ee","wi","em","ad","ol","rt","po","we","na"
        };

        private static bool IsLocalPrivateOrLoopback(string host)
        {
            if (host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
                host.Equals("::1", StringComparison.OrdinalIgnoreCase) ||
                host.StartsWith("fe80:", StringComparison.OrdinalIgnoreCase) ||
                host.StartsWith("192.168.", StringComparison.Ordinal) ||
                host.StartsWith("10.", StringComparison.Ordinal) ||
                host.StartsWith("127.", StringComparison.Ordinal) ||
                host.StartsWith("169.254.", StringComparison.Ordinal))
            {
                return true;
            }
            if (host.StartsWith("172.", StringComparison.Ordinal))
            {
                var octets = host.Split('.');
                if (octets.Length >= 2 && int.TryParse(octets[1], out int second) && second >= 16 && second <= 31)
                {
                    return true;
                }
            }
            return false;
        }

        private static bool MatchesTracker(string domain)
        {
            if (TrackerDomains.Any(p => domain.Equals(p, StringComparison.OrdinalIgnoreCase) ||
                                        domain.EndsWith("." + p, StringComparison.OrdinalIgnoreCase)))
            {
                return true;
            }
            return TrackerLabelPrefixes.Any(p => domain.StartsWith(p, StringComparison.OrdinalIgnoreCase) ||
                                                 domain.Contains("." + p, StringComparison.OrdinalIgnoreCase));
        }

        public static double CalculateShannonEntropy(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return 0.0;
            var clean = input.Trim().ToLowerInvariant();
            var counts = new Dictionary<char, int>();
            foreach (char ch in clean)
            {
                counts[ch] = counts.TryGetValue(ch, out int c) ? c + 1 : 1;
            }
            double len = clean.Length;
            double entropy = 0.0;
            foreach (int count in counts.Values)
            {
                double p = count / len;
                entropy -= p * Math.Log2(p);
            }
            return Math.Round(entropy, 3);
        }

        public static DnsInspectResult Analyze(string rawDomain)
        {
            var sw = Stopwatch.StartNew();
            string cleaned = (rawDomain ?? "").Trim().ToLowerInvariant()
                .Replace("https://", "").Replace("http://", "").Split('/')[0];
            string domain = cleaned.Count(c => c == ':') >= 2
                ? cleaned.Trim('[', ']', '.')
                : cleaned.Split(':')[0].Trim('.');

            var parts = domain.Split('.', StringSplitOptions.RemoveEmptyEntries);
            string label = parts.Length <= 1
                ? domain
                : parts.Take(parts.Length - 1).OrderByDescending(p => p.Length).First();

            double entropy = CalculateShannonEntropy(label);
            string alpha = new(label.Where(char.IsLetter).ToArray());
            double ngramAnomaly = 0.15;
            if (alpha.Length >= 4)
            {
                int total = alpha.Length - 1;
                int hits = 0;
                for (int i = 0; i < total; i++)
                {
                    if (CommonBigrams.Contains(alpha.Substring(i, 2))) hits++;
                }
                double ratio = total > 0 ? (double)hits / total : 0;
                int vowels = alpha.Count(c => "aeiou".Contains(c));
                double vRatio = (double)vowels / alpha.Length;
                double vPenalty = (vRatio < 0.16 || vRatio > 0.75) ? 0.25 : 0.0;
                ngramAnomaly = Math.Round(Math.Clamp(1.0 - ratio + vPenalty, 0.0, 1.0), 3);
            }

            string verdict;
            string rationale;
            if (IsLocalPrivateOrLoopback(domain) ||
                Whitelist.Any(w => domain.Equals(w, StringComparison.OrdinalIgnoreCase) || domain.EndsWith("." + w, StringComparison.OrdinalIgnoreCase)))
            {
                verdict = "Whitelisted (Zero-Breakage)";
                rationale = "Geschützte lokale/RFC1918-/OS-Domain -> Split-LAN / DoH.";
            }
            else if (KnownCnameCloaks.TryGetValue(domain, out string? cloakTarget))
            {
                verdict = "CNAME-Cloak -> 0.0.0.0";
                rationale = $"CNAME-Cloaking erkannt (zeigt auf {cloakTarget}) -> lokal versenkt.";
            }
            else if (MatchesTracker(domain))
            {
                verdict = "Tracker -> 0.0.0.0";
                rationale = "Bekannte Telemetrie-/Tracker-Signatur -> lokal blockiert.";
            }
            else if (label.Length >= 10 && entropy >= 3.35 && ngramAnomaly >= 0.55)
            {
                verdict = "KI-DGA -> 0.0.0.0";
                rationale = $"Lokale KI-DGA-Erkennung: Entropie {entropy:F2} bit + N-Gramm-Anomalie {ngramAnomaly:P0}.";
            }
            else
            {
                verdict = "Erlaubt (DoH / Tunnel)";
                rationale = "Unauffällige Domain. Verschlüsselt weitergeleitet.";
            }

            sw.Stop();
            double ms = Math.Max(0.01, Math.Round(sw.Elapsed.TotalMilliseconds, 2));

            return new DnsInspectResult
            {
                Domain = domain,
                Label = label,
                Entropy = entropy,
                NgramAnomaly = ngramAnomaly,
                Verdict = verdict,
                LatencyMs = ms,
                Rationale = rationale
            };
        }
    }
}
