import { XMLParser } from 'fast-xml-parser';

export type ExtractionStatus =
  | 'EXTRACTED'
  | 'EXTRACTED_MULTIPLE_CANDIDATES'
  | 'DIRECT_XML'
  | 'NO_INVOICE_XML'
  | 'FAILED';

export type ConformanceStatus = 'PASS' | 'FAIL' | 'NOT_EVALUATED';

export interface ExtractionMeta {
  status: ExtractionStatus;
  inputType: 'pdf' | 'xml';
  streamsScanned: number;
  xmlStreamsFound: number;
  invoiceCandidatesFound: number;
  nonInvoiceXmlRoots: string[];
  encoding: string | null;
  selectedRootElement: string | null;
}

export interface ValidationIssue {
  ruleId: string;
  btRef?: string;
  field: string;
  message: string;
}

export interface PartyInfo {
  name: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  vatId: string;
  taxNumber?: string;
  electronicAddress?: string;
  email?: string;
}

export interface PaymentInfo {
  dueDate: string;
  paymentMeansCode: string;
  iban: string;
  bic: string;
  accountName: string;
  paymentTerms: string;
  remittanceInfo: string;
}

export interface InvoiceTotals {
  lineTotal: number | null;
  taxBasisTotal: number | null;
  taxTotal: number | null;
  grossTotal: number | null;
  prepaidAmount: number;
  duePayable: number | null;
}

export interface TaxBreakdownRow {
  typeCode: string;
  categoryCode: string;
  rate: number | null;
  basisAmount: number | null;
  taxAmount: number | null;
}

export interface InvoiceLineItem {
  lineId: string;
  description: string;
  quantity: number | null;
  unitCode: string;
  unitPrice: number | null;
  lineTotal: number | null;
  vatCategory: string;
  vatRate: number | null;
}

export interface EInvoiceResult {
  source: string;
  isValid: boolean;
  extractionStatus: ExtractionStatus;
  conformanceStatus: ConformanceStatus;
  extraction: ExtractionMeta;
  format?: string;
  profile?: string;
  syntax?: 'CII' | 'UBL';
  documentKind?: 'Invoice' | 'CreditNote';
  guidelineId?: string;
  invoiceNumber?: string;
  issueDate?: string;
  deliveryDate?: string;
  orderReference?: string;
  typeCode?: string;
  currency?: string;
  buyerReference?: string;
  notes?: string[];
  sellerName?: string;
  buyerName?: string;
  grossTotal?: number | null;
  seller?: PartyInfo;
  buyer?: PartyInfo;
  payment?: PaymentInfo;
  totals?: InvoiceTotals;
  taxBreakdown?: TaxBreakdownRow[];
  lineItems?: InvoiceLineItem[];
  rawXml?: string;
  errorCount?: number;
  warningCount?: number;
  errors?: ValidationIssue[];
  warnings?: ValidationIssue[];
  validatedAt: string;
  error: string | null;
}

export interface PdfExtractionResult extends ExtractionMeta {
  xml: string | null;
  warnings: ValidationIssue[];
}

export interface ValidateOptions {
  strictXRechnung?: boolean;
  includeLineItems?: boolean;
  source?: string;
  extraction?: PdfExtractionResult | ExtractionMeta | null;
}

const VALID_TYPE_CODES = new Set([
  '325', '326', '380', '381', '383', '384', '386', '389', '393', '394', '395', '457', '575', '623', '751',
]);

const VALID_CURRENCIES = new Set([
  'EUR', 'USD', 'GBP', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'HRK',
  'CAD', 'AUD', 'JPY', 'CNY', 'SGD', 'HKD', 'NZD', 'MXN', 'BRL', 'INR', 'TRY', 'ZAR', 'ILS',
]);

const INVOICE_ROOT_NAMES = new Set(['CrossIndustryInvoice', 'Invoice', 'CreditNote']);

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
const utf8Encoder = new TextEncoder();

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function textVal(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') {
    const rec = v as Record<string, unknown>;
    if (rec['#text'] !== undefined) return String(rec['#text']).trim();
    return '';
  }
  return String(v).trim();
}

function numVal(v: unknown): number | null {
  const t = textVal(v);
  if (!t) return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function approxEq(a: number | null, b: number | null, tol = 0.001): boolean {
  if (a === null || b === null) return false;
  return Math.abs(a - b) <= tol;
}

function formatDateNormalized(raw: unknown): string {
  const s = textVal(raw);
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  return s;
}

function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function bytesToLatin1(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return parts.join('');
}

interface LeadingRootInfo {
  fullTag: string;
  localName: string;
  startOffset: number;
}

export function extractLeadingXmlRoot(text: string): LeadingRootInfo | null {
  if (!text || typeof text !== 'string') return null;
  let i = 0;
  const len = text.length;

  if (text.charCodeAt(0) === 0xfeff) i = 1;

  const skipWs = () => {
    while (i < len && /\s/.test(text[i])) i += 1;
  };

  skipWs();
  if (i >= len || text[i] !== '<') return null;

  while (i < len) {
    skipWs();
    if (i >= len || text[i] !== '<') return null;

    if (text.startsWith('<?', i)) {
      const endPi = text.indexOf('?>', i + 2);
      if (endPi === -1) return null;
      i = endPi + 2;
      continue;
    }

    if (text.startsWith('<!--', i)) {
      const endComment = text.indexOf('-->', i + 4);
      if (endComment === -1) return null;
      i = endComment + 3;
      continue;
    }

    if (text.startsWith('<!DOCTYPE', i) && (i + 9 >= len || /[\s\[>]/.test(text[i + 9]))) {
      let pos = i + 9;
      let inSubset = false;
      let inQuote: string | null = null;
      while (pos < len) {
        const ch = text[pos];
        if (inQuote) {
          if (ch === inQuote) inQuote = null;
        } else if (ch === '"' || ch === "'") {
          inQuote = ch;
        } else if (ch === '[') {
          inSubset = true;
        } else if (ch === ']') {
          inSubset = false;
        } else if (ch === '>' && !inSubset) {
          pos += 1;
          break;
        }
        pos += 1;
      }
      if (pos >= len && text[pos - 1] !== '>') return null;
      i = pos;
      continue;
    }

    const rest = text.slice(i);
    const match = rest.match(/^<(([a-zA-Z_][\w.-]*:)?([a-zA-Z_][\w.-]*))(?=[\s/>])/);
    if (!match) return null;
    return {
      fullTag: match[1],
      localName: match[3],
      startOffset: i,
    };
  }

  return null;
}

function trimXmlByRoot(text: string, rootInfo: LeadingRootInfo): string | null {
  if (!text || !rootInfo) return null;
  const declIdx = text.indexOf('<?xml');
  const start = declIdx >= 0 && declIdx < rootInfo.startOffset ? declIdx : rootInfo.startOffset;
  let slice = text.slice(start);
  const closeRe = new RegExp(`</${escapeRegExp(rootInfo.fullTag)}\\s*>`, 'g');
  let lastMatch: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = closeRe.exec(slice)) !== null) {
    lastMatch = m;
  }
  if (lastMatch) {
    slice = slice.slice(0, lastMatch.index + lastMatch[0].length);
  }
  return slice.trim();
}

