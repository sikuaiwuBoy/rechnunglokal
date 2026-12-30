#!/usr/bin/env node
/**
 * Generates real engine-produced pre-purchase proof files into public/samples/:
 *   1. XR-2027-0089-RechnungLokal-Sample.pdf  (Vector A4 PDF rendered from XRechnung 3.0 XML with BT tags)
 *   2. EXTF_Buchungsstapel_SKR03_Sample.csv   (UTF-8 BOM, semicolon, comma decimals, SKR03 BU-Schlüssel)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'samples');

async function main() {
  const vite = await createServer({
    root: rootDir,
    configFile: false,
    logLevel: 'error',
    server: { middlewareMode: true, watch: null },
    optimizeDeps: { noDiscovery: true },
  });

  try {
    const einvoice = await vite.ssrLoadModule('/src/lib/euEinvoice.ts');
    const datev = await vite.ssrLoadModule('/src/lib/datevExport.ts');
    const pdfExp = await vite.ssrLoadModule('/src/lib/invoicePdfExport.ts');

    const xr = einvoice.validateInvoiceXml(einvoice.DEMO_GERMAN_XRECHNUNG_XML, {
      strictXRechnung: true,
      source: 'XR-2027-0089-Hamburg-XRechnung.xml',
    });
    const zug = einvoice.validateInvoiceXml(einvoice.DEMO_GERMAN_ZUGFERD_XML, {
      strictXRechnung: false,
      source: 'RE-2027-0142-Muster-ZUGFeRD.xml',
    });
    const fr = einvoice.validateInvoiceXml(einvoice.DEMO_FRENCH_FACTURX_XML, {
      strictXRechnung: false,
      source: 'FA-2027-0318-Lyon-FacturX.xml',
    });
    const be = einvoice.validateInvoiceXml(einvoice.DEMO_BELGIAN_PEPPOL_XML, {
      strictXRechnung: false,
      source: 'BE-2027-0054-Antwerpen-Peppol.xml',
    });

    const pdfBytes = await pdfExp.generateInvoiceVisualPdf(xr, 'de', true);
    const datevCsv = datev.buildDatevBuchungsstapelCsv([zug, xr, fr, be], {
      chart: 'SKR03',
      direction: 'incoming',
      fiscalYear: '2027',
    });

    fs.mkdirSync(outDir, { recursive: true });
    const pdfPath = path.join(outDir, 'XR-2027-0089-RechnungLokal-Sample.pdf');
    const csvPath = path.join(outDir, 'EXTF_Buchungsstapel_SKR03_Sample.csv');

    fs.writeFileSync(pdfPath, Buffer.from(pdfBytes));
    fs.writeFileSync(csvPath, datevCsv, 'utf8');

    console.log(
      `SAMPLES_OK pdf=${pdfBytes.byteLength}B csv=${Buffer.byteLength(datevCsv, 'utf8')}B dir=${outDir}`
    );
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
