# RechnungLokal — 100% Browser-Local EU E-Invoice Viewer, Validator, A4 PDF & DATEV CSV Exporter

> **Live Web App (DE / FR / EN)**: [https://rechnunglokal.me](https://rechnunglokal.me) · **Zero Cloud Upload (DSGVO / RGPD Safe)** · **Windows, macOS & Linux**

RechnungLokal is a 100% browser-local European B2B e-invoicing workbench built for the **2026–2027 Germany (`E-Rechnungspflicht`), France (`Factur-X`), and Belgium (`Peppol BIS 3.0`) mandates**.

Every PDF/A-3 FlateDecode decompression, XML parse, EN 16931 VAT arithmetic check, A4 vector PDF render, and DATEV EXTF / Excel CSV export executes strictly inside your local browser memory — **0 bytes ever leave your device**.

## Supported Standards
- **ZUGFeRD 2.x** (PDF/A-3 hybrid extraction + CII XML)
- **XRechnung 3.0** (CII & UBL 2.1 + strict German `BT-10` Leitweg-ID / `BR-DE-15` check)
- **Factur-X 1.0 / 1.10** (France PDF/A-3 hybrid & XML)
- **Peppol BIS Billing 3.0 (`UBL 2.1` Invoice & CreditNote)** (Belgium & EU cross-border, `BT-34` / `BT-49` EndpointID check)

## Key Capabilities
1. **Readable Visual Invoice + Optional EN 16931 BT Tags (`BT-1` … `BT-115`)** — inspect seller/buyer addresses, VAT IDs, line items, IBAN/BIC, and totals cleanly.
2. **1-Click Printable A4 Vector PDF from Pure XML** — convert pure XRechnung / Peppol XML files into clean, printable German/French/English A4 vector PDFs locally (zero Linux/Electron rendering bugs).
3. **EN 16931 & Input VAT (`Vorsteuerabzug`) Audit** — checks `BR-02`…`BR-15`, `BR-DE-15`, `BR-CO-10`, `BR-CO-14`, `BR-CO-15`, `BR-CO-16`, `BR-S-09`, and separates PDF stream extraction from EN 16931 conformance.
4. **Native German DATEV EXTF Buchungsstapel CSV & EU Excel CSV** — UTF-8 BOM, semicolon delimiter, German comma decimals, `DDMM` Belegdatum, `SKR03` / `SKR04` accounts, and automatic `BU-Schlüssel` mapping.

## Development & Tests
```bash
npm install
npm run typecheck
npm run build
npm test
```