function isParseableInvoiceXml(xmlString: string): boolean {
  try {
    const parsed = xmlParser.parse(xmlString) as Record<string, unknown>;
    return Boolean(parsed && (parsed.CrossIndustryInvoice || parsed.Invoice || parsed.CreditNote));
  } catch {
    return false;
  }
}

async function inflateBytes(chunk: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();

    const writePromise = writer
      .write(chunk as unknown as BufferSource)
      .then(() => writer.close())
      .catch(() => {
        try {
          writer.abort().catch(() => {});
        } catch {
          // ignore
        }
      });

    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          total += value.byteLength;
          if (total > 25 * 1024 * 1024) {
            await reader.cancel().catch(() => {});
            await writePromise;
            return null;
          }
        }
      }
    } catch {
      await writePromise;
      return null;
    }

    await writePromise;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return utf8Decoder.decode(merged);
  } catch {
    return null;
  }
}

export async function extractInvoiceXmlFromPdfBytes(bytes: Uint8Array): Promise<PdfExtractionResult> {
  const emptyResult: PdfExtractionResult = {
    xml: null,
    status: 'NO_INVOICE_XML',
    inputType: 'pdf',
    streamsScanned: 0,
    xmlStreamsFound: 0,
    invoiceCandidatesFound: 0,
    nonInvoiceXmlRoots: [],
    encoding: null,
    selectedRootElement: null,
    warnings: [],
  };
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) return emptyResult;

  const raw = bytesToLatin1(bytes);
  let streamsScanned = 0;
  let xmlStreamsFound = 0;
  const nonInvoiceXmlRoots: string[] = [];
  const candidates: Array<{
    streamIndex: number;
    encoding: string;
    rootElement: string;
    hasGuideline: boolean;
    xml: string;
  }> = [];

  let searchIdx = 0;
  while (searchIdx < raw.length) {
    const sIdx = raw.indexOf('stream', searchIdx);
    if (sIdx === -1) break;
    const prevChar = sIdx > 0 ? raw[sIdx - 1] : '\n';
    if (prevChar !== '\n' && prevChar !== '\r' && prevChar !== '>' && prevChar !== ' ') {
      searchIdx = sIdx + 6;
      continue;
    }
    let dataStart = sIdx + 6;
    if (raw[dataStart] === '\r' && raw[dataStart + 1] === '\n') dataStart += 2;
    else if (raw[dataStart] === '\n' || raw[dataStart] === '\r') dataStart += 1;

    const eIdx = raw.indexOf('endstream', dataStart);
    if (eIdx === -1) break;

    let dataEnd = eIdx;
    while (dataEnd > dataStart && (raw[dataEnd - 1] === '\n' || raw[dataEnd - 1] === '\r')) {
      dataEnd -= 1;
    }

    const streamIndex = streamsScanned;
    streamsScanned += 1;
    const chunk = bytes.subarray(dataStart, dataEnd);

    let decoded: string | null = null;
    let encoding: string | null = null;
    let rootInfo: LeadingRootInfo | null = null;

    const chunkText = utf8Decoder.decode(chunk);
    const rawRoot = extractLeadingXmlRoot(chunkText);
    if (rawRoot) {
      decoded = chunkText;
      encoding = 'raw';
      rootInfo = rawRoot;
    } else if (chunk.byteLength > 4) {
      const inflated = await inflateBytes(chunk, 'deflate');
      if (inflated !== null) {
        const inflatedRoot = extractLeadingXmlRoot(inflated);
        if (inflatedRoot) {
          decoded = inflated;
          encoding = 'FlateDecode';
          rootInfo = inflatedRoot;
        }
      } else {
        const inflatedRaw = await inflateBytes(chunk, 'deflate-raw');
        if (inflatedRaw !== null) {
          const inflatedRawRoot = extractLeadingXmlRoot(inflatedRaw);
          if (inflatedRawRoot) {
            decoded = inflatedRaw;
            encoding = 'FlateDecode-raw';
            rootInfo = inflatedRawRoot;
          }
        }
      }
    }

    if (rootInfo && decoded) {
      xmlStreamsFound += 1;
      if (INVOICE_ROOT_NAMES.has(rootInfo.localName)) {
        const trimmed = trimXmlByRoot(decoded, rootInfo);
        if (trimmed && isParseableInvoiceXml(trimmed)) {
          candidates.push({
            streamIndex,
            encoding: encoding || 'unknown',
            rootElement: rootInfo.localName,
            hasGuideline: /GuidelineSpecifiedDocumentContextParameter|CustomizationID/.test(trimmed),
            xml: trimmed,
          });
        } else {
          nonInvoiceXmlRoots.push(rootInfo.localName);
        }
      } else {
        nonInvoiceXmlRoots.push(rootInfo.localName);
      }
    }

    searchIdx = eIdx + 9;
  }

  if (candidates.length === 1) {
    const selected = candidates[0];
    return {
      xml: selected.xml,
      status: 'EXTRACTED',
      inputType: 'pdf',
      streamsScanned,
      xmlStreamsFound,
      invoiceCandidatesFound: 1,
      nonInvoiceXmlRoots,
      encoding: selected.encoding,
      selectedRootElement: selected.rootElement,
      warnings: [],
    };
  }

  if (candidates.length > 1) {
    const selected = candidates.find((c) => c.hasGuideline) || candidates[0];
    return {
      xml: selected.xml,
      status: 'EXTRACTED_MULTIPLE_CANDIDATES',
      inputType: 'pdf',
      streamsScanned,
      xmlStreamsFound,
      invoiceCandidatesFound: candidates.length,
      nonInvoiceXmlRoots,
      encoding: selected.encoding,
      selectedRootElement: selected.rootElement,
      warnings: [
        {
          ruleId: 'EXT-MULTI-INVOICE',
          field: 'extraction',
          message: `Found ${candidates.length} embedded invoice XML streams in PDF; selected stream #${selected.streamIndex} (${selected.rootElement}).`,
        },
      ],
    };
  }

  const utf8 = utf8Decoder.decode(bytes);
  let xmlSearchIdx = 0;
  while (xmlSearchIdx < utf8.length) {
    const idx = utf8.indexOf('<?xml', xmlSearchIdx);
    if (idx === -1) break;
    const slice = utf8.slice(idx);
    const rootInfo = extractLeadingXmlRoot(slice);
    if (rootInfo && INVOICE_ROOT_NAMES.has(rootInfo.localName)) {
      const trimmed = trimXmlByRoot(slice, rootInfo);
      if (trimmed && isParseableInvoiceXml(trimmed)) {
        return {
          xml: trimmed,
          status: 'EXTRACTED',
          inputType: 'pdf',
          streamsScanned,
          xmlStreamsFound,
          invoiceCandidatesFound: 1,
          nonInvoiceXmlRoots,
          encoding: 'raw-fallback',
          selectedRootElement: rootInfo.localName,
          warnings: [],
        };
      }
    }
    xmlSearchIdx = idx + 5;
  }

  return emptyResult;
}

