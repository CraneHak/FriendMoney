import type { GoalRule, QuestStatus, WeekTx } from '../types';
import { $ } from '../core/dom';
import type { Quest } from '../types';
import { saveState, state } from '../core/state';
import { SRC } from './profile';
import { TIERS, currentTier, isAngry, monthStats, tierUnlocked, triggerGoalOutcome } from './progression';
import { pushLockNotif } from '../ui/lockscreen';
import { showToast } from '../ui/sound';
import { renderQuestModal, syncAllUI } from '../ui/sync';
import { closeModal, openModal } from '../ui/wiring';

// 8-B. ASSISTANT AI GOAL JUDGING (reads this week's spending; no manual result)
// =========================================================================
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);
// 예시 소비내역 (실제 계좌 데이터 아님). 계좌 연결 시연용.
export const AI_WEEK_TX: WeekTx[] = [
  { d: '월', merchant: '배달의민족', amount: 18900, cat: 'delivery' },
  { d: '화', merchant: '메가커피', amount: 2000, cat: 'cafe' },
  { d: '화', merchant: '지하철', amount: 1500, cat: 'transport' },
  { d: '수', merchant: '학교 앞 김밥집', amount: 6000, cat: 'dining' },
  { d: '목', merchant: '스타벅스', amount: 5600, cat: 'cafe' },
  { d: '금', merchant: '넷플릭스 정기결제 해지', amount: 0, cat: 'unsubscribe' },
  { d: '토', merchant: '무신사', amount: 39000, cat: 'cloth' }
];
export const CAT_LABEL: Record<string, string> = { delivery: '배달', dining: '외식', cafe: '카페', cloth: '쇼핑·미용', taxi: '택시', sub: '구독', unsubscribe: '구독 해지', stock: 'ETF·주식', transport: '교통' };
// Rules for the built-in goals (by id). Custom goals carry their own parsed rule.
export const AI_RULES: Record<string, GoalRule> = {
  'q-1': { kind: 'limit', cats: ['delivery', 'dining'], unit: 'amount', max: 50000 },
  'q-2': { kind: 'limit', cats: ['cafe'], unit: 'count', max: 2 },
  'q-3': { kind: 'all', need: [{ cat: 'unsubscribe', n: 1 }] },
  'q-4': { kind: 'limit', cats: ['cloth'], unit: 'amount', max: 0 }
};
export const won = (n: number) => `${Number(n).toLocaleString()}원`;
export let aiRunning = false;

// "이번 주 배달 3만원 이하", "카페 2회 이하", "쇼핑 0원" -> limit rule. Null if no category found.
export function parseGoalRule(text: string): GoalRule | null {
  const CAT_WORDS: [RegExp, string[]][] = [[/배달|야식/, ['delivery']], [/외식|식당/, ['dining']], [/카페|커피/, ['cafe']],
    [/쇼핑|옷|의류|미용|화장품/, ['cloth']], [/택시/, ['taxi']], [/구독|OTT|넷플릭스/i, ['sub']]];
  const cats = CAT_WORDS.filter(([re]) => re.test(text)).flatMap(([, c]) => c);
  if (!cats.length) return null;
  const man = text.match(/(\d+(?:\.\d+)?)\s*만/), wonM = text.match(/([\d,]+)\s*원/), cnt = text.match(/(\d+)\s*(회|번)/);
  if (cnt) return { kind: 'limit', cats, unit: 'count', max: Number(cnt[1]) };
  const max = man ? Math.round(Number(man[1]) * 10000) : wonM ? Number(wonM[1].replace(/,/g, '')) : 0;
  return { kind: 'limit', cats, unit: 'amount', max };
}

