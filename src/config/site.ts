export type Locale = 'de' | 'fr' | 'en';

export const SITE_CONFIG = {
  brandName: 'RechnungLokal',
  domain: 'rechnunglokal.me',
  siteUrl: 'https://rechnunglokal.me',
  supportEmail: 'kontakt@rechnunglokal.me',
  supabaseApiBase: 'https://pgsweihrwdbfnzablysj.supabase.co/functions/v1',
  freeBatchLimit: 3,
  refundDays: 14,
  plans: {
    pro: {
      nameDe: 'RechnungLokal Pro (Einzellizenz)',
      nameFr: 'RechnungLokal Pro (Licence Solo)',
      nameEn: 'RechnungLokal Pro (Single License)',
      priceEur: 39,
      priceLabel: '€39',
      devices: 3,
      productId: 'prod_6y556UexAubqZ6O7YnwVzr',
      checkoutUrl: 'https://www.creem.io/product/prod_6y556UexAubqZ6O7YnwVzr',
    },
    team: {
      nameDe: 'RechnungLokal Kanzlei & Team',
      nameFr: 'RechnungLokal Cabinet & Équipe',
      nameEn: 'RechnungLokal Practice & Team',
      priceEur: 99,
      priceLabel: '€99',
      devices: 10,
      productId: 'prod_3IyogDTXtnfFK8744cMbcF',
      checkoutUrl: 'https://www.creem.io/product/prod_3IyogDTXtnfFK8744cMbcF',
    },
  },
  supportDonation: {
    productId: 'prod_3zdnRlD55YoO6xpmUyvHeB',
    checkoutUrl: 'https://www.creem.io/product/prod_3zdnRlD55YoO6xpmUyvHeB',
    processorMinEur: 1.0,
    wallMinEur: 0.01,
    suggestedTiersEur: [1, 5, 15, 25],
  },
  services: {
    erpPipelinePrice: '€249',
    customAuditPrice: '€499',
  },
};

export function markPendingCheckout(plan: string, locale: Locale = 'de'): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      'rl_pending_checkout',
      JSON.stringify({ plan, locale, openedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function openPlanCheckout(plan: 'pro' | 'team', locale: Locale = 'de'): void {
  if (typeof window === 'undefined') return;
  const target = SITE_CONFIG.plans[plan];
  markPendingCheckout(plan, locale);
  if (target.checkoutUrl && /^https:\/\//.test(target.checkoutUrl)) {
    window.open(target.checkoutUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  const subjectMap: Record<Locale, string> = {
    de: `Bestellung ${target.nameDe} (${target.priceLabel} einmalig)`,
    fr: `Commande ${target.nameFr} (${target.priceLabel} paiement unique)`,
    en: `Order ${target.nameEn} (${target.priceLabel} one-time)`,
  };
  const bodyMap: Record<Locale, string> = {
    de: `Hallo,\n\nich möchte ${target.nameDe} (${target.priceLabel} einmalig, inkl. MwSt.-Rechnung) erwerben. Bitte senden Sie mir den Creem-Checkout-Link oder eine B2B-Rechnung.\n`,
    fr: `Bonjour,\n\nJe souhaite commander ${target.nameFr} (${target.priceLabel} paiement unique). Merci de m'envoyer le lien de paiement Creem ou une facture B2B.\n`,
    en: `Hello,\n\nI would like to purchase ${target.nameEn} (${target.priceLabel} one-time). Please send the Creem checkout link or a B2B invoice.\n`,
  };
  const mailto = `mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent(
    subjectMap[locale]
  )}&body=${encodeURIComponent(bodyMap[locale])}`;
  window.location.href = mailto;
}
