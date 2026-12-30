import type { Locale } from './site';

export interface UiStrings {
  langAttr: string;
  navTools: string;
  navPricing: string;
  navStandards: string;
  navFaq: string;
  privacyBadge: string;
  heroTitlePre: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  dropTitle: string;
  dropSubtitle: string;
  chooseFiles: string;
  loadDemoBtn: string;
  clearBtn: string;
  strictToggle: string;
  btToggle: string;
  tabVisual: string;
  tabAudit: string;
  tabXml: string;
  exportPdfBtn: string;
  exportDatevBtn: string;
  exportSummaryBtn: string;
  exportLinesBtn: string;
  exportJsonBtn: string;
  batchTitle: string;
  validLabel: string;
  invalidLabel: string;
  totalGrossLabel: string;
  freeCapNotice: (shown: number, total: number) => string;
  unlockProBtn: string;
  unlockTeamBtn: string;
  haveKeyBtn: string;
  keyPlaceholder: string;
  activateBtn: string;
  proActiveBadge: string;
  datevSettingsTitle: string;
  incomingLabel: string;
  outgoingLabel: string;
  sellerLabel: string;
  buyerLabel: string;
  invoiceNoLabel: string;
  issueDateLabel: string;
  dueDateLabel: string;
  buyerRefLabel: string;
  paymentLabel: string;
  linePos: string;
  lineDesc: string;
  lineQty: string;
  linePrice: string;
  lineVat: string;
  lineTotal: string;
  netLabel: string;
  vatLabel: string;
  grossLabel: string;
  duePayableLabel: string;
  noErrorsText: string;
  extractionDetails: string;
  copyXmlBtn: string;
  copiedText: string;
  downloadXmlBtn: string;
}

