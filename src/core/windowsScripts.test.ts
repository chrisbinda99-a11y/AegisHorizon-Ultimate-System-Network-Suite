import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', 'bin', 'obj']);

function collectWindowsScripts(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectWindowsScripts(full, acc);
    } else if (/\.(ps1|bat)$/i.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc.sort();
}

/**
 * Strips PowerShell block comments (<# ... #>), line comments (# ...),
 * here-strings (@"..."@ / @'...'@), and single/double quoted strings while
 * verifying that every string literal terminates cleanly (balanced quotes).
 */
function lexPowerShellCode(src: string, relPath: string): string {
  let out = '';
  let i = 0;
  let line = 1;

  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') {
      line++;
      out += '\n';
      i++;
      continue;
    }

    // Block comment <# ... #>
    if (ch === '<' && src[i + 1] === '#') {
      const end = src.indexOf('#>', i + 2);
      assert.notEqual(end, -1, `${relPath}:${line} has unclosed PowerShell block comment <#`);
      line += (src.slice(i, end + 2).match(/\n/g) ?? []).length;
      i = end + 2;
      out += ' ';
      continue;
    }

    // Here-strings @" ... "@ or @' ... '@
    if (ch === '@' && (src[i + 1] === '"' || src[i + 1] === "'") && (src[i + 2] === '\r' || src[i + 2] === '\n')) {
      const q = src[i + 1];
      const term = `\n${q}@`;
      const end = src.indexOf(term, i + 2);
      assert.notEqual(end, -1, `${relPath}:${line} has unclosed PowerShell here-string @${q}`);
      line += (src.slice(i, end + term.length).match(/\n/g) ?? []).length;
      i = end + term.length;
      out += ' ';
      continue;
    }

    // Single-quoted string ('' is escaped single quote)
    if (ch === "'") {
      const startLine = line;
      i++;
      let closed = false;
      while (i < src.length) {
        if (src[i] === '\n') line++;
        if (src[i] === "'" && src[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (src[i] === "'") {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      assert.ok(closed, `${relPath}:${startLine} has unclosed single-quoted string`);
      out += ' ';
      continue;
    }

    // Double-quoted string (` escapes next char, "" is escaped double quote)
    if (ch === '"') {
      const startLine = line;
      i++;
      let closed = false;
      while (i < src.length) {
        if (src[i] === '\n') line++;
        if (src[i] === '`' && i + 1 < src.length) {
          if (src[i + 1] === '\n') line++;
          i += 2;
          continue;
        }
        if (src[i] === '"' && src[i + 1] === '"') {
          i += 2;
          continue;
        }
        if (src[i] === '"') {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      assert.ok(closed, `${relPath}:${startLine} has unclosed double-quoted string`);
      out += ' ';
      continue;
    }

    // Line comment # ...
    if (ch === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

test('Windows Scripts 7-Bit-ASCII Gate: Zero bytes > 0x7F in all .ps1 and .bat files (prevents PS 5.1 UTF-8 Mojibake quote-flips)', () => {
  const root = process.cwd();
  const scripts = collectWindowsScripts(root);
  assert.ok(scripts.length >= 15, `Expected at least 15 Windows scripts, found ${scripts.length}`);

  const violations: string[] = [];
  for (const full of scripts) {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const bytes = fs.readFileSync(full);
    let line = 1;
    for (let idx = 0; idx < bytes.length; idx++) {
      const b = bytes[idx];
      if (b === 0x0a) line++;
      if (b > 0x7f) {
        violations.push(`${rel}:L${line} byte 0x${b.toString(16).toUpperCase().padStart(2, '0')}`);
        break;
      }
    }
  }

  assert.deepEqual(violations, [], `Non-ASCII bytes found in Windows scripts: ${violations.join(', ')}`);
});

test('Windows Batch Gate: Zero unescaped & in echo/title lines, setlocal EnableExtensions & strictly quoted %~dp0', () => {
  const root = process.cwd();
  const batFiles = collectWindowsScripts(root).filter((f) => f.toLowerCase().endsWith('.bat'));
  assert.ok(batFiles.length >= 5, `Expected at least 5 .bat files, found ${batFiles.length}`);

  for (const full of batFiles) {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const src = fs.readFileSync(full, 'utf8');
    assert.ok(/setlocal\s+EnableExtensions/i.test(src), `${rel} must use 'setlocal EnableExtensions'`);
    assert.ok(!/EnableDelayedExpansion/i.test(src), `${rel} must NOT use EnableDelayedExpansion`);

    const lines = src.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (line.includes('%~dp0')) {
        assert.ok(/"[^"]*%~dp0[^"]*"/.test(line), `${rel}:L${idx + 1} has unquoted %~dp0: ${line}`);
      }
      if (/^\s*(echo|title)\b/i.test(line)) {
        assert.ok(
          !/(?<!\^)&/.test(line),
          `${rel}:L${idx + 1} has unescaped '&' in echo/title line (cmd.exe splits commands at &): ${line}`
        );
      }
    });
  }
});

test('Windows PowerShell 5.1 Syntax Gate: Zero PS7-only operators (&&, ||, ??) outside strings, balanced quotes & braces, AST Parser gate present', () => {
  const root = process.cwd();
  const ps1Files = collectWindowsScripts(root).filter((f) => f.toLowerCase().endsWith('.ps1'));
  assert.ok(ps1Files.length >= 10, `Expected at least 10 .ps1 files, found ${ps1Files.length}`);

  for (const full of ps1Files) {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const src = fs.readFileSync(full, 'utf8');
    const codeOnly = lexPowerShellCode(src, rel);

    assert.ok(!/&&/.test(codeOnly), `${rel} uses PowerShell 7-only '&&' operator outside strings`);
    assert.ok(!/\|\|/.test(codeOnly), `${rel} uses PowerShell 7-only '||' operator outside strings`);
    assert.ok(!/\?\?/.test(codeOnly), `${rel} uses PowerShell 7-only '??' operator outside strings`);

    const opens = (codeOnly.match(/\{/g) ?? []).length;
    const closes = (codeOnly.match(/\}/g) ?? []).length;
    assert.equal(opens, closes, `${rel} has unbalanced curly braces (${opens} '{' vs ${closes} '}')`);
  }

  // Verify release/verify_release.ps1 invokes the native PowerShell Language Parser AST gate
  const verifyPs1 = fs.readFileSync(path.join(root, 'release/verify_release.ps1'), 'utf8');
  assert.ok(
    verifyPs1.includes('[System.Management.Automation.Language.Parser]::ParseFile'),
    'release/verify_release.ps1 must perform native PowerShell AST parsing on all .ps1 files'
  );
});

const XML_FAMILY_EXTS = new Set(['.xaml', '.xml', '.csproj', '.manifest', '.nuspec']);

function collectXmlFamilyFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectXmlFamilyFiles(full, acc);
    } else if (XML_FAMILY_EXTS.has(path.extname(entry.name).toLowerCase())) {
      acc.push(full);
    }
  }
  return acc.sort();
}

const VALID_ENTITY_RE = /^&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/;

function assertValidXmlEntities(text: string, relPath: string, line: number, context: string): void {
  let idx = text.indexOf('&');
  while (idx !== -1) {
    assert.ok(
      VALID_ENTITY_RE.test(text.slice(idx)),
      `${relPath}:L${line} has unescaped '&' in ${context}: "${text.slice(Math.max(0, idx - 12), idx + 20)}"`
    );
    idx = text.indexOf('&', idx + 1);
  }
}

/**
 * Strict W3C XML 1.0 §2.4 / §3.1 well-formedness verifier:
 * validates tag balance, rejects raw '<' (0x3C) and unescaped '&' inside attribute values (catches WPF MC3000),
 * and validates entity escaping inside text nodes.
 */
function assertXmlWellFormed(src: string, relPath: string): void {
  const clean = src.charCodeAt(0) === 0xfeff ? src.slice(1) : src;
  const stack: Array<{ name: string; line: number }> = [];
  let i = 0;
  let line = 1;
  let rootCount = 0;

  const advance = (count: number) => {
    for (let k = 0; k < count; k++) {
      if (clean[i + k] === '\n') line++;
    }
    i += count;
  };

  while (i < clean.length) {
    if (clean[i] === '<') {
      // Comment <!-- ... -->
      if (clean.startsWith('<!--', i)) {
        const end = clean.indexOf('-->', i + 4);
        assert.notEqual(end, -1, `${relPath}:L${line} has unclosed XML comment`);
        advance(end + 3 - i);
        continue;
      }
      // CDATA <![CDATA[ ... ]]>
      if (clean.startsWith('<![CDATA[', i)) {
        const end = clean.indexOf(']]>', i + 9);
        assert.notEqual(end, -1, `${relPath}:L${line} has unclosed CDATA section`);
        advance(end + 3 - i);
        continue;
      }
      // Processing instruction <? ... ?>
      if (clean.startsWith('<?', i)) {
        const end = clean.indexOf('?>', i + 2);
        assert.notEqual(end, -1, `${relPath}:L${line} has unclosed processing instruction`);
        advance(end + 2 - i);
        continue;
      }
      // Closing tag </Name>
      if (clean.startsWith('</', i)) {
        const startLine = line;
        const m = clean.slice(i).match(/^<\/([A-Za-z_][\w.:-]*)\s*>/);
        assert.ok(m, `${relPath}:L${startLine} has malformed closing XML tag`);
        const top = stack.pop();
        assert.ok(top, `${relPath}:L${startLine} unexpected closing tag </${m[1]}>`);
        assert.equal(
          top.name,
          m[1],
          `${relPath}:L${startLine} mismatched closing tag </${m[1]}> (expected </${top.name}> opened at L${top.line})`
        );
        advance(m[0].length);
        continue;
      }

      // Opening or self-closing tag <Name attr="val" ...>
      const tagStartLine = line;
      const nameMatch = clean.slice(i).match(/^<([A-Za-z_][\w.:-]*)/);
      assert.ok(nameMatch, `${relPath}:L${tagStartLine} invalid XML start tag`);
      const tagName = nameMatch[1];
      if (stack.length === 0) rootCount++;
      advance(nameMatch[0].length);

      let selfClosing = false;
      let closedTag = false;
      while (i < clean.length) {
        // Skip whitespace
        while (i < clean.length && /\s/.test(clean[i])) advance(1);
        if (clean.startsWith('/>', i)) {
          selfClosing = true;
          closedTag = true;
          advance(2);
          break;
        }
        if (clean[i] === '>') {
          closedTag = true;
          advance(1);
          break;
        }
        // Attribute name="value" or name='value'
        const attrLine = line;
        const attrMatch = clean.slice(i).match(/^([A-Za-z_][\w.:-]*)\s*=\s*(["'])/);
        assert.ok(
          attrMatch,
          `${relPath}:L${attrLine} invalid XML attribute syntax in <${tagName}> near: "${clean.slice(i, i + 30)}"`
        );
        const attrName = attrMatch[1];
        const quote = attrMatch[2];
        advance(attrMatch[0].length);

        const valStart = i;
        const valEnd = clean.indexOf(quote, valStart);
        assert.notEqual(valEnd, -1, `${relPath}:L${attrLine} unclosed attribute ${attrName} in <${tagName}>`);
        const attrVal = clean.slice(valStart, valEnd);
        assert.ok(
          !attrVal.includes('<'),
          `${relPath}:L${attrLine} raw '<' (0x3C) in XML attribute ${tagName}@${attrName} (triggers WPF MC3000): "${attrVal}"`
        );
        assertValidXmlEntities(attrVal, relPath, attrLine, `attribute ${tagName}@${attrName}`);
        advance(valEnd + 1 - i);
      }

      assert.ok(closedTag, `${relPath}:L${tagStartLine} unclosed start tag <${tagName}>`);
      if (!selfClosing) {
        stack.push({ name: tagName, line: tagStartLine });
      }
      continue;
    }

    // Text node until next '<'
    const textStart = i;
    const textLine = line;
    const nextLt = clean.indexOf('<', textStart);
    const textEnd = nextLt === -1 ? clean.length : nextLt;
    const textChunk = clean.slice(textStart, textEnd);
    assertValidXmlEntities(textChunk, relPath, textLine, 'text node');
    advance(textEnd - textStart);
  }

  assert.equal(rootCount, 1, `${relPath} must have exactly 1 XML root element (found ${rootCount})`);
  assert.deepEqual(stack, [], `${relPath} has unclosed XML tags: ${stack.map((s) => `${s.name}@L${s.line}`).join(', ')}`);
}

test('XML & XAML Well-Formedness Gate + WFAC010 Clean-Build Gate across all .xaml, .xml, .csproj, .manifest & .nuspec files', () => {
  const root = process.cwd();
  const xmlFiles = collectXmlFamilyFiles(root);
  assert.ok(xmlFiles.length >= 9, `Expected at least 9 XML/XAML/project files, found ${xmlFiles.length}`);

  for (const full of xmlFiles) {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const content = fs.readFileSync(full, 'utf8');
    assertXmlWellFormed(content, rel);
  }

  // WFAC010 Guard: WinForms .NET 8 projects must configure PerMonitorV2 via ApplicationHighDpiMode, not legacy app.manifest tags
  for (const manifestRel of ['build-exe/app.manifest', 'native-wpf/src/AegisHorizon/app.manifest']) {
    const manifest = fs.readFileSync(path.join(root, manifestRel), 'utf8');
    assert.ok(!/<dpiAware\b|<dpiAwareness\b/i.test(manifest), `${manifestRel} must not define legacy DPI tags (triggers WFAC010)`);
  }
  for (const csprojRel of [
    'build-exe/WebView2Launcher/AegisHorizon.Launcher.csproj',
    'native-wpf/src/AegisHorizon/AegisHorizon.csproj',
  ]) {
    const csproj = fs.readFileSync(path.join(root, csprojRel), 'utf8');
    assert.ok(
      csproj.includes('<ApplicationHighDpiMode>PerMonitorV2</ApplicationHighDpiMode>'),
      `${csprojRel} must configure <ApplicationHighDpiMode>PerMonitorV2</ApplicationHighDpiMode>`
    );
  }
});

test('PowerShell 5.1 Set-StrictMode .Count Gate: Every .Count access in StrictMode .ps1 scripts must be wrapped in @(...).Count', () => {
  const root = process.cwd();
  const ps1Files = collectWindowsScripts(root).filter((f) => f.toLowerCase().endsWith('.ps1'));
  const violations: string[] = [];

  for (const full of ps1Files) {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const src = fs.readFileSync(full, 'utf8');
    if (!/Set-StrictMode/i.test(src)) continue;

    const lines = src.split(/\r?\n/);
    lines.forEach((line, idx) => {
      // Ignore pure comment lines
      if (/^\s*#/.test(line)) return;
      let pos = 0;
      while ((pos = line.indexOf('.Count', pos)) !== -1) {
        // Ensure .Count is not part of a longer identifier like .Counter
        const nextChar = line[pos + 6] ?? '';
        if (!/[A-Za-z0-9_]/.test(nextChar)) {
          // Walk backwards to verify closing ')' paired with '@('
          const before = line.slice(0, pos);
          let isWrapped = false;
          if (before.endsWith(')')) {
            let depth = 0;
            for (let k = before.length - 1; k >= 0; k--) {
              if (before[k] === ')') depth++;
              else if (before[k] === '(') {
                depth--;
                if (depth === 0) {
                  isWrapped = k > 0 && before[k - 1] === '@';
                  break;
                }
              }
            }
          }
          if (!isWrapped) {
            violations.push(`${rel}:L${idx + 1} -> ${line.trim()}`);
          }
        }
        pos += 6;
      }
    });
  }

  assert.deepEqual(
    violations,
    [],
    `Unwrapped .Count accesses under Set-StrictMode (risk of PropertyNotFoundStrict in PS 5.1): ${violations.join(' | ')}`
  );
});

test('StrictRelease Placeholder Gate & WinGet/Chocolatey Portable SHA-256 Fallback Gate', () => {
  const root = process.cwd();
  const strictPlaceholderRe =
    /\bTODO\b|\bFIXME\b|\bTBD\b|example\.com|(?<![0-9.])0\.0\.0(?![0-9.])|\[DEIN|\[YOUR|\[PUBLISHER|\[REPO|\[Beschreibung hier|\[Feature 1\]/i;

  // Verify regex semantics: catches SemVer placeholder 0.0.0, does NOT false-positive on IPv4 sinkhole 0.0.0.0
  assert.equal(strictPlaceholderRe.test('Version: 0.0.0'), true);
  assert.equal(strictPlaceholderRe.test('Sinkhole auf 0.0.0.0 / ::'), false);

  const docFiles = [
    'README.md',
    'LICENSE',
    'SECURITY.md',
    'docs/MANUAL_DE.md',
    'docs/MANUAL_EN.md',
    'legal/EULA_AND_DISCLAIMER_DE_EN.md',
    'legal/PRIVACY.md',
    'legal/SECURITY.md',
    'legal/IMPRINT_TEMPLATE_DE.md',
    'release/portals/pad_file.xml',
    'release/msstore/STORE_LISTING_DE_EN.md',
    'release/GITHUB_REPO_META.md',
  ];

  const hits: string[] = [];
  for (const rel of docFiles) {
    const lines = fs.readFileSync(path.join(root, rel), 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const m = line.match(strictPlaceholderRe);
      if (m) hits.push(`${rel}:L${idx + 1} (${m[0]})`);
    });
  }
  assert.deepEqual(hits, [], `StrictRelease placeholder hits found: ${hits.join(', ')}`);

  // Verify sync_release_manifests.ps1 protects Portable binaries from public GitHub URLs while syncing real SHA-256 hashes
  const syncPs1 = fs.readFileSync(path.join(root, 'release/sync_release_manifests.ps1'), 'utf8');
  assert.ok(syncPs1.includes('[PROTECTED] Portable binary excluded'), 'sync_release_manifests.ps1 must guard public manifests against Portable GitHub URLs');
  assert.ok(!/releases\/download\/[^"'\s]*Portable/i.test(syncPs1), 'sync_release_manifests.ps1 must never emit public GitHub Portable EXE URLs');
});

test('IP Protection, Public/Dev Channel Separation, Zero-Debug-Artifacts, GitHub Portable Exclude & Proprietary License Gate', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // 1. Build-channel separation in vite.config.ts, App.tsx, and .csproj files
  const viteCfg = read('vite.config.ts');
  assert.ok(viteCfg.includes("AEGIS_BUILD_CHANNEL"), 'vite.config.ts must read AEGIS_BUILD_CHANNEL');
  assert.ok(viteCfg.includes("isInternalDev ? true : false"), 'vite.config.ts must disable sourcemaps in public builds');

  const appTsx = read('src/App.tsx');
  assert.ok(
    appTsx.includes("import.meta.env.VITE_BUILD_CHANNEL === 'internal-dev'"),
    'src/App.tsx must gate ReleasePublishView behind compile-time VITE_BUILD_CHANNEL === internal-dev'
  );
  assert.ok(
    !/^import\s+\{\s*ReleasePublishView\s*\}\s+from\s+'/m.test(appTsx),
    'src/App.tsx must NOT statically import ReleasePublishView (prevents dead-code elimination)'
  );

  for (const csprojRel of [
    'build-exe/WebView2Launcher/AegisHorizon.Launcher.csproj',
    'native-wpf/src/AegisHorizon/AegisHorizon.csproj',
  ]) {
    const csproj = read(csprojRel);
    assert.ok(csproj.includes('AegisBuildChannel'), `${csprojRel} must define AegisBuildChannel`);
    assert.ok(/<DebugSymbols\b[^>]*>false<\/DebugSymbols>/.test(csproj), `${csprojRel} must disable DebugSymbols for public builds`);
    assert.ok(/<DebugType\b[^>]*>none<\/DebugType>/.test(csproj), `${csprojRel} must set DebugType=none for public builds`);
    assert.ok(csproj.includes('All Rights Reserved'), `${csprojRel} Copyright must declare All Rights Reserved`);
  }

  // 2. GitHub Portable Exclusion in publish_github.ps1, release.yml, and all public manifests
  const pubGithub = read('release/publish/publish_github.ps1');
  assert.ok(
    pubGithub.includes('[PROTECTED] Skipping Portable binary for GitHub upload'),
    'publish_github.ps1 must log and skip Portable binaries'
  );
  assert.ok(pubGithub.includes("'*Portable*.exe'"), 'publish_github.ps1 must blocklist *Portable*.exe');
  assert.ok(pubGithub.includes("'*Native*.exe'"), 'publish_github.ps1 must blocklist *Native*.exe');
  assert.ok(pubGithub.includes("'*Portable*.zip'"), 'publish_github.ps1 must blocklist *Portable*.zip');

  const ghWorkflow = read('.github/workflows/release.yml');
  assert.ok(ghWorkflow.includes('AEGIS_BUILD_CHANNEL: public'), 'release.yml must enforce AEGIS_BUILD_CHANNEL: public');
  const ghReleaseIdx = ghWorkflow.indexOf('softprops/action-gh-release');
  assert.ok(ghReleaseIdx > 0, 'release.yml must define softprops/action-gh-release step');
  const ghReleaseUploadBlock = ghWorkflow.slice(ghReleaseIdx);
  assert.ok(!/Portable|NativeWPF/i.test(ghReleaseUploadBlock), 'release.yml action-gh-release must not upload Portable or NativeWPF binaries');

  for (const manifestRel of [
    'release/portals/pad_file.xml',
    'release/scoop/aegishorizon.json',
    'release/winget/AegisHorizon.Suite.installer.yaml',
    'release/chocolatey/tools/chocolateyinstall.ps1',
  ]) {
    const m = read(manifestRel);
    assert.ok(
      !/releases\/download\/[^"'\s]*Portable/i.test(m),
      `${manifestRel} must not contain a public GitHub download URL to Portable EXE`
    );
  }

  // 3. Proprietary License ("All Rights Reserved") consistency across package.json, LICENSE, EULA & manifests
  const pkg = JSON.parse(read('package.json')) as { private?: boolean; license?: string };
  assert.equal(pkg.private, true, 'package.json must set private: true');
  assert.equal(pkg.license, 'SEE LICENSE IN LICENSE', 'package.json must set license to SEE LICENSE IN LICENSE');

  const licenseTxt = read('LICENSE');
  assert.ok(licenseTxt.includes('PROPRIETARY LICENSE'), 'LICENSE must declare PROPRIETARY LICENSE');
  assert.ok(licenseTxt.includes('All Rights Reserved'), 'LICENSE must declare All Rights Reserved');
  assert.ok(!/^MIT License\b/m.test(licenseTxt), 'LICENSE must no longer contain MIT License header');
  assert.ok(licenseTxt.includes('legal/THIRD_PARTY_NOTICES.md'), 'LICENSE must reference legal/THIRD_PARTY_NOTICES.md');
  assert.ok(fs.existsSync(path.join(root, 'legal/THIRD_PARTY_NOTICES.md')), 'legal/THIRD_PARTY_NOTICES.md must stay intact');

  const eulaTxt = read('legal/EULA_AND_DISCLAIMER_DE_EN.md');
  assert.ok(eulaTxt.includes('Proprietary License — All Rights Reserved'), 'EULA must declare Proprietary License');
  assert.ok(!eulaTxt.includes('MIT License (`LICENSE`)'), 'EULA must not claim MIT License');

  const padXml = read('release/portals/pad_file.xml');
  assert.ok(padXml.includes('<Program_Type>Commercial / Proprietary (All Rights Reserved)</Program_Type>'));

  // 4. Built dist/ verification (when dist/ exists after public build): 0 .map/.pdb & 0 Publish UI leaks
  const distDir = path.join(root, 'dist');
  if (fs.existsSync(distDir) && process.env.AEGIS_BUILD_CHANNEL !== 'internal-dev') {
    const walkDist = (dir: string, acc: string[] = []): string[] => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkDist(full, acc);
        else acc.push(full);
      }
      return acc;
    };
    const distFiles = walkDist(distDir);
    const debugFiles = distFiles.filter((f) => /\.(map|pdb)$/i.test(f));
    assert.deepEqual(debugFiles, [], `Public dist/ must contain 0 .map/.pdb files, found: ${debugFiles.join(', ')}`);

    const jsFiles = distFiles.filter((f) => f.endsWith('.js'));
    const forbiddenTokens = [
      'publish_all.ps1',
      'publish_msstore.ps1',
      'MSSTORE_CLIENT_SECRET',
      '1-Klick Store-Publish-Engine',
      'Release & Publish',
    ];
    for (const jsFile of jsFiles) {
      const bundle = fs.readFileSync(jsFile, 'utf8');
      for (const tok of forbiddenTokens) {
        assert.ok(
          !bundle.includes(tok),
          `Public JS bundle ${path.basename(jsFile)} leaked internal publish token "${tok}"`
        );
      }
    }
  }
});

test('Clean-Room Gate: Zero personal paths/emails/stray files, .NET-8 EXE PathMap scrubbing, Inno Setup UninstallDelete & 0 broken doc links', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // 1. Both .NET 8 .csproj files enforce Deterministic + ContinuousIntegrationBuild + PathMap (scrubs C:\Users\... from EXEs)
  for (const csprojRel of [
    'build-exe/WebView2Launcher/AegisHorizon.Launcher.csproj',
    'native-wpf/src/AegisHorizon/AegisHorizon.csproj',
  ]) {
    const csproj = read(csprojRel);
    assert.ok(csproj.includes('<Deterministic>true</Deterministic>'), `${csprojRel} must enable Deterministic`);
    assert.ok(
      /<ContinuousIntegrationBuild\b[^>]*>true<\/ContinuousIntegrationBuild>/.test(csproj),
      `${csprojRel} must enable ContinuousIntegrationBuild for public builds`
    );
    assert.ok(
      /<PathMap\b[^>]*>\$\(MSBuildProjectDirectory\)=\/_\/<\/PathMap>/.test(csproj),
      `${csprojRel} must define PathMap to scrub local user paths from compiled EXEs`
    );
  }

  // 2. Inno Setup 6 enforces clean uninstall (CloseApplications=yes, RestartApplications=no, [UninstallDelete] & HKCU Run cleanup)
  const setupIss = read('build-exe/setup.iss');
  assert.ok(setupIss.includes('CloseApplications=yes'));
  assert.ok(setupIss.includes('RestartApplications=no'));
  assert.ok(setupIss.includes('[UninstallDelete]'), 'setup.iss must define [UninstallDelete]');
  assert.ok(setupIss.includes('{localappdata}\\AegisHorizon'), 'setup.iss must clean {localappdata}\\AegisHorizon on uninstall');
  assert.ok(setupIss.includes('Excludes: "*.map,*.pdb,*.log,.env*"'), 'setup.iss must exclude debug/env artifacts');

  // 3. Legal & Imprint consistency (zero legacy MIT in IMPRINT_TEMPLATE_DE.md)
  const imprint = read('legal/IMPRINT_TEMPLATE_DE.md');
  assert.ok(!/MIT-Lizenz|Open-Source-Projekt \(MIT\)/i.test(imprint), 'IMPRINT_TEMPLATE_DE.md must not claim MIT license');
  assert.ok(imprint.includes('Proprietäre Software (All Rights Reserved)'));

  // 4. Zero stray .env (other than .env.example), zero stray prompt uploads in public/assets/aistudio
  assert.equal(fs.existsSync(path.join(root, '.env')), false, 'No private .env file allowed in repo root');
  assert.equal(fs.existsSync(path.join(root, '.env.local')), false, 'No .env.local file allowed in repo root');
  const strayDir = path.join(root, 'public/assets/aistudio');
  if (fs.existsSync(strayDir)) {
    const strayFiles = fs.readdirSync(strayDir);
    assert.deepEqual(strayFiles, [], `Stray prompt attachment files found in public/assets/aistudio: ${strayFiles.join(', ')}`);
  }

  // 5. Zero personal user paths or private personal emails across source, docs, legal, scripts & manifests
  const personalPathRe = /C:\\Users\\(?!Public|Default|<Name>)[A-Za-z0-9._-]+\\|\/home\/(?!appuser|runner|example)[A-Za-z0-9._-]+\/|Desktop\\/i;
  const personalEmailRe = /\b[A-Za-z0-9._%+-]+@(gmail|outlook|hotmail|gmx|web|icloud|yahoo)\.[a-z]{2,}\b/i;
  const scanDirs = ['src', 'docs', 'legal', 'rules', 'build-exe', 'native-wpf', 'release', 'tools'];
  const traceHits: string[] = [];

  const scanFile = (full: string) => {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    if (rel === 'src/core/windowsScripts.test.ts') return;
    if (/\.(ico|png|jpg|exe|zip|msix)$/i.test(rel)) return;
    const txt = fs.readFileSync(full, 'utf8');
    if (personalPathRe.test(txt)) traceHits.push(`personal-path:${rel}`);
    if (personalEmailRe.test(txt)) traceHits.push(`personal-email:${rel}`);
  };

  for (const topDoc of ['README.md', 'LICENSE', 'SECURITY.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'package.json', 'index.html', '.env.example']) {
    const f = path.join(root, topDoc);
    if (fs.existsSync(f)) scanFile(f);
  }
  const walkScan = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name) || entry.name === 'wwwroot') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkScan(full);
      else scanFile(full);
    }
  };
  for (const d of scanDirs) {
    const fullDir = path.join(root, d);
    if (fs.existsSync(fullDir)) walkScan(fullDir);
  }
  assert.deepEqual(traceHits, [], `Personal traces detected: ${traceHits.join(', ')}`);

  // 6. Zero broken internal Markdown links across README, MANUAL_DE, MANUAL_EN & legal docs
  const mdDocs = [
    'README.md',
    'SECURITY.md',
    'docs/MANUAL_DE.md',
    'docs/MANUAL_EN.md',
    'legal/EULA_AND_DISCLAIMER_DE_EN.md',
    'legal/PRIVACY.md',
    'legal/SECURITY.md',
    'legal/THIRD_PARTY_NOTICES.md',
    'legal/IMPRINT_TEMPLATE_DE.md',
  ];
  const brokenLinks: string[] = [];
  for (const rel of mdDocs) {
    const txt = read(rel);
    for (const m of txt.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = m[1].split('#')[0].trim();
      if (!target || /^https?:\/\/|^mailto:/i.test(target)) continue;
      const resolved = path.resolve(path.dirname(path.join(root, rel)), target);
      if (!fs.existsSync(resolved)) brokenLinks.push(`${rel} -> ${target}`);
    }
  }
  assert.deepEqual(brokenLinks, [], `Broken internal Markdown links: ${brokenLinks.join(', ')}`);
});





