import {db} from './firebase.js';
import {
  limitToLast, onValue, orderByKey, push, query, ref, serverTimestamp, set
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';

const toggle = document.getElementById('chat-toggle');
const panel = document.getElementById('room-chat');
const messages = document.getElementById('chat-messages');
const form = document.getElementById('chat-form');
const input = document.getElementById('chat-message');
const send = document.getElementById('chat-send');
const status = document.getElementById('chat-status');
let stopListening;
let activeRoom;
let desktopLayout;

const playerColors = [
  '#7dbaff', '#80d5a3', '#f4a0c7', '#bca7ff', '#7fd9e6',
  '#ffae85', '#ff9797', '#a5d581', '#f29df0', '#9eaff8'
];

function colorOrder(uid) {
  let hash = 0;
  for (const character of uid) hash = Math.imul(hash, 31) + character.charCodeAt(0) | 0;
  return hash >>> 0;
}

function colorsByPlayer(playerIds, ownId) {
  const ordered = playerIds.filter(id => id !== ownId)
    .sort((a, b) => colorOrder(a) - colorOrder(b) || a.localeCompare(b));
  return new Map(ordered.map((id, i) => [
    id, playerColors[i] ?? `hsl(${i * 137.508 % 360} 64% 73%)`
  ]));
}


function report(text) {
  status.textContent = text;
  status.hidden = !text;
}

function closeWhenNarrow(event) {
  if (!event.matches) closeChat();
}

function closeChat() {
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  stopListening?.();
  stopListening = undefined;
  activeRoom = undefined;
  desktopLayout?.removeEventListener('change', closeWhenNarrow);
  desktopLayout = undefined;
  send.disabled = true;
}

function showMessages(snapshot, session) {
  const nearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 30;
  const entries = document.createDocumentFragment();
  snapshot.forEach(child => {
    const message = child.val();
    const row = document.createElement('p');
    row.className = 'chat-message';
    const ownMessage = message.uid === session.uid;
    row.classList.toggle('own-message', ownMessage);
    const author = document.createElement('b');
    author.textContent = message.name;
    if (!ownMessage) {
      const color = session.colors.get(message.uid) ?? playerColors[colorOrder(message.uid) % playerColors.length];
      author.style.setProperty('--chat-name-color', color);
    }
    const text = document.createElement('span');
    text.textContent = message.text;
    row.append(author, text);
    entries.append(row);
  });
  messages.replaceChildren(entries);
  if (nearBottom) messages.scrollTop = messages.scrollHeight;
}

export function toggleRoomChat(code, uid, name, desktop, playerIds = []) {
  if (!panel.hidden) {
    closeChat();
    return;
  }

  const room = ref(db, 'roomChat/' + code);
  const session = {room, uid, name, colors: colorsByPlayer(playerIds, uid)};
  activeRoom = session;
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  messages.replaceChildren();
  report('Loading messages…');
  send.disabled = true;
  stopListening = onValue(query(room, orderByKey(), limitToLast(100)), snapshot => {
    if (activeRoom !== session) return;
    showMessages(snapshot, session);
    if (status.textContent === 'Loading messages…') report('');
    if (!session.sending) send.disabled = false;
  }, () => {
    if (activeRoom !== session) return;
    report('Unable to load game chat. Close it and try again.');
    send.disabled = true;
  });
  input.focus();

  desktopLayout = desktop;
  desktopLayout.addEventListener('change', closeWhenNarrow);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const session = activeRoom;
  const draft = input.value;
  const text = draft.trim();
  if (!session || !text || send.disabled) return;

  session.sending = true;
  send.disabled = true;
  report('');
  try {
    await set(push(session.room), {uid: session.uid, name: session.name, text, sentAt: serverTimestamp()});
    if (input.value === draft) input.value = '';
  } catch {
    if (activeRoom === session) report('Message could not be sent. Try again.');
  } finally {
    session.sending = false;
    if (activeRoom === session) send.disabled = false;
  }
});
