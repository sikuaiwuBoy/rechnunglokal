import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  DEMO_BATCH_FILES,
  encodeUtf8,
  processInvoiceBytes,
  type EInvoiceResult,
} from '../lib/euEinvoice';
import {
  buildDatevBuchungsstapelCsv,
  buildEuropeanLineItemsCsv,
  buildEuropeanSummaryCsv,
  type DatevChart,
  type DatevDirection,
} from '../lib/datevExport';
import { generateInvoiceVisualPdf } from '../lib/invoicePdfExport';
import { SITE_CONFIG, openPlanCheckout, type Locale } from '../config/site';
import { UI_STRINGS } from '../config/i18n';
import {
  activateLicenseKey,
  clearStoredLicense,
  loadStoredLicense,
  validateStoredLicense,
  type StoredLicense,
} from '../lib/creemLicense';

interface Props {
  locale?: Locale;
  offlineProUnlocked?: boolean;
}

function downloadBlob(data: BlobPart, filename: string, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function fmtMoney(val: number | null | undefined, currency = 'EUR', locale: Locale = 'de'): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '–';
  try {
    return new Intl.NumberFormat(locale === 'de' ? 'de-DE' : locale === 'fr' ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: currency || 'EUR',
    }).format(val);
  } catch {
    return `${val.toFixed(2)} ${currency || 'EUR'}`;
  }
}

