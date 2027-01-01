# RechnungLokal

![RechnungLokal preview](public/og-rechnunglokal.png)

Browser-local viewer, validator, printable A4 PDF renderer, and DATEV EXTF / Excel CSV exporter for European B2B e-invoices.

Live app (DE / FR / EN): https://rechnunglokal.me

## Why this exists

Receiving a raw `.xml` XRechnung or auditing dozens of ZUGFeRD / Factur-X PDFs at month-end usually leaves two awkward choices: upload sensitive supplier invoices to a cloud validator, or fight desktop viewers that only open one file at a time and don't export printable PDFs or DATEV CSVs.

RechnungLokal runs entirely inside local browser memory (you can turn off Wi-Fi after the page loads). Nothing is uploaded to a server.

## What it handles

- **ZUGFeRD 2.x** — extracts embedded XML from PDF/A-3 streams (FlateDecode, ignoring XMP metadata)
- **XRechnung 3.0** — CII and UBL 2.1, including optional strict `BT-10` Leitweg-ID (`BR-DE-15`) check
- **Factur-X 1.0 / 1.10** — French hybrid PDF/A-3 and XML
- **Peppol BIS Billing 3.0 (UBL 2.1)** — Invoice and CreditNote, including `BT-34` / `BT-49` EndpointID checks
- **A4 vector PDF export** — renders pure XML into a printable DIN A4 PDF via `pdf-lib` with optional EN 16931 `BT-*` tags
- **DATEV EXTF & Excel CSV** — UTF-8 BOM, semicolon delimiter, German comma decimals, `DDMM` dates, `SKR03` / `SKR04` accounts, and `BU-Schlüssel` mapping

Note: automated EN 16931 arithmetic and structural checks help catch everyday bookkeeping mistakes, but this tool is not a substitute for tax advice or official KoSIT certification.

## Local development

```bash
npm install
npm run typecheck
npm run build
npm test
```

## License & contact

Core web app and parsers are released under the [MIT License](LICENSE). Single invoices and printable A4 PDF exports are free permanently on [rechnunglokal.me](https://rechnunglokal.me); a separate paid offline desktop / unlimited batch Pro edition (`39 €` single / `99 €` team one-time) is also offered on the site.

Maintained by `oujindo` (RechnungLokal) — questions or edge-case XML/PDF reports: `kontakt@rechnunglokal.me`
