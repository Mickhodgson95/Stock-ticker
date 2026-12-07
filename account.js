import {auth, db} from './firebase.js';
import {
  EmailAuthProvider, isSignInWithEmailLink, linkWithCredential,
  reauthenticateWithCredential, reload, sendSignInLinkToEmail, signInWithEmailLink,
  signOut, verifyBeforeUpdateEmail
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {get, ref, update} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import {hasLocalGames} from './saved-games.js';

const pendingKey = 'stock-ticker-email-link';
const currentURL = new URL(location.href);
const action = currentURL.searchParams.get('accountAction');
const expectedUid = currentURL.searchParams.get('accountUid');
const profileRef = uid => ref(db, 'profiles/' + uid);
const actionParams = ['accountAction', 'accountUid', 'apiKey', 'oobCode', 'mode', 'lang', 'continueUrl', 'tenantId'];

function returnURL() {
  const url = new URL(currentURL);
  actionParams.forEach(name => url.searchParams.delete(name));
  return url;
}

function readPending() {
  try { return JSON.parse(localStorage.getItem(pendingKey)); }
  catch { return null; }
}

async function sendLink(email, flow, user, newEmail) {
  const url = returnURL();
  if (flow === 'switch') {
    url.searchParams.set('multi', 'games');
    url.searchParams.delete('code');
  }
  url.searchParams.set('accountAction', flow);
  if (user) url.searchParams.set('accountUid', user.uid);
  localStorage.setItem(pendingKey, JSON.stringify({email, flow, uid: user?.uid, newEmail}));
  await sendSignInLinkToEmail(auth, email, {url: url.href, handleCodeInApp: true});
}

async function finishLink(email, pending) {
  const user = auth.currentUser;
  if (action === 'upgrade' || action === 'change-email') {
    if (!user || user.uid !== expectedUid || (action === 'upgrade' && !user.isAnonymous)) {
      throw Error('Open this email link in the same Stock Ticker browser or installed app where you requested it.');
    }
    if (action === 'change-email' && !pending?.newEmail) {
      throw Error('Start the email change again from Account.');
    }
    const credential = EmailAuthProvider.credentialWithLink(email, location.href);
    if (action === 'upgrade') {
      await linkWithCredential(user, credential);
    } else {
      await reauthenticateWithCredential(user, credential);
      await verifyBeforeUpdateEmail(user, pending.newEmail, {url: returnURL().href});
    }
  } else {
    if (action === 'switch') {
      if (!user?.isAnonymous || user.uid !== expectedUid ||
          pending?.email.toLowerCase() !== email.toLowerCase()) {
        throw Error('Request a new link in the same Stock Ticker app where you chose to switch accounts.');
      }
    } else if (user?.isAnonymous && hasLocalGames(user.uid)) {
      throw Error('This device has existing games. Open Stock Ticker here to link those games before signing in.');
    }
    await signInWithEmailLink(auth, email, location.href);
  }
  localStorage.removeItem(pendingKey);
}

async function saveUsername(uid, input) {
  const username = input.trim().replace(/ +/g, ' ');
  if (!/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(username) || username.length > 24) {
    throw Error('Use 1–24 letters, numbers, and spaces.');
  }
  const key = username.toLowerCase();
  const previous = (await get(profileRef(uid))).val();
  const updates = {
    ['profiles/' + uid]: {username, key},
    ['usernames/' + key]: uid
  };
  if (previous?.key && previous.key !== key) updates['usernames/' + previous.key] = null;
  try {
    await update(ref(db), updates);
  } catch (error) {
    if (error.code === 'PERMISSION_DENIED') {
      const owner = (await get(ref(db, 'usernames/' + key))).val();
      if (owner && owner !== uid) throw Error('That username is already taken. Choose another.');
    }
    throw error;
  }
  return username;
}

const dialog = document.getElementById('account-dialog');
const heading = document.getElementById('account-title');
const content = document.getElementById('account-content');
const note = document.getElementById('account-status');
const close = document.getElementById('account-close');
const triggers = [...document.querySelectorAll('.account-button')];

function panel(title, required = false) {
  heading.textContent = title;
  content.replaceChildren();
  note.textContent = '';
  close.hidden = required;
  dialog.oncancel = required ? event => event.preventDefault() : null;
  if (!dialog.open) dialog.showModal();
}

function paragraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  content.append(p);
}

function button(text, click) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = text;
  control.addEventListener('click', click);
  content.append(control);
}

function field(label, type, submit, callback, initial = '') {
  const form = document.createElement('form');
  const caption = document.createElement('label');
  const input = document.createElement('input');
  const control = document.createElement('button');
  input.type = type;
  input.id = 'account-field';
  input.autocomplete = {email: 'email', text: 'username', url: 'off'}[type];
  input.required = true;
  input.value = initial;
  if (type === 'text') input.maxLength = 24;
  caption.htmlFor = input.id;
  caption.textContent = label;
  control.type = 'submit';
  control.textContent = submit;
  form.append(caption, input, control);
  form.onsubmit = async event => {
    event.preventDefault();
    control.disabled = true;
    note.textContent = '';
    try { await callback(input.value.trim()); }
    catch (error) { note.textContent = error.message; }
    finally { control.disabled = false; }
  };
  content.append(form);
  input.focus();
}

function exitLink() {
  const link = document.createElement('a');
  link.href = './index.html';
  link.textContent = 'Back to Calculator';
  content.append(link);
}