function classifyProfile(guidelineId: string, syntax: 'CII' | 'UBL') {
  const id = guidelineId || '';
  const lower = id.toLowerCase();
  let format = syntax === 'CII' ? 'ZUGFeRD / Factur-X' : 'UBL 2.1 E-Invoice';
  let profile = id || 'Unknown';

  if (lower.includes('xrechnung')) {
    format = 'XRechnung';
    const ver = id.match(/xrechnung[_-]?([\d.]+)/i);
    profile = ver ? `XRechnung ${ver[1]}` : 'XRechnung';
  } else if (lower.includes('peppol')) {
    format = 'Peppol BIS 3.0';
    profile = 'Peppol BIS Billing 3.0';
  } else if (lower.includes('factur-x') || lower.includes('zugferd')) {
    format = 'ZUGFeRD / Factur-X';
    if (lower.includes('extended')) profile = 'EXTENDED';
    else if (lower.includes('basicwl')) profile = 'BASIC WL';
    else if (lower.includes('basic')) profile = 'BASIC';
    else if (lower.includes('minimum')) profile = 'MINIMUM';
    else profile = 'EN 16931 (Comfort)';
  } else if (lower.includes('en16931')) {
    profile = 'EN 16931 (Comfort)';
  }
  return {
    format,
    profile,
    isXRechnung: lower.includes('xrechnung'),
    isPeppol: lower.includes('peppol'),
  };
}

