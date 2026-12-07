import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {getDatabase} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
const app=getApps().length?getApp():initializeApp({apiKey:"AIzaSyBIE7_9GNkuGjcWsjgRt5dt9S68tpYjqLQ",authDomain:"stock-ticker-27292.firebaseapp.com",projectId:"stock-ticker-27292",databaseURL:"https://stock-ticker-27292-default-rtdb.firebaseio.com",storageBucket:"stock-ticker-27292.firebasestorage.app",messagingSenderId:"904971548829",appId:"1:904971548829:web:a78cc76f0b10730372fc74"});
export const auth=getAuth(app),db=getDatabase(app);
