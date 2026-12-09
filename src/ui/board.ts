import { $ } from '../core/dom';
import { mySid } from '../core/session';
import { saveState, state } from '../core/state';
import { analyzeCharacterProfile } from '../domain/profile';
import { fbDb } from '../net/multiplayer';
import { addNews } from '../plaza/community';
import { playerActor, remotePlayers } from '../plaza/world';
import { syncAllUI } from './sync';
import { closeModal, openModal, openPeerInspectModal } from './wiring';

// 6. LEFT BULLETIN BOARD (Daily Ranking, Achievements, Online Users)
// =========================================================================
export function getAllActivePlayersList() {
  const prof = analyzeCharacterProfile(state.stats);
  const me = {
    sid: mySid,
    isMe: true,
    name: state.name,
    species: state.species,
    level: state.level,
    color: state.color,
    hat: state.hat,
    classTitle: prof.classTitle,
    exp: state.exp,
    stats: state.stats,
    bubble: playerActor.bubbleTimer > 0 ? playerActor.bubble : ''
  };
  const others = Object.values(remotePlayers).map(rp => ({
    sid: rp.sid,
    isMe: false,
    name: rp.name || '광장유저',
    species: rp.species || 'cat',
    level: rp.level || 10,
    color: rp.color || '#ffffff',
    hat: rp.hat || 'crown',
    classTitle: rp.classTitle || '🌱 광장 모험가',
    exp: rp.exp || 0,
    stats: rp.stats || { cloth: 50, food: 50, house: 50, enter: 50 },
    bubble: rp.bubble || '',
    rawRef: rp
  }));
  return [me, ...others];
}

export function renderLeftBoard() {
  const allUsers = getAllActivePlayersList();
  const sortedRank = [...allUsers].sort((a, b) => (b.level - a.level) || (b.exp - a.exp));

  const topUser = sortedRank[0];
  if (topUser) {
    $('mini-board-rank1').textContent = `🥇 1위: ${topUser.name} (Lv.${topUser.level})`;
  }
  const latestAch = state.achievements[0];
  if (latestAch) {
    $('mini-board-achieve').textContent = `🎖️ ${latestAch.user}: ${latestAch.title}`;
  }
  $('hud-online-count').textContent = `접속 ${allUsers.length}명`;

  // 1) Daily Ranking
  const rankListEl = $('board-rank-list');
  rankListEl.innerHTML = '';
  sortedRank.forEach((u, idx) => {
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`;
    const spIcon = { bear: '🐻', cat: '🐱', bunny: '🐰', squirrel: '🐿️', dog: '🐶', capybara: '🦫', giraffe: '🦒', flyingsquirrel: '🐿️' }[u.species] || '🐻';
    const row = document.createElement('div');
    row.className = `p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${u.isMe ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`;
    row.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-sm font-black w-6 text-center shrink-0">${medal}</span>
        <span class="text-lg shrink-0">${spIcon}</span>
        <div class="min-w-0">
          <div class="font-black text-slate-900 text-xs truncate">
            ${u.name} ${u.isMe ? '<span class="text-[9px] text-amber-700">(나)</span>' : ''}
          </div>
          <div class="text-[10px] text-slate-500 truncate">${u.classTitle}</div>
        </div>
      </div>
      <div class="text-right shrink-0">
        <div class="px-2 py-0.5 rounded-full bg-amber-500 text-white font-black text-[10px]">Lv.${u.level}</div>
        <div class="text-[9px] font-bold text-slate-500 mt-0.5">EXP ${Math.round(u.exp || 0)}%</div>
      </div>
    `;
    rankListEl.appendChild(row);
  });

  // 2) Achievements
  const achListEl = $('board-achieve-list');
  achListEl.innerHTML = '';
  state.achievements.forEach(ach => {
    const card = document.createElement('div');
    card.className = 'bg-emerald-50/70 border border-emerald-200 rounded-2xl p-2.5 space-y-1';
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-black text-emerald-900 text-[11px]">🏅 ${ach.user}</span>
        <span class="text-[9px] text-slate-400">${ach.time || '방금'}</span>
      </div>
      <div class="text-slate-800 font-bold text-[11px]">${ach.title}</div>
    `;
    achListEl.appendChild(card);
  });

  // 3) Online Plaza Users
  const usersListEl = $('board-users-list');
  usersListEl.innerHTML = '';
  allUsers.forEach(u => {
    const spIcon = { bear: '🐻', cat: '🐱', bunny: '🐰', squirrel: '🐿️', dog: '🐶', capybara: '🦫', giraffe: '🦒', flyingsquirrel: '🐿️' }[u.species] || '🐻';
    const card = document.createElement('div');
    card.className = 'bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between gap-2';
    card.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-lg">${spIcon}</span>
        <div class="min-w-0">
          <div class="font-black text-slate-900 text-xs truncate">
            🟢 ${u.name} <span class="text-[10px] text-amber-600">Lv.${u.level}</span>
          </div>
          <div class="text-[10px] text-slate-500 truncate">${u.bubble ? `"${u.bubble}"` : u.classTitle}</div>
        </div>
      </div>
      <button type="button" data-inspect-sid="${u.sid}" class="board-user-inspect-btn px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-[10px] shrink-0">
        ${u.isMe ? '내 스탯' : '스탯·대화'}
      </button>
    `;
    usersListEl.appendChild(card);
  });

  usersListEl.querySelectorAll('.board-user-inspect-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-inspect-sid');
      closeModal('modal-left-board');
      if (sid === mySid) {
        syncAllUI();
        openModal('modal-stats');
      } else if (sid && remotePlayers[sid]) {
        openPeerInspectModal(remotePlayers[sid]);
      }
    });
  });
}

export function recordAchievement(titleText: string) {
  const newAch = {
    id: 'ach-' + Date.now(),
    user: state.name,
    title: titleText,
    time: '방금 전'
  };
  state.achievements.unshift(newAch);
  addNews(`🎖️ ${state.name}: ${titleText}`);
  state.achievements = state.achievements.slice(0, 20);
  saveState();
  renderLeftBoard();
  if (fbDb) {
    try {
      fbDb.ref('maple_plaza_v5/achievements').set(state.achievements);
    } catch (e) {}
  }
}

// =========================================================================
