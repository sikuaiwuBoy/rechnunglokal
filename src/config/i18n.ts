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
    navTools: 'Prüfer',
    navPricing: 'Lizenzen',
    navStandards: 'Fristen 2027',
    navFaq: 'Fragen',
    privacyBadge: 'Lokal im Browser · kein Server-Upload · läuft auch ohne Internet',
    heroTitlePre: 'E-Rechnungen direkt im Browser prüfen, drucken und nach ',
    heroTitleAccent: 'DATEV exportieren.',
    heroSubtitle:
      'Öffnet ZUGFeRD 2.x, XRechnung 3.0, Factur-X und Peppol UBL 2.1 ausschließlich im Arbeitsspeicher Ihres Rechners. Einzelbelege und A4-PDF-Druck bleiben dauerhaft kostenlos.',
    dropTitle: 'PDF/A-3- oder XML-Rechnungen hier ablegen',
    dropSubtitle: 'Einzeldateien oder ganze Monatsordner (ZUGFeRD, XRechnung CII/UBL, Factur-X, Peppol)',
    chooseFiles: 'Dateien wählen',
    loadDemoBtn: '5 Musterrechnungen laden',
    clearBtn: 'Zurücksetzen',
    strictToggle: 'Strenge XRechnung-Prüfung (BT-10 Leitweg-ID)',
    btToggle: 'EN-16931-BT-Nummern einblenden',
    tabVisual: 'Rechnungsansicht',
    tabAudit: 'Prüfprotokoll',
    tabXml: 'XML-Quelltext',
    exportPdfBtn: 'A4-PDF speichern',
    exportDatevBtn: 'DATEV EXTF (.csv)',
    exportSummaryBtn: 'Excel-Übersicht',
    exportLinesBtn: 'Positionen (.csv)',
    exportJsonBtn: 'Bericht (.json)',
    batchTitle: 'Stapelübersicht',
    validLabel: 'konform',
    invalidLabel: 'Auffälligkeiten',
    totalGrossLabel: 'Brutto gesamt',
    freeCapNotice: (shown, total) =>
      `Kostenlose Vorschau: Export enthält die ersten ${shown} von ${total} Rechnungen. Mit der einmaligen Pro-Lizenz (39 €, kein Abo) exportieren Sie beliebige Monatsstapel ohne Limit.`,
    unlockProBtn: 'Pro freischalten (39 €)',
    unlockTeamBtn: 'Kanzlei (99 €)',
    haveKeyBtn: 'Lizenzschlüssel eingeben',
    keyPlaceholder: 'Lizenzschlüssel einfügen…',
    activateBtn: 'Aktivieren',
    proActiveBadge: 'Pro-Lizenz aktiv',
    datevSettingsTitle: 'DATEV-Export',
    incomingLabel: 'Eingang (Kreditoren 70000)',
    outgoingLabel: 'Ausgang (Debitoren 10000)',
    sellerLabel: 'Rechnungssteller',
    buyerLabel: 'Rechnungsempfänger',
    invoiceNoLabel: 'Rechnungsnummer',
    issueDateLabel: 'Rechnungsdatum',
    dueDateLabel: 'Fällig am',
    buyerRefLabel: 'Leitweg-ID / Referenz',
    paymentLabel: 'Zahlungsverbindung',
    linePos: 'Pos.',
    lineDesc: 'Bezeichnung',
    lineQty: 'Menge',
    linePrice: 'Einzelpreis',
    lineVat: 'USt.',
    lineTotal: 'Netto',
    netLabel: 'Summe Netto',
    vatLabel: 'Umsatzsteuer',
    grossLabel: 'Gesamtbetrag Brutto',
    duePayableLabel: 'Zahlbetrag',
    noErrorsText: 'Alle geprüften Pflichtfelder und Steuersummen nach EN 16931 sind rechnerisch stimmig.',
    extractionDetails: 'PDF/A-3-Extraktionsprotokoll',
    copyXmlBtn: 'XML kopieren',
    copiedText: 'Kopiert',
    downloadXmlBtn: 'XML speichern',
  },
  fr: {
    langAttr: 'fr-FR',
    navTools: 'Lecteur',
    navPricing: 'Licences',
    navStandards: 'Calendrier 2027',
    navFaq: 'Questions',
    privacyBadge: 'Traitement local dans le navigateur · aucun envoi serveur · RGPD',
    heroTitlePre: 'Lire, vérifier et exporter vos ',
    heroTitleAccent: 'Factur-X, XRechnung et Peppol localement.',
    heroSubtitle:
      'Extrait le XML des PDF/A-3, génère un PDF A4 imprimable à partir d’un XML pur et prépare vos exports Excel ou DATEV directement sur votre poste. Gratuit à l’unité, sans abonnement.',
    dropTitle: 'Déposez vos factures PDF/A-3 ou XML ici',
    dropSubtitle: 'Fichier unique ou lot mensuel (Factur-X, ZUGFeRD 2.x, XRechnung 3.0, Peppol UBL 2.1)',
    chooseFiles: 'Sélectionner des fichiers',
    loadDemoBtn: 'Charger 5 factures d’exemple',
    clearBtn: 'Effacer',
    strictToggle: 'Mode strict XRechnung (BT-10 requis)',
    btToggle: 'Afficher les codes BT EN 16931',
    tabVisual: 'Aperçu facture',
    tabAudit: 'Contrôle EN 16931',
    tabXml: 'Source XML',
    exportPdfBtn: 'Enregistrer PDF A4',
    exportDatevBtn: 'DATEV EXTF (.csv)',
    exportSummaryBtn: 'Synthèse Excel',
    exportLinesBtn: 'Lignes (.csv)',
    exportJsonBtn: 'Rapport (.json)',
    batchTitle: 'Synthèse du lot',
    validLabel: 'conformes',
    invalidLabel: 'anomalies',
    totalGrossLabel: 'Total TTC',
    freeCapNotice: (shown, total) =>
      `Aperçu gratuit : l’export inclut les ${shown} premières factures sur ${total}. La licence Pro (39 €, paiement unique) débloque les lots illimités sans abonnement.`,
    unlockProBtn: 'Licence Pro (39 €)',
    unlockTeamBtn: 'Cabinet (99 €)',
    haveKeyBtn: 'Saisir une clé de licence',
    keyPlaceholder: 'Collez votre clé de licence…',
    activateBtn: 'Activer',
    proActiveBadge: 'Licence Pro active',
    datevSettingsTitle: 'Export comptable',
    incomingLabel: 'Achats (Fournisseurs 70000)',
    outgoingLabel: 'Ventes (Clients 10000)',
    sellerLabel: 'Fournisseur',
    buyerLabel: 'Client',
    invoiceNoLabel: 'N° de facture',
    issueDateLabel: 'Date d’émission',
    dueDateLabel: 'Échéance',
    buyerRefLabel: 'Référence acheteur',
    paymentLabel: 'Coordonnées bancaires',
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
    noErrorsText: 'Les champs obligatoires EN 16931 et les calculs de TVA vérifiés sont cohérents.',
    extractionDetails: 'Journal d’extraction PDF/A-3',
    copyXmlBtn: 'Copier le XML',
    copiedText: 'Copié',
    downloadXmlBtn: 'Enregistrer le XML',
  },
  en: {
    langAttr: 'en',
    navTools: 'Viewer',
    navPricing: 'Licensing',
    navStandards: '2027 Mandates',
    navFaq: 'FAQ',
    privacyBadge: 'Runs locally in browser memory · zero file uploads · works offline',
    heroTitlePre: 'Inspect, print, and batch export ',
    heroTitleAccent: 'Peppol, XRechnung, ZUGFeRD, and Factur-X locally.',
    heroSubtitle:
      'Parses XML and PDF/A-3 e-invoices directly on your machine without sending supplier records to a third-party server. Free for single invoices; one-time license for monthly batch exports.',
    dropTitle: 'Drop PDF/A-3 or XML e-invoices here',
    dropSubtitle: 'Single files or monthly folders (Peppol BIS 3.0 UBL 2.1, XRechnung 3.0, ZUGFeRD 2.x, Factur-X)',
    chooseFiles: 'Select files',
    loadDemoBtn: 'Load 5 sample invoices',
    clearBtn: 'Clear',
    strictToggle: 'Strict German XRechnung check (require BT-10)',
    btToggle: 'Show EN 16931 BT tags',
    tabVisual: 'Invoice view',
    tabAudit: 'Audit log',
    tabXml: 'XML source',
    exportPdfBtn: 'Save A4 PDF',
    exportDatevBtn: 'DATEV EXTF (.csv)',
    exportSummaryBtn: 'Excel summary',
    exportLinesBtn: 'Line items (.csv)',
    exportJsonBtn: 'Audit (.json)',
    batchTitle: 'Batch summary',
    validLabel: 'valid',
    invalidLabel: 'issues',
    totalGrossLabel: 'Gross total',
    freeCapNotice: (shown, total) =>
      `Free preview exports the first ${shown} of ${total} invoices. A one-time Pro license (€39, no subscription) unlocks unlimited monthly batches.`,
    unlockProBtn: 'Pro license (€39)',
    unlockTeamBtn: 'Practice (€99)',
    haveKeyBtn: 'Enter license key',
    keyPlaceholder: 'Paste license key…',
    activateBtn: 'Activate',
    proActiveBadge: 'Pro license active',
    datevSettingsTitle: 'DATEV export',
    incomingLabel: 'Incoming / Purchases (70000)',
    outgoingLabel: 'Outgoing / Sales (10000)',
    sellerLabel: 'Seller',
    buyerLabel: 'Buyer',
    invoiceNoLabel: 'Invoice no.',
    issueDateLabel: 'Issue date',
    dueDateLabel: 'Due date',
    buyerRefLabel: 'Buyer reference',
    paymentLabel: 'Payment details',
    linePos: 'Pos.',
    lineDesc: 'Description',
    lineQty: 'Qty',
    linePrice: 'Unit price',
    lineVat: 'VAT',
    lineTotal: 'Net',
    netLabel: 'Net total',
    vatLabel: 'VAT',
    grossLabel: 'Gross total',
    duePayableLabel: 'Amount due',
    noErrorsText: 'All checked EN 16931 mandatory fields and VAT calculations match.',
    extractionDetails: 'PDF/A-3 extraction log',
    copyXmlBtn: 'Copy XML',
    copiedText: 'Copied',
    downloadXmlBtn: 'Save XML',
  },
};
