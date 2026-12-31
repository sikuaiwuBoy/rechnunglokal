import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import RechnungLokalApp from './components/RechnungLokalApp';
import { SITE_CONFIG, type Locale } from './config/site';
import {
  buildDatevBuchungsstapelCsv,
  buildEuropeanLineItemsCsv,
  buildEuropeanSummaryCsv,
} from './lib/datevExport';
import type { ProBatchExporter } from './lib/freePreviewExport';
import './styles/offline.css';

const OFFLINE_PRO_EXPORTER: ProBatchExporter = {
  exportDatev: (results, opts) => buildDatevBuchungsstapelCsv(results, opts),
  exportSummary: (results, locale) => buildEuropeanSummaryCsv(results, locale),
  exportLines: (results, locale) => buildEuropeanLineItemsCsv(results, locale),
  exportJson: (results) =>
    JSON.stringify(
      results.map(({ rawXml: _omit, ...rest }) => rest),
      null,
      2
    ),
};

function OfflineProShell() {
  const [locale, setLocale] = useState<Locale>('de');

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#151921]">
      <header className="no-print border-b border-[#DDD9CE] bg-[#F6F5F0]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 512 512" width="32" height="32" className="h-8 w-8 rounded-md" aria-hidden="true">
              <rect x="0" y="0" width="512" height="512" rx="92" fill="#183153" />
              <rect x="24" y="24" width="464" height="464" rx="72" fill="none" stroke="#2B4970" strokeWidth="4" />
              <path d="M132 104 H304 L380 180 V408 H132 Z" fill="#FAF9F5" />
              <path d="M304 104 V180 H380 Z" fill="#D8D3C6" />
              <rect x="168" y="160" width="96" height="16" rx="3" fill="#183153" />
              <rect x="168" y="204" width="164" height="10" rx="2" fill="#C4BFB1" />
              <rect x="168" y="230" width="136" height="10" rx="2" fill="#C4BFB1" />
              <rect x="168" y="256" width="152" height="10" rx="2" fill="#C4BFB1" />
              <circle cx="332" cy="348" r="56" fill="#1B5E42" stroke="#FAF9F5" strokeWidth="10" />
              <path
                d="M307 348 L325 366 L359 330"
                fill="none"
                stroke="#FAF9F5"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div>
              <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-[#151921]">
                <span>RechnungLokal</span>
                <span className="rounded border border-[#C5DFCF] bg-[#EAF3EE] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#1B5E42]">
                  Offline Pro v1.0
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#525866]">
                Lokale Einzeldatei · ohne Internetverbindung · unbegrenzte Stapel &amp; DATEV EXTF
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 rounded-md border border-[#DDD9CE] bg-[#EFECE4] p-0.5 font-mono text-[11px] font-medium">
            {(['de', 'fr', 'en'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`cursor-pointer rounded px-2.5 py-1 uppercase transition ${
                  locale === code ? 'bg-[#183153] text-white' : 'text-[#525866] hover:text-[#151921]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <RechnungLokalApp
          locale={locale}
          offlineProUnlocked={true}
          offlineExporter={OFFLINE_PRO_EXPORTER}
        />
      </main>

      <footer className="no-print mt-10 border-t border-[#DDD9CE] bg-[#EFECE4] py-5 text-center text-xs text-[#525866]">
        RechnungLokal Offline Pro v1.0 — Lokale Einzeldatei (DSGVO / RGPD) · Kontakt:{' '}
        <span className="font-mono text-[#183153]">{SITE_CONFIG.supportEmail}</span>
      </footer>
    </div>
  );
}

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(<OfflineProShell />);
}
