#!/usr/bin/env node
/**
 * Builds the 100% air-gapped, double-click file:/// Offline Pro Desktop HTML bundle
 * + ready-to-upload Creem digital delivery ZIP (RechnungLokal-Pro-Offline-v1.0.zip).
 * Asserts zero external <script src> and zero external <link href> dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpDir = path.join(rootDir, '.offline-build-tmp');
const outDir = path.join(rootDir, 'offline-release');

async function main() {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  await build({
    root: rootDir,
    configFile: false,
    logLevel: 'warn',
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: tmpDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 10000000,
      lib: {
        entry: path.join(rootDir, 'src', 'offlineEntry.tsx'),
        name: 'RechnungLokalOfflinePro',
        formats: ['iife'],
        fileName: () => 'bundle.iife.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const jsCode = fs.readFileSync(path.join(tmpDir, 'bundle.iife.js'), 'utf8');
  const cssFile = fs.readdirSync(tmpDir).find((f) => f.endsWith('.css'));
  const cssCode = cssFile ? fs.readFileSync(path.join(tmpDir, cssFile), 'utf8') : '';

  // Safely escape closing script tags inside JS strings
  const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');

  const html = `<!doctype html>
<html lang="de-DE">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>RechnungLokal Offline Pro v1.0 — DSGVO E-Rechnung Viewer, PDF & DATEV CSV</title>
<style>${cssCode}</style>
</head>
<body>
<div id="root"></div>
<script>${safeJs}</script>
</body>
</html>`;

  // Hard Offline Safety Assertions (per monetization-ops-playbook)
  const hasExtScript = /<script\b[^>]*\bsrc\s*=/i.test(html);
  const hasExtLink = /<link\b[^>]*\bhref\s*=\s*["']https?:/i.test(html);
  if (hasExtScript || hasExtLink) {
    throw new Error(`Offline bundle hygiene failed: extScript=${hasExtScript} extLink=${hasExtLink}`);
  }

  const htmlPath = path.join(outDir, 'RechnungLokal-Pro-Offline-v1.0.html');
  fs.writeFileSync(htmlPath, html, 'utf8');

  const readmeText = `RechnungLokal Offline Pro v1.0 (DE / FR / EN)
=============================================

SO STARTEN SIE DIE SOFTWARE (100% OFFLINE / KEINE INSTALLATION):
1. Doppelklicken Sie auf "RechnungLokal-Pro-Offline-v1.0.html".
2. Die App öffnet sich sofort in Chrome, Edge, Firefox oder Safari — auch auf PCs ohne Internetzugang.
3. Ziehen Sie beliebig viele PDF/A-3 (ZUGFeRD, Factur-X) oder XML-Dateien (XRechnung 3.0, Peppol UBL 2.1) hinein.
4. Exportieren Sie unbegrenzte Monatsstapel als DATEV EXTF CSV (SKR03 / SKR04), Excel CSV oder A4-Vektor-PDF.

HOW TO USE (100% AIR-GAPPED DESKTOP EDITION):
1. Double-click "RechnungLokal-Pro-Offline-v1.0.html" (Windows, macOS, or Linux).
2. Switch language (DE / FR / EN) in the top-right corner.
3. Unlimited batch validation, printable A4 PDF rendering, and DATEV/Excel CSV export are permanently unlocked.

Support & 14-Day Refund Guarantee: kontakt@rechnunglokal.me
`;
  const readmePath = path.join(outDir, 'LIESMICH-README.txt');
  fs.writeFileSync(readmePath, readmeText, 'utf8');

  // Package ready-to-upload Creem ZIP using PowerShell Compress-Archive
  const zipPath = path.join(outDir, 'RechnungLokal-Pro-Offline-v1.0.zip');
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  const samplePdf = path.join(rootDir, 'public', 'samples', 'XR-2027-0089-RechnungLokal-Sample.pdf');
  const sampleCsv = path.join(rootDir, 'public', 'samples', 'EXTF_Buchungsstapel_SKR03_Sample.csv');
  const filesToZip = [htmlPath, readmePath, samplePdf, sampleCsv].filter((p) => fs.existsSync(p));

  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path ${filesToZip.map((p) => `'${p}'`).join(', ')} -DestinationPath '${zipPath}' -Force`,
    ],
    { stdio: 'inherit' }
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });

  const htmlSize = fs.statSync(htmlPath).size;
  const zipSize = fs.statSync(zipPath).size;
  console.log(
    `OFFLINE_PRO_OK extScript=${hasExtScript} extLink=${hasExtLink} html=${htmlSize}B zip=${zipSize}B`
  );
}

main().catch((err) => {
  console.error('OFFLINE_PRO_FAILED', err);
  process.exit(1);
});
