import {auth, db} from './firebase.js';
import {ref,get} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import {loadGames, saveGameTitle} from './saved-games.js';
let dialog,generation=0;
function init(){if(dialog)return;dialog=document.createElement('dialog');dialog.id='games-popup';dialog.innerHTML='<h2>My Games</h2><div class="games-list"></div>';document.body.append(dialog);dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});dialog.addEventListener('close',()=>generation++);}
export async function openGames(){init();if(!dialog.open)dialog.showModal();const token=++generation,listEl=dialog.querySelector('.games-list');listEl.textContent='Loading games…';try{await auth.authStateReady();if(!auth.currentUser){
  listEl.textContent='Sign in to see your online games.';
  const signIn=document.createElement('button');
  signIn.textContent='Sign in';
  signIn.onclick=()=>location.href='./online.html?multi=games';
  listEl.append(signIn);
  return;
}const uid=auth.currentUser.uid,list=await loadGames(uid);const current=new URLSearchParams(location.search).get('code');const entries=await Promise.all(Object.keys(list).filter(c=>/^[A-F0-9]{16}$/.test(c)).map(async c=>{try{const r=(await get(ref(db,'rooms/'+c))).val();return r?.members?.[uid]?{c,r}:null}catch{return null}}));if(token!==generation||!dialog.open)return;listEl.replaceChildren();for(const {c,r} of entries.filter(Boolean).sort((a,b)=>(b.r.members[uid].joined||0)-(a.r.members[uid].joined||0))){const row=document.createElement('div');row.className='games-row';const open=document.createElement('button');const others=Object.entries(r.members||{}).filter(([id])=>id!==uid).map(([,p])=>p.name);open.textContent=list[c]?.title||(others.length?'Game with '+others.join(', '):'Waiting for players');const detail=document.createElement('small');detail.textContent=new Date(r.members[r.host]?.joined||r.members[uid].joined).toLocaleDateString()+' · '+(c===current?'Current game':r.state.status==='lobby'?'Lobby':r.state.turn===uid?'Your turn':'Waiting')+' · '+c.slice(-4);open.append(document.createElement('br'),detail);open.onclick=()=>{if(c===current){dialog.close();return}location.href='./online.html?multi=room&code='+encodeURIComponent(c)};const rename=document.createElement('button');rename.textContent='Rename';rename.onclick=async()=>{const title=prompt('Game title (blank for automatic name)',list[c]?.title||'');if(title===null)return;try{await saveGameTitle(uid,c,title.trim().slice(0,80))}catch(e){alert('Unable to rename game: '+e.message);return}openGames()};row.append(open,rename);listEl.append(row)}if(!listEl.children.length)listEl.textContent='No accessible saved games on this device.';
if(auth.currentUser?.isAnonymous){
  const signIn=document.createElement('button');
  signIn.textContent='Sign in';
  signIn.onclick=()=>location.href='./online.html?multi=games';
  listEl.append(signIn);
}}catch(e){if(token===generation)listEl.textContent='Unable to load games: '+e.message}}
