import type { Bot, SpotName } from '../types';
import { $ } from '../core/dom';
import { state } from '../core/state';
import { openWelfare } from '../features/flow';
import { clockTime } from './loop';
import { box, pill } from './shops';
import { canvas, ctx, playerActor } from './world';
import { getAllActivePlayersList } from '../ui/board';

// 4-C. COMMUNITY SPOTS: places where people meet. All text comes from real plaza data.
// =========================================================================
export const clip = (v: unknown, n: number): string => { const s = String(v || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
export function spotSign(text: string, y: number, color: string = '#c98f5c') {
  ctx.font = '700 11px "Pretendard Variable", Pretendard, sans-serif';
  const tw = ctx.measureText(text).width + 16;
  ctx.beginPath(); ctx.roundRect(-tw / 2, y - 9, tw, 18, 6); ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, y + 0.5);
}
export function otherPosts() { return (state.plazaPosts || []).filter(p => p.id !== 'pp-init'); }

export function drawNoticeBoard(x: number, y: number, time: number) { // 📋 latest real posts pinned on a cork board
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 2, 62, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.15)'; ctx.fill();
  ctx.fillStyle = '#8b5d39'; ctx.fillRect(-52, -60, 6, 60); ctx.fillRect(46, -60, 6, 60);
  box(-60, -112, 120, 72, 6, '#d9a066');
  box(-55, -107, 110, 62, 4, '#e8c08e', null);
  const posts = otherPosts().slice(0, 2);
  const notes = posts.length ? posts : [{ author: '광장', text: '첫 글을 남겨 보세요!' }];
  notes.forEach((p, i) => {
    const nx = -50 + i * 52, ny = -102;
    ctx.save(); ctx.translate(nx + 23, ny + 26); ctx.rotate(i ? 0.04 : -0.04);
    box(-23, -24, 47, 50, 2, i ? '#fff6c9' : '#ffffff', 'rgba(75,58,42,0.25)');
    ctx.beginPath(); ctx.arc(0, -21, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#ff6b6b'; ctx.fill();
    ctx.fillStyle = '#4b3a2a'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 8px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(clip(p.author, 5), -19, -15);
    ctx.font = '500 8px "Pretendard Variable", Pretendard, sans-serif';
    const tx = String(p.text || '');
    [tx.slice(0, 6), tx.slice(6, 12), tx.length > 12 ? tx.slice(12, 17) + '…' : ''].forEach((ln, k) => ctx.fillText(ln, -19, -3 + k * 10));
    ctx.restore();
  });
  spotSign(`📋 정보 게시판 · ${otherPosts().length}개`, -124);
  ctx.restore();
}

export function drawBenchSpot(x: number, y: number, time: number) { // 💬 benches around a table; real chat floats above
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 0, 70, 22, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.10)'; ctx.fill();
  const bench = (bx: number, by: number) => { box(bx - 24, by - 14, 48, 7, 3, '#d9a066'); box(bx - 24, by - 7, 48, 5, 2, '#c98f5c'); ctx.fillStyle = '#8b5d39'; ctx.fillRect(bx - 20, by - 2, 3, 6); ctx.fillRect(bx + 17, by - 2, 3, 6); };
  bench(-42, -6); bench(42, -6);
  box(-12, -22, 24, 6, 3, '#ffffff'); ctx.fillStyle = '#c98f5c'; ctx.fillRect(-2, -16, 4, 14); // round table
  ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☕', 0, -28);
  const posts = otherPosts().slice(0, 4);
  const line = posts.length ? posts[Math.floor(time / 3) % posts.length] : null;
  const bob = Math.sin(time * 2) * 2;
  pill(line ? `💬 ${clip(line.author, 5)}: ${clip(line.text, 12)}` : '💬 여기서 이야기 나눠요', 0, -62 + bob, 'rgba(255,255,255,0.95)', '#4b3a2a', '#e3cfa3');
  spotSign('💬 수다 벤치', -86);
  ctx.restore();
}

