import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  DEMO_BATCH_FILES,
  DEMO_BELGIAN_PEPPOL_XML,
  DEMO_FAULTY_XRECHNUNG_XML,
  DEMO_FRENCH_FACTURX_XML,
  DEMO_GERMAN_XRECHNUNG_XML,
  DEMO_GERMAN_ZUGFERD_XML,
  encodeUtf8,
  processInvoiceBytes,
  validateInvoiceXml,
} from '../src/lib/euEinvoice';
import {
  buildDatevBuchungsstapelCsv,
  buildEuropeanLineItemsCsv,
  buildEuropeanSummaryCsv,
  isoToDatevDdmm,
} from '../src/lib/datevExport';
import { generateInvoiceVisualPdf, toWinAnsiSafe } from '../src/lib/invoicePdfExport';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const hasDist = fs.existsSync(path.join(distDir, 'index.html'));

async function deflateBytes(input: string): Promise<Uint8Array> {
  const raw = new TextEncoder().encode(input);
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  const writePromise = writer.write(raw as unknown as BufferSource).then(() => writer.close());
  const reader = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  await writePromise;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function buildSyntheticPdf(streams: Array<{ filter?: string; data: Uint8Array }>): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [enc.encode('%PDF-1.7\n')];
  streams.forEach((s, idx) => {
    const header = s.filter
      ? `${idx + 1} 0 obj\n<< /Filter /${s.filter} >>\nstream\n`
      : `${idx + 1} 0 obj\n<< /Length ${s.data.byteLength} >>\nstream\n`;
    parts.push(enc.encode(header), s.data, enc.encode('\nendstream\nendobj\n'));
  });
  parts.push(enc.encode('%%EOF\n'));
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

describe('RechnungLokal EU E-Invoice Engine (DE / FR / BE)', () => {
  it('validates German ZUGFeRD 2.x CII with full address, IBAN, BIC, and due date', () => {
    const res = validateInvoiceXml(DEMO_GERMAN_ZUGFERD_XML, { source: 'zugferd.xml' });
    expect(res.isValid).toBe(true);
    expect(res.format).toBe('ZUGFeRD / Factur-X');
    expect(res.invoiceNumber).toBe('RE-2027-0142');
    expect(res.seller?.name).toBe('Rhein-Main Systemhaus GmbH');
    expect(res.seller?.city).toBe('Frankfurt am Main');
    expect(res.seller?.vatId).toBe('DE298451209');
    expect(res.payment?.iban).toBe('DE89370400440532013000');
    expect(res.payment?.bic).toBe('COBADEFFXXX');
    expect(res.payment?.dueDate).toBe('2027-01-18');
    expect(res.totals?.grossTotal).toBe(1428);
    expect(res.lineItems?.length).toBe(2);
  });

  it('validates German XRechnung 3.0 UBL 2.1 with Leitweg-ID and EndpointID', () => {
    const res = validateInvoiceXml(DEMO_GERMAN_XRECHNUNG_XML, { strictXRechnung: true, source: 'xr.xml' });
    expect(res.isValid).toBe(true);
    expect(res.format).toBe('XRechnung');
    expect(res.profile).toBe('XRechnung 3.0');
    expect(res.buyerReference).toBe('04011000-12345-67');
    expect(res.seller?.electronicAddress).toBe('abrechnung@nordic-it.de');
    expect(res.grossTotal).toBe(2380);
  });

  it('validates French Factur-X and Belgian Peppol BIS Billing 3.0 (UBL 2.1)', () => {
    const fr = validateInvoiceXml(DEMO_FRENCH_FACTURX_XML, { source: 'fr.xml' });
    expect(fr.isValid).toBe(true);
    expect(fr.seller?.country).toBe('FR');
    expect(fr.seller?.vatId).toBe('FR44556677889');
    expect(fr.grossTotal).toBe(960);

    const be = validateInvoiceXml(DEMO_BELGIAN_PEPPOL_XML, { source: 'be-peppol.xml' });
    expect(be.isValid).toBe(true);
    expect(be.format).toBe('Peppol BIS 3.0');
    expect(be.seller?.country).toBe('BE');
    expect(be.seller?.vatId).toBe('BE0477472701');
    expect(be.seller?.electronicAddress).toBe('0477472701');
    expect(be.buyer?.electronicAddress).toBe('0899123456');
    expect(be.grossTotal).toBe(1815);
  });

  it('catches Vorsteuer-risk errors (missing Leitweg-ID BR-DE-15 + broken VAT math)', () => {
    const bad = validateInvoiceXml(DEMO_FAULTY_XRECHNUNG_XML, { strictXRechnung: true, source: 'bad.xml' });
    expect(bad.isValid).toBe(false);
    expect(bad.conformanceStatus).toBe('FAIL');
    const ruleIds = new Set((bad.errors ?? []).map((e) => e.ruleId));
    expect(ruleIds.has('BR-DE-15')).toBe(true);
    expect(ruleIds.has('BR-CO-14')).toBe(true);
    expect(ruleIds.has('BR-CO-15')).toBe(true);
  });

  it('extracts FlateDecode ZUGFeRD XML from hybrid PDF/A-3 while ignoring XMP streams', async () => {
    const xmp = new TextEncoder().encode('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF/></x:xmpmeta>');
    const zXml = await deflateBytes(DEMO_GERMAN_ZUGFERD_XML);
    const pdf = buildSyntheticPdf([{ data: xmp }, { filter: 'FlateDecode', data: zXml }]);

    const res = await processInvoiceBytes(pdf, 'hybrid-2027.pdf');
    expect(res.extractionStatus).toBe('EXTRACTED');
    expect(res.isValid).toBe(true);
    expect(res.invoiceNumber).toBe('RE-2027-0142');
    expect(res.extraction.nonInvoiceXmlRoots).toEqual(['xmpmeta']);
  });
});

describe('German DATEV EXTF CSV & European Excel Exporters', () => {
  it('generates UTF-8 BOM semicolon DATEV Buchungsstapel CSV with German comma decimals and SKR03/SKR04 mapping', () => {
    const de = validateInvoiceXml(DEMO_GERMAN_ZUGFERD_XML, { source: 'de.xml' });
    const xr = validateInvoiceXml(DEMO_GERMAN_XRECHNUNG_XML, { source: 'xr.xml' });

    const skr03 = buildDatevBuchungsstapelCsv([de, xr], { chart: 'SKR03', direction: 'incoming' });
    expect(skr03.startsWith('\uFEFF"EXTF";700;21;"Buchungsstapel"')).toBe(true);
    expect(skr03).toContain('Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz');
    expect(skr03).toContain('1428,00;S;EUR;;;;3400;70000;9;0401;RE-2027-0142');
    expect(skr03).toContain('2380,00;S;EUR;;;;3400;70000;9;0501;XR-2027-0089');

    const skr04 = buildDatevBuchungsstapelCsv([de], { chart: 'SKR04', direction: 'outgoing' });
    expect(skr04).toContain('1428,00;H;EUR;;;;4400;10000;3;0401;RE-2027-0142');
    expect(isoToDatevDdmm('2027-01-04')).toBe('0401');
  });

  it('generates localized DE/FR/EN Excel summary & line-item CSVs with UTF-8 BOM', async () => {
    const batch = await Promise.all(
      DEMO_BATCH_FILES.map((f) => processInvoiceBytes(encodeUtf8(f.xml), f.name, { strictXRechnung: true }))
    );
    const deCsv = buildEuropeanSummaryCsv(batch, 'de');
    expect(deCsv.startsWith('\uFEFFDateiname;Prüfstatus;')).toBe(true);
    expect(deCsv).toContain('1428,00');
    expect(deCsv).toContain('BR-DE-15');

    const frLines = buildEuropeanLineItemsCsv(batch, 'fr');
    expect(frLines.startsWith('\uFEFFFichier;N° Facture;')).toBe(true);
    expect(frLines).toContain('Audit Conformité Factur-X');
  });
});

describe('Vector A4 Printable PDF Renderer (Solves Quba #226/#229/#218)', () => {
  it('generates a valid vector A4 PDF with German umlauts & optional EN 16931 BT tags without WinAnsi crash', async () => {
    expect(toWinAnsiSafe('€1.428,00 — Straße & Größe')).toBe('EUR1.428,00 - Straße & Größe');
    const inv = validateInvoiceXml(DEMO_GERMAN_XRECHNUNG_XML, { strictXRechnung: true, source: 'xr.xml' });
    const pdfBytes = await generateInvoiceVisualPdf(inv, 'de', true);
    expect(pdfBytes.byteLength).toBeGreaterThan(1500);

    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 1);
    expect(height).toBeCloseTo(841.89, 1);
  });

  it('generates valid A4 PDF for faulty invoice with error box rendered cleanly', async () => {
    const bad = validateInvoiceXml(DEMO_FAULTY_XRECHNUNG_XML, { strictXRechnung: true, source: 'bad.xml' });
    const pdfBytes = await generateInvoiceVisualPdf(bad, 'en', false);
    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBe(1);
  });
});