export default function RechnungLokalApp({ locale = 'de', offlineProUnlocked = false }: Props) {
  const t = UI_STRINGS[locale];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [results, setResults] = useState<EInvoiceResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'visual' | 'audit' | 'xml'>('visual');
  const [strictXRechnung, setStrictXRechnung] = useState(locale === 'de');
  const [showBtTags, setShowBtTags] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [copiedXml, setCopiedXml] = useState(false);

  // DATEV options
  const [datevChart, setDatevChart] = useState<DatevChart>('SKR03');
  const [datevDir, setDatevDir] = useState<DatevDirection>('incoming');

  // Pro License state
  const [license, setLicense] = useState<StoredLicense | null>(null);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<string | null>(null);

  const allowedIds = useMemo(
    () => [SITE_CONFIG.plans.pro.productId, SITE_CONFIG.plans.team.productId].filter(Boolean),
    []
  );
  const isPro = offlineProUnlocked || Boolean(license);

  useEffect(() => {
    const stored = loadStoredLicense();
    if (stored) {
      setLicense(stored);
      void validateStoredLicense(allowedIds).then((res) => {
        if (!res.ok) setLicense(null);
        else if (res.license) setLicense(res.license);
      });
    }
  }, [allowedIds]);

  const selected = results[selectedIdx] ?? null;
  const exportableResults = useMemo(
    () => (isPro ? results : results.slice(0, SITE_CONFIG.freeBatchLimit)),
    [results, isPro]
  );
  const isBatchCapped = !isPro && results.length > SITE_CONFIG.freeBatchLimit;

  const stats = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let grossSum = 0;
    for (const r of results) {
      if (r.isValid) valid += 1;
      else invalid += 1;
      if (typeof r.grossTotal === 'number' && Number.isFinite(r.grossTotal)) {
        grossSum += r.grossTotal;
      }
    }
    return { valid, invalid, grossSum };
  }, [results]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const parsed: EInvoiceResult[] = [];
      for (const f of files) {
        const buf = new Uint8Array(await f.arrayBuffer());
        const res = await processInvoiceBytes(buf, f.name, { strictXRechnung });
        parsed.push(res);
      }
      setResults((prev) => {
        const next = [...prev, ...parsed];
        if (prev.length === 0) setSelectedIdx(0);
        return next;
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemo = async (onlyIndex?: number) => {
    setBusy(true);
    try {
      const subset =
        typeof onlyIndex === 'number' && DEMO_BATCH_FILES[onlyIndex]
          ? [DEMO_BATCH_FILES[onlyIndex]]
          : DEMO_BATCH_FILES;
      const parsed: EInvoiceResult[] = [];
      for (const demo of subset) {
        const res = await processInvoiceBytes(encodeUtf8(demo.xml), demo.name, { strictXRechnung });
        parsed.push(res);
      }
      setResults(parsed);
      setSelectedIdx(0);
      setActiveTab(typeof onlyIndex === 'number' && !parsed[0]?.isValid ? 'audit' : 'visual');
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (!selected) return;
    setPdfBusy(true);
    try {
      const bytes = await generateInvoiceVisualPdf(selected, locale, showBtTags);
      const safeId = (selected.invoiceNumber || selected.source).replace(/[^a-zA-Z0-9._-]+/g, '_');
      downloadBlob(bytes as BlobPart, `${safeId}-RechnungLokal.pdf`, 'application/pdf');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportDatev = () => {
    if (exportableResults.length === 0) return;
    const csv = buildDatevBuchungsstapelCsv(exportableResults, { chart: datevChart, direction: datevDir });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `EXTF_Buchungsstapel_${datevChart}_${stamp}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportSummary = () => {
    if (exportableResults.length === 0) return;
    const csv = buildEuropeanSummaryCsv(exportableResults, locale);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `RechnungLokal_Uebersicht_${stamp}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportLines = () => {
    if (exportableResults.length === 0) return;
    const csv = buildEuropeanLineItemsCsv(exportableResults, locale);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `RechnungLokal_Positionen_${stamp}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    if (exportableResults.length === 0) return;
    const clean = exportableResults.map(({ rawXml: _omit, ...rest }) => rest);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(JSON.stringify(clean, null, 2), `RechnungLokal_Audit_${stamp}.json`, 'application/json;charset=utf-8');
  };

  const handleActivateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyBusy(true);
    setKeyFeedback(null);
    const res = await activateLicenseKey(keyInput, allowedIds);
    setKeyBusy(false);
    if (res.ok && res.license) {
      setLicense(res.license);
      setKeyInput('');
      setKeyFeedback(t.proActiveBadge);
    } else {
      setKeyFeedback(res.error || 'Error');
    }
  };

  const btBadge = (code: string) =>
    showBtTags ? (
      <span className="ml-1 inline-block rounded border border-[#C9C4B8] bg-[#EFECE4] px-1 py-0.5 font-mono text-[10px] font-medium text-[#183153]">
        {code}
      </span>
    ) : null;

  return (
    <div className="space-y-6">
      {/* Dropzone & Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-lg border border-dashed p-6 transition ${
          dragOver
            ? 'border-[#183153] bg-[#EFECE4]'
            : 'border-[#BDB7A8] bg-white hover:border-[#183153]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".xml,.pdf,application/pdf,text/xml,application/xml"
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#DDD9CE] bg-[#FAF9F5] text-[#183153]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#151921] sm:text-base">{t.dropTitle}</h2>
              <p className="mt-0.5 text-xs text-[#525866]">{t.dropSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#183153] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#102440] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {t.chooseFiles}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLoadDemo()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#C9C4B8] bg-[#FAF9F5] px-3.5 py-2 text-xs font-medium text-[#151921] transition hover:border-[#183153] hover:bg-white disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5 text-[#183153]" />
              {t.loadDemoBtn}
            </button>
            {results.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setResults([]);
                  setSelectedIdx(0);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#DDD9CE] bg-white px-3 py-2 text-xs font-medium text-[#525866] hover:text-[#151921]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.clearBtn}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE9E0] pt-3.5 text-xs text-[#525866]">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={strictXRechnung}
                onChange={(e) => setStrictXRechnung(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#183153]"
              />
              <span>{t.strictToggle}</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showBtTags}
                onChange={(e) => setShowBtTags(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#183153]"
              />
              <span>{t.btToggle}</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <span className="text-[#6E7482]">{locale === 'de' ? 'Direkt testen:' : locale === 'fr' ? 'Exemples :' : 'Quick test:'}</span>
            {[
              { idx: 0, label: 'ZUGFeRD (DE)' },
              { idx: 1, label: 'XRechnung 3.0' },
              { idx: 3, label: 'Peppol (BE)' },
              { idx: 4, label: locale === 'de' ? 'Fehlerfall (Vorsteuer)' : locale === 'fr' ? 'Cas d’erreur TVA' : 'VAT Error Case' },
            ].map((chip) => (
              <button
                key={chip.idx}
                type="button"
                disabled={busy}
                onClick={() => void handleLoadDemo(chip.idx)}
                className="cursor-pointer rounded border border-[#DDD9CE] bg-[#FAF9F5] px-2 py-0.5 text-[#183153] transition hover:border-[#183153] hover:bg-white disabled:opacity-50"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Area */}
      {results.length > 0 && (
        <div className="space-y-6">
          {/* Batch Summary & DATEV Export Bar */}
          <div className="rounded-lg border border-[#DDD9CE] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-sm font-semibold text-[#151921]">
                  {t.batchTitle} ({results.length})
                </h3>
                <span className="inline-flex items-center gap-1 rounded border border-[#C5DFCF] bg-[#EAF3EE] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1B5E42]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {stats.valid} {t.validLabel}
                </span>
                {stats.invalid > 0 && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#E6C4C4] bg-[#FBF0F0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#9E2A2B]">
                    <XCircle className="h-3.5 w-3.5" /> {stats.invalid} {t.invalidLabel}
                  </span>
                )}
                <span className="rounded border border-[#DDD9CE] bg-[#FAF9F5] px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#151921]">
                  {t.totalGrossLabel}: {fmtMoney(stats.grossSum, results[0]?.currency || 'EUR', locale)}
                </span>
                <span className="rounded border border-[#DDD9CE] bg-white px-2 py-0.5 font-mono text-[10px] text-[#525866]">
                  {locale === 'de' ? '0 Byte hochgeladen · lokal im RAM' : locale === 'fr' ? '0 octet envoyé · RAM locale' : '0 bytes uploaded · local RAM'}
                </span>
              </div>

              {isPro ? (
                <div className="flex items-center gap-2 rounded-md border border-[#C5DFCF] bg-[#EAF3EE] px-3 py-1.5 text-xs font-medium text-[#1B5E42]">
                  <ShieldCheck className="h-4 w-4 text-[#1B5E42]" />
                  <span>{t.proActiveBadge}</span>
                  <button
                    type="button"
                    onClick={() => {
                      clearStoredLicense();
                      setLicense(null);
                    }}
                    className="ml-1 cursor-pointer text-[11px] text-[#525866] underline"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowKeyBox((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#DDD9CE] bg-[#FAF9F5] px-3 py-1.5 text-xs font-medium text-[#525866] hover:border-[#183153] hover:text-[#151921]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#183153]" />
                  {t.haveKeyBtn}
                </button>
              )}
            </div>

            {/* DATEV Controls + Export Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#DDD9CE] bg-[#FAF9F5] p-3.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#151921]">{t.datevSettingsTitle}:</span>
                <select
                  aria-label="DATEV Kontenrahmen"
                  value={datevChart}
                  onChange={(e) => setDatevChart(e.target.value as DatevChart)}
                  className="rounded border border-[#C9C4B8] bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-[#151921]"
                >
                  <option value="SKR03">SKR03</option>
                  <option value="SKR04">SKR04</option>
                </select>
                <select
                  aria-label="Buchungsrichtung"
                  value={datevDir}
                  onChange={(e) => setDatevDir(e.target.value as DatevDirection)}
                  className="rounded border border-[#C9C4B8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#151921]"
                >
                  <option value="incoming">{t.incomingLabel}</option>
                  <option value="outgoing">{t.outgoingLabel}</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportDatev}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1B5E42] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#144933]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {t.exportDatevBtn}
                </button>
                <button
                  type="button"
                  onClick={handleExportSummary}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#C9C4B8] bg-white px-3 py-2 text-xs font-medium text-[#151921] transition hover:border-[#183153]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.exportSummaryBtn}
                </button>
                <button
                  type="button"
                  onClick={handleExportLines}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#DDD9CE] bg-white px-3 py-2 text-xs font-medium text-[#525866] transition hover:border-[#183153] hover:text-[#151921]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.exportLinesBtn}
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#DDD9CE] bg-white px-3 py-2 text-xs font-medium text-[#525866] transition hover:border-[#183153] hover:text-[#151921]"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  {t.exportJsonBtn}
                </button>
              </div>
            </div>

            {/* Free 3-file batch cap upgrade banner */}
            {isBatchCapped && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
                <div className="flex items-start gap-2.5 max-w-2xl">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p className="font-medium leading-relaxed text-amber-950">
                    {t.freeCapNotice(SITE_CONFIG.freeBatchLimit, results.length)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openPlanCheckout('pro', locale)}
                    className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {t.unlockProBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPlanCheckout('team', locale)}
                    className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100"
                  >
                    {t.unlockTeamBtn}
                  </button>
                </div>
              </div>
            )}

            {/* Inline License Activation Drawer */}
            {showKeyBox && !isPro && (
              <form
                onSubmit={handleActivateKey}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <input
                  type="text"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder={t.keyPlaceholder}
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
                <button
                  type="submit"
                  disabled={keyBusy}
                  className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {keyBusy ? '...' : t.activateBtn}
                </button>
                {keyFeedback && <span className="w-full font-semibold text-amber-800">{keyFeedback}</span>}
              </form>
            )}

            {/* Batch Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-2.5">#</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Standard</th>
                    <th className="px-3.5 py-2.5">{t.invoiceNoLabel}</th>
                    <th className="px-3.5 py-2.5">{t.issueDateLabel}</th>
                    <th className="px-3.5 py-2.5">{t.sellerLabel}</th>
                    <th className="px-3.5 py-2.5 text-right">{t.grossLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r, idx) => {
                    const active = idx === selectedIdx;
                    const beyondFreeCap = !isPro && idx >= SITE_CONFIG.freeBatchLimit;
                    return (
                      <tr
                        key={`${r.source}-${idx}`}
                        onClick={() => setSelectedIdx(idx)}
                        className={`cursor-pointer transition ${
                          active ? 'bg-emerald-50/80 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3.5 py-2.5 tabular-nums text-slate-500">
                          {idx + 1}
                          {beyondFreeCap && (
                            <span title="Pro Batch" className="ml-1 inline-flex align-middle text-amber-700">
                              <Lock className="h-3 w-3" />
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {r.isValid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                              PASS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                              FAIL ({r.errorCount || 1})
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {r.format || 'XML'}
                          <span className="ml-1 text-[10px] text-slate-400">({r.syntax || '–'})</span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-900">
                          {r.invoiceNumber || r.source}
                        </td>
                        <td className="px-3.5 py-2.5 tabular-nums text-slate-600">{r.issueDate || '–'}</td>
                        <td className="px-3.5 py-2.5 text-slate-800">{r.sellerName || '–'}</td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums font-bold text-slate-900">
                          {fmtMoney(r.grossTotal, r.currency, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Invoice Detailed Viewer */}
          {selected && (
            <div className="rounded-lg border border-[#DDD9CE] bg-white overflow-hidden">
              {/* Top Inspector Tabs + PDF Export Button */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD9CE] bg-[#EFECE4]/70 px-5 py-3">
                <div className="inline-flex rounded-md border border-[#DDD9CE] bg-white p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setActiveTab('visual')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 transition ${
                      activeTab === 'visual' ? 'bg-[#183153] text-white' : 'text-[#525866] hover:text-[#151921]'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {t.tabVisual}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 transition ${
                      activeTab === 'audit' ? 'bg-[#183153] text-white' : 'text-[#525866] hover:text-[#151921]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.tabAudit}
                    {(selected.errorCount ?? 0) > 0 && (
                      <span className="rounded bg-[#9E2A2B] px-1.5 font-mono text-[10px] text-white">
                        {selected.errorCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('xml')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 transition ${
                      activeTab === 'xml' ? 'bg-[#183153] text-white' : 'text-[#525866] hover:text-[#151921]'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    {t.tabXml}
                  </button>
                </div>

                {selected.conformanceStatus !== 'NOT_EVALUATED' && (
                  <button
                    type="button"
                    disabled={pdfBusy}
                    onClick={() => void handleExportPdf()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#183153] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#102440] disabled:opacity-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {pdfBusy ? 'PDF…' : t.exportPdfBtn}
                  </button>
                )}
              </div>

              {/* Tab 1: Visual Human-Readable Invoice */}
              {activeTab === 'visual' && (
                <div className="p-6 space-y-6">
                  {selected.error ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                      <strong>{selected.source}:</strong> {selected.error}
                    </div>
                  ) : (
                    <>
                      {/* Invoice Paper Header */}
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                              {selected.format}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              {selected.profile} ({selected.syntax})
                            </span>
                            {selected.isValid ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" /> EN 16931 OK
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">
                                <AlertTriangle className="h-3.5 w-3.5" /> {selected.errorCount} {t.invalidLabel}
                              </span>
                            )}
                          </div>
                          <h4 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                            {selected.invoiceNumber || selected.source}
                            {btBadge('BT-1')}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-500">{selected.source}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                          <div>
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              {t.issueDateLabel}
                              {btBadge('BT-2')}
                            </div>
                            <div className="font-bold tabular-nums text-slate-900">{selected.issueDate || '–'}</div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              {t.dueDateLabel}
                              {btBadge('BT-9')}
                            </div>
                            <div className="font-bold tabular-nums text-slate-900">
                              {selected.payment?.dueDate || '–'}
                            </div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              {t.buyerRefLabel}
                              {btBadge('BT-10')}
                            </div>
                            <div className="font-mono font-bold text-slate-900">
                              {selected.buyerReference || '–'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Seller & Buyer Cards */}
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {t.sellerLabel}
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {selected.seller?.name || '–'}
                            {btBadge('BT-27')}
                          </div>
                          {selected.seller?.street && <div className="text-slate-700">{selected.seller.street}</div>}
                          <div className="text-slate-700">
                            {[selected.seller?.postalCode, selected.seller?.city, selected.seller?.country]
                              .filter(Boolean)
                              .join(' ')}
                            {btBadge('BT-40')}
                          </div>
                          <div className="pt-1 font-mono text-[11px] text-slate-600">
                            VAT/USt-IdNr.: <strong>{selected.seller?.vatId || selected.seller?.taxNumber || '–'}</strong>
                            {btBadge('BT-31')}
                          </div>
                          {selected.seller?.electronicAddress && (
                            <div className="font-mono text-[11px] text-slate-500">
                              Endpoint: {selected.seller.electronicAddress}
                              {btBadge('BT-34')}
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {t.buyerLabel}
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {selected.buyer?.name || '–'}
                            {btBadge('BT-44')}
                          </div>
                          {selected.buyer?.street && <div className="text-slate-700">{selected.buyer.street}</div>}
                          <div className="text-slate-700">
                            {[selected.buyer?.postalCode, selected.buyer?.city, selected.buyer?.country]
                              .filter(Boolean)
                              .join(' ')}
                            {btBadge('BT-55')}
                          </div>
                          {selected.buyer?.vatId && (
                            <div className="pt-1 font-mono text-[11px] text-slate-600">
                              VAT/USt-IdNr.: <strong>{selected.buyer.vatId}</strong>
                              {btBadge('BT-48')}
                            </div>
                          )}
                          {selected.buyer?.electronicAddress && (
                            <div className="font-mono text-[11px] text-slate-500">
                              Endpoint: {selected.buyer.electronicAddress}
                              {btBadge('BT-49')}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Line Items Table */}
                      {(selected.lineItems?.length ?? 0) > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full min-w-[560px] text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                                <th className="px-3.5 py-2.5">{t.linePos}</th>
                                <th className="px-3.5 py-2.5">
                                  {t.lineDesc}
                                  {btBadge('BT-153')}
                                </th>
                                <th className="px-3.5 py-2.5 text-right">{t.lineQty}</th>
                                <th className="px-3.5 py-2.5 text-right">{t.linePrice}</th>
                                <th className="px-3.5 py-2.5 text-right">{t.lineVat}</th>
                                <th className="px-3.5 py-2.5 text-right">
                                  {t.lineTotal}
                                  {btBadge('BT-131')}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selected.lineItems?.map((li) => (
                                <tr key={li.lineId}>
                                  <td className="px-3.5 py-2.5 tabular-nums text-slate-500">{li.lineId}</td>
                                  <td className="px-3.5 py-2.5 font-medium text-slate-900">{li.description || '–'}</td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                                    {li.quantity ?? '–'} {li.unitCode}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                                    {fmtMoney(li.unitPrice, selected.currency, locale)}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                                    {li.vatRate !== null ? `${li.vatRate}%` : li.vatCategory || '–'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums font-bold text-slate-900">
                                    {fmtMoney(li.lineTotal, selected.currency, locale)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Payment + Totals Grid */}
                      <div className="grid gap-4 md:grid-cols-12">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs md:col-span-7 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {t.paymentLabel}
                          </div>
                          <div>
                            IBAN{btBadge('BT-84')}:{' '}
                            <strong className="font-mono text-slate-900">{selected.payment?.iban || '–'}</strong>
                          </div>
                          {selected.payment?.bic && (
                            <div>
                              BIC{btBadge('BT-86')}:{' '}
                              <span className="font-mono text-slate-800">{selected.payment.bic}</span>
                            </div>
                          )}
                          {selected.payment?.remittanceInfo && (
                            <div>
                              Ref.{btBadge('BT-83')}:{' '}
                              <span className="font-mono text-slate-800">{selected.payment.remittanceInfo}</span>
                            </div>
                          )}
                          {selected.payment?.paymentTerms && (
                            <div className="pt-1 text-slate-600">
                              {selected.payment.paymentTerms}
                              {btBadge('BT-20')}
                            </div>
                          )}
                          {(selected.notes?.length ?? 0) > 0 && (
                            <div className="pt-1 text-slate-600 italic">{selected.notes?.[0]}</div>
                          )}
                        </div>

                        <div className="rounded-lg border border-[#DDD9CE] bg-[#FAF9F5] p-4 text-xs text-[#3B414D] md:col-span-5 space-y-2">
                          <div className="flex justify-between">
                            <span>
                              {t.netLabel}
                              {btBadge('BT-109')}
                            </span>
                            <span className="tabular-nums font-medium text-[#151921]">
                              {fmtMoney(selected.totals?.taxBasisTotal, selected.currency, locale)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>
                              {t.vatLabel}
                              {btBadge('BT-110')}
                            </span>
                            <span className="tabular-nums font-medium text-[#151921]">
                              {fmtMoney(selected.totals?.taxTotal, selected.currency, locale)}
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-[#C9C4B8] pt-2 text-sm font-semibold text-[#151921]">
                            <span>
                              {t.grossLabel}
                              {btBadge('BT-112')}
                            </span>
                            <span className="tabular-nums">
                              {fmtMoney(selected.totals?.grossTotal, selected.currency, locale)}
                            </span>
                          </div>
                          <div className="flex justify-between border-t-2 border-double border-[#183153] pt-2 text-sm font-semibold text-[#183153]">
                            <span>
                              {t.duePayableLabel}
                              {btBadge('BT-115')}
                            </span>
                            <span className="tabular-nums">
                              {fmtMoney(selected.totals?.duePayable, selected.currency, locale)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Tab 2: EN 16931 & Vorsteuer Compliance Audit */}
              {activeTab === 'audit' && (
                <div className="p-6 space-y-4 text-xs">
                  {(selected.errors?.length ?? 0) === 0 && !selected.error ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 font-semibold">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      <span>{t.noErrorsText}</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selected.error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-red-900 font-semibold">
                          {selected.error}
                        </div>
                      )}
                      {(selected.errors ?? []).map((err, i) => (
                        <div
                          key={`${err.ruleId}-${i}`}
                          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-red-950"
                        >
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                          <div>
                            <div className="font-mono font-bold">
                              {err.ruleId}
                              {err.btRef ? ` • ${err.btRef}` : ''} ({err.field})
                            </div>
                            <p className="mt-0.5 text-red-900">{err.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {(selected.warnings?.length ?? 0) > 0 && (
                    <div className="space-y-2">
                      {selected.warnings?.map((w, i) => (
                        <div
                          key={`${w.ruleId}-${i}`}
                          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <div>
                            <div className="font-mono font-bold">
                              {w.ruleId}
                              {w.btRef ? ` • ${w.btRef}` : ''}
                            </div>
                            <p className="mt-0.5">{w.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1 text-slate-700">
                    <div className="font-bold text-slate-900">{t.extractionDetails}</div>
                    <div>
                      Status: <code className="font-mono font-bold">{selected.extractionStatus}</code> • Conformance:{' '}
                      <code className="font-mono font-bold">{selected.conformanceStatus}</code> • Streams scanned:{' '}
                      <strong>{selected.extraction.streamsScanned}</strong>
                    </div>
                    {selected.guidelineId && (
                      <div className="truncate font-mono text-[11px] text-slate-500">
                        BT-24 GuidelineID: {selected.guidelineId}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Raw XML */}
              {activeTab === 'xml' && (
                <div className="p-6 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!selected.rawXml) return;
                        void navigator.clipboard?.writeText(selected.rawXml);
                        setCopiedXml(true);
                        setTimeout(() => setCopiedXml(false), 1800);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedXml ? t.copiedText : t.copyXmlBtn}
                    </button>
                    {selected.rawXml && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadBlob(
                            selected.rawXml || '',
                            `${(selected.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9._-]+/g, '_')}.xml`,
                            'application/xml;charset=utf-8'
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t.downloadXmlBtn}
                      </button>
                    )}
                  </div>
                  <pre className="max-h-[420px] overflow-auto rounded-lg border border-[#DDD9CE] bg-[#151921] p-4 font-mono text-[11px] leading-relaxed text-[#E6E4DC]">
                    {selected.rawXml || '<!-- No XML extracted -->'}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
