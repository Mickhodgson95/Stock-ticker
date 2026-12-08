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

function showMessages(snapshot, uid) {
  const nearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 30;
  const entries = document.createDocumentFragment();
  snapshot.forEach(child => {
    const message = child.val();
    const row = document.createElement('p');
    row.className = 'chat-message';
    row.classList.toggle('own-message', message.uid === uid);
    const author = document.createElement('b');
    author.textContent = message.name;
    const text = document.createElement('span');
    text.textContent = message.text;
    row.append(author, text);
    entries.append(row);
  });
  messages.replaceChildren(entries);
  if (nearBottom) messages.scrollTop = messages.scrollHeight;
}

export function toggleRoomChat(code, uid, name, desktop) {
  if (!panel.hidden) {
    closeChat();
    return;
  }

  const room = ref(db, 'roomChat/' + code);
  const session = {room, uid, name};
  activeRoom = session;
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  messages.replaceChildren();
  report('Loading messages…');
  send.disabled = true;
  stopListening = onValue(query(room, orderByKey(), limitToLast(100)), snapshot => {
    if (activeRoom !== session) return;
    showMessages(snapshot, uid);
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
