import type { EInvoiceResult } from './euEinvoice';
import type { Locale } from '../config/site';

export type DatevChart = 'SKR03' | 'SKR04';
export type DatevDirection = 'incoming' | 'outgoing';

export interface DatevExportOptions {
  chart?: DatevChart;
  direction?: DatevDirection;
  beraterNr?: string;
  mandantenNr?: string;
  fiscalYear?: string;
  /** Default counterparty account (Kreditoren 70000 or Debitoren 10000) */
  counterpartyAccount?: string;
}

const UTF8_BOM = '\uFEFF';

function csvCell(val: unknown, sep = ';'): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(sep) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function formatEuDecimal(n: number | null | undefined, useComma = true): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  const fixed = n.toFixed(2);
  return useComma ? fixed.replace('.', ',') : fixed;
}

/**
 * Converts ISO date YYYY-MM-DD to DATEV Belegdatum DDMM (e.g. 2027-01-04 -> 0401)
 */
export function isoToDatevDdmm(isoDate: string | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  return `${isoDate.slice(8, 10)}${isoDate.slice(5, 7)}`;
}

/**
 * Converts ISO date YYYY-MM-DD to DDMMYYYY (for DATEV Leistungsdatum)
 */
export function isoToDatevDdmmyyyy(isoDate: string | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  return `${isoDate.slice(8, 10)}${isoDate.slice(5, 7)}${isoDate.slice(0, 4)}`;
}

function resolveDatevMapping(
  rate: number | null,
  categoryCode: string,
  chart: DatevChart,
  direction: DatevDirection
): { konto: string; buSchluessel: string } {
  const r = rate ?? 0;
  const cat = (categoryCode || '').toUpperCase();

  if (direction === 'incoming') {
    if (cat === 'AE') {
      return { konto: chart === 'SKR03' ? '3123' : '5923', buSchluessel: '94' };
    }
    if (Math.abs(r - 19) < 0.2) {
      return { konto: chart === 'SKR03' ? '3400' : '5400', buSchluessel: '9' };
    }
    if (Math.abs(r - 7) < 0.2) {
      return { konto: chart === 'SKR03' ? '3300' : '5300', buSchluessel: '8' };
    }
    if (r === 0 || cat === 'E' || cat === 'Z' || cat === 'K') {
      return { konto: chart === 'SKR03' ? '3200' : '5200', buSchluessel: '0' };
    }
    return { konto: chart === 'SKR03' ? '4980' : '6815', buSchluessel: '' };
  }

  // Outgoing (Ausgangsrechnungen / Erlöse)
  if (Math.abs(r - 19) < 0.2) {
    return { konto: chart === 'SKR03' ? '8400' : '4400', buSchluessel: '3' };
  }
  if (Math.abs(r - 7) < 0.2) {
    return { konto: chart === 'SKR03' ? '8300' : '4300', buSchluessel: '2' };
  }
  if (r === 0 || cat === 'E' || cat === 'Z' || cat === 'K' || cat === 'AE') {
    return { konto: chart === 'SKR03' ? '8125' : '4125', buSchluessel: '0' };
  }
  return { konto: chart === 'SKR03' ? '8400' : '4400', buSchluessel: '' };
}

/**
 * Generates a DATEV Buchungsstapel CSV (EXTF v700-compatible structure)
 * with UTF-8 BOM, semicolon delimiter, German comma decimals, and SKR03/SKR04 mapping.
 */
