import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { EInvoiceResult } from './euEinvoice';
import type { Locale } from '../config/site';

/**
 * Normalizes text for PDF StandardFonts (WinAnsi / ISO-8859-1).
 * Preserves German umlauts (äöüÄÖÜß) and French accents (éèêàçôùî) natively,
 * while safely replacing non-WinAnsi symbols (e.g. € -> EUR, smart dashes) so pdf-lib never crashes.
 */
export function toWinAnsiSafe(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/€/g, 'EUR')
    .replace(/[•·]/g, '|')
    .replace(/[–—]/g, '-')
    .replace(/[„“”]/g, '"')
    .replace(/[‚‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function fmtAmount(n: number | null | undefined, currency: string, locale: Locale): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '-';
  const fixed = n.toFixed(2);
  const formatted = locale === 'en' ? fixed : fixed.replace('.', ',');
  return `${formatted} ${currency || 'EUR'}`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

const LABELS: Record<
  Locale,
  {
    invoice: string;
    creditNote: string;
    seller: string;
    buyer: string;
    invoiceNo: string;
    issueDate: string;
    dueDate: string;
    buyerRef: string;
    vatId: string;
    pos: string;
    desc: string;
    qty: string;
    unitPrice: string;
    vat: string;
    total: string;
    netTotal: string;
    vatTotal: string;
    grossTotal: string;
    duePayable: string;
    paymentTitle: string;
    iban: string;
    bic: string;
    terms: string;
    auditOk: string;
    auditFail: string;
    auditZeroSummary: (warnings: number) => string;
    pageLabel: string;
    footer: string;
  }
> = {
  de: {
    invoice: 'E-RECHNUNG (VISUALISIERUNG)',
    creditNote: 'GUTSCHRIFT / KORREKTURRECHNUNG',
    seller: 'Rechnungssteller',
    buyer: 'Rechnungsempfänger',
    invoiceNo: 'Rechnungsnr.',
    issueDate: 'Rechnungsdatum',
    dueDate: 'Fälligkeit',
    buyerRef: 'Käuferref. / Leitweg-ID',
    vatId: 'USt-IdNr.',
    pos: 'Pos.',
    desc: 'Beschreibung',
    qty: 'Menge',
    unitPrice: 'Einzelpreis',
    vat: 'MwSt.',
    total: 'Nettobetrag',
    netTotal: 'Summe Netto',
    vatTotal: 'Umsatzsteuer',
    grossTotal: 'Gesamtbetrag Brutto',
    duePayable: 'Zahlbetrag',
    paymentTitle: 'Zahlungsinformationen',
    iban: 'IBAN',
    bic: 'BIC',
    terms: 'Zahlungsbedingungen',
    auditOk: 'EN 16931 PRÜFUNG: BESTANDEN',
    auditFail: 'EN 16931 PRÜFUNG: FEHLER GEFUNDEN',
    auditZeroSummary: (w) => `0 Fehler / ${w} Hinweise`,
    pageLabel: 'Seite',
    footer: 'Erzeugt 100% lokal ohne Cloud-Upload mit RechnungLokal (DSGVO-konforme XML-Visualisierung)',
  },
  fr: {
    invoice: 'FACTURE ÉLECTRONIQUE (APERÇU)',
    creditNote: 'AVOIR ÉLECTRONIQUE',
    seller: 'Fournisseur',
    buyer: 'Client / Destinataire',
    invoiceNo: 'N° Facture',
    issueDate: 'Date émission',
    dueDate: 'Échéance',
    buyerRef: 'Réf. acheteur',
    vatId: 'N° TVA',
    pos: 'Pos.',
    desc: 'Description',
    qty: 'Qté',
    unitPrice: 'Prix unit.',
    vat: 'TVA',
    total: 'Total HT',
    netTotal: 'Total HT',
    vatTotal: 'Total TVA',
    grossTotal: 'Total TTC',
    duePayable: 'Net à payer',
    paymentTitle: 'Coordonnées bancaires & Règlement',
    iban: 'IBAN',
    bic: 'BIC',
    terms: 'Conditions',
    auditOk: 'CONFORMITÉ EN 16931 : VALIDE',
    auditFail: 'CONFORMITÉ EN 16931 : ERREURS',
    auditZeroSummary: (w) => `0 erreurs / ${w} avertissements`,
    pageLabel: 'Page',
    footer: 'Généré 100% hors-ligne (RGPD) par RechnungLokal - visualisation lisible du fichier XML',
  },
  en: {
    invoice: 'E-INVOICE (READABLE PDF VIEW)',
    creditNote: 'CREDIT NOTE (READABLE PDF VIEW)',
    seller: 'Seller',
    buyer: 'Buyer',
    invoiceNo: 'Invoice No.',
    issueDate: 'Issue Date',
    dueDate: 'Due Date',
    buyerRef: 'Buyer Reference',
    vatId: 'VAT ID',
    pos: 'Pos.',
    desc: 'Description',
    qty: 'Qty',
    unitPrice: 'Unit Price',
    vat: 'VAT',
    total: 'Line Total',
    netTotal: 'Net Total',
    vatTotal: 'VAT Total',
    grossTotal: 'Gross Total',
    duePayable: 'Amount Due',
    paymentTitle: 'Payment Details',
    iban: 'IBAN',
    bic: 'BIC',
    terms: 'Payment Terms',
    auditOk: 'EN 16931 CHECK: PASS',
    auditFail: 'EN 16931 CHECK: FAIL',
    auditZeroSummary: (w) => `0 Errors / ${w} Warnings`,
    pageLabel: 'Page',
    footer: 'Generated 100% locally in-browser (zero cloud upload) by RechnungLokal',
  },
};

/**
 * Renders ANY parsed E-Invoice XML (XRechnung, Peppol UBL 2.1, ZUGFeRD, Factur-X)
 * into a clean, printable A4 vector PDF directly inside the browser.
 * Solves Quba-Viewer issues #226, #229, #227, and #218 (optional BT tags).
 */
export async function generateInvoiceVisualPdf(
  inv: EInvoiceResult,
  locale: Locale = 'de',
  showBtTags = false
): Promise<Uint8Array> {
  const L = LABELS[locale];
  const pdf = await PDFDocument.create();
  pdf.setTitle(toWinAnsiSafe(`E-Invoice ${inv.invoiceNumber || inv.source}`));
  pdf.setCreator('RechnungLokal (100% Local Browser PDF Engine)');

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28; // A4 width pt
  const pageH = 841.89; // A4 height pt
  const margin = 44;
  const contentW = pageW - margin * 2;
  const cur = inv.currency || 'EUR';

  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.54);
  const border = rgb(0.84, 0.87, 0.91);
  const lightBg = rgb(0.96, 0.97, 0.99);
  const green = rgb(0.05, 0.47, 0.34);
  const red = rgb(0.75, 0.12, 0.16);

  let page: PDFPage = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  const bt = (code: string) => (showBtTags ? ` [${code}]` : '');

  const drawFooter = (p: PDFPage, pageNum: number) => {
    p.drawLine({
      start: { x: margin, y: 36 },
      end: { x: pageW - margin, y: 36 },
      thickness: 0.6,
      color: border,
    });
    p.drawText(toWinAnsiSafe(`${L.footer}  |  ${L.pageLabel} ${pageNum}`), {
      x: margin,
      y: 22,
      size: 7.5,
      font,
      color: muted,
    });
  };

  // Top Header Band
  const docTitle = inv.documentKind === 'CreditNote' ? L.creditNote : L.invoice;
  page.drawRectangle({ x: margin, y: y - 48, width: contentW, height: 48, color: dark });
  page.drawText(toWinAnsiSafe(docTitle), {
    x: margin + 14,
    y: y - 22,
    size: 13,
    font: bold,
    color: rgb(1, 1, 1),
  });
  const formatBadge = `${inv.format || 'E-Invoice'} | ${inv.profile || inv.syntax || 'EN 16931'}`;
  page.drawText(toWinAnsiSafe(formatBadge), {
    x: margin + 14,
    y: y - 37,
    size: 8.5,
    font,
    color: rgb(0.8, 0.85, 0.93),
  });

  const statusText = inv.conformanceStatus === 'PASS' ? L.auditOk : L.auditFail;
  const statusColor = inv.conformanceStatus === 'PASS' ? rgb(0.2, 0.83, 0.6) : rgb(0.99, 0.5, 0.5);
  const statusW = bold.widthOfTextAtSize(toWinAnsiSafe(statusText), 8.5);
  page.drawText(toWinAnsiSafe(statusText), {
    x: pageW - margin - statusW - 14,
    y: y - 28,
    size: 8.5,
    font: bold,
    color: statusColor,
  });

  y -= 66;

  // Seller & Buyer Boxes
  const colW = (contentW - 14) / 2;
  const boxH = 92;
  page.drawRectangle({ x: margin, y: y - boxH, width: colW, height: boxH, color: lightBg, borderColor: border, borderWidth: 0.8 });
  page.drawRectangle({ x: margin + colW + 14, y: y - boxH, width: colW, height: boxH, color: lightBg, borderColor: border, borderWidth: 0.8 });

  const drawParty = (x: number, title: string, party = inv.seller, nameBt = 'BT-27', vatBt = 'BT-31') => {
    let py = y - 16;
    page.drawText(toWinAnsiSafe(title.toUpperCase()), { x: x + 10, y: py, size: 7.5, font: bold, color: muted });
    py -= 14;
    page.drawText(toWinAnsiSafe(`${party?.name || '-'}${bt(nameBt)}`).slice(0, 48), { x: x + 10, y: py, size: 10, font: bold, color: dark });
    py -= 13;
    if (party?.street) {
      page.drawText(toWinAnsiSafe(party.street).slice(0, 52), { x: x + 10, y: py, size: 8.5, font, color: dark });
      py -= 12;
    }
    const cityLine = [party?.postalCode, party?.city, party?.country].filter(Boolean).join(' ');
    if (cityLine) {
      page.drawText(toWinAnsiSafe(cityLine).slice(0, 52), { x: x + 10, y: py, size: 8.5, font, color: dark });
      py -= 12;
    }
    const taxStr = party?.vatId || party?.taxNumber || '';
    if (taxStr) {
      page.drawText(toWinAnsiSafe(`${L.vatId}${bt(vatBt)}: ${taxStr}`), { x: x + 10, y: py, size: 8, font, color: muted });
    }
  };

  drawParty(margin, L.seller, inv.seller, 'BT-27', 'BT-31');
  drawParty(margin + colW + 14, L.buyer, inv.buyer, 'BT-44', 'BT-48');
  y -= boxH + 16;

  // Metadata Strip
  const metaPairs: Array<[string, string]> = [
    [`${L.invoiceNo}${bt('BT-1')}`, inv.invoiceNumber || '-'],
    [`${L.issueDate}${bt('BT-2')}`, inv.issueDate || '-'],
    [`${L.dueDate}${bt('BT-9')}`, inv.payment?.dueDate || '-'],
    [`${L.buyerRef}${bt('BT-10')}`, inv.buyerReference || '-'],
  ];
  const metaW = contentW / metaPairs.length;
  page.drawRectangle({ x: margin, y: y - 38, width: contentW, height: 38, borderColor: border, borderWidth: 0.8 });
  metaPairs.forEach(([label, value], i) => {
    const mx = margin + i * metaW + 8;
    page.drawText(toWinAnsiSafe(label), { x: mx, y: y - 13, size: 7.2, font: bold, color: muted });
    page.drawText(toWinAnsiSafe(value).slice(0, 26), { x: mx, y: y - 28, size: 9, font: bold, color: dark });
  });
  y -= 54;

  // Line Items Table
  const cols = {
    pos: margin + 4,
    desc: margin + 36,
    qty: margin + 278,
    price: margin + 340,
    vat: margin + 412,
    total: margin + 448,
  };

  const drawTableHeader = () => {
    page.drawRectangle({ x: margin, y: y - 20, width: contentW, height: 20, color: lightBg, borderColor: border, borderWidth: 0.7 });
    page.drawText(toWinAnsiSafe(L.pos), { x: cols.pos, y: y - 13, size: 8, font: bold, color: dark });
    page.drawText(toWinAnsiSafe(L.desc), { x: cols.desc, y: y - 13, size: 8, font: bold, color: dark });
    page.drawText(toWinAnsiSafe(L.qty), { x: cols.qty, y: y - 13, size: 8, font: bold, color: dark });
    page.drawText(toWinAnsiSafe(L.unitPrice), { x: cols.price, y: y - 13, size: 8, font: bold, color: dark });
    page.drawText(toWinAnsiSafe(L.vat), { x: cols.vat, y: y - 13, size: 8, font: bold, color: dark });
    page.drawText(toWinAnsiSafe(L.total), { x: cols.total, y: y - 13, size: 8, font: bold, color: dark });
    y -= 24;
  };

  drawTableHeader();

  let pageIndex = 1;
  const items = inv.lineItems ?? [];
  for (const item of items) {
    const wrapped = wrapText(item.description || '-', font, 8.5, 232);
    const rowH = Math.max(18, wrapped.length * 11 + 6);

    if (y - rowH < 150) {
      drawFooter(page, pageIndex);
      page = pdf.addPage([pageW, pageH]);
      pageIndex += 1;
      y = pageH - margin;
      drawTableHeader();
    }

    page.drawText(toWinAnsiSafe(item.lineId), { x: cols.pos, y: y - 11, size: 8.5, font, color: muted });
    wrapped.forEach((line, idx) => {
      page.drawText(line, { x: cols.desc, y: y - 11 - idx * 11, size: 8.5, font, color: dark });
    });
    const qtyStr = item.quantity !== null ? `${item.quantity} ${item.unitCode || ''}`.trim() : '-';
    page.drawText(toWinAnsiSafe(qtyStr), { x: cols.qty, y: y - 11, size: 8.5, font, color: dark });
    page.drawText(toWinAnsiSafe(fmtAmount(item.unitPrice, cur, locale)), { x: cols.price, y: y - 11, size: 8, font, color: dark });
    page.drawText(toWinAnsiSafe(item.vatRate !== null ? `${item.vatRate}%` : item.vatCategory || '-'), {
      x: cols.vat,
      y: y - 11,
      size: 8,
      font,
      color: muted,
    });
    page.drawText(toWinAnsiSafe(fmtAmount(item.lineTotal, cur, locale)), { x: cols.total, y: y - 11, size: 8.5, font: bold, color: dark });

    y -= rowH;
    page.drawLine({ start: { x: margin, y }, end: { x: pageW - margin, y }, thickness: 0.4, color: border });
  }

  y -= 14;
  if (y < 180) {
    drawFooter(page, pageIndex);
    page = pdf.addPage([pageW, pageH]);
    pageIndex += 1;
    y = pageH - margin;
  }

  // Totals Box (right aligned)
  const totalsW = 240;
  const totalsX = pageW - margin - totalsW;
  const totalsH = 88;
  page.drawRectangle({ x: totalsX, y: y - totalsH, width: totalsW, height: totalsH, color: lightBg, borderColor: border, borderWidth: 0.8 });

  const drawTotalRow = (label: string, val: string, offsetY: number, isBold = false) => {
    const f = isBold ? bold : font;
    const sz = isBold ? 9.5 : 8.5;
    page.drawText(toWinAnsiSafe(label), { x: totalsX + 10, y: y - offsetY, size: sz, font: f, color: dark });
    const vw = f.widthOfTextAtSize(toWinAnsiSafe(val), sz);
    page.drawText(toWinAnsiSafe(val), { x: totalsX + totalsW - vw - 10, y: y - offsetY, size: sz, font: f, color: dark });
  };

  drawTotalRow(`${L.netTotal}${bt('BT-109')}`, fmtAmount(inv.totals?.taxBasisTotal, cur, locale), 18);
  drawTotalRow(`${L.vatTotal}${bt('BT-110')}`, fmtAmount(inv.totals?.taxTotal, cur, locale), 35);
  drawTotalRow(`${L.grossTotal}${bt('BT-112')}`, fmtAmount(inv.totals?.grossTotal, cur, locale), 54, true);
  page.drawLine({ start: { x: totalsX + 8, y: y - 62 }, end: { x: totalsX + totalsW - 8, y: y - 62 }, thickness: 0.7, color: border });
  drawTotalRow(`${L.duePayable}${bt('BT-115')}`, fmtAmount(inv.totals?.duePayable, cur, locale), 77, true);

  // Payment Box (left side beside totals)
  const payW = contentW - totalsW - 14;
  page.drawRectangle({ x: margin, y: y - totalsH, width: payW, height: totalsH, borderColor: border, borderWidth: 0.8 });
  page.drawText(toWinAnsiSafe(L.paymentTitle.toUpperCase()), { x: margin + 10, y: y - 16, size: 7.5, font: bold, color: muted });
  page.drawText(toWinAnsiSafe(`${L.iban}${bt('BT-84')}: ${inv.payment?.iban || '-'}`), { x: margin + 10, y: y - 33, size: 8.2, font: bold, color: dark });
  if (inv.payment?.bic) {
    page.drawText(toWinAnsiSafe(`${L.bic}${bt('BT-86')}: ${inv.payment.bic}`), { x: margin + 10, y: y - 47, size: 8, font, color: dark });
  }
  if (inv.payment?.paymentTerms) {
    const termsLines = wrapText(`${L.terms}: ${inv.payment.paymentTerms}`, font, 7.8, payW - 20).slice(0, 2);
    termsLines.forEach((line, idx) => {
      page.drawText(line, { x: margin + 10, y: y - 63 - idx * 10, size: 7.8, font, color: muted });
    });
  }

  y -= totalsH + 16;

  // Compliance Error Callout (if any errors exist)
  if ((inv.errors?.length ?? 0) > 0 && y > 80) {
    const errH = Math.min(90, 22 + (inv.errors?.length ?? 0) * 12);
    page.drawRectangle({ x: margin, y: y - errH, width: contentW, height: errH, color: rgb(1, 0.95, 0.95), borderColor: red, borderWidth: 0.8 });
    page.drawText(toWinAnsiSafe(`${L.auditFail} (${inv.errors?.length})`), { x: margin + 10, y: y - 14, size: 8.5, font: bold, color: red });
    (inv.errors ?? []).slice(0, 5).forEach((err, idx) => {
      page.drawText(toWinAnsiSafe(`- [${err.ruleId}${err.btRef ? ` / ${err.btRef}` : ''}] ${err.message}`).slice(0, 96), {
        x: margin + 10,
        y: y - 28 - idx * 11,
        size: 7.5,
        font,
        color: dark,
      });
    });
  } else if (y > 70) {
    page.drawText(toWinAnsiSafe(`${L.auditOk} - ${L.auditZeroSummary(inv.warningCount ?? 0)}`), {
      x: margin,
      y: y - 8,
      size: 8.5,
      font: bold,
      color: green,
    });
  }

  drawFooter(page, pageIndex);
  return pdf.save();
}
