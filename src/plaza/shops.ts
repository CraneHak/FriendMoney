import type { StatKey } from '../types';
import { state } from '../core/state';
import { BUILD_MAX, BUILD_STEP, KOWEPS, incomeRatio } from '../domain/finance';
import { SRC, gapSentence } from '../domain/profile';
import { canvas, ctx, playerActor, waterDrops } from './world';
import { sfx, showToast } from '../ui/sound';

// 4-B. STAT SHOP PLAZA: one shop per stat, savings fountain in the middle
// =========================================================================
export interface Shop {
  k: StatKey;
  name: string;
  icon: string;
  roof: string;
  x: number;
  y: number;
  home?: boolean;
}
export type ShopState = ReturnType<typeof shopState>;

export const SHOPS: Shop[] = [
  { k: 'cloth', name: '옷가게', icon: '👗', roof: '#ff9fb4', x: -158, y: -50 },
  { k: 'enter', name: '극장',   icon: '🎬', roof: '#ffd36e', x: 158,  y: -50 },
  { k: 'food',  name: '식당',   icon: '🍜', roof: '#ffb98f', x: -158, y: 150 },
  { k: 'house', name: '우리 집', icon: '🏠', roof: '#8fc7ee', x: 158,  y: 150, home: true }
];
export function shopPos(sh: Shop) {
  const f = Math.min(1, (canvas.width || 400) / 400);
  return { x: sh.x * f, y: sh.y };
}
// busy = spending at or above the nag line (1.2x peers). 주(house) is a situation: never busy.
// Level 1-5 = spending vs income compared with youth households (high = wise). Lv.5 only by keeping promises.
// Look by level: 1 small shop, 2 flower pots, 3 banner + carpet, 4 second floor + balcony, 5 glass building + searchlights.
export function shopState(sh: Shop) {
  const score = Number(state.stats[sh.k]) || 50;
  const spend = ['cloth', 'food', 'enter'].includes(sh.k);
  const lv = Math.max(1, Math.min(BUILD_MAX, Number(state.shopLv?.[sh.k]) || 11));
  const level = Math.ceil(lv / BUILD_STEP);            // look stage 1-5 (drawing uses this)
  const step = (lv - 1) % BUILD_STEP + 1;               // progress inside the stage (pips)
  const r = state.finance ? incomeRatio(state.finance, sh.k) : null;
  const over = r !== null && r > KOWEPS.incomeQ[sh.k][2];
  return { score, level, lv, step, r, busy: spend && over, quiet: false, ratio: (score / 50).toFixed(1) };
}
export function pill(text: string, x: number, y: number, bg: string, fg: string, border?: string | null) {
  ctx.font = '700 11px "Pretendard Variable", Pretendard, sans-serif';
  const tw = ctx.measureText(text).width + 14;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, y - 9, tw, 18, 9);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.2; ctx.stroke(); }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  return tw;
}

// ---- small drawing kit (soft brown outline like the plaza reference)
export const OUTLINE = 'rgba(75, 58, 42, 0.45)';
export function box(x: number, y: number, w: number, h: number, r: number | number[], fill: string | null, stroke: string | null = OUTLINE) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}
export function lit(st: ShopState, time: number) { return st.busy ? 0.7 + 0.3 * Math.sin(time * 6) : st.quiet ? 0 : 0.5; }
export function glassWindow(x: number, y: number, w: number, h: number, st: ShopState, time: number) {
  box(x, y, w, h, 3, '#dfe6ec');
  const g = lit(st, time);
  if (g > 0) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fillStyle = `rgba(255, 214, 110, ${g})`; ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 3, y + h - 3); ctx.lineTo(x + w * 0.45, y + 3); ctx.stroke(); // glass shine
}
export const FLOOR = 22;
export function upperFloors(base: number, extra: number, st: ShopState, time: number) {
  const n = Math.round(extra / FLOOR);
  for (let i = 0; i < n; i++) {
    const y0 = -base - (i + 1) * FLOOR;
    if (n >= 2) { // Lv.5: glass curtain wall with gold trim
      box(-27, y0 + 3, 54, FLOOR - 7, 3, '#cfe3f3');
      const g = lit(st, time);
      if (g > 0) { ctx.fillStyle = `rgba(255, 214, 110, ${g * 0.55})`; ctx.fillRect(-26, y0 + 4, 52, FLOOR - 9); }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = 1;
      for (let x = -18; x <= 18; x += 9) { ctx.beginPath(); ctx.moveTo(x, y0 + 4); ctx.lineTo(x, y0 + FLOOR - 5); ctx.stroke(); }
      ctx.fillStyle = '#e8c15a'; ctx.fillRect(-31, y0 + FLOOR - 2.5, 62, 2.5);
    } else { // Lv.4: second floor with windows and a balcony
      for (let wx = -24; wx <= 14; wx += 19) glassWindow(wx, y0 + 3, 10, 11, st, time);
      ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-33, y0 + FLOOR - 5); ctx.lineTo(33, y0 + FLOOR - 5); ctx.stroke();
      for (let x = -30; x <= 30; x += 6) { ctx.beginPath(); ctx.moveTo(x, y0 + FLOOR - 5); ctx.lineTo(x, y0 + FLOOR); ctx.stroke(); }
    }
  }
}
export function scallops(y: number, x0: number, n: number, colA: string, colB: string) {
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(x0 + i * 12, y, 6, 0, Math.PI);
    ctx.fillStyle = i % 2 ? colB : colA;
    ctx.fill();
  }
}