describe.skipIf(!hasDist)('Built static dist/ invariants', () => {
  const collectHtml = (dir: string): string[] => {
    const out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...collectHtml(full));
      else if (e.isFile() && e.name.endsWith('.html')) out.push(full);
    }
    return out;
  };

  it('builds all 15 DE/FR/EN SEO & legal pages, SVG/OG brand assets, zero external fonts, and zero raw Creem hrefs', () => {
    const files = collectHtml(distDir);
    expect(files.length).toBeGreaterThanOrEqual(15);

    const deHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    const frHtml = fs.readFileSync(path.join(distDir, 'fr', 'index.html'), 'utf8');
    const enHtml = fs.readFileSync(path.join(distDir, 'en', 'index.html'), 'utf8');

    expect(deHtml).toContain('lang="de-DE"');
    expect(deHtml).toContain('39 €');
    expect(deHtml).toContain('99 €');
    expect(deHtml).toContain('/samples/XR-2027-0089-RechnungLokal-Sample.pdf');
    expect(deHtml).toContain('/samples/EXTF_Buchungsstapel_SKR03_Sample.csv');
    expect(deHtml).toContain('/og-rechnunglokal.png');
    expect(deHtml).toContain('/logo.svg');
    expect(frHtml).toContain('lang="fr-FR"');
    expect(frHtml).toContain('Factur-X');
    expect(enHtml).toContain('lang="en"');
    expect(enHtml).toContain('Peppol BIS 3.0');

    expect(fs.existsSync(path.join(distDir, 'e-rechnung-pflicht-2027-checkliste', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'xrechnung-oeffnen-und-drucken', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'zugferd-xml-aus-pdf-pruefen', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'fr', 'lire-facture-factur-x-gratuit', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'xrechnung-als-pdf', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'zugferd-datev-csv', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'quba-viewer-alternative', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'fr', 'factur-x-excel', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'en', 'peppol-ubl-viewer-belgium', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'samples', 'XR-2027-0089-RechnungLokal-Sample.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'samples', 'EXTF_Buchungsstapel_SKR03_Sample.csv'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'logo.svg'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'logo-512.png'))).toBe(true);
    expect(fs.existsSync(path.join(distDir, 'og-rechnunglokal.png'))).toBe(true);

    for (const f of files) {
      const html = fs.readFileSync(f, 'utf8');
      expect(html).not.toMatch(/<a\b[^>]*\bhref\s*=\s*["'][^"']*creem\.io/i);
      expect(html).not.toMatch(/fiverr\.com/i);
      expect(html).not.toMatch(/fonts\.googleapis\.com/i);
    }
  });
});
