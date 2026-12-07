import {auth, db} from './firebase.js';
import {get, ref, runTransaction, update} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';

const keyFor = uid => 'stock-ticker-games:' + uid;
const isRoomCode = code => /^[A-F0-9]{16}$/.test(code);

function localGames(uid) {
  let games = {};
  try {
    games = JSON.parse(localStorage.getItem(keyFor(uid)) || '{}') || {};
    const old = localStorage.getItem('stock-ticker-room');
    if (isRoomCode(old) && !games[old]) games[old] = {};
  } catch {}
  return games;
}

export function hasLocalGames(uid) {
  return Object.keys(localGames(uid)).some(isRoomCode);
}

function cacheGame(uid, code, details) {
  try {
    const games = localGames(uid);
    games[code] = {...games[code], ...details};
    localStorage.setItem(keyFor(uid), JSON.stringify(games));
  } catch {}
}

function gamesRef(uid, code = '') {
  return ref(db, 'accountGames/' + uid + (code ? '/' + code : ''));
}

export async function loadGames(uid) {
  const local = localGames(uid);
  if (auth.currentUser?.isAnonymous) return local;
  const synced = (await get(gamesRef(uid))).val() || {};
  return {...local, ...synced};
}

export async function rememberGame(uid, code, details = {}) {
  cacheGame(uid, code, details);
  await runTransaction(gamesRef(uid, code), current => {
    if (current) return;
    return {saved: true, ...(details.title ? {title: details.title.slice(0, 80)} : {})};
  }, {applyLocally: false});
}

export async function migrateGames(uid) {
  const synced = (await get(gamesRef(uid))).val() || {};
  await Promise.all(Object.entries(localGames(uid)).map(async ([code, details]) => {
    if (!isRoomCode(code) || synced[code]) return;
    const room = await get(ref(db, 'rooms/' + code)).catch(() => null);
    if (room?.child('members/' + uid).exists()) await rememberGame(uid, code, details);
  }));
}

export async function saveGameTitle(uid, code, title) {
  if (!auth.currentUser?.isAnonymous) {
    await update(gamesRef(uid, code), {saved: true, title});
  }
  cacheGame(uid, code, {title});
}