// ---- 의: boutique with a dress in the display window
export function drawBoutique(st: ShopState, extra: number, time: number): number {
  const H = 44 + extra;
  box(-31, -H, 62, H, 6, '#fff1f5');
  upperFloors(44, extra, st, time);
  box(-25, -32, 30, 26, 4, '#fbe3ea');
  glassWindow(-25, -32, 30, 26, st, time);
  ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 1.4; // hanger
  ctx.beginPath(); ctx.moveTo(-10, -29); ctx.lineTo(-10, -26); ctx.moveTo(-16, -23); ctx.lineTo(-10, -26); ctx.lineTo(-4, -23); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, -23); ctx.lineTo(-6, -23); ctx.lineTo(-2, -9); ctx.lineTo(-18, -9); ctx.closePath(); // dress
  ctx.fillStyle = '#ff7aa2'; ctx.fill();
  box(9, -27, 14, 27, [7, 7, 0, 0], '#e88aa3');
  ctx.beginPath(); ctx.arc(19, -13, 1.3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  box(-35, -H - 12, 70, 12, 5, '#ff9fb4');
  ctx.fillStyle = '#ffffff';
  for (let sx = -29; sx < 33; sx += 12) ctx.fillRect(sx, -H - 11, 5, 10); // striped awning
  scallops(-H, -30, 6, '#ff9fb4', '#ffffff');
  return -H - 12;
}

