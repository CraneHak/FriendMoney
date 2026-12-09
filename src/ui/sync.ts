import { $ } from '../core/dom';
import { state } from '../core/state';
import { aiStatusChip, renderAiPanels } from '../domain/aiJudge';
import { STAT_KEYS, STAT_LABEL } from '../domain/finance';
import { analyzeCharacterProfile } from '../domain/profile';
import { currentTier, isAngry } from '../domain/progression';
import { renderMyFinance } from '../features/flow';
import { drawCharacter } from '../render/character';
import { renderLeftBoard } from './board';

// 8. UI SYNC & QUEST MODAL RENDERER
// =========================================================================
export function syncAllUI() {
  const s = state.stats;
  const prof = analyzeCharacterProfile(s);

  $('hud-level').textContent = String(state.level);
  $('hud-name').textContent = state.name;
  $('hud-class-badge').textContent = prof.classTitle;
  $('hud-exp-bar').style.width = `${state.exp}%`;
  $('hud-exp-text').textContent = `EXP ${state.exp}%`;

  $('capital-mini-label').textContent = `예·적금 ${state.capital || '—'}`;
  $('stat-capital-display').textContent = state.capital || '—';
  $('stat-sync-source-badge').textContent = state.accountLabel || '내 계좌 연결됨';

  const speciesEmoji = { bear: '🐻', cat: '🐱', bunny: '🐰', squirrel: '🐿️', dog: '🐶', capybara: '🦫', giraffe: '🦒', flyingsquirrel: '🐿️' }[state.species] || '🐻';
  $('nag-avatar-icon').textContent = speciesEmoji;

  STAT_KEYS.forEach(k => {
    const stripEl = $(`strip-stat-${k}`);
    if (stripEl) stripEl.textContent = String(s[k]);
    const rowVal = $(`stat-row-val-${k}`);
    if (rowVal) rowVal.textContent = String(s[k]);
    const rowBar = $(`stat-bar-${k}`);
    if (rowBar) rowBar.style.width = `${Math.min(100, s[k])}%`;
    const krwEl = $(`spend-krw-${k}`);
    if (krwEl && state.krw && state.krw[k]) krwEl.textContent = `(${state.krw[k]})`;
  });

  $('stat-win-name').textContent = state.name;
  $('stat-win-lv').textContent = `Lv.${state.level}`;
  $('stat-modal-class').textContent = prof.classTitle;
  const expPct = Math.max(0, Math.min(100, Math.round(state.exp)));
  $('stat-exp-text').textContent = `${expPct} / 100 (${expPct}%)`;
  $('stat-exp-bar').style.width = `${expPct}%`;

  $('nag-message-text').textContent = prof.nagMessage;
  $('nag-modal-diagnosis').textContent = prof.nagMessage;
  $('nag-modal-lv-pill').textContent = `Lv.${state.level}`;

  const remainQuests = state.quests.filter(q => q.status === 'pending').length;
  $('hud-quest-summary').textContent = remainQuests > 0 ? `주간목표 ${remainQuests}건` : '목표달성 완료!';
  $('nav-quest-dot').style.display = remainQuests > 0 ? 'block' : 'none';

  renderMyFinance();
  drawStatWindowPortrait();
  drawHexagonRadar();
  renderLeftBoard();
  renderAiPanels();
}

export function drawStatWindowPortrait() {
  const pc = $<HTMLCanvasElement>('stat-avatar-canvas');
  if (!pc) return;
  const pctx = pc.getContext('2d')!;
  pctx.clearRect(0, 0, pc.width, pc.height);
  const prof = analyzeCharacterProfile(state.stats);
  drawCharacter(pctx, pc.width / 2, pc.height - 10, {
    name: state.name,
    species: state.species,
    level: state.level,
    color: state.color,
    hat: state.hat,
    itemEmoji: prof.itemEmoji,
    isPlayer: true,
    isPortrait: true,
    angry: isAngry(),
    tier: currentTier()?.key || '',
    fx: state.fx || '',
    scale: state.species === 'giraffe' ? 0.78 : 0.95 // taller giraffe still fits the frame
  });
}

export function drawHexagonRadar() {
  const rc = $<HTMLCanvasElement>('radar-canvas');
  if (!rc) return;
  const rctx = rc.getContext('2d')!;
  const w = rc.width;
  const h = rc.height;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = 46;

  rctx.clearRect(0, 0, w, h);
  const keys = STAT_KEYS;
  const labels = keys.map(k => STAT_LABEL[k]);
  const N = keys.length;

  [0.35, 0.7, 1.0].forEach(ratio => {
    rctx.beginPath();
    keys.forEach((_, i) => {
      const ang = (Math.PI * 2 * i) / N - Math.PI / 2;
      const px = cx + Math.cos(ang) * maxR * ratio;
      const py = cy + Math.sin(ang) * maxR * ratio;
      if (i === 0) rctx.moveTo(px, py);
      else rctx.lineTo(px, py);
    });
    rctx.closePath();
    rctx.strokeStyle = '#cbd5e1';
    rctx.lineWidth = 1;
    rctx.stroke();
  });

  rctx.beginPath();
  keys.forEach((k, i) => {
    const val = Math.max(10, Math.min(100, state.stats[k] || 50)) / 100;
    const ang = (Math.PI * 2 * i) / N - Math.PI / 2;
    const px = cx + Math.cos(ang) * maxR * val;
    const py = cy + Math.sin(ang) * maxR * val;
    if (i === 0) rctx.moveTo(px, py);
    else rctx.lineTo(px, py);
  });
  rctx.closePath();
  rctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  rctx.fill();
  rctx.strokeStyle = '#ea580c';
  rctx.lineWidth = 2;
  rctx.stroke();

  rctx.font = 'bold 10px "Noto Sans KR", sans-serif';
  rctx.fillStyle = '#1e293b';
  rctx.textAlign = 'center';
  labels.forEach((lb, i) => {
    const ang = (Math.PI * 2 * i) / N - Math.PI / 2;
    const lx = cx + Math.cos(ang) * (maxR + 16);
    const ly = cy + Math.sin(ang) * (maxR + 14) + 3;
    rctx.fillText(lb, lx, ly);
  });
}

export function renderQuestModal() {
  const container = $('quest-list-container');
  container.innerHTML = '';

  state.quests.forEach((q) => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl p-3 border-2 bg-white border-amber-300 shadow-sm space-y-2';
    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between">
          <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black text-[9px]">${q.type}</span>
          <span class="text-[9px] font-bold text-slate-400">🔎 소비내역 추적</span>
        </div>
        <h4 class="font-black text-slate-900 text-xs mt-1">${q.title}</h4>
        <p class="text-[11px] text-slate-600 mt-0.5">${q.desc}</p>
        <div class="text-[10px] font-extrabold text-emerald-700 mt-1">✅ ${q.rewardText}</div>
        <div class="text-[10px] font-bold text-rose-600">❌ ${q.failText || '실패 시: 레벨▼'}</div>
      </div>
      ${aiStatusChip(q)}
    `;
    container.appendChild(card);
  });

  renderAiPanels();
}


// =========================================================================
