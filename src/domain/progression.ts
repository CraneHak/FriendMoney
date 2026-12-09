import type { StatKey, WeekRecord } from '../types';
import type { CharacterLook, TrailPoint, Trailing } from '../types';
import type { StatChanges } from '../types';
import { saveState, state } from '../core/state';
import { BUILD_MAX } from './finance';
import { PENALTY_WON, nudgeWelfare } from '../features/flow';
import { broadcastPlayerToFirebase } from '../net/multiplayer';
import { ctx, playerActor, worldToScreen } from '../plaza/world';
import { drawCharacter } from '../render/character';
import { recordAchievement } from '../ui/board';
import { pushLockNotif } from '../ui/lockscreen';
import { sfx, showToast } from '../ui/sound';
import { renderQuestModal, syncAllUI } from '../ui/sync';
import { openDress, openModal } from '../ui/wiring';

// 7. GOAL-DRIVEN LEVEL & STAT PROGRESSION (달성 시 레벨·스탯▲ / 실패 시 ▼)
// =========================================================================
export function applyStatChanges(statChanges: StatChanges) {
  if (!statChanges) return;
  (Object.entries(statChanges) as [StatKey, number][]).forEach(([k, delta]) => {
    if (state.stats[k] !== undefined) {
      state.stats[k] = Math.max(10, Math.min(100, state.stats[k] + delta));
    }
  });
}

// Monthly reward tiers. Higher tiers include the lower ones' looks.
export const TIERS = [
  { key: 'aura',    min: 0.92, ga: '가', name: '🌈 무지개 오라', unlock: '🌈 무지개 리본' },
  { key: 'halo',    min: 0.85, ga: '이', name: '😇 후광',       unlock: '🌟 별 머리띠 · 골드 컬러' },
  { key: 'sparkle', min: 0.70, ga: '가', name: '✨ 반짝이',     unlock: '💎 보석 핀' }
];
export const TIER_ORDER = ['sparkle', 'halo', 'aura'];
export function monthStats() {
  if (!state.accountLinked) return { s: 0, f: 0, rate: 0 };
  const weeks = [...(state.monthHistory || [])];
  const cs = state.quests.filter(q => q.status === 'success').length;
  const cf = state.quests.filter(q => q.status === 'failed').length;
  if (cs + cf) weeks.push({ s: cs, f: cf });
  const sum = (k: keyof WeekRecord) => weeks.reduce((a, w) => a + w[k], 0);
  const S = sum('s'), F = sum('f');
  return { s: S, f: F, rate: S + F ? S / (S + F) : 0 };
}
export function currentTier() {
  const m = monthStats();
  if (m.s + m.f < 8) return null; // needs about two weeks of results
  return TIERS.find(t => m.rate >= t.min) || null;
}
export function tierUnlocked(key: string) {
  const t = currentTier();
  return !!t && TIER_ORDER.indexOf(t.key) >= TIER_ORDER.indexOf(key);
}
export const LOCKED_HATS: Record<string, string> = { gem: 'sparkle', star: 'halo', rainbow: 'aura' };
export const LOCKED_COLORS: Record<string, string> = { '#fde68a': 'halo' };
export function checkTier() {
  const t = currentTier();
  const now = t ? t.key : '';
  const before = state.lastTier || '';
  if (now === before) return;
  state.lastTier = now;
  const up = TIER_ORDER.indexOf(now) > TIER_ORDER.indexOf(before);
  const pct = Math.round(monthStats().rate * 100);
  if (up && t) {
    playerActor.bubble = `이번 달 약속 잘 지켰더니 ${t.name}${t.ga} 생겼어! ✨`;
    playerActor.bubbleTimer = 320;
    showToast(`${t.name}${t.ga} 생겼어요! 이번 달 약속을 잘 지켰어요`, '🏅');
    pushLockNotif(`${t.name}${t.ga} 생겼어요!`, `이번 달 목표 달성률 ${pct}%. 이대로 지키면 꾸미기 아이템도 더 열려요!`, openDress);
  } else {
    // Lost a tier: take off items that are no longer unlocked.
    if (LOCKED_HATS[state.hat] && !tierUnlocked(LOCKED_HATS[state.hat])) state.hat = 'crown';
    if (LOCKED_COLORS[state.color] && !tierUnlocked(LOCKED_COLORS[state.color])) state.color = '#ffffff';
    const lost = TIERS.find(x => x.key === before);
    showToast(`이번 달 달성률이 ${pct}%로 떨어져서 ${lost ? lost.name + lost.ga : '보상이'} 사라졌어요`, '⚠️');
    pushLockNotif(`${lost ? lost.name + lost.ga : '보상이'} 사라졌어요…`, `이번 달 달성률 ${pct}%. 목표를 다시 지키면 돌아와요!`, () => { renderQuestModal(); openModal('modal-quest'); });
  }
}