// ---- 식: restaurant with chimney steam and a bowl in the window
export function drawRestaurant(st: ShopState, extra: number, time: number): number {
  const H = 42 + extra;
  box(20, -H - 50, 9, 40, 2, '#b37d50'); // chimney (tall enough to show above the sign)
  for (let i = 0; i < 3; i++) { // steam puffs: faster when busy
    const p = (time * (st.busy ? 0.9 : 0.45) + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(24 + Math.sin(p * 6 + i) * 3, -H - 54 - p * 20, 3 + p * 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - p)})`;
    ctx.fill();
  }
  box(-31, -H, 62, H, 6, '#fff6ec');
  upperFloors(42, extra, st, time);
  box(-25, -27, 13, 27, [7, 7, 0, 0], '#c98f5c');
  glassWindow(-6, -31, 30, 20, st, time);
  ctx.beginPath(); ctx.arc(9, -21, 7, 0, Math.PI); ctx.fillStyle = '#ffffff'; ctx.fill(); // bowl
  ctx.strokeStyle = '#f0923c'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, -25); ctx.lineTo(8, -32); ctx.moveTo(10, -25); ctx.lineTo(13, -32); ctx.strokeStyle = '#8b5d39'; ctx.stroke(); // chopsticks
  box(-35, -H - 13, 70, 13, 5, '#ffb98f');
  scallops(-H, -30, 6, '#ffb98f', '#fff1e3');
  return -H - 13;
}

// ---- 엔터: theater with a marquee of blinking bulbs and curtains
export function drawTheater(st: ShopState, extra: number, time: number): number {
  const H = 46 + extra;
  box(-32, -H, 64, H, 5, '#fff8dc');
  ctx.beginPath(); ctx.moveTo(-32, -H); ctx.quadraticCurveTo(0, -H - 22, 32, -H); ctx.closePath(); // arched top
  ctx.fillStyle = '#ffd36e'; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); // star
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 6, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, -H - 14 + Math.sin(a) * r); }
  ctx.closePath(); ctx.fillStyle = '#ff9f43'; ctx.fill();
  upperFloors(46, extra, st, time);
  box(-26, -40, 52, 14, 4, '#4b3a2a', null); // marquee
  ctx.font = '700 10px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillStyle = '#ffd36e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(st.quiet ? '휴관' : '상영 중', 0, -32.5);
  for (let i = 0; i < 7; i++) { // bulbs blink in turn; off when quiet
    const on = !st.quiet && (Math.floor(time * (st.busy ? 8 : 3)) + i) % 2 === 0;
    ctx.beginPath(); ctx.arc(-24 + i * 8, -23, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#ffe066' : '#cdbf9a'; ctx.fill();
  }
  box(-12, -28, 24, 28, [12, 12, 0, 0], '#7a2e3b'); // curtained door
  ctx.fillStyle = '#e5566b';
  ctx.beginPath(); ctx.moveTo(-12, -16); ctx.quadraticCurveTo(-11, -28, 0, -28); ctx.quadraticCurveTo(-4, -10, -12, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -16); ctx.quadraticCurveTo(11, -28, 0, -28); ctx.quadraticCurveTo(4, -10, 12, 0); ctx.fill();
  glassWindow(-28, -24, 11, 14, st, time);
  glassWindow(17, -24, 11, 14, st, time);
  return -H - 22;
}

// ---- 주: gabled house (a situation, never "busy")
export function drawHome(st: ShopState, extra: number, time: number): number {
  const H = 38 + extra;
  box(14, -H - 26, 9, 18, 2, '#b37d50'); // chimney
  box(-30, -H, 60, H, 5, '#f7fbff');
  upperFloors(38, extra, st, time);
  ctx.beginPath(); ctx.moveTo(-38, -H + 2); ctx.lineTo(0, -H - 30); ctx.lineTo(38, -H + 2); ctx.closePath();
  ctx.fillStyle = '#8fc7ee'; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -H - 10, 5, 0, Math.PI * 2); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.stroke(); // attic window
  glassWindow(-24, -28, 15, 14, st, time);
  ctx.fillStyle = '#ffb3c4'; ctx.fillRect(-24, -28, 4, 14); ctx.fillRect(-13, -28, 4, 14); // curtains
  box(4, -26, 15, 26, [7, 7, 0, 0], '#6c8bd6');
  box(-28, -6, 14, 6, 2, '#86c46a', null); // flower box
  ctx.fillStyle = '#ff9fb4'; [-25, -21, -17].forEach(fx => { ctx.beginPath(); ctx.arc(fx, -7, 2, 0, Math.PI * 2); ctx.fill(); });
  return -H - 30;
}

export const BUILDERS: Record<StatKey, (st: ShopState, extra: number, time: number) => number> = { cloth: drawBoutique, food: drawRestaurant, enter: drawTheater, house: drawHome };

// Level plate under each building: Lv, the number, 5 pips. Red when spending is high.
export function drawLevelPlate(sh: Shop, st: ShopState) {
  let bg = '#ffffff', fg = '#4b3a2a', border: string | null = '#e3cfa3';
  const share = st.r === null ? '' : ` · ${Math.round(st.r * 1000) / 10}%`; // 소득 대비 (tap shows details)
  let text = `Lv.${st.lv}${share}`;
  if (sh.k === 'house') { /* 주거비는 상황: 경고색 없음 */ }
  else if (st.busy) { bg = '#ff6b6b'; fg = '#ffffff'; border = null; }
  else if (st.level >= 5) { bg = '#e0ac3a'; fg = '#ffffff'; border = null; }
  pill(text, 0, 15, bg, fg, border);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(-14 + i * 7, 30, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = i < st.step ? (st.busy ? '#ff6b6b' : sh.roof) : 'rgba(255, 255, 255, 0.85)'; // 다음 모양까지 진행도
    ctx.fill();
    ctx.strokeStyle = 'rgba(75, 58, 42, 0.25)'; ctx.lineWidth = 1; ctx.stroke();
  }
}

// Decorations that appear as the level rises
export function drawDecor(sh: Shop, st: ShopState, top: number, time: number) {
  const L = st.level;
  if (L >= 2) [-36, 36].forEach(px => { // flower pots
    box(px - 4, -7, 8, 7, 2, '#c98f5c');
    ctx.beginPath(); ctx.arc(px, -11, 5, 0, Math.PI * 2); ctx.fillStyle = '#6cc46c'; ctx.fill();
    ctx.beginPath(); ctx.arc(px + 1, -13, 1.8, 0, Math.PI * 2); ctx.fillStyle = sh.roof; ctx.fill();
  });
  if (L >= 3) {
    box(-12, -1, 24, 4, 2, '#e5566b', null); // red carpet
    const wave = Math.sin(time * 3) * 1.5; // banner flag on the wall
    ctx.fillStyle = '#8b5d39'; ctx.fillRect(-35, -40, 2, 30);
    ctx.beginPath(); ctx.moveTo(-33, -40); ctx.lineTo(-22 + wave, -38); ctx.lineTo(-22 + wave, -22); ctx.lineTo(-33, -24); ctx.closePath();
    ctx.fillStyle = sh.roof; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-31, -33, 7 + wave * 0.5, 2.5);
  }
  if (L >= 4) { // rooftop flag
    ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, top + 2); ctx.lineTo(-24, top - 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, top - 20); ctx.lineTo(-11, top - 16 + Math.sin(time * 4) * 1.5); ctx.lineTo(-24, top - 12); ctx.closePath();
    ctx.fillStyle = sh.roof; ctx.fill();
  }
  if (L >= 5) { // searchlights + gold sparkles
    const sw = Math.sin(time * 1.2) * 0.3;
    [-1, 1].forEach(d => {
      ctx.save(); ctx.translate(d * 22, top); ctx.rotate(d * (0.35 + sw));
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-13, -70); ctx.lineTo(13, -70); ctx.lineTo(3, 0); ctx.closePath();
      ctx.fillStyle = 'rgba(255, 240, 170, 0.3)'; ctx.fill(); ctx.restore();
    });
    for (let i = 0; i < 4; i++) {
      const p = (time * 0.6 + i / 4) % 1;
      ctx.beginPath(); ctx.arc(-30 + i * 20, -10 - p * 60, 2 * (1 - p) + 0.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 193, 90, ${1 - p})`; ctx.fill();
    }
  }
}