export function drawPodium(x: number, y: number, time: number) { // 🏆 top 3 levels among people online now
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 2, 60, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.15)'; ctx.fill();
  const top: { name: string; level: number; isMe?: boolean }[] = [...getAllActivePlayersList(), ...BOTS.map(b => ({ name: botLabel(b), level: b.level }))].sort((a, b) => b.level - a.level).slice(0, 3);
  const slots: [number, number, string, number][] = [[0, 44, '#ffd36e', 1], [-38, 30, '#dfe6ec', 2], [38, 22, '#f0b98a', 3]];
  slots.forEach(([sx, sh, col, rank], i) => {
    box(sx - 18, -sh, 36, sh, 4, col);
    ctx.fillStyle = '#4b3a2a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 12px "Pretendard Variable", Pretendard, sans-serif'; ctx.fillText(String(rank), sx, -sh / 2);
    const p = top[i];
    if (p) {
      ctx.font = '700 8px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(clip(p.name, 5), sx, -sh - 16);
      ctx.fillStyle = p.isMe ? '#18A87B' : '#8a7560'; ctx.fillText(`Lv.${p.level}`, sx, -sh - 7);
    }
  });
  spotSign('🏆 레벨 랭킹', -84);
  ctx.restore();
}

export function drawKiosk(x: number, y: number, time: number) { // 🎁 welfare info desk (auxiliary)
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 2, 44, 7, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.15)'; ctx.fill();
  box(-34, -40, 68, 40, 5, '#f4fbf6');
  box(-30, -20, 60, 20, 3, '#c9ead5');
  box(-38, -56, 76, 14, 5, '#7cc99a');
  ctx.fillStyle = '#ffffff'; for (let sx = -32; sx < 36; sx += 12) ctx.fillRect(sx, -55, 5, 12);
  ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('📄', -14, -30); ctx.fillText('💡', 14, -30 + Math.sin(time * 3) * 1.5);
  spotSign('🎁 복지 안내소', -70, '#5fb07f');
  ctx.restore();
}


// ---- Gates at the road ends: other plazas are planned (expansion), shown as "준비 중"
export const regionShort = () => String(state.finance?.region || '우리').replace(/(특별자치시|특별자치도|특별시|광역시|도)$/, '');
export interface Gate {
  key: string;
  x: number;
  y: number;
  label: () => string;
  info: () => string;
}
export const GATES: Gate[] = [
  { key: 'local', x: 0, y: -520, label: () => `🏙️ ${regionShort()} 동네 광장`,
    info: () => `🏙️ ${regionShort()} 동네 광장 · 준비 중: 같은 지역 청년끼리 지역 복지·생활 정보를 나누는 광장이 열려요` },
  { key: 'promise', x: 0, y: 590, label: () => `🤝 약속 모임 · 이번 주 ${promiseCount()}명`,
    info: () => `🤝 약속 모임 광장 · 준비 중: 이번 주 ${promiseCount()}명이 약속 진행 중(🤖봇 ${BOTS.filter(b => b.promise).length}명 포함). 같은 약속끼리 모여 응원해요` }
];
export function drawGate(g: Gate, x: number, y: number, time: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 2, 50, 6, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.15)'; ctx.fill();
  box(-44, -54, 10, 54, 3, '#d6d0c3'); box(34, -54, 10, 54, 3, '#d6d0c3');           // pillars
  ctx.beginPath(); ctx.moveTo(-46, -50); ctx.quadraticCurveTo(0, -78, 46, -50); ctx.lineTo(46, -42); ctx.quadraticCurveTo(0, -70, -46, -42); ctx.closePath();
  ctx.fillStyle = '#c98f5c'; ctx.fill(); ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 1.5; ctx.stroke();   // arch
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff'; ctx.fillRect(-34, -42, 68, 42); ctx.restore(); // misty way through
  ctx.save(); ctx.rotate(-0.12); box(-22, -30, 44, 13, 3, '#ffd36e', '#c99a2e');        // 준비 중 ribbon
  ctx.font = '800 9px "Pretendard Variable", Pretendard, sans-serif'; ctx.fillStyle = '#6b4f12'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('준비 중', 0, -23.5); ctx.restore();
  spotSign(g.label(), g.y < 0 ? 16 : -82); // top gate: label below (the top of the screen is under the menu)
  ctx.restore();
}
export function hitGate(wx: number, wy: number) { return GATES.find(g => Math.abs(wx - g.x) < 48 && wy < g.y + (g.y < 0 ? 26 : 10) && wy > g.y - 92); }

