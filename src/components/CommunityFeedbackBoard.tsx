import React, { useEffect, useState } from 'react';
import { SITE_CONFIG, type Locale } from '../config/site';

interface CommentItem {
  id: number;
  locale: string;
  author_name: string;
  is_anonymous: boolean;
  topic: string;
  body: string;
  is_maker: boolean;
  created_at: string;
}

interface Props {
  locale?: Locale;
}

const COPY = {
  de: {
    eyebrow: 'Offenes Feedback & Funktionswünsche',
    title: 'Fragen, Wünsche oder eine widerspenstige XML-Datei?',
    promise:
      'Hinterlassen Sie gern direkt hier einen kurzen Hinweis (mit Namen oder anonym). Als Entwickler und Betreiber von RechnungLokal lese ich jeden einzelnen Eintrag persönlich und nutze Ihre Praxis-Rückmeldungen direkt für kommende Updates.',
    nameLabel: 'Name oder Kürzel (optional)',
    namePlaceholder: 'z. B. M. Weber oder leer lassen',
    anonLabel: 'Anonym veröffentlichen',
    topicLabel: 'Thema',
    topics: [
      { value: 'feature', label: 'Funktionswunsch' },
      { value: 'question', label: 'Frage zur E-Rechnung' },
      { value: 'bug', label: 'Problem / Datei-Fehler' },
      { value: 'feedback', label: 'Allgemeines Feedback' },
    ],
    bodyLabel: 'Ihre Nachricht',
    bodyPlaceholder:
      'Welches DATEV-Feld fehlt Ihnen, wo hakt eine Lieferanten-XML oder was würde Ihnen im Monatsabschluss konkret Zeit sparen?',
    submitBtn: 'Eintrag veröffentlichen',
    submitting: 'Wird gespeichert…',
    successMsg: 'Vielen Dank — Ihr Eintrag wurde veröffentlicht. Ich schaue ihn mir zeitnah an.',
    noLinksHint: 'Ohne Konto · keine Links/HTML erlaubt · EU-Server in Frankfurt',
    makerBadge: 'Entwickler',
    loading: 'Lade Einträge…',
    empty: 'Noch keine Einträge geladen.',
  },
  fr: {
    eyebrow: 'Retours & demandes de fonctionnalités',
    title: 'Une question, un besoin ou un fichier XML complexe ?',
    promise:
      'Laissez un message ci-dessous (avec votre nom ou de façon anonyme). En tant que développeur indépendant de RechnungLokal, je lis personnellement chaque commentaire et j’adapte les mises à jour en fonction de vos besoins réels.',
    nameLabel: 'Nom ou pseudo (facultatif)',
    namePlaceholder: 'ex. C. Laurent ou laisser vide',
    anonLabel: 'Publier de façon anonyme',
    topicLabel: 'Sujet',
    topics: [
      { value: 'feature', label: 'Suggestion' },
      { value: 'question', label: 'Question Factur-X / TVA' },
      { value: 'bug', label: 'Anomalie sur un fichier' },
      { value: 'feedback', label: 'Avis général' },
    ],
    bodyLabel: 'Votre message',
    bodyPlaceholder:
      'Quelle colonne Excel vous manque, quel fichier Factur-X pose problème ou quelle amélioration vous ferait gagner du temps ?',
    submitBtn: 'Publier le message',
    submitting: 'Envoi…',
    successMsg: 'Merci — votre message est en ligne et sera lu personnellement.',
    noLinksHint: 'Sans compte · liens non autorisés · serveur UE à Francfort',
    makerBadge: 'Développeur',
    loading: 'Chargement des messages…',
    empty: 'Aucun message pour le moment.',
  },
  en: {
    eyebrow: 'Open Feedback & Feature Requests',
    title: 'Question, feature request, or a tricky XML invoice?',
    promise:
      'Leave a short note below (with your name or anonymously). As the independent maintainer of RechnungLokal, I personally read every single entry and prioritise updates around real bookkeeping issues.',
    nameLabel: 'Name or initials (optional)',
    namePlaceholder: 'e.g. J. Peeters or leave blank',
    anonLabel: 'Post anonymously',
    topicLabel: 'Topic',
    topics: [
      { value: 'feature', label: 'Feature request' },
      { value: 'question', label: 'Question' },
      { value: 'bug', label: 'Parsing / export issue' },
      { value: 'feedback', label: 'General feedback' },
    ],
    bodyLabel: 'Your message',
    bodyPlaceholder:
      'Missing a DATEV/Excel column, running into an unusual Peppol UBL tag, or wishing for a specific workflow?',
    submitBtn: 'Post note',
    submitting: 'Saving…',
    successMsg: 'Thank you — your note has been posted. I read every submission personally.',
    noLinksHint: 'No account needed · links blocked against spam · hosted in Frankfurt (EU)',
    makerBadge: 'Maintainer',
    loading: 'Loading notes…',
    empty: 'No notes yet.',
  },
};

