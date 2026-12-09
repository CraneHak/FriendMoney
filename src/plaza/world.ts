import type { PlayerActor, RemotePlayer } from '../types';
import { $ } from '../core/dom';
import { mySid } from '../core/session';
import { state } from '../core/state';
import { analyzeCharacterProfile } from '../domain/profile';
import { currentTier, drawGhosts, isAngry } from '../domain/progression';
import { openFinance } from '../features/flow';
import { broadcastPlayerToFirebase } from '../net/multiplayer';
import { BOTS, COMMUNITY, GATES, botLabel, drawEdgeHints, drawGate, drawPond, hitBot, hitCommunity, hitGate } from './community';
import { SHOPS, drawFlowers, drawFountain, drawLamp, drawShop, drawTree, shopPos, shopState, showShopInfo } from './shops';
import { drawCharacter } from '../render/character';
import { sfx, showToast } from '../ui/sound';
import { renderQuestModal, syncAllUI } from '../ui/sync';
import { openModal, openPeerInspectModal } from '../ui/wiring';

// 4. 2.5D CENTRAL FOUNTAIN PLAZA WORLD
// =========================================================================
export const shell = $('mobile-app-shell');
export const canvas = $<HTMLCanvasElement>('plaza-canvas');
export const ctx = canvas.getContext('2d')!;

export const startAngle = (parseInt(mySid.slice(-3), 36) % 12) * (Math.PI / 6);
export const startX = Math.round(Math.cos(startAngle) * 90);
export const startY = Math.round(Math.sin(startAngle) * 75 + 40);

export const playerActor: PlayerActor = {
  x: startX,
  y: startY,
  targetX: startX,
  targetY: startY,
  walkFrame: 0,
  bubble: '광장에 온 걸 환영해! 양옆으로 걸어가면 게시판·수다 벤치가 있어 👋',
  bubbleTimer: 260,
  levelEffect: null
};

export const touchRipples: { x: number; y: number; r: number; alpha: number }[] = [];
export const waterDrops: { angle: number; speed: number; phase: number }[] = [];
for (let i = 0; i < 36; i++) {
  waterDrops.push({
    angle: Math.random() * Math.PI * 2,
    speed: 1.2 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2
  });
}

export const remotePlayers: Record<string, RemotePlayer> = {};

export function resizeCanvas() {
  canvas.width = shell.clientWidth;
  canvas.height = shell.clientHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// The plaza is wider than the phone screen: the camera follows my character.
export const WORLD = { minX: -700, maxX: 700, minY: -600, maxY: 640 };
export const cam = { x: playerActor.x, y: playerActor.y };
export function camTargetX() {
  return playerActor.x;
}
export function camTargetY() {
  return playerActor.y;
}
export function screenToWorld(sx: number, sy: number) {
  return {
    x: sx - canvas.width / 2 + cam.x,
    y: sy - (canvas.height / 2 - 10) + cam.y
  };
}

export function worldToScreen(wx: number, wy: number) {
  return {
    x: canvas.width / 2 + wx - cam.x,
    y: (canvas.height / 2 - 10) + wy - cam.y
  };
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const wPos = screenToWorld(sx, sy);

  if (Math.hypot(wPos.x - playerActor.x, wPos.y - (playerActor.y - 72)) < 28) {
    renderQuestModal();
    openModal('modal-quest');
    sfx.playTone(740, 0.12, 0.05);
    return;
  }

  const peers = Object.values(remotePlayers);
  for (const peer of peers) {
    if (Math.hypot(wPos.x - peer.x, wPos.y - (peer.y - 25)) < 38) {
      openPeerInspectModal(peer);
      sfx.playTone(620, 0.12, 0.05);
      return;
    }
  }

  const bot = hitBot(wPos.x, wPos.y);
  if (bot) { openPeerInspectModal(bot); sfx.playTone(620, 0.12, 0.05); return; }

  if (Math.hypot(wPos.x - playerActor.x, wPos.y - (playerActor.y - 25)) < 34) {
    syncAllUI();
    openModal('modal-stats');
    return;
  }

  const gate = hitGate(wPos.x, wPos.y);
  if (gate) { showToast(gate.info(), '🚧'); sfx.playTone(600, 0.1, 0.05); return; }
  const spot = hitCommunity(wPos.x, wPos.y);
  if (spot) { spot.open(); sfx.playTone(700, 0.1, 0.05); return; }
  const hitShop = SHOPS.find(sh => {
    const p = shopPos(sh);
    const floors = (st => st.level >= 5 ? 2 : st.level === 4 ? 1 : 0)(shopState(sh));
    return Math.abs(wPos.x - p.x) < 34 && wPos.y < p.y + 30 && wPos.y > p.y - (60 + floors * 22); // building body + level plate only
  });
  if (hitShop) { showShopInfo(hitShop); return; }
  if (Math.hypot(wPos.x, (wPos.y + 30) * 1.4) < 62) { openFinance(); return; } // 분수 -> 내 정보 입력·수정

  let tx = Math.max(WORLD.minX + 25, Math.min(WORLD.maxX - 25, wPos.x));
  let ty = Math.max(WORLD.minY + 40, Math.min(WORLD.maxY - 30, wPos.y));

  const distFountain = Math.hypot(tx, ty + 15);
  if (distFountain < 64) {
    const ang = Math.atan2(ty + 15, tx);
    tx = Math.cos(ang) * 68;
    ty = Math.sin(ang) * 68 - 15;
  }

  playerActor.targetX = Math.round(tx);
  playerActor.targetY = Math.round(ty);
  touchRipples.push({ x: tx, y: ty, r: 4, alpha: 1.0 });
  sfx.playTone(540, 0.07, 0.03, 'sine');
  broadcastPlayerToFirebase();
});