export function judgeGoal(q: Quest) {
  const r = q.rule || AI_RULES[q.id];
  if (!r) return null;
  if (r.kind === 'limit') {
    const hits = weekTx().filter(t => r.cats.includes(t.cat));
    const used = r.unit === 'count' ? hits.length : hits.reduce((a, t) => a + t.amount, 0);
    const label = r.cats.map(c => CAT_LABEL[c]).join('·');
    const fmt = (v: number) => (r.unit === 'count' ? `${v}회` : won(v));
    const ok = used <= r.max;
    const worst = hits.slice().sort((a, b) => b.amount - a.amount)[0];
    return { ok, note: `${label} ${fmt(used)} / 목표 ${fmt(r.max)} 이하${!ok && worst ? ` · ${worst.d} ${worst.merchant} ${won(worst.amount)}` : ''}` };
  }
  if (r.kind === 'all') {
    const parts = r.need.map(n => ({ n, hit: weekTx().find(t => t.cat === n.cat) }));
    return { ok: parts.every(x => x.hit), note: parts.map(x => (x.hit ? `${x.hit.merchant} 확인` : `${CAT_LABEL[x.n.cat]} 내역 없음`)).join(' · ') };
  }
  return null;
}

export function aiStatusChip(q: Quest) {
  const map: Record<QuestStatus, [string, string]> = {
    pending:   ['bg-slate-100 text-slate-600', state.accountLinked ? '⏳ 소비내역 추적 중' : '🔒 계좌 연결 후 추적'],
    analyzing: ['bg-blue-100 text-blue-700 animate-pulse', '🔎 소비내역 추적 중…'],
    success:   ['bg-emerald-500 text-white', '✅ 달성 완료'],
    failed:    ['bg-rose-500 text-white', '❌ 미달성'],
    unknown:   ['bg-amber-100 text-amber-800', '⚠️ 소비내역으로 확인할 수 없는 목표']
  };
  const [cls, label] = map[q.status] || map.pending;
  return `<div class="flex items-center justify-between gap-2 pt-1">
      <span class="px-2.5 py-1 rounded-xl font-black text-[10px] shrink-0 whitespace-nowrap ${cls}">${label}</span>
      ${q.aiNote ? `<span class="text-[10px] text-slate-500 text-right min-w-0">🧾 ${esc(q.aiNote)}</span>` : ''}
    </div>`;
}

export function addAiLog(text: string) {
  state.aiLog = [{ t: new Date().toTimeString().slice(0, 5), text }, ...(state.aiLog || [])].slice(0, 20);
}

// ---- 실제 시간 주간 마감: 매주 월요일 0시(기기 시간)에 지난주 약속을 자동 판정하고 새 주를 시작해요.
export function weekKeyOf(d: Date) { // 그 주 월요일 날짜 (YYYY-MM-DD, local)
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return m.toLocaleDateString('sv');
}
export function weekDeadline() { // 이번 주 일요일 자정까지 남은 날
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - ((now.getDay() + 6) % 7)));
  return { end, days: Math.ceil((end.getTime() - now.getTime()) / 86400000) };
}
export const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
export function weekTx() { return state.weekTx || []; }
export function addWeekTx(tx: Omit<WeekTx, 'd'> & { d?: string }) {
  state.weekTx = [...weekTx(), { d: WEEKDAY[new Date().getDay()], ...tx }]; // tx.d (예시 요일)가 있으면 그것을 써요
}
export function checkWeekRollover() {
  const nowKey = weekKeyOf(new Date());
  if (!state.weekKey) { state.weekKey = nowKey; saveState(); return; }
  if (state.weekKey === nowKey || aiRunning) return;
  const lastKey = state.weekKey;
  const startNewWeek = () => {
    state.quests.forEach(q => { q.status = 'pending'; q.aiNote = ''; });
    state.weekTx = [];
    state.weekKey = nowKey;
    addAiLog(`새 주 시작 (${nowKey}). 이번 주 약속은 일요일 자정까지예요.`);
    saveState(); syncAllUI();
    if (isOpen('modal-quest')) renderQuestModal();
  };
  if (state.accountLinked) {
    pushLockNotif('📅 지난주 약속 마감', `${lastKey} 주의 소비내역 ${weekTx().length}건으로 약속을 판정할게요.`, () => { renderQuestModal(); openModal('modal-quest'); });
    runAiAnalysis(startNewWeek);
  } else {
    startNewWeek(); // 소비내역이 없으면 판정하지 않고 넘어가요
  }
}