// Dress-up items that open by level or by keeping promises.
export interface Unlock {
  group: 'species' | 'fx' | 'color';
  id: string;
  label: string;
  need: { level?: number; total?: number; streak?: number; tier?: string };
}
export const UNLOCKS: Unlock[] = [
  { group: 'species', id: 'dog',            label: '🐶 강아지',     need: { level: 11 } },
  { group: 'species', id: 'capybara',       label: '🦫 카피바라',   need: { total: 5 } },
  { group: 'species', id: 'giraffe',        label: '🦒 기린',       need: { level: 14 } },
  { group: 'species', id: 'flyingsquirrel', label: '🐿️ 날다람쥐',  need: { tier: 'halo' } },
  { group: 'fx',      id: 'afterimage',     label: '💨 잔상 효과',  need: { level: 12 } },
  { group: 'fx',      id: 'cape',           label: '🦸 망토',       need: { total: 3 } },
  { group: 'fx',      id: 'flame',          label: '🔥 불꽃 오오라', need: { level: 15 } },
  { group: 'fx',      id: 'gold',           label: '🥇 골드',       need: { tier: 'aura' } },
  { group: 'color',   id: '#c084fc',        label: '퍼플',          need: { total: 3 } },
  { group: 'color',   id: '#fb923c',        label: '주황',          need: { level: 11 } },
  { group: 'color',   id: 'rainbow',        label: '무지개',        need: { tier: 'aura' } },
  { group: 'color',   id: '#3b5bdb',        label: '딥블루',        need: { level: 13 } },
  { group: 'color',   id: '#f87171',        label: '레드',          need: { streak: 3 } }
];
export function isUnlocked(u: Unlock) {
  const n = u.need;
  if (n.level) return state.level >= n.level;
  if (n.total) return (state.totalSuccess || 0) >= n.total;
  if (n.streak) return (state.bestStreak || 0) >= n.streak;
  if (n.tier) return tierUnlocked(n.tier);
  return true;
}
export function needText(u: Unlock) {
  const n = u.need;
  if (n.level) return `Lv.${n.level} 달성`;
  if (n.total) return `목표 ${n.total}개 달성`;
  if (n.streak) return `목표 ${n.streak}연속 달성`;
  const t = TIERS.find(x => x.key === n.tier);
  return t ? `이번 달 ${Math.round(t.min * 100)}% 달성` : '';
}
// Level and monthly-rate unlocks can close again; counters never go down.
export function checkUnlocks(silent?: boolean) {
  const now = UNLOCKS.filter(isUnlocked).map(u => u.group + ':' + u.id);
  const before = state.unlockedIds;
  state.unlockedIds = now;
  if (silent || !before) return;
  const gained = UNLOCKS.filter(u => now.includes(u.group + ':' + u.id) && !before.includes(u.group + ':' + u.id));
  const lost = UNLOCKS.filter(u => !now.includes(u.group + ':' + u.id) && before.includes(u.group + ':' + u.id));
  if (gained.length) {
    const names = gained.map(u => u.label).join(', ');
    showToast(`🔓 ${names} 해금! 꾸미기에서 써 보세요`, '🎁');
    pushLockNotif(`🔓 새 꾸미기 ${gained.length}개 해금!`, `${names}. 약속을 지킨 보상이에요. 꾸미기에서 바로 써 보세요.`, openDress);
  }
  if (lost.length) {
    let off = false;
    lost.forEach(u => {
      if (u.group === 'species' && state.species === u.id) { state.species = 'bear'; off = true; }
      if (u.group === 'fx' && state.fx === u.id) { state.fx = ''; off = true; }
      if (u.group === 'color' && state.color === u.id) { state.color = '#ffffff'; off = true; }
    });
    pushLockNotif(`🔒 꾸미기 ${lost.length}개가 다시 잠겼어요`, `${lost.map(u => u.label).join(', ')}. 조건을 다시 채우면 돌아와요.${off ? ' 쓰고 있던 꾸미기는 벗었어요.' : ''}`, openDress);
  }
}
export function updateTrail(a: Trailing, moving: boolean) {
  a.trailTick = (a.trailTick || 0) + 1;
  const trail = a.trail = a.trail || [];
  if (a.trailTick % 4 !== 0) return;
  if (moving) {
    trail.push({ x: a.x, y: a.y });
    if (trail.length > 4) trail.shift();
  } else if (trail.length) {
    trail.shift();
  }
}
export function drawGhosts(trail: TrailPoint[] | undefined, base: CharacterLook) {
  (trail || []).forEach((t, i, arr) => {
    const pos = worldToScreen(t.x, t.y);
    ctx.save();
    ctx.globalAlpha = 0.12 + (i / arr.length) * 0.22;
    drawCharacter(ctx, pos.x, pos.y, { ...base, isPortrait: true, fx: '', tier: '', angry: false });
    ctx.restore();
  });
}