export function drawMobilePlaza(time: number) {
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2 - cam.x;
  const cy = h / 2 - 10 - cam.y;

  // Grass with soft dots (palette from prototype/friendmoney_plaza.html)
  ctx.fillStyle = '#a8da8a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#95cd75';
  ctx.beginPath();
  for (let yy = ((8 - cam.y) % 22 + 22) % 22; yy < h; yy += 22) {
    const row = Math.round((yy + cam.y - 8) / 22) & 1;
    for (let xx = (((row ? 19 : 8) - cam.x) % 22 + 22) % 22; xx < w; xx += 22) { ctx.moveTo(xx + 1.6, yy); ctx.arc(xx, yy, 1.6, 0, Math.PI * 2); }
  }
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  const rx = 122; // round walkable plaza; shops stand on the grass around it
  const ry = 134;

  // Sand roads with a darker edge
  ctx.fillStyle = '#e3cfa3';
  ctx.fillRect(-33, -1400, 66, 2800);
  ctx.fillRect(-900, -25, 1800, 50);
  ctx.fillStyle = '#f3e6c6';
  ctx.fillRect(-30, -1400, 60, 2800);
  ctx.fillRect(-900, -22, 1800, 44);
  // side squares where people gather
  [-1, 1].forEach(d => {
    ctx.beginPath(); ctx.ellipse(d * 470, 66, 104, 190, 0, 0, Math.PI * 2); ctx.fillStyle = '#e3cfa3'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(d * 470, 62, 104, 190, 0, 0, Math.PI * 2); ctx.fillStyle = '#f3e6c6'; ctx.fill();
  });

  // Sand plaza
  ctx.beginPath();
  ctx.ellipse(0, 5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e3cfa3';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f3e6c6';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -8, rx * 0.66, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#e8d6ae';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const renderables: { y: number; draw: () => void }[] = [];

  renderables.push({
    y: -15,
    draw: () => drawFountain(cx, cy - 15, time)
  });

  SHOPS.forEach(sh => {
    const p = shopPos(sh);
    renderables.push({ y: p.y, draw: () => drawShop(sh, cx + p.x, cy + p.y, time) });
  });
  [[-48, 104], [48, 104]].forEach(([lx, ly]) => renderables.push({ y: ly, draw: () => drawLamp(cx + lx, cy + ly) }));
  [[-120, -330], [120, -330], [-120, -430], [120, -430], [-130, 380], [130, 380], [-130, 470], [130, 470], [-150, 262]]
    .forEach(([fx, fy]) => renderables.push({ y: fy, draw: () => drawFlowers(cx + fx, cy + fy) }));
  renderables.push({ y: -230, draw: () => drawPond(cx + 470, cy - 230, time) });
  GATES.forEach(g => renderables.push({ y: g.y, draw: () => drawGate(g, cx + g.x, cy + g.y, time) }));
  [[-118, 258], [118, 258], [-260, -250], [260, -330], [-250, 330], [250, 300], [-300, 520], [300, 540], [-650, -380], [650, -380], [-660, 420], [660, 420], [-640, -60], [650, -100], [-230, -480], [230, -500], [-420, 560], [430, 560], [-560, -470], [560, -460]].forEach(([tx, ty]) => renderables.push({ y: ty, draw: () => drawTree(cx + tx, cy + ty) }));
  COMMUNITY.forEach(sp => renderables.push({ y: sp.y, draw: () => sp.draw(cx + sp.x, cy + sp.y, time) }));

  for (let i = touchRipples.length - 1; i >= 0; i--) {
    const rp = touchRipples[i];
    const sPos = worldToScreen(rp.x, rp.y);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sPos.x, sPos.y, rp.r, rp.r * 0.55, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16, 185, 129, ${rp.alpha})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    rp.r += 1.3;
    rp.alpha -= 0.04;
    if (rp.alpha <= 0) touchRipples.splice(i, 1);
  }

  Object.values(remotePlayers).forEach(rp => {
    renderables.push({
      y: rp.y,
      draw: () => {
        const pos = worldToScreen(rp.x, rp.y);
        if (rp.fx === 'afterimage') drawGhosts(rp.trail, { name: rp.name, species: rp.species, level: rp.level, color: rp.color, hat: rp.hat });
        drawCharacter(ctx, pos.x, pos.y, {
          name: rp.name || '광장유저',
          species: rp.species || 'cat',
          level: rp.level || 10,
          color: rp.color || '#ffffff',
          hat: rp.hat || 'crown',
          bubble: rp.bubble || '',
          isPlayer: false,
          walkCycle: rp.walkCycle || 0,
          itemEmoji: rp.itemEmoji || '💎',
          angry: !!rp.angry,
          tier: rp.tier || '',
          fx: rp.fx || ''
        });
      }
    });
  });

  BOTS.forEach(b => renderables.push({ y: b.y, draw: () => {
    const pos = worldToScreen(b.x, b.y);
    drawCharacter(ctx, pos.x, pos.y, { name: botLabel(b), species: b.species, level: b.level, color: b.color, hat: b.hat,
      bubble: b.bubbleTimer > 0 ? b.bubble : '', isPlayer: false, walkCycle: b.walkCycle, itemEmoji: '💬', angry: false, tier: '', fx: '' });
  } }));
  const prof = analyzeCharacterProfile(state.stats);
  const pendingQuests = state.quests.filter(q => q.status === 'pending').length;
  renderables.push({
    y: playerActor.y,
    draw: () => {
      const pos = worldToScreen(playerActor.x, playerActor.y);
      if (state.fx === 'afterimage') drawGhosts(playerActor.trail, { name: state.name, species: state.species, level: state.level, color: state.color, hat: state.hat });
      drawCharacter(ctx, pos.x, pos.y, {
        name: state.name,
        species: state.species,
        level: state.level,
        color: state.color,
        hat: state.hat,
        bubble: playerActor.bubbleTimer > 0 ? playerActor.bubble : '',
        isPlayer: true,
        walkCycle: playerActor.walkFrame,
        itemEmoji: prof.itemEmoji,
        levelEffect: playerActor.levelEffect,
        hasQuestBulb: pendingQuests > 0,
        angry: isAngry(),
        tier: currentTier()?.key || '',
        fx: state.fx || ''
      });
    }
  });

  renderables.sort((a, b) => a.y - b.y);
  renderables.forEach(r => r.draw());
  drawEdgeHints(cx, cy);
}

// =========================================================================