export function drawShop(sh: Shop, x: number, y: number, time: number) {
  const st = shopState(sh);
  const floors = st.level >= 5 ? 2 : st.level === 4 ? 1 : 0;
  const extra = floors * FLOOR;
  const s = st.level === 1 ? 0.82 : 1; // Lv.1 = small shop
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 2, 40, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.16)';
  ctx.fill();

  ctx.save();
  ctx.scale(s, s);
  const top0 = BUILDERS[sh.k](st, extra, time);
  drawDecor(sh, st, top0, time);
  ctx.restore();
  const top = top0 * s - (st.level >= 4 ? 22 : 0); // sign sits above the rooftop flag

  // wooden name sign above the roof
  const signY = top - 12;
  ctx.beginPath();
  ctx.roundRect(-31, signY - 9, 62, 18, 6);
  ctx.fillStyle = st.level >= 5 ? '#e0ac3a' : '#c98f5c'; // Lv.5 gets a gold sign
  ctx.fill();
  ctx.strokeStyle = st.level >= 5 ? '#a87a1e' : '#8b5d39';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '700 11px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillStyle = '#fffaf0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${sh.icon} ${sh.name}`, 0, signY + 0.5);

  if (st.busy) { // sparkles rise from a busy shop
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.8 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(-20 + i * 20, top + 4 - p * 18, 2.2 * (1 - p), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 214, 110, ${1 - p})`;
      ctx.fill();
    }
  }
  drawLevelPlate(sh, st);
  ctx.restore();
}

export function drawFountain(x: number, y: number, time: number) {
  // Tap the fountain to set or change my info (재정 입력). No label on purpose.
  ctx.save();
  ctx.translate(x, y);
  // stone basin (shape from the plaza reference)
  ctx.beginPath(); ctx.ellipse(0, 10, 64, 14, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60, 40, 20, 0.15)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 2, 60, 22, 0, 0, Math.PI * 2); ctx.fillStyle = '#c9c3b6'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -2, 60, 22, 0, 0, Math.PI * 2); ctx.fillStyle = '#e2ddd1'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -2, 50, 16, 0, 0, Math.PI * 2); ctx.fillStyle = '#8fd3f0'; ctx.fill();
  const r1 = 10 + ((time * 16) % 30);
  ctx.beginPath(); ctx.ellipse(0, -2, r1, r1 * 0.32, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-7, -36, 14, 34, 5); ctx.fillStyle = '#d6d0c3'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -36, 20, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#e2ddd1'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -37, 15, 4, 0, 0, Math.PI * 2); ctx.fillStyle = '#8fd3f0'; ctx.fill();

  const jet = 34 + Math.sin(time * 5) * 2;
  // save-point glow: pulses faster until my info is set
  const pulse = 0.5 + 0.5 * Math.sin(time * (state.finance ? 2 : 5));
  ctx.beginPath(); ctx.arc(0, -38 - jet - 8, 9 + pulse * 4, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255, 236, 140, ${0.35 + pulse * 0.35})`; ctx.fill();
  ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('✨', 0, -38 - jet - 8);
  ctx.strokeStyle = '#bfe9fb'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, -38 - jet); ctx.stroke();
  waterDrops.forEach((d) => {
    const p = (time * d.speed + d.phase) % 1;
    const px = Math.cos(d.angle) * (p * 34);
    const py = -38 - jet + Math.sin(p * Math.PI) * -8 + p * (jet + 30);
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(191, 233, 251, 0.95)'; ctx.fill();
  });
  ctx.restore();
}