export function isAngry() {
  const r = state.recentOutcomes || [];
  return r.length > 0 && (r[r.length - 1] === false || r.filter(x => !x).length >= 2);
}

export function triggerGoalOutcome({ isSuccess, expDelta, statChanges, reasonMsg }: { isSuccess: boolean; expDelta: number; statChanges: StatChanges; reasonMsg: string }) {
  const wasAngry = isAngry();
  state.recentOutcomes = [...(state.recentOutcomes || []), isSuccess].slice(-3);
  if (isSuccess) {
    state.totalSuccess = (state.totalSuccess || 0) + 1;
    state.streak = (state.streak || 0) + 1;
    state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
  } else {
    state.streak = 0;
  }
  applyStatChanges(statChanges);
  const shopLv = state.shopLv;
  if (shopLv) (Object.keys(statChanges || {}) as StatKey[]).forEach(k => {
    if (!['cloth', 'food', 'enter'].includes(k)) return;
    shopLv[k] = Math.max(1, Math.min(BUILD_MAX, (shopLv[k] || 11) + (isSuccess ? 1 : -1)));
  });
  state.exp += expDelta;

  if (isSuccess) {
    if (state.exp >= 100) {
      state.level += 1;
      state.exp = state.exp - 100;
    } else {
      state.level += 1; // Guarantee visible Level Up on Goal Achievement as requested!
    }
    playerActor.levelEffect = { type: 'UP', timer: 80 };
    playerActor.bubble = `야호!! 목표 달성으로 Lv.${state.level} & 스탯 상승!! 🎉`;
    playerActor.bubbleTimer = 260;
    sfx.playLevelUp();
    recordAchievement(`🎯 ${reasonMsg} (Lv.${state.level} 달성!)`);
    showToast(`✅ 목표 달성! Lv.${state.level}(으)로 레벨과 스탯이 함께 올랐어요!`, '🆙');
    pushLockNotif('목표 달성 완료 🎉', `${reasonMsg} Lv.${state.level}(으)로 올랐어요!`, () => { renderQuestModal(); openModal('modal-quest'); });
    if (state.finance) setTimeout(nudgeWelfare, 2500); // 성장 단계: 받을 수 있는 복지 안내
  } else {
    state.level = Math.max(1, state.level - 1);
    state.exp = Math.max(20, state.exp);
    playerActor.levelEffect = { type: 'DOWN', timer: 80 };
    playerActor.bubble = `으앙!! 목표 미달성으로 Lv.${state.level} & 스탯이 떨어졌어 😭`;
    playerActor.bubbleTimer = 260;
    sfx.playLevelDown();
    state.penaltySaved = (state.penaltySaved || 0) + PENALTY_WON; // 벌칙이 다시 목돈이 되는 구조
    showToast(`⚠️ 약속 미달성! Lv.${state.level}(으)로 하락 · 계약금 ${PENALTY_WON.toLocaleString()}원은 내 저축으로 (누적 ${state.penaltySaved.toLocaleString()}원)`, '📉');
    if (isAngry()) {
      playerActor.bubble = wasAngry ? '또 놓쳤어?! 진짜 화났어 💢💢' : '흥! 이번 주 목표 놓쳤잖아 💢';
      playerActor.bubbleTimer = 320;
    }
    pushLockNotif(`${state.name}이(가) 화났어요 💢`, `${reasonMsg}… 레벨이 Lv.${state.level}(으)로 떨어졌어. 다음 주엔 같이 지켜보자!`, () => { renderQuestModal(); openModal('modal-quest'); });
  }

  checkTier();
  checkUnlocks();
  saveState();
  syncAllUI();
  broadcastPlayerToFirebase();
}

// =========================================================================
