export type Locale = 'de' | 'fr' | 'en';

export const SITE_CONFIG = {
  brandName: 'RechnungLokal',
  domain: 'rechnunglokal.me',
  siteUrl: 'https://rechnunglokal.me',
  supportEmail: 'support@packcrop.com',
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
      // Update with live Creem productId & checkoutUrl right after creating €39 SKU in Creem
      productId: '',
      checkoutUrl: '',
    },
    team: {
      nameDe: 'RechnungLokal Kanzlei & Team',
      nameFr: 'RechnungLokal Cabinet & Équipe',
      nameEn: 'RechnungLokal Practice & Team',
      priceEur: 99,
      priceLabel: '€99',
      devices: 10,
      // Update with live Creem productId & checkoutUrl right after creating €99 SKU in Creem
      productId: '',
      checkoutUrl: '',
    },
  },
  services: {
    erpPipelinePrice: '€249',
    customAuditPrice: '€499',
  },
};

export function openPlanCheckout(plan: 'pro' | 'team', locale: Locale = 'de'): void {
  if (typeof window === 'undefined') return;
  const target = SITE_CONFIG.plans[plan];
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
    de: `Hallo RechnungLokal Team,\n\nich möchte ${target.nameDe} (${target.priceLabel} einmalig, inkl. MwSt.-Rechnung) erwerben. Bitte senden Sie mir den sofortigen Creem-Checkout-Link oder eine B2B-Rechnung.\n`,
    fr: `Bonjour l'équipe RechnungLokal,\n\nJe souhaite commander ${target.nameFr} (${target.priceLabel} paiement unique). Merci de m'envoyer le lien de paiement Creem ou une facture B2B.\n`,
    en: `Hello RechnungLokal team,\n\nI would like to purchase ${target.nameEn} (${target.priceLabel} one-time). Please send the instant Creem checkout link or a B2B invoice.\n`,
  };
  const mailto = `mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent(
    subjectMap[locale]
  )}&body=${encodeURIComponent(bodyMap[locale])}`;
  window.location.href = mailto;
}
