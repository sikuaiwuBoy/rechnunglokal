#!/usr/bin/env node
/**
 * Submits all 11 RechnungLokal localized URLs to IndexNow (Bing, Yandex, Seznam, Naver, etc.)
 * Run right after https://rechnunglokal.me/ is live with HTTP 200.
 */
const HOST = 'rechnunglokal.me';
const KEY = 'rl2027euinvoiceindexnowkey9842';
const URLS = [
  `https://${HOST}/`,
  `https://${HOST}/xrechnung-als-pdf/`,
  `https://${HOST}/zugferd-datev-csv/`,
  `https://${HOST}/quba-viewer-alternative/`,
  `https://${HOST}/fr/`,
  `https://${HOST}/fr/factur-x-excel/`,
  `https://${HOST}/en/`,
  `https://${HOST}/en/peppol-ubl-viewer-belgium/`,
  `https://${HOST}/impressum/`,
  `https://${HOST}/datenschutz/`,
  `https://${HOST}/agb/`,
];

async function main() {
  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: `https://${HOST}/${KEY}.txt`,
    urlList: URLS,
  };
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  console.log(`INDEXNOW_STATUS=${res.status} urls=${URLS.length} body=${text.slice(0, 160)}`);
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