function fmtDate(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : locale === 'fr' ? 'fr-FR' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default function CommunityFeedbackBoard({ locale = 'de' }: Props) {
  const c = COPY[locale];
  const fallbackMakerItem: CommentItem = {
    id: 0,
    locale,
    author_name:
      locale === 'de'
        ? 'Entwickler · RechnungLokal'
        : locale === 'fr'
          ? 'Développeur · RechnungLokal'
          : 'Maintainer · RechnungLokal',
    is_anonymous: false,
    topic: 'feedback',
    body: c.promise,
    is_maker: true,
    created_at: '2026-12-31T11:26:36Z',
  };
  const [items, setItems] = useState<CommentItem[]>([fallbackMakerItem]);
  const [loading, setLoading] = useState(true);
  const [authorName, setAuthorName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [topic, setTopic] = useState('feature');
  const [body, setBody] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${SITE_CONFIG.supabaseApiBase}/community-api?site=rechnunglokal&kind=comments`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok && Array.isArray(data.items)) {
          setItems(data.items);
        }
      })
      .catch(() => {
        // graceful offline fallback
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const topicLabelMap: Record<string, string> = {};
  for (const t of c.topics) topicLabelMap[t.value] = t.label;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (body.trim().length < 5) {
      setStatusMsg({
        ok: false,
        text:
          locale === 'de'
            ? 'Bitte schreiben Sie mindestens 5 Zeichen.'
            : locale === 'fr'
              ? 'Veuillez saisir au moins 5 caractères.'
              : 'Please write at least 5 characters.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${SITE_CONFIG.supabaseApiBase}/community-api`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'comment',
          site: 'rechnunglokal',
          locale,
          author_name: isAnonymous ? '' : authorName.trim(),
          is_anonymous: isAnonymous,
          topic,
          body: body.trim(),
          hp,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setStatusMsg({ ok: false, text: data?.error || 'Fehler beim Speichern.' });
      } else {
        if (data.item) {
          setItems((prev) => {
            const makers = prev.filter((x) => x.is_maker);
            const others = prev.filter((x) => !x.is_maker);
            return [...makers, data.item as CommentItem, ...others];
          });
        }
        setBody('');
        setStatusMsg({ ok: true, text: c.successMsg });
      }
    } catch {
      setStatusMsg({ ok: false, text: 'Netzwerkfehler — bitte später erneut versuchen.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Maintainer Promise + Comment Form */}
      <div className="rounded-lg border border-[#DDD9CE] bg-white p-6 lg:col-span-5">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#183153]">
          {c.eyebrow}
        </span>
        <h3 className="mt-1.5 text-base font-semibold text-[#151921]">{c.title}</h3>
        <p className="mt-2 rounded-md border border-[#C5DFCF] bg-[#EAF3EE]/60 p-3 text-xs leading-relaxed text-[#1B4332]">
          {c.promise}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
          {/* Anti-spam honeypot */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            aria-hidden="true"
            className="hidden"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#151921]">{c.topicLabel}</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-2.5 py-2 text-xs text-[#151921]"
              >
                {c.topics.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#151921]">{c.nameLabel}</label>
              <input
                type="text"
                maxLength={60}
                disabled={isAnonymous}
                value={isAnonymous ? '' : authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder={c.namePlaceholder}
                className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-2.5 py-2 text-xs text-[#151921] disabled:opacity-50"
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#525866]">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#183153]"
            />
            <span>{c.anonLabel}</span>
          </label>

          <div>
            <label className="block font-medium text-[#151921]">{c.bodyLabel}</label>
            <textarea
              rows={4}
              maxLength={1200}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={c.bodyPlaceholder}
              className="mt-1 w-full rounded border border-[#C9C4B8] bg-[#FAF9F5] px-3 py-2 text-xs leading-relaxed text-[#151921]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-md bg-[#183153] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#102440] disabled:opacity-50"
            >
              {submitting ? c.submitting : c.submitBtn}
            </button>
            <span className="font-mono text-[10.5px] text-[#6E7482]">{c.noLinksHint}</span>
          </div>

          {statusMsg && (
            <div
              className={`rounded border px-3 py-2 text-xs ${
                statusMsg.ok
                  ? 'border-[#C5DFCF] bg-[#EAF3EE] text-[#1B5E42]'
                  : 'border-[#E6C4C4] bg-[#FBF0F0] text-[#9E2A2B]'
              }`}
            >
              {statusMsg.text}
            </div>
          )}
        </form>
      </div>

      {/* Right: Live Comments Stream */}
      <div className="rounded-lg border border-[#DDD9CE] bg-white p-6 lg:col-span-7 flex flex-col">
        <div className="flex items-center justify-between border-b border-[#ECE9E0] pb-3">
          <span className="text-sm font-semibold text-[#151921]">
            {locale === 'de' ? 'Bisherige Einträge' : locale === 'fr' ? 'Messages publiés' : 'Published notes'}
          </span>
          <span className="font-mono text-[11px] text-[#6E7482]">
            {items.length} {locale === 'de' ? 'Einträge' : locale === 'fr' ? 'messages' : 'notes'}
          </span>
        </div>

        <div className="mt-4 flex-1 space-y-3">
          {loading ? (
            <p className="text-xs text-[#6E7482]">{c.loading}</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-[#6E7482]">{c.empty}</p>
          ) : (
            items.map((item) => (
              <article
                key={item.id}
                className={`rounded-md border p-4 text-xs ${
                  item.is_maker
                    ? 'border-[#C5DFCF] bg-[#FAF9F5]'
                    : 'border-[#ECE9E0] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#151921]">{item.author_name}</span>
                    {item.is_maker && (
                      <span className="rounded border border-[#C5DFCF] bg-[#EAF3EE] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#1B5E42]">
                        {c.makerBadge}
                      </span>
                    )}
                    <span className="rounded border border-[#DDD9CE] bg-[#EFECE4] px-1.5 py-0.5 font-mono text-[10px] text-[#525866]">
                      {topicLabelMap[item.topic] || item.topic}
                    </span>
                  </div>
                  <time className="font-mono text-[10.5px] text-[#6E7482]">
                    {fmtDate(item.created_at, locale)}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#3B414D]">{item.body}</p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