export function buildDatevBuchungsstapelCsv(
  results: EInvoiceResult[],
  options: DatevExportOptions = {}
): string {
  const chart = options.chart ?? 'SKR03';
  const direction = options.direction ?? 'incoming';
  const beraterNr = options.beraterNr || '1001';
  const mandantenNr = options.mandantenNr || '10001';
  const fiscalYear = options.fiscalYear || '2027';
  const counterparty = options.counterpartyAccount || (direction === 'incoming' ? '70000' : '10000');
  const nowStamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 17);

  // Row 1: Standard DATEV EXTF metadata header line
  const extfMeta = [
    '"EXTF"',
    '700',
    '21',
    '"Buchungsstapel"',
    '13',
    nowStamp,
    '',
    '"RL"',
    '"RechnungLokal"',
    '',
    beraterNr,
    mandantenNr,
    `${fiscalYear}0101`,
    '4',
    `${fiscalYear}0101`,
    `${fiscalYear}1231`,
    `"RechnungLokal ${chart} Import"`,
    '',
    '1',
    '0',
    '0',
    '"EUR"',
  ].join(';');

  // Row 2: Standard DATEV column headers (core import fields)
  const columns = [
    'Umsatz (ohne Soll/Haben-Kz)',
    'Soll/Haben-Kennzeichen',
    'WKZ Umsatz',
    'Kurs',
    'Basis-Umsatz',
    'WKZ Basis-Umsatz',
    'Konto',
    'Gegenkonto (ohne BU-Schlüssel)',
    'BU-Schlüssel',
    'Belegdatum',
    'Belegfeld 1',
    'Belegfeld 2',
    'Skonto',
    'Buchungstext',
    'EU-Land u. UStID',
    'Leistungsdatum',
  ].join(';');

  const dataRows: string[] = [];

  for (const r of results) {
    if (r.conformanceStatus === 'NOT_EVALUATED') continue;
    const gross = r.totals?.grossTotal;
    if (gross === null || gross === undefined) continue;

    const isCreditNote = r.documentKind === 'CreditNote' || r.typeCode === '381' || gross < 0;
    const absGross = Math.abs(gross);

    // Incoming invoice: Expense (Soll) / Kreditor (Haben) -> S; CreditNote reverses to H
    // Outgoing invoice: Debitor (Soll) / Erlös (Haben) -> H; CreditNote reverses to S
    const shKz =
      direction === 'incoming'
        ? isCreditNote
          ? 'H'
          : 'S'
        : isCreditNote
          ? 'S'
          : 'H';

    const primaryTax = r.taxBreakdown && r.taxBreakdown.length > 0 ? r.taxBreakdown[0] : null;
    const { konto, buSchluessel } = resolveDatevMapping(
      primaryTax?.rate ?? null,
      primaryTax?.categoryCode ?? '',
      chart,
      direction
    );

    const partnerName = direction === 'incoming' ? r.seller?.name || '' : r.buyer?.name || '';
    const partnerVat = direction === 'incoming' ? r.seller?.vatId || '' : r.buyer?.vatId || '';
    const buchungstext = `${partnerName} ${r.invoiceNumber || ''}`.trim().slice(0, 60);

    const row = [
      formatEuDecimal(absGross, true),
      shKz,
      (r.currency || 'EUR').toUpperCase(),
      '',
      '',
      '',
      konto,
      counterparty,
      buSchluessel,
      isoToDatevDdmm(r.issueDate),
      (r.invoiceNumber || r.source).slice(0, 36),
      (r.buyerReference || '').slice(0, 12),
      '',
      buchungstext,
      partnerVat,
      isoToDatevDdmmyyyy(r.deliveryDate || r.issueDate),
    ].map((v) => csvCell(v, ';'));

    dataRows.push(row.join(';'));
  }

  return UTF8_BOM + [extfMeta, columns, ...dataRows].join('\r\n') + '\r\n';
}

/**
 * European Excel-ready semicolon CSV (UTF-8 BOM, comma decimal for DE/FR, dot decimal for EN).
 */