interface NormalizedInvoiceData {
  syntax: 'CII' | 'UBL';
  documentKind: 'Invoice' | 'CreditNote';
  guidelineId: string;
  invoiceNumber: string;
  issueDate: string;
  deliveryDate: string;
  orderReference: string;
  typeCode: string;
  currency: string;
  buyerReference: string;
  notes: string[];
  seller: PartyInfo;
  buyer: PartyInfo;
  payment: PaymentInfo;
  totals: InvoiceTotals;
  taxBreakdown: TaxBreakdownRow[];
  lineItems: InvoiceLineItem[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function extractCii(root: any): NormalizedInvoiceData {
  const ctx = root.ExchangedDocumentContext || {};
  const guidelineId = textVal(ctx.GuidelineSpecifiedDocumentContextParameter?.ID);
  const doc = root.ExchangedDocument || {};
  const tx = root.SupplyChainTradeTransaction || {};
  const agr = tx.ApplicableHeaderTradeAgreement || {};
  const del = tx.ApplicableHeaderTradeDelivery || {};
  const set = tx.ApplicableHeaderTradeSettlement || {};
  const sum = set.SpecifiedTradeSettlementHeaderMonetarySummation || {};

  const sellerNode = agr.SellerTradeParty || {};
  const buyerNode = agr.BuyerTradeParty || {};

  const extractCiiParty = (node: any): PartyInfo => {
    const regs = asArray<any>(node.SpecifiedTaxRegistration);
    let vatId = '';
    let taxNumber = '';
    for (const reg of regs) {
      const idObj = reg?.ID;
      const scheme = idObj?.['@_schemeID'] || '';
      if (scheme === 'VA') vatId = textVal(idObj);
      else if (scheme === 'FC') taxNumber = textVal(idObj);
      else if (!vatId && /^[A-Z]{2}[A-Z0-9]{2,15}$/.test(textVal(idObj))) vatId = textVal(idObj);
    }
    const addr = node.PostalTradeAddress || {};
    const contact = asArray<any>(node.DefinedTradeContact)[0] || {};
    return {
      name: textVal(node.Name),
      street: [textVal(addr.LineOne), textVal(addr.LineTwo)].filter(Boolean).join(', '),
      postalCode: textVal(addr.PostcodeCode),
      city: textVal(addr.CityName),
      country: textVal(addr.CountryID),
      vatId,
      taxNumber,
      electronicAddress: textVal(node.URIUniversalCommunication?.URIID),
      email: textVal(contact.EmailURIUniversalCommunication?.URIID),
    };
  };

  const payMeans = asArray<any>(set.SpecifiedTradeSettlementPaymentMeans)[0] || {};
  const payTerms = asArray<any>(set.SpecifiedTradePaymentTerms)[0] || {};

  const payment: PaymentInfo = {
    dueDate: formatDateNormalized(payTerms.DueDateDateTime?.DateTimeString),
    paymentMeansCode: textVal(payMeans.TypeCode),
    iban: textVal(payMeans.PayeePartyCreditorFinancialAccount?.IBANID),
    bic: textVal(payMeans.PayeeSpecifiedCreditorFinancialInstitution?.BICID),
    accountName: textVal(payMeans.PayeePartyCreditorFinancialAccount?.AccountName),
    paymentTerms: textVal(payTerms.Description),
    remittanceInfo: textVal(set.PaymentReference),
  };

  const notes = asArray<any>(doc.IncludedNote)
    .map((n) => textVal(n.Content))
    .filter(Boolean);

  const lineItems: InvoiceLineItem[] = asArray<any>(tx.IncludedSupplyChainTradeLineItem).map((li, idx) => {
    const tax = asArray<any>(li.SpecifiedLineTradeSettlement?.ApplicableTradeTax)[0] || {};
    const qtyObj = li.SpecifiedLineTradeDelivery?.BilledQuantity;
    return {
      lineId: textVal(li.AssociatedDocumentLineDocument?.LineID) || String(idx + 1),
      description: textVal(li.SpecifiedTradeProduct?.Name),
      quantity: numVal(qtyObj),
      unitCode: typeof qtyObj === 'object' && qtyObj !== null ? String(qtyObj['@_unitCode'] || '') : '',
      unitPrice: numVal(li.SpecifiedLineTradeAgreement?.NetPriceProductTradePrice?.ChargeAmount),
      lineTotal: numVal(li.SpecifiedLineTradeSettlement?.SpecifiedTradeSettlementLineMonetarySummation?.LineTotalAmount),
      vatCategory: textVal(tax.CategoryCode),
      vatRate: numVal(tax.RateApplicablePercent),
    };
  });

  const taxBreakdown: TaxBreakdownRow[] = asArray<any>(set.ApplicableTradeTax).map((t) => ({
    typeCode: textVal(t.TypeCode) || 'VAT',
    categoryCode: textVal(t.CategoryCode),
    rate: numVal(t.RateApplicablePercent),
    basisAmount: numVal(t.BasisAmount),
    taxAmount: numVal(t.CalculatedAmount),
  }));

  const typeCode = textVal(doc.TypeCode);

  return {
    syntax: 'CII',
    documentKind: typeCode === '381' ? 'CreditNote' : 'Invoice',
    guidelineId,
    invoiceNumber: textVal(doc.ID),
    issueDate: formatDateNormalized(doc.IssueDateTime?.DateTimeString),
    deliveryDate: formatDateNormalized(del.ActualDeliverySupplyChainEvent?.OccurrenceDateTime?.DateTimeString),
    orderReference: textVal(agr.BuyerOrderReferencedDocument?.IssuerAssignedID),
    typeCode,
    currency: textVal(set.InvoiceCurrencyCode),
    buyerReference: textVal(agr.BuyerReference),
    notes,
    seller: extractCiiParty(sellerNode),
    buyer: extractCiiParty(buyerNode),
    payment,
    totals: {
      lineTotal: numVal(sum.LineTotalAmount),
      taxBasisTotal: numVal(sum.TaxBasisTotalAmount),
      taxTotal: numVal(asArray<any>(sum.TaxTotalAmount)[0]),
      grossTotal: numVal(sum.GrandTotalAmount),
      prepaidAmount: numVal(sum.TotalPrepaidAmount) ?? 0,
      duePayable: numVal(sum.DuePayableAmount),
    },
    taxBreakdown,
    lineItems,
  };
}

function extractUbl(root: any, rootName: 'Invoice' | 'CreditNote'): NormalizedInvoiceData {
  const guidelineId = textVal(root.CustomizationID);
  const sellerParty = root.AccountingSupplierParty?.Party || {};
  const buyerParty = root.AccountingCustomerParty?.Party || {};

  const extractUblParty = (party: any): PartyInfo => {
    const schemes = asArray<any>(party.PartyTaxScheme);
    let vatId = '';
    let taxNumber = '';
    for (const ts of schemes) {
      const schemeId = textVal(ts.TaxScheme?.ID).toUpperCase();
      const cid = textVal(ts.CompanyID);
      if (schemeId === 'VAT') vatId = cid;
      else if (cid) taxNumber = cid;
    }
    const addr = party.PostalAddress || {};
    return {
      name: textVal(party.PartyLegalEntity?.RegistrationName) || textVal(party.PartyName?.Name),
      street: [textVal(addr.StreetName), textVal(addr.AdditionalStreetName)].filter(Boolean).join(', '),
      postalCode: textVal(addr.PostalZone),
      city: textVal(addr.CityName),
      country: textVal(addr.Country?.IdentificationCode),
      vatId,
      taxNumber,
      electronicAddress: textVal(party.EndpointID),
      email: textVal(party.Contact?.ElectronicMail),
    };
  };

  const payMeans = asArray<any>(root.PaymentMeans)[0] || {};
  const payTerms = asArray<any>(root.PaymentTerms)[0] || {};
  const account = payMeans.PayeeFinancialAccount || {};

  const payment: PaymentInfo = {
    dueDate: formatDateNormalized(root.DueDate || payMeans.PaymentDueDate),
    paymentMeansCode: textVal(payMeans.PaymentMeansCode),
    iban: textVal(account.ID),
    bic: textVal(account.FinancialInstitutionBranch?.ID),
    accountName: textVal(account.Name),
    paymentTerms: textVal(payTerms.Note),
    remittanceInfo: textVal(payMeans.PaymentID),
  };

  const notes = asArray<any>(root.Note).map((n) => textVal(n)).filter(Boolean);
  const monetary = root.LegalMonetaryTotal || {};
  const rawTaxTotal = asArray<any>(root.TaxTotal)[0] || {};
  const rawLines = asArray<any>(root[rootName === 'CreditNote' ? 'CreditNoteLine' : 'InvoiceLine']);

  const lineItems: InvoiceLineItem[] = rawLines.map((li, idx) => {
    const qtyObj = li[rootName === 'CreditNote' ? 'CreditedQuantity' : 'InvoicedQuantity'];
    const taxCat = asArray<any>(li.Item?.ClassifiedTaxCategory)[0] || {};
    return {
      lineId: textVal(li.ID) || String(idx + 1),
      description: textVal(li.Item?.Name) || textVal(li.Item?.Description),
      quantity: numVal(qtyObj),
      unitCode: typeof qtyObj === 'object' && qtyObj !== null ? String(qtyObj['@_unitCode'] || '') : '',
      unitPrice: numVal(li.Price?.PriceAmount),
      lineTotal: numVal(li.LineExtensionAmount),
      vatCategory: textVal(taxCat.ID),
      vatRate: numVal(taxCat.Percent),
    };
  });

  const taxBreakdown: TaxBreakdownRow[] = asArray<any>(rawTaxTotal.TaxSubtotal).map((st) => ({
    typeCode: textVal(st.TaxCategory?.TaxScheme?.ID) || 'VAT',
    categoryCode: textVal(st.TaxCategory?.ID),
    rate: numVal(st.TaxCategory?.Percent),
    basisAmount: numVal(st.TaxableAmount),
    taxAmount: numVal(st.TaxAmount),
  }));

  const typeCode = textVal(root.InvoiceTypeCode || root.CreditNoteTypeCode) || (rootName === 'CreditNote' ? '381' : '');

  return {
    syntax: 'UBL',
    documentKind: rootName === 'CreditNote' || typeCode === '381' ? 'CreditNote' : 'Invoice',
    guidelineId,
    invoiceNumber: textVal(root.ID),
    issueDate: formatDateNormalized(root.IssueDate),
    deliveryDate: formatDateNormalized(asArray<any>(root.Delivery)[0]?.ActualDeliveryDate),
    orderReference: textVal(root.OrderReference?.ID),
    typeCode,
    currency: textVal(root.DocumentCurrencyCode),
    buyerReference: textVal(root.BuyerReference),
    notes,
    seller: extractUblParty(sellerParty),
    buyer: extractUblParty(buyerParty),
    payment,
    totals: {
      lineTotal: numVal(monetary.LineExtensionAmount),
      taxBasisTotal: numVal(monetary.TaxExclusiveAmount),
      taxTotal: numVal(rawTaxTotal.TaxAmount),
      grossTotal: numVal(monetary.TaxInclusiveAmount),
      prepaidAmount: numVal(monetary.PrepaidAmount) ?? 0,
      duePayable: numVal(monetary.PayableAmount),
    },
    taxBreakdown,
    lineItems,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function buildExtractionMeta(
  extraction: PdfExtractionResult | ExtractionMeta | null | undefined,
  defaultStatus: ExtractionStatus = 'DIRECT_XML',
  defaultInputType: 'pdf' | 'xml' = 'xml'
): ExtractionMeta {
  if (!extraction) {
    return {
      status: defaultStatus,
      inputType: defaultInputType,
      streamsScanned: 0,
      xmlStreamsFound: 0,
      invoiceCandidatesFound: 0,
      nonInvoiceXmlRoots: [],
      encoding: null,
      selectedRootElement: null,
    };
  }
  return {
    status: extraction.status || defaultStatus,
    inputType: extraction.inputType || defaultInputType,
    streamsScanned: extraction.streamsScanned ?? 0,
    xmlStreamsFound: extraction.xmlStreamsFound ?? 0,
    invoiceCandidatesFound: extraction.invoiceCandidatesFound ?? 0,
    nonInvoiceXmlRoots: Array.isArray(extraction.nonInvoiceXmlRoots) ? extraction.nonInvoiceXmlRoots : [],
    encoding: extraction.encoding ?? null,
    selectedRootElement: extraction.selectedRootElement ?? null,
  };
}

export function validateInvoiceXml(xmlString: string, options: ValidateOptions = {}): EInvoiceResult {
  const { strictXRechnung = false, includeLineItems = true, source = 'inline.xml', extraction = null } = options;
  const failedMeta = buildExtractionMeta(extraction, 'FAILED', 'xml');

  if (!xmlString || typeof xmlString !== 'string' || !xmlString.trim()) {
    return {
      source,
      isValid: false,
      extractionStatus: failedMeta.status,
      conformanceStatus: 'NOT_EVALUATED',
      extraction: failedMeta,
      error: 'Empty XML input',
      validatedAt: new Date().toISOString(),
    };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = xmlParser.parse(xmlString) as Record<string, unknown>;
  } catch (err) {
    return {
      source,
      isValid: false,
      extractionStatus: failedMeta.status,
      conformanceStatus: 'NOT_EVALUATED',
      extraction: failedMeta,
      error: `Malformed XML: ${err instanceof Error ? err.message : String(err)}`,
      validatedAt: new Date().toISOString(),
    };
  }

  let data: NormalizedInvoiceData;
  if (parsed.CrossIndustryInvoice) {
    data = extractCii(parsed.CrossIndustryInvoice);
  } else if (parsed.Invoice) {
    data = extractUbl(parsed.Invoice, 'Invoice');
  } else if (parsed.CreditNote) {
    data = extractUbl(parsed.CreditNote, 'CreditNote');
  } else {
    return {
      source,
      isValid: false,
      extractionStatus: failedMeta.status,
      conformanceStatus: 'NOT_EVALUATED',
      extraction: failedMeta,
      error: 'Unsupported XML root element (expected CrossIndustryInvoice, Invoice, or CreditNote)',
      validatedAt: new Date().toISOString(),
    };
  }

  const extractionMeta = buildExtractionMeta(extraction, 'DIRECT_XML', 'xml');
  const { format, profile, isXRechnung, isPeppol } = classifyProfile(data.guidelineId, data.syntax);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (extraction && 'warnings' in extraction && Array.isArray(extraction.warnings)) {
    warnings.push(...extraction.warnings);
  }

  const addErr = (ruleId: string, btRef: string, field: string, message: string) =>
    errors.push({ ruleId, btRef, field, message });
  const addWarn = (ruleId: string, btRef: string, field: string, message: string) =>
    warnings.push({ ruleId, btRef, field, message });

  if (!data.invoiceNumber) addErr('BR-02', 'BT-1', 'invoiceNumber', 'Missing invoice number (BT-1).');
  if (!data.issueDate) addErr('BR-03', 'BT-2', 'issueDate', 'Missing invoice issue date (BT-2).');
  else if (!isValidIsoDate(data.issueDate)) addErr('BR-03-FMT', 'BT-2', 'issueDate', `Invalid ISO date format: "${data.issueDate}".`);
  if (!data.typeCode) addErr('BR-04', 'BT-3', 'typeCode', 'Missing invoice type code (BT-3).');
  else if (!VALID_TYPE_CODES.has(data.typeCode)) {
    addWarn('BR-04-CODE', 'BT-3', 'typeCode', `Uncommon UNTDID 1001 type code "${data.typeCode}".`);
  }
  if (!data.currency) addErr('BR-05', 'BT-5', 'currency', 'Missing currency code (BT-5).');
  else if (!VALID_CURRENCIES.has(data.currency.toUpperCase())) {
    addErr('BR-05-ISO', 'BT-5', 'currency', `Invalid ISO-4217 currency code: "${data.currency}".`);
  }
  if (!data.guidelineId) addWarn('BR-01', 'BT-24', 'guidelineId', 'Missing specification identifier (BT-24).');

  if (!data.seller.name) addErr('BR-06', 'BT-27', 'seller.name', 'Missing Seller name (BT-27).');
  if (!data.seller.country || !/^[A-Z]{2}$/i.test(data.seller.country)) {
    addErr('BR-09', 'BT-40', 'seller.country', 'Missing/invalid Seller 2-letter country code (BT-40).');
  }
  if (!data.seller.vatId && !data.seller.taxNumber) {
    addErr('BR-CO-09', 'BT-31', 'seller.vatId', 'Missing Seller VAT ID (BT-31) or tax number (BT-32).');
  }
  if (!data.buyer.name) addErr('BR-07', 'BT-44', 'buyer.name', 'Missing Buyer name (BT-44).');
  if (!data.buyer.country || !/^[A-Z]{2}$/i.test(data.buyer.country)) {
    addErr('BR-11', 'BT-55', 'buyer.country', 'Missing/invalid Buyer 2-letter country code (BT-55).');
  }

  if (!data.buyerReference) {
    if (strictXRechnung || isXRechnung) {
      addErr('BR-DE-15', 'BT-10', 'buyerReference', 'Missing Buyer Reference / Leitweg-ID (BT-10), mandatory for German XRechnung.');
    } else {
      addWarn('BR-DE-15', 'BT-10', 'buyerReference', 'Buyer Reference (BT-10) is empty (mandatory for German XRechnung B2G / strict B2B).');
    }
  }

  if (isPeppol) {
    if (!data.seller.electronicAddress) {
      addWarn('PEPPOL-EN16931-R020', 'BT-34', 'seller.electronicAddress', 'Peppol Seller electronic address (EndpointID / BT-34) is recommended/mandatory in Peppol BIS 3.0.');
    }
    if (!data.buyer.electronicAddress) {
      addWarn('PEPPOL-EN16931-R010', 'BT-49', 'buyer.electronicAddress', 'Peppol Buyer electronic address (EndpointID / BT-49) is recommended/mandatory in Peppol BIS 3.0.');
    }
  }

  const t = data.totals;
  if (t.taxBasisTotal === null) addErr('BR-13', 'BT-109', 'totals.taxBasisTotal', 'Missing net total without VAT (BT-109).');
  if (t.grossTotal === null) addErr('BR-14', 'BT-112', 'totals.grossTotal', 'Missing gross total with VAT (BT-112).');
  if (t.duePayable === null) addErr('BR-15', 'BT-115', 'totals.duePayable', 'Missing amount due for payment (BT-115).');
  if (t.taxBasisTotal !== null && t.taxTotal !== null && t.grossTotal !== null) {
    const expectedGross = round2(t.taxBasisTotal + t.taxTotal);
    if (!approxEq(expectedGross, t.grossTotal)) {
      addErr('BR-CO-15', 'BT-112', 'totals.grossTotal', `Net (${t.taxBasisTotal}) + VAT (${t.taxTotal}) = ${expectedGross}, expected Gross ${t.grossTotal}.`);
    }
  }
  if (t.grossTotal !== null && t.duePayable !== null) {
    const expectedDue = round2(t.grossTotal - (t.prepaidAmount || 0));
    if (!approxEq(expectedDue, t.duePayable)) {
      addErr('BR-CO-16', 'BT-115', 'totals.duePayable', `Gross (${t.grossTotal}) - Prepaid (${t.prepaidAmount}) = ${expectedDue}, expected Due ${t.duePayable}.`);
    }
  }

  if (data.taxBreakdown.length > 0) {
    const hasAnyTaxAmount = data.taxBreakdown.some((tb) => tb.taxAmount !== null);
    if (t.taxTotal !== null && hasAnyTaxAmount) {
      const breakdownTaxSum = round2(data.taxBreakdown.reduce((acc, tb) => acc + (tb.taxAmount || 0), 0));
      if (!approxEq(breakdownTaxSum, t.taxTotal)) {
        addErr('BR-CO-14', 'BT-110', 'totals.taxTotal', `Tax breakdown sum (${breakdownTaxSum}) does not match header taxTotal (${t.taxTotal}).`);
      }
    }
    data.taxBreakdown.forEach((tb, idx) => {
      if (tb.basisAmount !== null && tb.rate !== null && tb.taxAmount !== null) {
        const expectedTax = round2((tb.basisAmount * tb.rate) / 100);
        if (!approxEq(expectedTax, tb.taxAmount)) {
          addErr('BR-S-09', 'BT-117', `taxBreakdown[${idx}]`, `Tax math mismatch: ${tb.basisAmount} * ${tb.rate}% = ${expectedTax}, got ${tb.taxAmount}.`);
        }
      }
    });
  }

  if (data.lineItems.length > 0) {
    const lineSum = round2(data.lineItems.reduce((acc, it) => acc + (it.lineTotal || 0), 0));
    if (t.lineTotal !== null && !approxEq(lineSum, t.lineTotal)) {
      addErr('BR-CO-10', 'BT-106', 'totals.lineTotal', `Line item sum (${lineSum}) does not match header lineTotal (${t.lineTotal}).`);
    }
    for (const it of data.lineItems) {
      if (it.quantity !== null && it.unitPrice !== null && it.lineTotal !== null) {
        const expectedLine = round2(it.quantity * it.unitPrice);
        if (!approxEq(expectedLine, it.lineTotal, 0.02)) {
          addWarn('BR-LINE-SUM', 'BT-131', `lineItems[${it.lineId}]`, `Qty (${it.quantity}) * Price (${it.unitPrice}) = ${expectedLine} != LineTotal (${it.lineTotal}).`);
        }
      }
    }
  } else if (profile !== 'MINIMUM' && profile !== 'BASIC WL') {
    addWarn('BR-16', 'BG-25', 'lineItems', 'No line items present (expected for EN 16931 / XRechnung / Peppol).');
  }

  const conformanceStatus: ConformanceStatus = errors.length === 0 ? 'PASS' : 'FAIL';
  const result: EInvoiceResult = {
    source,
    isValid: conformanceStatus === 'PASS',
    extractionStatus: extractionMeta.status,
    conformanceStatus,
    extraction: extractionMeta,
    format,
    profile,
    syntax: data.syntax,
    documentKind: data.documentKind,
    guidelineId: data.guidelineId,
    invoiceNumber: data.invoiceNumber,
    issueDate: data.issueDate,
    deliveryDate: data.deliveryDate,
    orderReference: data.orderReference,
    typeCode: data.typeCode,
    currency: data.currency,
    buyerReference: data.buyerReference,
    notes: data.notes,
    sellerName: data.seller.name,
    buyerName: data.buyer.name,
    grossTotal: t.grossTotal,
    seller: data.seller,
    buyer: data.buyer,
    payment: data.payment,
    totals: t,
    taxBreakdown: data.taxBreakdown,
    rawXml: xmlString,
    errorCount: errors.length,
    warningCount: warnings.length,
    errors,
    warnings,
    validatedAt: new Date().toISOString(),
    error: null,
  };

  if (includeLineItems) {
    result.lineItems = data.lineItems;
  }

  return result;
}

export async function processInvoiceBytes(
  bytes: Uint8Array,
  fileName: string,
  options: Omit<ValidateOptions, 'source' | 'extraction'> = {}
): Promise<EInvoiceResult> {
  const source = fileName.trim() || 'invoice';
  const magic = bytes.byteLength >= 5 ? bytesToLatin1(bytes.subarray(0, 5)) : '';
  const looksPdf = magic === '%PDF-' || source.toLowerCase().endsWith('.pdf');

  if (looksPdf) {
    const ext = await extractInvoiceXmlFromPdfBytes(bytes);
    if (!ext.xml) {
      const extra =
        ext.nonInvoiceXmlRoots.length > 0
          ? ` (${ext.nonInvoiceXmlRoots.length} non-invoice XML stream: ${ext.nonInvoiceXmlRoots.join(', ')})`
          : '';
      return {
        source,
        isValid: false,
        extractionStatus: 'NO_INVOICE_XML',
        conformanceStatus: 'NOT_EVALUATED',
        extraction: buildExtractionMeta(ext, 'NO_INVOICE_XML', 'pdf'),
        error: `Keine eingebettete ZUGFeRD / Factur-X XML-Datei im PDF/A-3 gefunden${extra}.`,
        validatedAt: new Date().toISOString(),
      };
    }
    return validateInvoiceXml(ext.xml, { ...options, source, extraction: ext });
  }

  const xmlText = utf8Decoder.decode(bytes);
  return validateInvoiceXml(xmlText, { ...options, source });
}

export function encodeUtf8(str: string): Uint8Array {
  return utf8Encoder.encode(str);
}

// ---------------------------------------------------------------------------
// Realistic European 2027 Demo Invoices (DE ZUGFeRD, DE XRechnung, FR Factur-X,
// BE Peppol UBL 2.1, and Faulty Vorsteuer-Risiko XRechnung)
// ---------------------------------------------------------------------------

export const DEMO_GERMAN_ZUGFERD_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:en16931</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>RE-2027-0142</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20270104</udt:DateTimeString></ram:IssueDateTime>
    <ram:IncludedNote><ram:Content>Vielen Dank für Ihren Auftrag. Zahlbar innerhalb von 14 Tagen ohne Abzug.</ram:Content></ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>ERP Schnittstellenberatung &amp; DATEV Einrichtung</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>125.00</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="HUR">8</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>19.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>1000.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>2</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Jahreslizenz Lokaler Beleg-Validator (Team)</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>200.00</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="EA">1</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>19.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>200.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>BEST-2027-4410</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>Rhein-Main Systemhaus GmbH</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>60311</ram:PostcodeCode>
          <ram:LineOne>Berliner Straße 42</ram:LineOne>
          <ram:CityName>Frankfurt am Main</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE298451209</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Südwest Maschinenbau AG</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>70173</ram:PostcodeCode>
          <ram:LineOne>Königstraße 18</ram:LineOne>
          <ram:CityName>Stuttgart</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE147852369</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>
      <ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime><udt:DateTimeString format="102">20270103</udt:DateTimeString></ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>
    </ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:PaymentReference>RE-2027-0142</ram:PaymentReference>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID><ram:AccountName>Rhein-Main Systemhaus GmbH</ram:AccountName></ram:PayeePartyCreditorFinancialAccount>
        <ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>COBADEFFXXX</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>
      </ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>228.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>1200.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>19.00</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms>
        <ram:Description>14 Tage netto ohne Abzug</ram:Description>
        <ram:DueDateDateTime><udt:DateTimeString format="102">20270118</udt:DateTimeString></ram:DueDateDateTime>
      </ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>1200.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>1200.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">228.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>1428.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>1428.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

export const DEMO_GERMAN_XRECHNUNG_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>XR-2027-0089</cbc:ID>
  <cbc:IssueDate>2027-01-05</cbc:IssueDate>
  <cbc:DueDate>2027-01-19</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>Leistungszeitraum Januar 2027. Bitte Leitweg-ID im Verwendungszweck angeben.</cbc:Note>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>04011000-12345-67</cbc:BuyerReference>
  <cac:AccountingSupplierParty><cac:Party>
    <cbc:EndpointID schemeID="EM">abrechnung@nordic-it.de</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Alter Wall 12</cbc:StreetName><cbc:CityName>Hamburg</cbc:CityName><cbc:PostalZone>20457</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>DE319284756</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Nordic IT Consulting GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cbc:EndpointID schemeID="EM">rechnungen@stadtwerke-berlin.de</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Alexanderplatz 4</cbc:StreetName><cbc:CityName>Berlin</cbc:CityName><cbc:PostalZone>10178</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>DE136629780</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Stadtwerke Mitte GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cbc:PaymentID>XR-2027-0089</cbc:PaymentID>
    <cac:PayeeFinancialAccount><cbc:ID>DE02120300000000202051</cbc:ID><cbc:Name>Nordic IT Consulting GmbH</cbc:Name><cac:FinancialInstitutionBranch><cbc:ID>BYLADEM1001</cbc:ID></cac:FinancialInstitutionBranch></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:PaymentTerms><cbc:Note>Zahlbar binnen 14 Tagen rein netto.</cbc:Note></cac:PaymentTerms>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">380.00</cbc:TaxAmount>
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">2000.00</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">380.00</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">2000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">2000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">2380.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">2380.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="DAY">2</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">2000.00</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>XRechnung 3.0 Gateway Integration &amp; Sicherheitsaudit</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">1000.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</ubl:Invoice>`;

export const DEMO_FRENCH_FACTURX_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:en16931</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>FA-2027-0318</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20270106</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Audit Conformité Factur-X &amp; Export Comptable</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>800.00</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="EA">1</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>20.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>800.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>CMD-LYON-99</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>Atelier Numérique Lyon SAS</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>69002</ram:PostcodeCode><ram:LineOne>14 Rue de la République</ram:LineOne><ram:CityName>Lyon</ram:CityName><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR44556677889</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Cabinet Comptable Rhône SARL</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>69006</ram:PostcodeCode><ram:LineOne>88 Cours Vitton</ram:LineOne><ram:CityName>Lyon</ram:CityName><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR11223344556</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>FR7630006000011234567890189</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>160.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>800.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>20.00</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms><ram:Description>Paiement à 30 jours fin de mois</ram:Description><ram:DueDateDateTime><udt:DateTimeString format="102">20270205</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>800.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>800.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">160.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>960.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>960.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

export const DEMO_BELGIAN_PEPPOL_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>BE-2027-0054</cbc:ID>
  <cbc:IssueDate>2027-01-07</cbc:IssueDate>
  <cbc:DueDate>2027-02-06</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>PEPPOL-ANT-2027</cbc:BuyerReference>
  <cac:AccountingSupplierParty><cac:Party>
    <cbc:EndpointID schemeID="0208">0477472701</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Meir 45</cbc:StreetName><cbc:CityName>Antwerpen</cbc:CityName><cbc:PostalZone>2000</cbc:PostalZone><cac:Country><cbc:IdentificationCode>BE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>BE0477472701</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Schelde Logistiek BV</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cbc:EndpointID schemeID="0208">0899123456</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Louizalaan 120</cbc:StreetName><cbc:CityName>Brussel</cbc:CityName><cbc:PostalZone>1050</cbc:PostalZone><cac:Country><cbc:IdentificationCode>BE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>BE0899123456</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Brabant Retail NV</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cbc:PaymentID>+++027/0054/00181+++</cbc:PaymentID>
    <cac:PayeeFinancialAccount><cbc:ID>BE68539007547034</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">315.00</cbc:TaxAmount>
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">1500.00</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">315.00</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>21</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1500.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1500.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1815.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">1815.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">3</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">1500.00</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>EU Customs &amp; Peppol Warehouse Fulfillment</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>21</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">500.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</ubl:Invoice>`;

export const DEMO_FAULTY_XRECHNUNG_XML = DEMO_GERMAN_XRECHNUNG_XML
  .replace('<cbc:ID>XR-2027-0089</cbc:ID>', '<cbc:ID>FEHLER-2027-0999</cbc:ID>')
  .replace('<cbc:BuyerReference>04011000-12345-67</cbc:BuyerReference>', '')
  .replace('<cbc:TaxInclusiveAmount currencyID="EUR">2380.00</cbc:TaxInclusiveAmount>', '<cbc:TaxInclusiveAmount currencyID="EUR">2420.00</cbc:TaxInclusiveAmount>')
  .replace('<cbc:TaxAmount currencyID="EUR">380.00</cbc:TaxAmount>', '<cbc:TaxAmount currencyID="EUR">360.00</cbc:TaxAmount>');

export const DEMO_BATCH_FILES: Array<{ name: string; xml: string }> = [
  { name: 'RE-2027-0142-Muster-ZUGFeRD.xml', xml: DEMO_GERMAN_ZUGFERD_XML },
  { name: 'XR-2027-0089-Hamburg-XRechnung.xml', xml: DEMO_GERMAN_XRECHNUNG_XML },
  { name: 'FA-2027-0318-Lyon-FacturX.xml', xml: DEMO_FRENCH_FACTURX_XML },
  { name: 'BE-2027-0054-Antwerpen-Peppol.xml', xml: DEMO_BELGIAN_PEPPOL_XML },
  { name: 'FEHLER-2027-0999-Vorsteuer-Risiko.xml', xml: DEMO_FAULTY_XRECHNUNG_XML },
];