function showPasteLink() {
  panel('Open your email link', true);
  paragraph('If the link opened outside the installed app, copy the link from your email and paste it here.');
  field('Email link', 'url', 'Open link', input => {
    let link = new URL(input);
    let target = link;
    if (link.origin === 'https://' + auth.app.options.authDomain) {
      if (link.searchParams.has('link')) link = new URL(link.searchParams.get('link'));
      if (link.origin !== 'https://' + auth.app.options.authDomain) throw Error('Use the link sent by Stock Ticker.');
      target = new URL(link.searchParams.get('continueUrl') || link.searchParams.get('continue_url') || link);
      for (const name of ['mode', 'oobCode', 'apiKey', 'tenantId']) {
        if (link.searchParams.has(name)) target.searchParams.set(name, link.searchParams.get(name));
      }
    }
    if (target.origin !== location.origin || target.pathname !== location.pathname ||
        !target.searchParams.has('accountAction') || !isSignInWithEmailLink(auth, target.href)) {
      throw Error('Use the link sent by Stock Ticker.');
    }
    location.assign(target.href);
  });
  button('Back', () => location.replace(returnURL()));
}

function showSignIn(user) {
  const upgrade = user?.isAnonymous;
  panel(upgrade ? 'Keep your online games' : 'Sign in to Stock Ticker', true);
  paragraph(upgrade
    ? 'Enter your email and open the link on this device to keep your existing games.'
    : 'Use an email link to sign in or create an account.');
  field('Email', 'email', 'Send sign-in link', async email => {
    await sendLink(email, upgrade ? 'upgrade' : 'sign-in', upgrade ? user : null);
    note.textContent = 'Check your email for a sign-in link.';
  });
  button('Paste email link', showPasteLink);
  if (upgrade) {
    button('Sign in to an existing account', () => showAccountSwitch(user));
  }
  exitLink();
}

function showAccountSwitch(user) {
  panel('Sign in to an existing account', true);
  paragraph('Use the email for the account you already created. Signing in replaces this device’s guest session. Games tied to that guest session won’t move to your account and you may lose access to them.');
  field('Account email', 'email', 'Send sign-in link', async email => {
    await sendLink(email, 'switch', user);
    note.textContent = 'Check your email and open the link in this app.';
  });
  button('Paste email link', showPasteLink);
  button('Keep my guest games', () => showSignIn(user));
  exitLink();
}

function finishPanel() {
  const saved = readPending();
  const pending = saved?.flow === action && (saved?.uid || null) === expectedUid ? saved : null;
  panel(action === 'change-email' ? 'Confirm email change' : 'Finish signing in', true);
  const complete = async email => {
    await finishLink(email, pending);
    if (action === 'change-email') {
      panel('Check your new email', true);
      paragraph('Open the verification link sent to your new address to finish the change.');
      button('Back to game', () => location.replace(returnURL()));
    } else {
      location.replace(returnURL());
    }
  };
  if (pending?.email && (!expectedUid || auth.currentUser?.uid === expectedUid)) {
    note.textContent = 'Checking your email link…';
    complete(pending.email).catch(error => {
      note.textContent = error.message;
      field('Email used for this link', 'email', 'Continue', complete, pending.email);
    });
  } else {
    field('Email used for this link', 'email', 'Continue', complete);
  }
  exitLink();
}

function updateInitials(username) {
  const words = username.split(' ');
  const initials = (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0].slice(0, 2)).toUpperCase();
  for (const trigger of triggers) {
    trigger.textContent = initials;
    trigger.hidden = false;
  }
}

function bindAccount(user, username, onRename) {
  updateInitials(username);
  async function open() {
    panel('Account');
    try { await reload(user); }
    catch (error) { note.textContent = error.message; }
    if (!dialog.open) return;
    paragraph(user.email);
    field('Username', 'text', 'Save username', async input => {
      username = await saveUsername(user.uid, input);
      updateInitials(username);
      onRename(username);
      note.textContent = 'Username saved.';
    }, username);
    button('Change email', () => {
      panel('Change email');
      field('New email', 'email', 'Send confirmation link', async newEmail => {
        if (newEmail.toLowerCase() === user.email.toLowerCase()) throw Error('Enter a different email address.');
        await sendLink(user.email, 'change-email', user, newEmail);
        note.textContent = 'Open the confirmation link sent to your current email on this device.';
      });
      button('Paste confirmation link', showPasteLink);
    });
    button('Sign out', async () => {
      try {
        await signOut(auth);
        location.replace('./index.html');
      } catch (error) { note.textContent = error.message; }
    });
  }
  for (const trigger of triggers) trigger.onclick = open;
}

export async function requireAccount(onRename) {
  await auth.authStateReady();
  if (isSignInWithEmailLink(auth, location.href)) {
    finishPanel();
    return null;
  }
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    showSignIn(user);
    return null;
  }
  await reload(user);
  if (!user.emailVerified) throw Error('Verify your email before opening an online game.');
  await user.getIdToken(true);
  const profile = (await get(profileRef(user.uid))).val();
  if (!profile) {
    panel('Choose your username', true);
    field('Username', 'text', 'Save username', async input => {
      await saveUsername(user.uid, input);
      location.replace(returnURL());
    }, localStorage.getItem('stock-ticker-name') || '');
    exitLink();
    return null;
  }
  bindAccount(user, profile.username, onRename);
  return {uid: user.uid, username: profile.username};
}