export function buildEuropeanSummaryCsv(results: EInvoiceResult[], locale: Locale = 'de'): string {
  const useComma = locale !== 'en';
  const sep = locale === 'en' ? ',' : ';';

  const headers: Record<Locale, string[]> = {
    de: [
      'Dateiname',
      'Prüfstatus',
      'Standard',
      'Profil',
      'Rechnungsnummer (BT-1)',
      'Rechnungsdatum (BT-2)',
      'Fälligkeitsdatum (BT-9)',
      'Käuferreferenz / Leitweg-ID (BT-10)',
      'Lieferant (BT-27)',
      'Lieferant USt-IdNr. (BT-31)',
      'Lieferant Land',
      'Käufer (BT-44)',
      'Währung',
      'Netto (BT-109)',
      'MwSt. (BT-110)',
      'Brutto (BT-112)',
      'Zahlbetrag (BT-115)',
      'IBAN (BT-84)',
      'Fehlerzahl',
      'Fehlerregeln',
    ],
    fr: [
      'Fichier',
      'Statut',
      'Standard',
      'Profil',
      'N° Facture (BT-1)',
      'Date émission (BT-2)',
      'Échéance (BT-9)',
      'Référence acheteur (BT-10)',
      'Fournisseur (BT-27)',
      'TVA Fournisseur (BT-31)',
      'Pays',
      'Client (BT-44)',
      'Devise',
      'Total HT (BT-109)',
      'Total TVA (BT-110)',
      'Total TTC (BT-112)',
      'Net à payer (BT-115)',
      'IBAN (BT-84)',
      'Erreurs',
      'Règles en erreur',
    ],
    en: [
      'File',
      'Status',
      'Standard',
      'Profile',
      'Invoice Number (BT-1)',
      'Issue Date (BT-2)',
      'Due Date (BT-9)',
      'Buyer Reference (BT-10)',
      'Seller (BT-27)',
      'Seller VAT ID (BT-31)',
      'Seller Country',
      'Buyer (BT-44)',
      'Currency',
      'Net Total (BT-109)',
      'VAT Total (BT-110)',
      'Gross Total (BT-112)',
      'Due Payable (BT-115)',
      'IBAN (BT-84)',
      'Error Count',
      'Failed Rules',
    ],
  };

  const rows = results.map((r) =>
    [
      r.source,
      r.conformanceStatus,
      r.format ?? '',
      r.profile ?? '',
      r.invoiceNumber ?? '',
      r.issueDate ?? '',
      r.payment?.dueDate ?? '',
      r.buyerReference ?? '',
      r.seller?.name ?? '',
      r.seller?.vatId || r.seller?.taxNumber || '',
      r.seller?.country ?? '',
      r.buyer?.name ?? '',
      r.currency ?? '',
      formatEuDecimal(r.totals?.taxBasisTotal, useComma),
      formatEuDecimal(r.totals?.taxTotal, useComma),
      formatEuDecimal(r.totals?.grossTotal, useComma),
      formatEuDecimal(r.totals?.duePayable, useComma),
      r.payment?.iban ?? '',
      r.errorCount ?? 0,
      (r.errors ?? []).map((e) => e.ruleId).join(' | '),
    ]
      .map((v) => csvCell(v, sep))
      .join(sep)
  );

  return UTF8_BOM + [headers[locale].join(sep), ...rows].join('\r\n') + '\r\n';
}

export function buildEuropeanLineItemsCsv(results: EInvoiceResult[], locale: Locale = 'de'): string {
  const useComma = locale !== 'en';
  const sep = locale === 'en' ? ',' : ';';
  const header =
    locale === 'de'
      ? ['Dateiname', 'Rechnungsnummer', 'Datum', 'Währung', 'Pos.', 'Beschreibung', 'Menge', 'Einheit', 'Einzelpreis', 'Positionsbetrag', 'Steuerkat.', 'Steuersatz %']
      : locale === 'fr'
        ? ['Fichier', 'N° Facture', 'Date', 'Devise', 'Ligne', 'Description', 'Quantité', 'Unité', 'Prix unitaire', 'Montant HT', 'Cat. TVA', 'Taux TVA %']
        : ['File', 'Invoice Number', 'Date', 'Currency', 'Line', 'Description', 'Quantity', 'Unit', 'Unit Price', 'Line Total', 'VAT Category', 'VAT Rate %'];

  const rows: string[] = [];
  for (const r of results) {
    for (const it of r.lineItems ?? []) {
      rows.push(
        [
          r.source,
          r.invoiceNumber ?? '',
          r.issueDate ?? '',
          r.currency ?? '',
          it.lineId,
          it.description,
          it.quantity !== null ? (useComma ? String(it.quantity).replace('.', ',') : String(it.quantity)) : '',
          it.unitCode,
          formatEuDecimal(it.unitPrice, useComma),
          formatEuDecimal(it.lineTotal, useComma),
          it.vatCategory,
          formatEuDecimal(it.vatRate, useComma),
        ]
          .map((v) => csvCell(v, sep))
          .join(sep)
      );
    }
  }

  return UTF8_BOM + [header.join(sep), ...rows].join('\r\n') + '\r\n';
}
