// One "phone": the real app running in a page with no screen, tapped and typed into by what a person would read.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const out = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '../../.expo/walk');
const js = path.join(out, '_expo/static/js/web');
const code = fs.readdirSync(js).filter((f) => /^entry.*\.js$/.test(f)).map((f) => fs.readFileSync(path.join(js, f), 'utf8'))[0];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function phone(name, { at = '/', keep } = {}) {
  const errors = [], vc = new VirtualConsole();
  const note = (...a) => { const t = a.map((x) => x?.stack || String(x)).join(' '); if (!/not implemented|Could not parse CSS|useNativeDriver|props\.pointerEvents|"shadow\*"/i.test(t)) errors.push(t.slice(0, 700)); };
  vc.on('error', note); vc.on('jsdomError', (e) => note(e.detail || e));
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { url: 'http://localhost:8081' + at, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  Object.assign(w, { fetch: (u, o) => fetch(u, o), Headers, Request, Response, TextEncoder, TextDecoder, structuredClone, matchMedia: (q) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }), ResizeObserver: class { constructor(f) { this.f = f; } observe(el) { queueMicrotask(() => this.f([{ target: el, contentRect: { width: 390, height: 700, x: 0, y: 0, top: 0, left: 0 } }])); } unobserve() {} disconnect() {} }, IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} }, scrollTo() {} });
  Object.defineProperty(w, 'innerWidth', { value: 390 }); Object.defineProperty(w, 'innerHeight', { value: 844 });
  Object.defineProperty(w.document.documentElement, 'clientWidth', { value: 390 }); Object.defineProperty(w.document.documentElement, 'clientHeight', { value: 844 });
  for (const [k, v] of [['offsetWidth', 390], ['offsetHeight', 700]]) Object.defineProperty(w.HTMLElement.prototype, k, { configurable: true, get: () => v });
  w.HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 390, bottom: 700, width: 390, height: 700, toJSON() {} });
  // voice: two pretend ends that connect once each has heard the other's offer or answer
  w.RTCPeerConnection = class { signalingState = 'stable'; connectionState = 'new'; addTrack() {} close() { this.connectionState = 'closed'; } addIceCandidate() {} async createOffer() { return { type: 'offer', sdp: name }; } async createAnswer() { return { type: 'answer', sdp: name }; }
    async setLocalDescription(d) { this.localDescription = d; this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable'; this.check(); } async setRemoteDescription(d) { if (d.type === 'offer' && this.signalingState !== 'stable') throw new Error('both offered'); this.remoteDescription = d; this.signalingState = d.type === 'offer' ? 'have-remote-offer' : 'stable'; this.check(); }
    check() { if (this.localDescription && this.remoteDescription && this.signalingState === 'stable') { this.connectionState = 'connected'; setTimeout(() => this.onconnectionstatechange?.(), 10); } } };
  const mic = { enabled: true, stopped: false, stop() { this.stopped = true; } }; w.navigator.mediaDevices = { getUserMedia: async () => ({ getTracks: () => [mic], getAudioTracks: () => [mic] }) };
  if (keep) for (const [k, v] of Object.entries(keep)) w.localStorage.setItem(k, v);
  w.eval(code);

  // which of the app's own style names hide something; asking the page for computed styles is far too slow
  let rules = -1; const none = new Set();
  const gone = (e) => { let n = 0; for (const s of w.document.styleSheets) n += s.cssRules.length; if (n !== rules) { rules = n; for (const s of w.document.styleSheets) for (const r of [...s.cssRules].flatMap((r) => (r.cssRules?.length ? [...r.cssRules] : [r]))) if (r.style?.display === 'none') r.selectorText?.split(',').forEach((x) => none.add(x.trim().replace(/^\./, ''))); } return e.getAttribute('aria-hidden') === 'true' || e.style?.display === 'none' || [...e.classList].some((c) => none.has(c)); };
  const hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (gone(e)) return true; return false; };
  const text = () => { let t = ''; const go = (n) => { if (n.nodeType === 3) t += n.data; else if (n.nodeType === 1 && !gone(n)) { if (/^(INPUT|TEXTAREA)$/.test(n.tagName)) t += `[${n.placeholder}: ${n.value}] `; n.childNodes.forEach(go); if (n.tagName === 'DIV') t += ' | '; } }; go(w.document.body); return t.replace(/(\s*\|\s*)+/g, ' | '); };
  const find = (what, sel = '[role=button],[role=tab],[role=switch],button,a') => { const all = [...w.document.querySelectorAll(sel)].filter((e) => !hidden(e)), nm = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim(); return (typeof what === 'string' ? all.filter((e) => nm(e) === what).pop() || all.filter((e) => nm(e).includes(what)).pop() : all.filter((e) => what.test(nm(e))).pop()); };
  const until = async (fn, why, ms = 6000) => { const end = Date.now() + ms; for (;;) { const r = fn(); if (r) return r; if (Date.now() > end) throw new Error(`${name}: ${why}\n  at ${w.location.pathname}\n  on screen: ${text().slice(0, 1500)}\n  errors: ${errors.slice(0, 3).join('\n')}`); await wait(25); } };
  const me = {
    name, w, errors, text, wait, mic,
    path: () => w.location.pathname + w.location.search,
    see: (re, ms) => until(() => (typeof re === 'string' ? text().includes(re) : re.test(text())), `never saw ${re}`, ms),
    gone: (re, ms) => until(() => !(typeof re === 'string' ? text().includes(re) : re.test(text())), `still sees ${re}`, ms),
    async tap(what) {
      const el = await until(() => { const e = find(what); return e && e.getAttribute('aria-disabled') !== 'true' && e; }, `can’t tap ${what}`);
      const o = { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: 5, clientY: 5 };
      el.dispatchEvent(new w.MouseEvent('mousedown', { ...o, buttons: 1 })); el.dispatchEvent(new w.MouseEvent('mouseup', o)); el.dispatchEvent(new w.MouseEvent('click', o)); await wait(60);
    },
    async type(ph, v) {
      const el = await until(() => [...w.document.querySelectorAll('input,textarea')].filter((e) => !hidden(e) && (e.placeholder === ph || e.getAttribute('aria-label') === ph)).pop(), `no box ${ph}`);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(30);
    },
    can: (what) => { const e = find(what); return !!e && e.getAttribute('aria-disabled') !== 'true'; },
    store: () => Object.fromEntries(Object.entries({ ...w.localStorage })),
    close: () => { w.close(); },
  };
  return me;
}
