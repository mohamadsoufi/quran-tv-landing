/* Sync between the website and the phone app: one scan, both sides end up the same.
   The computer shows a code; the phone reads the computer's data, merges, and sends the result
   back. Everything that travels is encrypted with a key that lives only in the code, and the
   relay (relay/worker.mjs) forgets each half as soon as it is read. */
(function(){
'use strict';

// what travels. Theme, size, layout, the city and the adhan stay each device's own
const SETS = ['bm', 'ayahHighlights', 'recFavs', 'playlist', 'visited'];
const MAPS = ['mistakes', 'tilawaMistakes', 'dailyGoals'];
const SETTINGS = ['page', 'lang', 'latinNums', 'pgnum', 'bands', 'bold', 'tajweed', 'corrector', 'tasmeeMode',
                  'reciter', 'tafsirEdition', 'trLang', 'trShow', 'wordLang', 'wordLangV'];
const KEYS = SETS.concat(MAPS, SETTINGS);
const RAW = ['lang'];                          // kept as plain text, not as JSON
const LIMITS = {visited: 10, playlist: 50};
const BASES = 4;                               // past syncs the phone remembers

/* ---------- merging ---------- */
const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const stable = v => Array.isArray(v) ? '[' + v.map(stable).join() + ']'
  : isMap(v) ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join() + '}'
  : String(JSON.stringify(v));
const same = (a, b) => stable(a) === stable(b);
const idOf = v => isMap(v) ? stable([v.s, v.a, v.e, v.r]) : stable(v);

/* base is what both sides held after their last sync (undefined: never synced). A side that
   still matches it has not changed, so the other side's change, a deletion included, wins. */
function merge(base, mine, theirs, name){
  if (same(mine, theirs)) return mine;
  if (base !== undefined && same(mine, base)) return theirs;
  if (base !== undefined && same(theirs, base)) return mine;
  if (mine === undefined) return theirs;       // changed on one side, deleted on the other: keep it
  if (theirs === undefined) return mine;
  if (SETS.includes(name) || name === 'kinds') return mergeSet(base, mine, theirs, name);
  if (name === 'history') return Array.from({length: Math.max(mine.length, theirs.length)},
    (_, i) => merge(base && base[i], mine[i], theirs[i]) ?? null);
  if (isMap(mine) && isMap(theirs)){
    const out = {};
    for (const key of new Set(Object.keys(mine).concat(Object.keys(theirs)))){
      const value = merge(isMap(base) ? base[key] : undefined, mine[key], theirs[key], key);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  if (typeof mine === 'number' && typeof theirs === 'number' && !SETTINGS.includes(name)) return Math.max(mine, theirs);
  return mine;                                 // a real clash: the phone's choice stands
}

function mergeSet(base, mine, theirs, name){
  const ids = list => new Set((list || []).map(idOf));
  const old = ids(base), a = ids(mine), b = ids(theirs);
  const kept = id => (a.has(id) && b.has(id)) || !old.has(id);
  // recent visits are ordered by time, so the two lists take turns
  const all = name === 'visited'
    ? Array.from({length: Math.max(mine.length, theirs.length)}, (_, i) => [mine[i], theirs[i]]).flat()
    : mine.concat(theirs);
  const seen = new Set(), out = [];
  for (const item of all){
    if (item === undefined) continue;
    const id = idOf(item);
    if (!seen.has(id) && kept(id)) out.push(item);
    seen.add(id);
  }
  return out.slice(0, LIMITS[name]);
}

/* ---------- the tracker's goals, matched by what they are rather than by where they sit ---------- */
const goalKey = g => g.id >= 0 ? 'p' + g.id : 'c' + g.name;
const byKey = goals => Object.fromEntries(goals.map(g => {
  const {notify, ...goal} = g;                 // reminders are asked per device
  const history = (goal.history || []).slice();
  while (history.length && !history[history.length - 1]) history.pop();  // the tracker pads it daily
  return [goalKey(g), {...goal, history}];
}));
function openTracker(data, year){
  if (!data) return undefined;
  // a device that has not seen the new year yet files its goals under the old one
  const years = {...data.years, [data.year]: data.goals};
  const current = years[year] || [];
  delete years[year];
  return {year, optIn: !!data.optIn, goals: byKey(current),
    years: Object.fromEntries(Object.entries(years).map(([y, goals]) => [y, byKey(goals)]))};
}
// back to the tracker's shape. Each device numbers its own goals, so two may claim one number
function closeTracker(tracker){
  const list = goals => {
    const used = new Set();
    let free = -1;
    return Object.values(goals || {}).map(g => {
      let id = g.id;
      if (used.has(id)){ while (used.has(free)) free--; id = free; }
      used.add(id);
      return {...g, id};
    });
  };
  return {year: tracker.year, optIn: tracker.optIn, goals: list(tracker.goals),
    years: Object.fromEntries(Object.entries(tracker.years || {}).map(([y, goals]) => [y, list(goals)]))};
}

function mergeData(base, mine, theirs){
  const year = Math.max(...[mine, theirs].map(d => d.dailyGoals?.year || 0));
  const open = data => !data ? undefined : data.dailyGoals
    ? {...data, dailyGoals: openTracker(data.dailyGoals, year)} : data;
  const out = merge(open(base), open(mine), open(theirs)) || {};
  if (out.dailyGoals) out.dailyGoals = closeTracker(out.dailyGoals);
  return out;
}

/* ---------- reading and writing this device ---------- */
// what arrives is drawn into pages, so no text may carry markup or end an attribute
const SAFE = {'<': '‹', '>': '›', '"': '”', "'": '’', '`': '‘'};
function clean(v){
  if (typeof v === 'string') return v.replace(/[<>"'`]/g, c => SAFE[c]);
  if (Array.isArray(v)) return v.map(clean);
  if (isMap(v)) return Object.fromEntries(Object.entries(v)
    .filter(([k]) => k !== '__proto__').map(([k, x]) => [clean(k), clean(x)]));
  return v;
}
function valid(data){
  if (!isMap(data)) return false;
  return Object.entries(data).every(([key, v]) => KEYS.includes(key) &&
    (SETS.includes(key) ? Array.isArray(v) && v.every(x => x !== null) :
     key === 'dailyGoals' ? isMap(v) && Number.isInteger(v.year) && Array.isArray(v.goals) &&
       Object.values(v.years || {}).concat([v.goals]).every(goals => Array.isArray(goals) && goals.every(g =>
         isMap(g) && Number.isInteger(g.id) && Array.isArray(g.history))) :
     MAPS.includes(key) ? isMap(v) && Object.values(v).every(x => x !== null) : true));
}
function collect(storage){
  const data = {};
  for (const key of KEYS){
    const text = storage.getItem('qtv.' + key);
    if (text === null) continue;
    try { data[key] = RAW.includes(key) ? text : JSON.parse(text); } catch {}
  }
  return clean(data);
}
function apply(storage, data){
  let mine = {};
  try { mine = JSON.parse(storage.getItem('qtv.dailyGoals')) || {}; } catch {}
  for (const [key, value] of Object.entries(data)){
    let next = value;
    if (key === 'dailyGoals'){
      const reminders = new Map((mine.goals || []).filter(g => g.notify).map(g => [goalKey(g), g.times]));
      next = {...value, goals: value.goals.map(g => {
        const key = goalKey(g);
        // Turning reminders off elsewhere clears the schedule on that device.
        const times = g.times?.length ? g.times : reminders.get(key) || [];
        return {...g, notify: reminders.has(key), times};
      })};
    }
    storage.setItem('qtv.' + key, RAW.includes(key) ? String(next) : JSON.stringify(next));
  }
}

/* ---------- the trip through the relay ---------- */
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const random = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const CODE = /^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;
const newCode = () => random(16) + '.' + random(32);

const piped = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const keyOf = code => crypto.subtle.importKey('raw', unb64(CODE.exec(code)[2]), 'AES-GCM', false, ['encrypt', 'decrypt']);
// the slot is signed with the bytes, so one half cannot be handed back as the other
const cipher = (iv, slot) => ({name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(slot)});
async function seal(code, slot, value){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = await piped(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'));
  const sealed = new Uint8Array(await crypto.subtle.encrypt(cipher(iv, slot), await keyOf(code), packed));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv); out.set(sealed, 12);
  return out;
}
async function open(code, slot, bytes){
  const packed = await crypto.subtle.decrypt(cipher(bytes.slice(0, 12), slot), await keyOf(code), bytes.slice(12));
  const value = JSON.parse(new TextDecoder().decode(await piped(packed, new DecompressionStream('gzip'))));
  if (!valid(value.data)) throw Error('sync: unreadable data');
  return {stamp: String(value.stamp || ''), data: clean(value.data)};
}

const address = (relay, code, slot) => relay + CODE.exec(code)[1] + '/' + slot;
async function put(relay, code, slot, value){
  const answer = await fetch(address(relay, code, slot), {method: 'PUT', body: await seal(code, slot, value)});
  if (!answer.ok) throw Error('sync: relay ' + answer.status);
}
async function take(relay, code, slot){
  const answer = await fetch(address(relay, code, slot), {cache: 'no-store'});
  if (answer.status === 404) return null;
  if (!answer.ok) throw Error('sync: relay ' + answer.status);
  return open(code, slot, new Uint8Array(await answer.arrayBuffer()));
}

/* the computer: leave its data under a fresh code, then wait for the merged copy */
async function offer(relay, code, storage){
  await put(relay, code, 'a', {stamp: storage.getItem('qtv.syncStamp') || '', data: collect(storage)});
}
async function receive(relay, code, storage){
  const back = await take(relay, code, 'b');
  if (!back) return false;
  apply(storage, back.data);
  storage.setItem('qtv.syncStamp', back.stamp);      // proof, next time, that this merge arrived here
  return true;
}
/* the phone: take, merge, keep, send back. false: the code is used up or too old */
async function answer(relay, code, storage){
  const theirs = await take(relay, code, 'a');
  if (!theirs) return false;
  let bases = [];
  try { bases = JSON.parse(storage.getItem('qtv.syncBases')) || []; } catch {}
  // only the base the computer proves it has: a merge it never received deletes nothing
  const base = bases.find(b => b.stamp === theirs.stamp);
  const data = mergeData(base && base.data, collect(storage), theirs.data);
  const stamp = random(12);
  apply(storage, data);
  try {
    storage.setItem('qtv.syncBases', JSON.stringify([{stamp, data}].concat(base ? [base] : [],
      bases.filter(b => b !== base)).slice(0, BASES)));
  } catch {}                                          // no room: the next sync only adds
  await put(relay, code, 'b', {stamp, data});
  return true;
}

globalThis.qtvSync = {CODE, newCode, offer, receive, answer, mergeData, collect, apply, seal, open};
})();