export function drawLamp(x: number, y: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 1, 7, 2, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60, 40, 20, 0.18)'; ctx.fill();
  ctx.fillStyle = '#6f6a63'; ctx.beginPath(); ctx.roundRect(-2, -58, 4, 58, 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -70); ctx.lineTo(8, -70); ctx.lineTo(5, -58); ctx.lineTo(-5, -58); ctx.closePath();
  ctx.fillStyle = '#ffe8a3'; ctx.fill(); ctx.strokeStyle = '#6f6a63'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-7, -74, 14, 4, 2); ctx.fillStyle = '#6f6a63'; ctx.fill();
  ctx.restore();
}
export function drawFlowers(x: number, y: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#86c46a'; ctx.fill();
  ([[-16, -6, '#ff9fb4'], [-5, -4, '#ffd36e'], [6, -7, '#ff9fb4'], [16, -4, '#ffd36e']] as [number, number, string][]).forEach(([fx, fy, c]) => {
    ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    ctx.beginPath(); ctx.arc(fx, fy, 1.4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  });
  ctx.restore();
}
export function drawPlazaSign(x: number, y: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#8b5d39'; ctx.fillRect(-3, -26, 6, 26);
  ctx.beginPath(); ctx.roundRect(-34, -44, 68, 22, 6); ctx.fillStyle = '#c98f5c'; ctx.fill();
  ctx.strokeStyle = '#8b5d39'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '700 12px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('머니 광장', 0, -32.5);
  ctx.restore();
}
export function drawTree(x: number, y: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, 1, 18, 3.5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(40, 70, 30, 0.2)'; ctx.fill();
  ctx.fillStyle = '#b37d50'; ctx.beginPath(); ctx.roundRect(-5, -28, 10, 29, 4); ctx.fill();
  ctx.fillStyle = '#5fb862'; ctx.beginPath(); ctx.arc(0, -46, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6cc46c'; ctx.beginPath(); ctx.arc(-13, -36, 13, 0, Math.PI * 2); ctx.arc(13, -36, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(138, 216, 132, 0.8)'; ctx.beginPath(); ctx.arc(-6, -54, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8b8b'; ctx.beginPath(); ctx.arc(8, -40, 2, 0, Math.PI * 2); ctx.arc(-10, -32, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Tap a shop or the fountain: the friend explains what it means.
export function showShopInfo(sh: Shop) {
  const st = shopState(sh);
  const krw = (state.krw && state.krw[sh.k]) || '';
  const mid = Math.round(KOWEPS.incomeQ[sh.k][1] * 1000) / 10;
  const mine = st.r === null ? '' : ` · ${gapSentence(sh.k)} ${SRC.koweps}`;
  const toNext = BUILD_STEP - st.step + 1;
  const next = st.lv >= BUILD_MAX ? ' · 최고 단계!' : ` · 약속을 ${toNext}번 더 지키면 ${st.level === 4 ? '빌딩이' : '더 큰 건물이'} 돼요`;
  let msg = `${sh.icon} ${sh.name} Lv.${st.lv}: ${krw}${mine}`;
  msg += sh.k === 'house' ? ' · 주거비는 상황이라 잔소리하지 않아요' : next;
  showToast(msg, sh.icon);
  playerActor.bubble = st.busy ? `${sh.name}에 월급을 너무 많이 쓰고 있어… 이번 주엔 덜 가자!` : msg.replace(/^\S+ /, '');
  playerActor.bubbleTimer = 220;
  sfx.playTone(660, 0.1, 0.04);
}

// =========================================================================
