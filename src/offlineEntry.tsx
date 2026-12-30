import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import RechnungLokalApp from './components/RechnungLokalApp';
import type { Locale } from './config/site';
import './styles/global.css';

function OfflineProShell() {
  const [locale, setLocale] = useState<Locale>('de');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-sm font-black text-white">
              RL
            </span>
            <div>
              <div className="text-base font-extrabold tracking-tight text-slate-900">
                Rechnung<span className="text-emerald-700">Lokal</span>{' '}
                <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                  Offline Pro v1.0
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                100% Air-Gapped Desktop Edition • Zero Internet • Unlimited Batches &amp; DATEV EXTF
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1 text-[11px] font-bold">
            {(['de', 'fr', 'en'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`cursor-pointer rounded-md px-2.5 py-1 uppercase ${
                  locale === code ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <RechnungLokalApp locale={locale} offlineProUnlocked={true} />
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        RechnungLokal Offline Pro v1.0 — DSGVO / RGPD Air-Gapped Single-File Edition • Support: support@packcrop.com
      </footer>
    </div>
  );
}

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(<OfflineProShell />);
}