export const UI_STRINGS: Record<Locale, UiStrings> = {
  de: {
    langAttr: 'de-DE',
    navTools: 'Prüfer & Viewer',
    navPricing: 'Preise (€39 / €99)',
    navStandards: '2027 Pflicht',
    navFaq: 'FAQ',
    privacyBadge: '100% Lokal im Browser • Kein Cloud-Upload • DSGVO-konform • Läuft offline',
    heroTitlePre: 'E-Rechnung 2027 lokal prüfen, als PDF drucken & nach ',
    heroTitleAccent: 'DATEV exportieren',
    heroSubtitle:
      'Öffnen Sie ZUGFeRD 2.x, XRechnung 3.0, Factur-X und Peppol UBL 2.1 direkt im Browser ohne einen einzigen Beleg hochzuladen. Einzelrechnungen & PDF-Druck dauerhaft kostenlos — Stapelprüfung & DATEV-CSV einmalig ohne Abo.',
    dropTitle: 'E-Rechnungen (PDF/A-3 oder XML) hier ablegen — auch ganze Monatsstapel',
    dropSubtitle: 'Unterstützt ZUGFeRD, XRechnung (CII & UBL), Factur-X & Peppol BIS 3.0 • Windows, macOS & Linux',
    chooseFiles: 'Dateien auswählen',
    loadDemoBtn: '5 EU-Demo-Rechnungen laden (inkl. Fehlerfall)',
    clearBtn: 'Leeren',
    strictToggle: 'Strenge XRechnung-Prüfung (BT-10 Leitweg-ID Pflicht)',
    btToggle: 'EN 16931 BT-Nummern anzeigen',
    tabVisual: 'Lesbare Rechnung',
    tabAudit: 'Vorsteuer- & EN-16931-Prüfung',
    tabXml: 'Extrahiertes XML',
    exportPdfBtn: 'Als druckbares A4-PDF speichern',
    exportDatevBtn: 'DATEV CSV (EXTF)',
    exportSummaryBtn: 'Excel-Übersicht (;)',
    exportLinesBtn: 'Positionen (.csv)',
    exportJsonBtn: 'Prüfbericht (.json)',
    batchTitle: 'Stapelübersicht',
    validLabel: 'Konform',
    invalidLabel: 'Fehler / Risiko',
    totalGrossLabel: 'Summe Brutto',
    freeCapNotice: (shown, total) =>
      `Kostenlose Stapel-Vorschau: Export enthält die ersten ${shown} von ${total} Rechnungen. Schalten Sie mit RechnungLokal Pro (€39 einmalig, kein Abo) unbegrenzte Monatsstapel frei.`,
    unlockProBtn: 'Pro freischalten (€39 einmalig) →',
    unlockTeamBtn: 'Kanzlei / Team (€99)',
    haveKeyBtn: 'Lizenzschlüssel eingeben',
    keyPlaceholder: 'Creem-Lizenzschlüssel einfügen…',
    activateBtn: 'Aktivieren',
    proActiveBadge: 'Pro aktiv (unbegrenzter Stapel-Export)',
    datevSettingsTitle: 'DATEV-Kontenrahmen & Buchungsrichtung',
    incomingLabel: 'Eingangsrechnungen (Kreditoren 70000)',
    outgoingLabel: 'Ausgangsrechnungen (Debitoren 10000)',
    sellerLabel: 'Rechnungssteller',
    buyerLabel: 'Rechnungsempfänger',
    invoiceNoLabel: 'Rechnungsnummer',
    issueDateLabel: 'Rechnungsdatum',
    dueDateLabel: 'Fällig am',
    buyerRefLabel: 'Leitweg-ID / Ref.',
    paymentLabel: 'Zahlungsdaten & Bankverbindung',
    linePos: 'Pos.',
    lineDesc: 'Leistung / Beschreibung',
    lineQty: 'Menge',
    linePrice: 'Einzelpreis',
    lineVat: 'USt.',
    lineTotal: 'Netto',
    netLabel: 'Summe Netto',
    vatLabel: 'Umsatzsteuer',
    grossLabel: 'Gesamtbetrag Brutto',
    duePayableLabel: 'Offener Zahlbetrag',
    noErrorsText: 'Alle geprüften EN 16931 Pflichtfelder & Steuer-Summen sind mathematisch korrekt (Vorsteuerabzug formal unauffällig).',
    extractionDetails: 'PDF/A-3 Extraktionsdiagnose',
    copyXmlBtn: 'XML kopieren',
    copiedText: 'Kopiert!',
    downloadXmlBtn: 'XML speichern',
  },
  fr: {
    langAttr: 'fr-FR',
    navTools: 'Lecteur & Validateur',
    navPricing: 'Tarifs (€39 / €99)',
    navStandards: 'Obligation 2026–2027',
    navFaq: 'FAQ',
    privacyBadge: '100% Local dans votre navigateur • Zéro envoi cloud • Conforme RGPD',
    heroTitlePre: 'Lisez, vérifiez et exportez vos ',
    heroTitleAccent: 'Factur-X, XRechnung & Peppol hors-ligne',
    heroSubtitle:
      'Extrayez le XML des PDF/A-3, générez un PDF lisible à partir d’un XML pur et exportez vos lots vers Excel ou DATEV sans jamais envoyer vos factures sur un serveur externe. Paiement unique, zéro abonnement.',
    dropTitle: 'Déposez vos factures PDF/A-3 ou XML ici (un fichier ou un lot entier)',
    dropSubtitle: 'Factur-X 1.0/1.10, ZUGFeRD 2.x, XRechnung 3.0 & Peppol BIS 3.0 (Belgique / UE)',
    chooseFiles: 'Choisir des fichiers',
    loadDemoBtn: 'Charger 5 factures démo UE (avec cas d’erreur)',
    clearBtn: 'Effacer',
    strictToggle: 'Mode strict XRechnung (BT-10 obligatoire)',
    btToggle: 'Afficher les codes BT EN 16931',
    tabVisual: 'Facture lisible',
    tabAudit: 'Contrôle EN 16931 & TVA',
    tabXml: 'XML extrait',
    exportPdfBtn: 'Télécharger PDF A4 imprimable',
    exportDatevBtn: 'Export DATEV (.csv)',
    exportSummaryBtn: 'Synthèse Excel (;)',
    exportLinesBtn: 'Lignes (.csv)',
    exportJsonBtn: 'Rapport (.json)',
    batchTitle: 'Synthèse du lot',
    validLabel: 'Conformes',
    invalidLabel: 'Erreurs',
    totalGrossLabel: 'Total TTC',
    freeCapNotice: (shown, total) =>
      `Aperçu gratuit : l'export inclut les ${shown} premières factures sur ${total}. Passez à Pro (€39 paiement unique, sans abonnement) pour traiter des lots illimités.`,
    unlockProBtn: 'Débloquer Pro (€39 unique) →',
    unlockTeamBtn: 'Cabinet / Équipe (€99)',
    haveKeyBtn: 'J’ai déjà une clé de licence',
    keyPlaceholder: 'Collez votre clé de licence…',
    activateBtn: 'Activer',
    proActiveBadge: 'Pro actif (exports de lots illimités)',
    datevSettingsTitle: 'Paramètres export comptable DATEV / UE',
    incomingLabel: 'Factures fournisseurs (Achats)',
    outgoingLabel: 'Factures clients (Ventes)',
    sellerLabel: 'Fournisseur',
    buyerLabel: 'Client',
    invoiceNoLabel: 'N° Facture',
    issueDateLabel: 'Date émission',
    dueDateLabel: 'Échéance',
    buyerRefLabel: 'Réf. acheteur',
    paymentLabel: 'Coordonnées bancaires & règlement',
    linePos: 'N°',
    lineDesc: 'Désignation',
    lineQty: 'Qté',
    linePrice: 'Prix unit.',
    lineVat: 'TVA',
    lineTotal: 'Total HT',
    netLabel: 'Total HT',
    vatLabel: 'Total TVA',
    grossLabel: 'Total TTC',
    duePayableLabel: 'Net à payer',
    noErrorsText: 'Tous les champs obligatoires EN 16931 et les calculs de TVA sont cohérents.',
    extractionDetails: 'Diagnostic d’extraction PDF/A-3',
    copyXmlBtn: 'Copier XML',
    copiedText: 'Copié !',
    downloadXmlBtn: 'Enregistrer XML',
  },
  en: {
    langAttr: 'en',
    navTools: 'Viewer & Validator',
    navPricing: 'Pricing (€39 / €99)',
    navStandards: '2026–2027 Mandates',
    navFaq: 'FAQ',
    privacyBadge: '100% Browser-Local • Zero Cloud Uploads • GDPR / DSGVO Safe • Works Offline',
    heroTitlePre: 'Validate, View as PDF & Batch Export ',
    heroTitleAccent: 'Peppol, XRechnung, ZUGFeRD & Factur-X',
    heroSubtitle:
      'Built for Belgian Peppol BIS 3.0 (UBL 2.1), German 2027 XRechnung/ZUGFeRD, and French Factur-X mandates. Zero uploads, cross-platform (Windows/macOS/Linux), one-time license — no monthly accounting SaaS.',
    dropTitle: 'Drop PDF/A-3 or XML e-invoices here — single files or full monthly batches',
    dropSubtitle: 'Supports Peppol BIS 3.0 (UBL 2.1), XRechnung 3.0, ZUGFeRD 2.x & Factur-X 1.10',
    chooseFiles: 'Select Files',
    loadDemoBtn: 'Load 5 EU Demo Invoices (DE / FR / BE + Error)',
    clearBtn: 'Clear',
    strictToggle: 'Strict German XRechnung mode (require BT-10 Leitweg-ID)',
    btToggle: 'Show EN 16931 BT Tags',
    tabVisual: 'Readable Invoice',
    tabAudit: 'EN 16931 & VAT Audit',
    tabXml: 'Extracted XML',
    exportPdfBtn: 'Export Printable A4 PDF',
    exportDatevBtn: 'DATEV CSV (EXTF)',
    exportSummaryBtn: 'Excel Summary CSV',
    exportLinesBtn: 'Line Items CSV',
    exportJsonBtn: 'Audit JSON',
    batchTitle: 'Batch Audit Overview',
    validLabel: 'Valid',
    invalidLabel: 'Errors',
    totalGrossLabel: 'Gross Total',
    freeCapNotice: (shown, total) =>
      `Free preview exports the first ${shown} of ${total} invoices. Unlock unlimited batch exports and offline accounting files with Pro (€39 one-time — no subscription).`,
    unlockProBtn: 'Unlock Pro (€39 Once) →',
    unlockTeamBtn: 'Practice / Team (€99)',
    haveKeyBtn: 'Enter license key',
    keyPlaceholder: 'Paste your Creem license key…',
    activateBtn: 'Activate',
    proActiveBadge: 'Pro Active (Unlimited Batch Export)',
    datevSettingsTitle: 'German DATEV EXTF Export Options',
    incomingLabel: 'Incoming / Purchases (70000)',
    outgoingLabel: 'Outgoing / Sales (10000)',
    sellerLabel: 'Seller',
    buyerLabel: 'Buyer',
    invoiceNoLabel: 'Invoice No.',
    issueDateLabel: 'Issue Date',
    dueDateLabel: 'Due Date',
    buyerRefLabel: 'Buyer Reference',
    paymentLabel: 'Payment & Bank Details',
    linePos: 'Pos.',
    lineDesc: 'Description',
    lineQty: 'Qty',
    linePrice: 'Unit Price',
    lineVat: 'VAT',
    lineTotal: 'Line Total',
    netLabel: 'Net Total',
    vatLabel: 'VAT Total',
    grossLabel: 'Gross Total',
    duePayableLabel: 'Due Payable',
    noErrorsText: 'All checked EN 16931 mandatory business terms and VAT math rules passed with zero errors.',
    extractionDetails: 'PDF/A-3 Stream Extraction Diagnostics',
    copyXmlBtn: 'Copy XML',
    copiedText: 'Copied!',
    downloadXmlBtn: 'Save XML',
  },
};