export function runAiAnalysis(onDone?: () => void) {
  if (aiRunning || !state.accountLinked) { onDone?.(); return; }
  const queue = state.quests.filter(q => q.status === 'pending');
  if (!queue.length) { onDone?.(); return; }
  aiRunning = true;
  queue.forEach(q => { q.status = 'analyzing'; });
  addAiLog(`지난주 소비내역 ${weekTx().length}건으로 약속을 판정하고 있어요.`);
  showToast(`주간 마감! 소비내역 ${weekTx().length}건으로 판정 중…`, '🔎');
  renderAiPanels();
  if (isOpen('modal-quest')) renderQuestModal();

  let i = 0;
  const step = () => {
    const q = queue[i++];
    if (!q) {
      aiRunning = false;
      addAiLog('주간 판정 완료! 약속을 지킨 만큼 레벨과 건물이 움직였어요.');
      saveState(); renderAiPanels();
      onDone?.();
      return;
    }
    const res = judgeGoal(q);
    if (!res) {
      q.status = 'unknown';
      q.aiNote = '항목과 금액을 찾지 못했어요';
      addAiLog(`[${q.title}] 소비내역으로 확인할 수 없어요: 항목과 금액을 찾지 못했어요.`);
    } else {
      q.status = res.ok ? 'success' : 'failed';
      q.aiNote = res.note;
      addAiLog(`[${q.title}] ${res.ok ? '달성 완료' : '미달성'} · ${res.note}`);
      triggerGoalOutcome(res.ok
        ? { isSuccess: true, expDelta: q.expReward || 50, statChanges: q.statChangesSuccess || {}, reasonMsg: `소비 내역 확인: [${q.title}] 달성! 또래 기준으로 정한 약속을 지켰어요 ${SRC.koweps}` }
        : { isSuccess: false, expDelta: -(q.expReward || 50), statChanges: q.statChangesFail || {}, reasonMsg: `소비 내역 확인: [${q.title}] 미달성 (또래 기준 약속) ${SRC.koweps}` });
    }
    saveState();
    renderAiPanels();
    if (isOpen('modal-quest')) renderQuestModal();
    setTimeout(step, 1800);
  };
  setTimeout(step, 1500);
}

export function isOpen(id: string) {
  const el = $(id);
  return el && !el.classList.contains('hidden');
}

