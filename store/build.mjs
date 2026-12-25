// Writes store/apple/store.config.json (for `eas metadata:push`) and store/google/en-US/*.txt (to paste into Play Console).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { apple, description, feature, google, shots } from './listing.mjs';

const here = path.dirname(url.fileURLToPath(import.meta.url)), bad = [];
const max = (what, text, n, count = [...text].length) => { if (!text || count > n) bad.push(`${what}: ${count} of ${n}`); };
max('Apple name', apple.title, 30); max('Apple subtitle', apple.subtitle, 30); max('Apple promo text', apple.promoText, 170); max('Description', description, 4000);
max('Apple keywords (bytes)', apple.keywords.join(','), 100, Buffer.byteLength(apple.keywords.join(',')));
max('Google name', google.title, 30); max('Google short description', google.short, 80);
if (shots.length < 4 || shots.length > 8) bad.push(`Pictures: ${shots.length}, Google takes 4 to 8 for promotion`);
for (const s of [...shots, { id: 'feature', ...feature }]) max(`Alt text ${s.id}`, s.alt, 140);
for (const k of apple.keywords) if (k.length < 3) bad.push(`Keyword too short: ${k}`);
if (bad.length) { console.error('Over a store limit:\n  ' + bad.join('\n  ')); process.exit(1); }

const site = process.env.STORE_SITE?.replace(/\/$/, ''); // the public site, once there is one: https://example.com
const info = { title: apple.title, subtitle: apple.subtitle, promoText: apple.promoText, description, keywords: apple.keywords, ...(site && { supportUrl: `${site}/support`, privacyPolicyUrl: `${site}/privacy`, marketingUrl: site }) };
const none = ['contests', 'gamblingSimulated', 'horrorOrFearThemes', 'medicalOrTreatmentInformation', 'violenceCartoonOrFantasy', 'violenceRealistic', 'violenceRealisticProlongedGraphicOrSadistic', 'sexualContentGraphicAndNudity', 'sexualContentOrNudity', 'profanityOrCrudeHumor'];
const config = { configVersion: 0, apple: { info: { 'en-US': info }, categories: apple.categories, release: { automaticRelease: false, phasedRelease: true },
  advisory: { ...Object.fromEntries(none.map((k) => [k, 'NONE'])), alcoholTobaccoOrDrugUseOrReferences: 'INFREQUENT_OR_MILD', matureOrSuggestiveThemes: 'INFREQUENT_OR_MILD', gambling: false, unrestrictedWebAccess: false, kidsAgeBand: null } } };
const put = (f, t) => { const p = path.join(here, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t.endsWith('\n') ? t : t + '\n'); };
put('apple/store.config.json', JSON.stringify(config, null, 2));
put('google/en-US/title.txt', google.title); put('google/en-US/short_description.txt', google.short); put('google/en-US/full_description.txt', description);
put('google/en-US/alt_text.txt', [...shots, { id: 'feature graphic', ...feature }].map((s) => `${s.id}: ${s.alt}`).join('\n'));
console.log(`Store pages written. Name ${apple.title.length}/30, subtitle ${apple.subtitle.length}/30, promo ${apple.promoText.length}/170, keywords ${Buffer.byteLength(apple.keywords.join(','))}/100, short description ${google.short.length}/80, description ${description.length}/4000.${site ? '' : '\nNo site address yet: set STORE_SITE before sending Apple the support and privacy links it requires.'}`);
