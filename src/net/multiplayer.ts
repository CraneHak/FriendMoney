import type { RemotePlayer, Stats } from '../types';
import firebase from 'firebase/compat/app';
import 'firebase/compat/database';
import { mySid } from '../core/session';
import { state } from '../core/state';
import { analyzeCharacterProfile } from '../domain/profile';
import { currentTier, isAngry } from '../domain/progression';
import { playerActor, remotePlayers } from '../plaza/world';
import { renderLeftBoard } from '../ui/board';
import { renderPlazaFeed } from '../ui/wiring';

// 10. FIREBASE REALTIME MULTIPLAYER
// =========================================================================
// Firebase web config comes from .env (see .env.example). Without it the plaza runs offline.
const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

type Snapshot = firebase.database.DataSnapshot;

export let fbDb: firebase.database.Database | null = null;

export function initFirebaseMultiplayer() {
  if (!firebaseConfig.apiKey || !firebaseConfig.databaseURL) return; // offline mode
  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    const db = fbDb = firebase.database();

    db.ref('.info/connected').on('value', (snap: Snapshot) => {
      if (snap.val()) {
        db.ref('maple_plaza_v5/players/' + mySid).onDisconnect().remove();
        broadcastPlayerToFirebase();
      }
    });

    db.ref('maple_plaza_v5/players').on('value', (snap: Snapshot) => {
      const all: Record<string, Partial<RemotePlayer>> = snap.val() || {};
      const keys = Object.keys(all);

      Object.keys(remotePlayers).forEach(k => {
        if (!all[k]) delete remotePlayers[k];
      });

      keys.forEach(k => {
        if (k === mySid) return;
        const pData = all[k];
        if (!remotePlayers[k]) {
          remotePlayers[k] = {
            sid: k,
            name: pData.name || '',
            species: pData.species || 'cat',
            level: pData.level || 10,
            color: pData.color || '#ffffff',
            hat: pData.hat || 'crown',
            classTitle: pData.classTitle || '🌱 광장 유저',
            exp: pData.exp || 0,
            stats: pData.stats || ({} as Stats),
            itemEmoji: pData.itemEmoji || '💎',
            x: pData.x || 0,
            y: pData.y || 50,
            targetX: pData.targetX !== undefined ? pData.targetX : (pData.x || 0),
            targetY: pData.targetY !== undefined ? pData.targetY : (pData.y || 50),
            bubble: pData.bubble || '',
            angry: !!pData.angry,
            tier: pData.tier || '',
            fx: pData.fx || '',
            walkCycle: 0
          };
        } else {
          const rp = remotePlayers[k];
          rp.name = pData.name || '';
          rp.species = pData.species || rp.species;
          rp.level = pData.level || rp.level;
          rp.color = pData.color || rp.color;
          rp.hat = pData.hat || rp.hat;
          rp.classTitle = pData.classTitle || rp.classTitle;
          rp.exp = pData.exp ?? rp.exp;
          rp.stats = pData.stats || rp.stats;
          rp.itemEmoji = pData.itemEmoji || rp.itemEmoji;
          rp.targetX = pData.targetX !== undefined ? pData.targetX : pData.x;
          rp.targetY = pData.targetY !== undefined ? pData.targetY : pData.y;
          rp.bubble = pData.bubble || '';
          rp.angry = !!pData.angry;
          rp.tier = pData.tier || '';
          rp.fx = pData.fx || '';
        }
      });

      renderLeftBoard();
    });

    db.ref('maple_plaza_v5/posts').on('value', (snap: Snapshot) => {
      const val = snap.val();
      if (Array.isArray(val) && val.length > 0) {
        state.plazaPosts = val;
        renderPlazaFeed();
      }
    });

    db.ref('maple_plaza_v5/achievements').on('value', (snap: Snapshot) => {
      const val = snap.val();
      if (Array.isArray(val) && val.length > 0) {
        state.achievements = val;
        renderLeftBoard();
      }
    });
  } catch (e) {}
}

export function broadcastPlayerToFirebase() {
  if (!fbDb) return;
  try {
    const prof = analyzeCharacterProfile(state.stats);
    fbDb.ref('maple_plaza_v5/players/' + mySid).set({
      sid: mySid,
      name: state.name,
      species: state.species,
      level: state.level,
      color: state.color,
      hat: state.hat,
      classTitle: prof.classTitle,
      exp: state.exp,
      itemEmoji: prof.itemEmoji,
      stats: state.stats,
      x: Math.round(playerActor.x),
      y: Math.round(playerActor.y),
      targetX: Math.round(playerActor.targetX),
      targetY: Math.round(playerActor.targetY),
      bubble: playerActor.bubbleTimer > 0 ? playerActor.bubble : '',
      angry: isAngry(),
      tier: currentTier()?.key || '',
      fx: state.fx || '',
      updatedAt: Date.now()
    });
  } catch (e) {}
}

export function syncPostsToFirebase() {
  if (!fbDb) return;
  try {
    fbDb.ref('maple_plaza_v5/posts').set(state.plazaPosts.slice(0, 30));
  } catch (e) {}
}