export function renderAiPanels() {
  const panel = $('ai-analysis-panel');
  if (panel) {
    const done = state.quests.filter(q => q.status === 'success').length;
    const fail = state.quests.filter(q => q.status === 'failed').length;
    if (!state.accountLinked) {
      panel.className = 'rounded-2xl p-2.5 border bg-slate-50 border-slate-200 space-y-1.5';
      panel.innerHTML = `<div class="font-black text-slate-800 text-[11px]">🔒 계좌 연결 전</div>
        <p class="text-[10px] text-slate-500">계좌를 연결하면 이번 주 소비내역을 추적해서, 일요일 자정(D-${weekDeadline().days})이 지나면 자동으로 판정해요. 직접 바꿀 수 없어요.</p>
        <button type="button" id="btn-ai-go-link" class="w-full py-1.5 rounded-xl bg-blue-600 text-white font-black text-[10px]">🏦 계좌 연동하러 가기</button>`;
      $('btn-ai-go-link').addEventListener('click', () => {
        closeModal('modal-quest');
        $('btn-quick-create-open').click();
      });
    } else {
      panel.className = 'rounded-2xl p-2.5 border bg-blue-50 border-blue-200 space-y-1.5';
      panel.innerHTML = `<div class="flex items-center justify-between">
          <span class="font-black text-blue-900 text-[11px]">🔎 ${aiRunning ? '소비내역 추적 중…' : '이번 주 목표 현황'}</span>
          <span class="text-[10px] font-bold text-blue-800">달성 완료 ${done} · 미달성 ${fail}</span>
        </div>
        <p class="text-[10px] text-slate-600">⏰ 이번 주 마감: 일요일 자정 (D-${weekDeadline().days}) · 월요일 0시에 자동으로 판정해요. 결과는 직접 바꿀 수 없어요.</p>
        <details class="text-[10px]"><summary class="cursor-pointer font-bold text-blue-800">이번 주 소비내역 ${weekTx().length}건 보기</summary>
          <div class="mt-1 space-y-0.5">${weekTx().map(t => `<div class="flex justify-between gap-2"><span>${t.d} · ${esc(t.merchant)} <span class="text-slate-400">${CAT_LABEL[t.cat] || ''}</span></span><b>${t.amount ? won(t.amount) : '-'}</b></div>`).join('') || '<div class="text-slate-400">아직 없어요</div>'}</div>
        </details>`;
    }
  }
  const log = $('stat-ai-log');
  if (log) {
    const items = (state.aiLog || []).slice(0, 4);
    log.innerHTML = items.length
      ? items.map(l => `<div class="text-[10px] leading-snug bg-slate-50 border border-slate-200 rounded-lg px-2 py-1"><span class="text-slate-400">${esc(l.t)}</span> ${esc(l.text)}</div>`).join('')
      : `<div class="text-[10px] text-slate-400">${state.accountLinked ? '기록이 아직 없어요.' : '계좌를 연결하면 목표 기록이 여기에 쌓여요.'}</div>`;
  }
  renderMonthCard();
}

export function renderMonthCard() {
  const card = $('stat-month-card');
  if (!card) return;
  const m = monthStats(), t = currentTier();
  const pct = Math.round(m.rate * 100);
  const next = [...TIERS].reverse().find(x => !tierUnlocked(x.key));
  card.className = `rounded-2xl border-2 p-3 space-y-1.5 ${t ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200'}`;
  card.innerHTML = !state.accountLinked
    ? '<div class="font-black text-slate-800 text-[11px]">🏅 이번 달 약속</div><p class="text-[10px] text-slate-500">계좌를 연결하면 이번 달 목표 달성률과 보상이 나와요.</p>'
    : `<div class="flex items-center justify-between">
        <span class="font-black text-slate-800 text-[11px]">🏅 이번 달 약속</span>
        <span class="text-[10px] font-black ${t ? 'text-amber-700' : 'text-slate-500'}">${t ? t.name : '보상 없음'}</span>
      </div>
      <div class="text-[10px] text-slate-600">목표 ${m.s} / ${m.s + m.f}개 달성 (${pct}%)${isAngry() && t ? ' · 💢 화가 나서 빛이 흐려졌어요' : ''}</div>
      <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-300 to-yellow-400" style="width:${pct}%"></div></div>
      <div class="text-[9px] text-slate-500">${next ? `달성률 ${Math.round(next.min * 100)}% 이상이면 ${next.name}` : '모든 보상을 열었어요! 이대로 지켜 주세요 🌈'}</div>`;
}

// Centered "계좌 연동이 완료되었습니다" notice
export function showLinkDone(label: string) {
  const box = document.createElement('div');
  box.className = 'absolute inset-0 z-50 flex items-center justify-center pointer-events-none';
  box.innerHTML = `<div class="animate-pop bg-white rounded-3xl border-2 border-blue-400 shadow-2xl px-6 py-5 text-center max-w-[80%]">
      <div class="text-3xl mb-1">✅</div>
      <div class="text-sm font-black text-slate-900">계좌 연동이 완료되었습니다!</div>
      <div class="text-[11px] text-slate-500 mt-1">${esc(label)} 데이터로 스탯을 정했어요.<br>이번 주 소비내역 추적을 시작할게요.</div>
    </div>`;
  $('mobile-app-shell').appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

// =========================================================================
