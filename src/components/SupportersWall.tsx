import React, { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../config/site';

interface SupporterItem {
  id: number;
  display_name: string;
  is_anonymous: boolean;
  amount_eur: number | null;
  note: string | null;
  created_at: string;
}

const QUICK_TIERS = [
  { amount: '1.00', label: '1 €', sub: 'Kleiner Dank' },
  { amount: '5.00', label: '5 €', sub: 'Ein Kaffee im Büro' },
  { amount: '15.00', label: '15 €', sub: 'Unterstützer' },
  { amount: '25.00', label: '25 €', sub: 'Kanzlei-Beitrag' },
];

function fmtEur(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '';
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(val);
}

function fmtDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default function SupportersWall() {
  const [selectedAmount, setSelectedAmount] = useState<string>('5.00');
  const [items, setItems] = useState<SupporterItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Opt-in thank-you wall form state
  const [displayName, setDisplayName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [wallAmount, setWallAmount] = useState('');
  const [note, setNote] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const numericSelected = Number(selectedAmount.replace(',', '.'));
  const isValidAnyAmount = Number.isFinite(numericSelected) && numericSelected >= SITE_CONFIG.supportDonation.wallMinEur;
  const isAboveCardMin = Number.isFinite(numericSelected) && numericSelected >= SITE_CONFIG.supportDonation.processorMinEur;

  useEffect(() => {
    let active = true;
    fetch(`${SITE_CONFIG.supabaseApiBase}/community-api?site=rechnunglokal&kind=supporters`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok && Array.isArray(data.items)) {
          setItems(data.items);
        }
      })
      .catch(() => {
        // graceful fallback
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenDonationCheckout = () => {
    if (typeof window === 'undefined') return;
    if (isAboveCardMin) {
      window.open(SITE_CONFIG.supportDonation.checkoutUrl, '_blank', 'noopener,noreferrer');
    } else {
      const subject = `Freiwillige Unterstützung für RechnungLokal (${selectedAmount} €)`;
      const body = `Hallo,\n\nich möchte RechnungLokal mit ${selectedAmount} € freiwillig unterstützen. Bitte senden Sie mir eine kurze Info zum direkten Überweisungsweg.\n`;
      window.location.href = `mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
  };

  const handleAddSupporter = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedAmt = wallAmount.trim() ? Number(wallAmount.replace(',', '.')) : null;
    if (parsedAmt !== null && (!Number.isFinite(parsedAmt) || parsedAmt < 0.01)) {
      setFeedback({ ok: false, text: 'Bitte geben Sie einen gültigen Betrag ab 0,01 € ein (oder lassen Sie das Feld leer).' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${SITE_CONFIG.supabaseApiBase}/community-api`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'supporter',
          site: 'rechnunglokal',
          display_name: isAnonymous ? '' : displayName.trim(),
          is_anonymous: isAnonymous,
          amount_eur: parsedAmt,
          note: note.trim(),
          hp,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setFeedback({ ok: false, text: data?.error || 'Eintrag konnte nicht gespeichert werden.' });
      } else {
        if (data.item) {
          setItems((prev) => [data.item as SupporterItem, ...prev]);
        }
        setDisplayName('');
        setWallAmount('');
        setNote('');
        setFeedback({
          ok: true,
          text: 'Herzlichen Dank — Ihr Eintrag erscheint jetzt auf der Dankesliste.',
        });
      }
    } catch {
      setFeedback({ ok: false, text: 'Netzwerkfehler — bitte versuchen Sie es erneut.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Multi-Tier + Custom Flexible Amount Support Card */}
      <div className="rounded-lg border border-[#DDD9CE] bg-white p-6 sm:p-7">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#1B5E42]">
            Freiwillige Projekt-Unterstützung · kein Abo
          </span>
          <h2 className="mt-1.5 text-lg font-semibold text-[#151921] sm:text-xl">
            Betrag frei wählen (Staffelung oder Wunschbetrag ab 0,01 €)
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
            Einzelprüfungen und A4-PDF-Druck bleiben für alle dauerhaft kostenlos. Wenn Ihnen RechnungLokal Zeit spart,
            können Sie die unabhängige Pflege, EN-16931-Regelupdates und die Infrastruktur einmalig unterstützen.
          </p>
        </div>

        {/* Tier Quick-Select Grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {QUICK_TIERS.map((tier) => {
            const active = selectedAmount === tier.amount;
            return (
              <button
                key={tier.amount}
                type="button"
                onClick={() => setSelectedAmount(tier.amount)}
                className={`cursor-pointer rounded-md border p-3.5 text-left transition ${
                  active
                    ? 'border-[#183153] bg-[#183153] text-white'
                    : 'border-[#DDD9CE] bg-[#FAF9F5] text-[#151921] hover:border-[#183153]'
                }`}
              >
                <div className="font-mono text-lg font-semibold tabular-nums">{tier.label}</div>
                <div className={`mt-0.5 text-[11px] ${active ? 'text-[#D6DFE9]' : 'text-[#525866]'}`}>
                  {tier.sub}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Amount Input (>= 0.01 EUR) + Checkout CTA */}
        <div className="mt-5 flex flex-wrap items-end gap-4 rounded-md border border-[#DDD9CE] bg-[#FAF9F5] p-4">
          <div className="w-full sm:w-56">
            <label htmlFor="custom-donation-eur" className="block text-xs font-medium text-[#151921]">
              Eigener Betrag in EUR (ab 0,01 €)
            </label>
            <div className="relative mt-1">
              <input
                id="custom-donation-eur"
                type="number"
                min="0.01"
                step="0.01"
                value={selectedAmount}
                onChange={(e) => setSelectedAmount(e.target.value)}
                className="w-full rounded border border-[#C9C4B8] bg-white px-3 py-2 pr-8 font-mono text-sm tabular-nums text-[#151921]"
              />
              <span className="pointer-events-none absolute right-3 top-2 font-mono text-sm text-[#6E7482]">€</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!isValidAnyAmount}
            onClick={handleOpenDonationCheckout}
            className="cursor-pointer rounded-md bg-[#183153] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#102440] disabled:opacity-50"
          >
            {isAboveCardMin
              ? `Jetzt freiwillig unterstützen (${isValidAnyAmount ? fmtEur(numericSelected) : 'Wunschbetrag'}) →`
              : `Kleinstbetrag (${isValidAnyAmount ? fmtEur(numericSelected) : 'ab 0,01 €'}) per Direktweg anfragen`}
          </button>

          <p className="w-full text-[11px] leading-relaxed text-[#525866]">
            {isAboveCardMin ? (
              <>
                Abwicklung über Creem (Händlerkonto <span className="font-mono text-[#151921]">PackCrop</span>, Funktion
                „Pay What You Want“): Geben Sie auf der Checkout-Seite einfach Ihren gewünschten Betrag ab 1,00 € ein.
                Kein Abo, keine automatische Abbuchung.
              </>
            ) : (
              <>
                Hinweis: Karten-Zahlungsanbieter (Creem/Stripe) setzen wegen Transaktionsgebühren ein Minimum von
                1,00 € voraus. Für symbolische Beiträge zwischen 0,01 € und 0,99 € senden wir Ihnen gern auf Anfrage
                den direkten Weg — und Sie können sich unten jederzeit in die Dankesliste eintragen.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Supporters Thank-You Wall + Opt-In Registry */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Opt-In Form */}
        <div className="rounded-lg border border-[#DDD9CE] bg-white p-6 lg:col-span-5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#183153]">
            Nennung auf der Dankesliste
          </span>
          <h2 className="mt-1.5 text-base font-semibold text-[#151921]">
            Selbst entscheiden: namentlich oder anonym
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
            Haben Sie das Projekt unterstützt? Tragen Sie sich hier gern ein — mit Ihrem Namen, Ihrer Kanzlei oder
            völlig anonym. Die Angabe des Betrags ist freiwillig.
          </p>

          <form onSubmit={handleAddSupporter} className="mt-4 space-y-3 text-xs">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              aria-hidden="true"
              className="hidden"
            />

            <label className="flex cursor-pointer items-center gap-2 rounded border border-[#ECE9E0] bg-[#FAF9F5] px-3 py-2 text-xs text-[#151921]">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#183153]"
              />
              <span>Anonym bleiben (erscheint als „Anonyme Unterstützung“)</span>
            </label>

            <div>
              <label className="block font-medium text-[#151921]">Name / Firma (optional)</label>
              <input
                type="text"
                maxLength={60}
                disabled={isAnonymous}
                value={isAnonymous ? '' : displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="z. B. Thomas K. oder Kanzlei Nord"
                className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#151921] disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block font-medium text-[#151921]">Unterstützter Betrag in € (optional, ab 0,01)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={wallAmount}
                onChange={(e) => setWallAmount(e.target.value)}
                placeholder="z. B. 5.00 (leer lassen zum Ausblenden)"
                className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-3 py-2 font-mono text-xs tabular-nums text-[#151921]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#151921]">Kurze Nachricht (optional)</label>
              <textarea
                rows={3}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ein kurzer Gruß oder Wunsch für kommende Versionen…"
                className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#151921]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-md bg-[#1B5E42] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#144933] disabled:opacity-50"
            >
              {submitting ? 'Wird eingetragen…' : 'Auf der Dankesliste eintragen'}
            </button>

            {feedback && (
              <div
                className={`rounded border px-3 py-2 text-xs ${
                  feedback.ok
                    ? 'border-[#C5DFCF] bg-[#EAF3EE] text-[#1B5E42]'
                    : 'border-[#E6C4C4] bg-[#FBF0F0] text-[#9E2A2B]'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </form>
        </div>

        {/* Public Wall */}
        <div className="rounded-lg border border-[#DDD9CE] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#ECE9E0] pb-3">
            <h2 className="text-base font-semibold text-[#151921]">Dankesliste der Unterstützer</h2>
            <span className="font-mono text-[11px] text-[#6E7482]">{items.length} Einträge</span>
          </div>

          <div className="mt-4 space-y-3">
            {loading ? (
              <p className="text-xs text-[#6E7482]">Lade Dankesliste…</p>
            ) : items.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#C9C4B8] bg-[#FAF9F5] p-5 text-xs leading-relaxed text-[#525866]">
                Diese Liste ist bewusst erst gestartet und enthält keine erfundenen Namen. Wenn Ihnen RechnungLokal im
                Alltag hilft und Sie das Projekt unterstützt haben, können Sie sich links als erste Person namentlich
                oder anonym eintragen. Vielen Dank für jede einzelne Rückmeldung und Unterstützung.
              </div>
            ) : (
              items.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-[#ECE9E0] bg-[#FAF9F5] p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#151921]">{row.display_name}</span>
                      {row.amount_eur !== null && (
                        <span className="rounded border border-[#C5DFCF] bg-[#EAF3EE] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#1B5E42]">
                          {fmtEur(row.amount_eur)}
                        </span>
                      )}
                    </div>
                    {row.note && <p className="text-[#3B414D] leading-relaxed">{row.note}</p>}
                  </div>
                  <time className="font-mono text-[10.5px] text-[#6E7482]">{fmtDate(row.created_at)}</time>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
