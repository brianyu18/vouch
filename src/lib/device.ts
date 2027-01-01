// The parts of the phone Vouch asks for: photos, contacts, a rough place, and notifications.
import * as Contacts from 'expo-contacts/legacy';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { getLocales } from 'expo-localization';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { strFromU8, unzipSync } from 'fflate';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { Platform } from 'react-native';
import { act, call, toast } from './api';
import { supabase } from './supabase';
import { APP } from './words';

const uid = async () => (await supabase.auth.getSession()).data.session?.user.id;
const region = () => (getLocales()[0]?.regionCode || 'US') as CountryCode;
/** A number the way the server compares them: country code first, digits only. */
export const e164 = (raw: string) => parsePhoneNumberFromString(raw, region())?.number || null;

/** Picks a photo, shrinks it and strips where it was taken, then uploads it to this person's own folder. */
export async function pickPhoto(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (r.canceled) return null;
  const a = r.assets[0], big = Math.max(a.width || 0, a.height || 0), c = ImageManipulator.manipulate(a.uri);
  if (big > 1440 || !big) c.resize(a.width >= a.height ? { width: Math.min(1440, a.width || 1440) } : { height: 1440 });
  const out = await (await c.renderAsync()).saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  const id = await uid(), body = await (await fetch(out.uri)).arrayBuffer();
  const path = `${id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}.jpg`;
  const { error } = await supabase.storage.from('photos').upload(path, body, { contentType: 'image/jpeg' });
  if (error) { toast('That photo didn’t upload. Try again.'); return null; }
  return path;
}

export async function syncContacts(): Promise<boolean> {
  if (Platform.OS === 'web') { toast(`Open ${APP} on your phone to use your contacts`); return false; }
  const p = await Contacts.requestPermissionsAsync();
  if (!p.granted) { toast(`Contacts are off for ${APP}. You can turn them on in your phone’s settings.`); return false; }
  const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Emails] });
  const phones = new Set<string>(), emails = new Set<string>();
  for (const c of data) {
    c.phoneNumbers?.forEach((x) => { const n = x.number && e164(x.number); if (n) phones.add(n); });
    c.emails?.forEach((x) => x.email && emails.add(x.email.trim().toLowerCase()));
  }
  return !!(await act('sync_contacts', { p_phones: [...phones].slice(0, 6000), p_emails: [...emails].slice(0, 4000) }, (r) => (r.links ? `${r.links} ${r.links === 1 ? 'person' : 'people'} you know ${r.links === 1 ? 'is' : 'are'} here` : 'Connected. No one you know is here yet.')));
}

/** Reads handles out of Instagram's own export, whichever of its shapes the file has. */
export function readInstagram(files: { name: string; text: string }[]) {
  const handles = (v: any): string[] => {
    if (Array.isArray(v)) return v.flatMap(handles);
    if (!v || typeof v !== 'object') return [];
    if (Array.isArray(v.string_list_data)) return v.string_list_data.map((x: any) => x?.value || (typeof x?.href === 'string' ? x.href.replace(/\/+$/, '').split('/').pop() : '') || v.title).filter(Boolean);
    return Object.values(v).flatMap(handles);
  };
  const from: Set<string> = new Set(), to: Set<string> = new Set();
  let me = '';
  for (const f of files) {
    const base = f.name.split('/').pop() || '';
    if (!/\.json$/i.test(base)) continue;
    let j: any; try { j = JSON.parse(f.text); } catch { continue; }
    if (/^followers(_\d+)?\.json$/i.test(base)) handles(j).forEach((h) => from.add(h.toLowerCase()));
    else if (/^following(_\d+)?\.json$/i.test(base)) handles(j).forEach((h) => to.add(h.toLowerCase()));
    else if (/^personal_information\.json$/i.test(base)) me = /"Username":\s*\{[^}]*"value":\s*"([^"]+)"/.exec(f.text)?.[1] || me;
  }
  return { me, mutuals: [...from].filter((h) => to.has(h)), followers: from.size, following: to.size };
}
export async function pickInstagram() {
  const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: ['application/zip', 'application/x-zip-compressed', 'application/json'] });
  if (r.canceled) return null;
  const files: { name: string; text: string }[] = [];
  for (const a of r.assets) {
    if ((a.size || 0) > 60e6) { toast('That file is very big. Ask Instagram for followers and following only.'); return null; }
    const bytes = Platform.OS === 'web' && a.file ? new Uint8Array(await a.file.arrayBuffer()) : await new File(a.uri).bytes();
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) Object.entries(unzipSync(bytes, { filter: (f) => /(followers|following)(_\d+)?\.json$|personal_information\.json$/i.test(f.name) && f.originalSize < 40e6 })).forEach(([name, b]) => files.push({ name, text: strFromU8(b) }));
    else files.push({ name: a.name, text: strFromU8(bytes) });
  }
  const g = readInstagram(files);
  if (!g.followers || !g.following) { toast('That file has no followers and following in it. Pick the JSON format when you ask Instagram.'); return null; }
  return g;
}

export async function savePlace(quiet?: boolean): Promise<boolean> {
  const p = await Location.requestForegroundPermissionsAsync();
  if (!p.granted) { if (!quiet) toast(`Location is off for ${APP}. Distance filters need it.`); return false; }
  const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  // rounded before it leaves the phone: about half a mile, never a street
  await call('save_place', { p_lat: Math.round(l.coords.latitude * 100) / 100, p_lng: Math.round(l.coords.longitude * 100) / 100 });
  return true;
}

let token: string | null = null;
export async function startPush(ask = false): Promise<boolean> {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  try {
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && ask) p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return false;
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Your crew and matches', importance: Notifications.AndroidImportance.DEFAULT });
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return false; // set once the app has an Expo project
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await call('save_push', { p_token: token });
    return true;
  } catch { return false; }
}
export async function stopPush() { if (token) await call('drop_push', { p_token: token }).catch(() => {}); token = null; }

/** The address that opens an invite. With a web address set, the link works for people who don't have the app yet. */
const WEB = (process.env.EXPO_PUBLIC_LINK_BASE || '').replace(/\/+$/, '');
export const inviteLink = (code: string) => (WEB ? `${WEB}/join/${code}` : Linking.createURL(`/join/${code}`));