// ---- 🏯 모임 정자: a pavilion on the outer grass where people (and bots) gather
export function drawPavilion(x: number, y: number, time: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 4, 74, 20, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,40,20,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -2, 68, 18, 0, 0, Math.PI * 2); ctx.fillStyle = '#b8814f'; ctx.fill();   // deck edge
  ctx.beginPath(); ctx.ellipse(0, -6, 66, 16, 0, 0, Math.PI * 2); ctx.fillStyle = '#d9a066'; ctx.fill();   // deck
  ctx.strokeStyle = 'rgba(139,93,57,0.35)'; ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 18, -20); ctx.lineTo(i * 18, 8); ctx.stroke(); }
  ([[-34, -16, '#9c6b40'], [34, -16, '#9c6b40'], [-54, -6, '#8b5d39'], [54, -6, '#8b5d39']] as [number, number, string][]).forEach(([px, py, c]) => box(px - 3.5, py - 62, 7, 62, 2, c)); // posts
  ctx.beginPath(); // curved roof with upturned eaves
  ctx.moveTo(-80, -64); ctx.quadraticCurveTo(-60, -70, -46, -88); ctx.quadraticCurveTo(0, -112, 46, -88);
  ctx.quadraticCurveTo(60, -70, 80, -64); ctx.quadraticCurveTo(0, -74, -80, -64); ctx.closePath();
  ctx.fillStyle = '#5f8f6a'; ctx.fill(); ctx.strokeStyle = '#3f6b4b'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 14, -100 + Math.abs(i) * 3); ctx.lineTo(i * 20, -72); ctx.stroke(); } // tiles
  box(-62, -70, 124, 6, 3, '#8b5d39', null);                                                  // beam
  [-30, 30].forEach(lx => { // lanterns
    ctx.strokeStyle = '#6f4b2e'; ctx.beginPath(); ctx.moveTo(lx, -64); ctx.lineTo(lx, -56); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(lx, -50, 5, 7, 0, 0, Math.PI * 2); ctx.fillStyle = '#ff7a59'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(lx, -50, 9, 11, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,180,90,${0.18 + 0.1 * Math.sin(time * 3 + lx)})`; ctx.fill();
  });
  spotSign(`🏯 모임 정자 · ${BOTS.filter(b => Math.hypot(b.x + 470, b.y + 215) < 90).length + (Math.hypot(playerActor.x + 470, playerActor.y + 215) < 90 ? 1 : 0)}명`, -124);
  ctx.restore();
}

// ---- 🤖 Bot residents: shown ONLY on this screen (never sent to the shared plaza), always marked 🤖
export const BOT_SPOTS: Record<SpotName, [number, number][]> = {
  pavilion: [[-500, -212], [-470, -208], [-440, -212]],
  plaza: [[-55, 60], [65, 45], [25, 115], [-35, -70], [90, -20]],
  bench: [[570, 46], [650, 46]],
  board: [[-590, 72], [-635, 74]],
  kiosk: [[440, 360]], podium: [[-440, 360]], gate: [[34, 550]], pond: [[430, -190], [510, -195]]
};
export const BOT_WEIGHTS: [SpotName, number][] = [['pavilion', 4], ['plaza', 3], ['bench', 2], ['board', 1], ['kiosk', 1], ['podium', 1], ['gate', 1], ['pond', 2]];
export const BOT_LINES = [
  '이번 주 배달 0원 도전 3일째! 🍳', '결제 전에 한 번 참았더니 2만원 남았어요', '청년 월세 지원, 신청해 보니 어렵지 않았어요',
  '텀블러 쓰니까 카페값이 반으로 줄었어요 ☕', '청년내일저축계좌 납입일 다가와요, 다들 챙겨요!', '구독 하나 해지했어요. 한 달에 만 원 아낌',
  '정자에서 이번 주 약속 같이 얘기해요 🏯', '옷가게 빌딩 만들려고 쇼핑 참는 중 😂', '외식 7만원 약속, 아직 4만원만 썼어요',
  '게시판에 동네 복지 정보 올려 뒀어요 📋', '오늘 장 봐서 도시락 쌌어요 🍱', '이번 달 여윳돈으로 적금 하나 더 들었어요'
];
export const BOT_REPLY: Record<'cheer' | 'wave', string[]> = {
  cheer: ['고마워요! 같이 힘내요 💪', '응원 받으니까 힘난다 🥹', '우리 이번 주 약속 꼭 지켜요!'],
  wave: ['안녕하세요! 반가워요 👋', '정자에서 같이 얘기해요 🏯', '저도 이번 주 외식 줄이는 중이에요!']
};
const BOT_SEEDS: Pick<Bot, 'id' | 'name' | 'species' | 'color' | 'hat' | 'level' | 'classTitle' | 'stats' | 'spot' | 'promise'>[] = [
  { id: 'bot-1', name: '절약곰', species: 'bear', color: '#fde68a', hat: 'sprout', level: 13, classTitle: '🏠 살림꾼 아기곰', stats: { cloth: 38, food: 46, house: 70, enter: 41 }, spot: ['pavilion', 0], promise: true },
  { id: 'bot-2', name: '텀블러냥', species: 'cat', color: '#ffffff', hat: 'headset', level: 11, classTitle: '🍗 미식가 냥이', stats: { cloth: 44, food: 68, house: 52, enter: 47 }, spot: ['pavilion', 2], promise: true },
  { id: 'bot-3', name: '알뜰토끼', species: 'bunny', color: '#fbcfe8', hat: 'crown', level: 15, classTitle: '🛍️ 꾸밈러 토끼', stats: { cloth: 66, food: 49, house: 50, enter: 45 }, spot: ['plaza', 1], promise: true },
  { id: 'bot-4', name: '저축다람', species: 'squirrel', color: '#fed7aa', hat: 'chef', level: 12, classTitle: '🎡 탐험가 다람쥐', stats: { cloth: 40, food: 52, house: 48, enter: 64 }, spot: ['plaza', 3], promise: true }
];
export const rnd = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const BOTS: Bot[] = BOT_SEEDS.map((b, i) => {
  const [sx, sy] = BOT_SPOTS[b.spot[0]][b.spot[1]];
  return { ...b, isBot: true as const, x: sx, y: sy, targetX: sx, targetY: sy, walkCycle: 0, bubble: rnd(BOT_LINES), bubbleTimer: 160 + i * 60,
    nextMoveAt: 6 + i * 2.5, nextTalkAt: 4 + i * 3, trail: [] };
});
export const botLabel = (b: { name: string }) => `🤖${b.name}`;
export function botsNear(fx: (x: number) => boolean) { return BOTS.filter(b => fx(b.x)); }
export function pickSpot() {
  const total = BOT_WEIGHTS.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of BOT_WEIGHTS) { if ((r -= w) < 0) return rnd(BOT_SPOTS[k]); }
  return BOT_SPOTS.plaza[0];
}
export function updateBots(now: number) {
  BOTS.forEach(b => {
    const dx = b.targetX - b.x, dy = b.targetY - b.y, d = Math.hypot(dx, dy);
    if (d > 2) { b.x += dx / d * Math.min(1.3, d); b.y += dy / d * Math.min(1.3, d); b.walkCycle += 0.22; }
    else { b.walkCycle = 0; if (now > b.nextMoveAt) { const [tx, ty] = pickSpot(); b.targetX = tx + (Math.random() * 10 - 5); b.targetY = ty; b.nextMoveAt = now + 8 + Math.random() * 8; } }
    if (now > b.nextTalkAt) { b.bubble = rnd(BOT_LINES); b.bubbleTimer = 280; b.nextTalkAt = now + 10 + Math.random() * 10; }
    if (b.bubbleTimer > 0) b.bubbleTimer--;
  });
}
export function botReply(b: Bot, kind: keyof typeof BOT_REPLY) { b.bubble = rnd(BOT_REPLY[kind]); b.bubbleTimer = 300; b.nextTalkAt = clockTime + 12; }
export function hitBot(wx: number, wy: number) { return BOTS.find(b => Math.hypot(wx - b.x, wy - (b.y - 25)) < 30); }

// ---- 📣 Plaza news: bot activity (marked 🤖) + achievements from real people
export const NEWS: { text: string; at: number }[] = [];
export function addNews(text: string) { NEWS.unshift({ text, at: Date.now() }); NEWS.length = Math.min(NEWS.length, 12); }
export const BOT_EVENTS: ((b: Bot) => string)[] = [
  b => `🎉 ${botLabel(b)}님이 외식 약속을 지켰어요`, b => `✋ ${botLabel(b)}님이 결제 전에 참았어요 (+18,900원)`,
  b => `🏯 ${botLabel(b)}님이 정자에 왔어요`, b => `📋 ${botLabel(b)}님이 게시판에 복지 정보를 남겼어요`,
  b => `🏗️ ${botLabel(b)}님의 식당이 2층 건물이 됐어요`, b => `👏 ${botLabel(b)}님이 ${botLabel(rnd(BOTS))}님을 응원했어요`
];
export function promiseCount() { return (state.promise ? 1 : 0) + BOTS.filter(b => b.promise).length; }
export let newsIdx = 0;
export function tickNews() {
  if (Math.random() < 0.45) addNews(rnd(BOT_EVENTS)(rnd(BOTS)));
  const others = (state.achievements || []).filter(a => a.user !== state.name).slice(0, 5).map(a => ({ text: `🎖️ ${a.user}: ${a.title}` }));
  const items = [...NEWS.slice(0, 8), ...others];
  const el = $('plaza-news');
  if (!el || !items.length) return;
  const real = getAllActivePlayersList().length;
  el.textContent = `🟢 ${real}명 · 🤖${BOTS.length} | 📣 ${items[newsIdx++ % items.length].text}`;
}

export function drawPond(x: number, y: number, time: number) { // 🦆 decorative pond where bots like to stroll
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 4, 92, 40, 0, 0, Math.PI * 2); ctx.fillStyle = '#86c46a'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 84, 34, 0, 0, Math.PI * 2); ctx.fillStyle = '#8fd3f0'; ctx.fill();
  const r = 12 + (time * 14) % 40;
  ctx.beginPath(); ctx.ellipse(-10, 0, r, r * 0.38, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  [[-48, -6], [36, 8], [10, -14]].forEach(([lx, ly]) => { ctx.beginPath(); ctx.ellipse(lx, ly, 9, 4, 0, 0, Math.PI * 2); ctx.fillStyle = '#5fb862'; ctx.fill(); });
  ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🦆', 30 + Math.sin(time * 0.8) * 18, -6);
  spotSign('🦆 연못', -52, '#5fa8c9');
  ctx.restore();
}

export const COMMUNITY: { key: string; name: string; x: number; y: number; w: number; h: number; draw: (x: number, y: number, time: number) => void; open: () => void }[] = [
  { key: 'pavilion', name: '🏯 정자', x: -470, y: -230, w: 64, h: 124, draw: drawPavilion, open: () => $('nav-btn-plaza-chat').click() },
  { key: 'board', name: '📋 게시판', x: -610, y: 40, w: 66, h: 140, draw: drawNoticeBoard, open: () => $('nav-btn-plaza-chat').click() },
  { key: 'bench', name: '💬 수다 벤치', x: 610, y: 50, w: 70, h: 100, draw: drawBenchSpot, open: () => { $('nav-btn-plaza-chat').click(); } },
  { key: 'podium', name: '🏆 랭킹', x: -470, y: 330, w: 60, h: 100, draw: drawPodium, open: () => $('btn-open-left-board').click() },
  { key: 'kiosk', name: '🎁 복지 안내소', x: 470, y: 330, w: 46, h: 80, draw: drawKiosk, open: () => openWelfare() }
];
export function hitCommunity(wx: number, wy: number) { return COMMUNITY.find(sp => Math.abs(wx - sp.x) < sp.w && wy < sp.y + 14 && wy > sp.y - sp.h); }

// Off-screen spots get a small arrow at the screen edge, so people know the plaza continues.
export function drawEdgeHints(cx: number, cy: number) {
  const w = canvas.width;
  [-1, 1].forEach(side => {
    const off = COMMUNITY.filter(sp => side < 0 ? cx + sp.x + sp.w < 0 : cx + sp.x - sp.w > w); // fully off-screen only
    if (!off.length) return;
    const label = side < 0 ? `◀ ${off.map(s => s.name).join(' · ')}` : `${off.map(s => s.name).join(' · ')} ▶`;
    ctx.font = '700 11px "Pretendard Variable", Pretendard, sans-serif';
    const tw = ctx.measureText(label).width + 14;
    pill(label, side < 0 ? 8 + tw / 2 : w - 8 - tw / 2, Math.max(250, Math.min(canvas.height - 260, cy)), 'rgba(25,31,40,0.72)', '#ffffff'); // on the road
  });
  // gates above / below the visible band
  GATES.forEach(g => {
    const sy = cy + g.y;
    if (g.y < 0 && sy < 220) pill(`▲ ${g.label()}`, w / 2 + 70, 238, 'rgba(25,31,40,0.72)', '#ffffff');
    if (g.y > 0 && sy - 60 > canvas.height - 230) pill(`▼ ${g.label()}`, w / 2 + 70, canvas.height - 245, 'rgba(25,31,40,0.72)', '#ffffff');
  });
}

// =========================================================================
