import { $, $input } from '../core/dom';
import type { Finance, Quest, SavingPromise, StatChanges, StatKey, Stats } from '../types';
import type { WelfareRow } from '../data/welfare';

/** Spending traits the weekly promise covers (주 = housing is a situation, not a promise). */
type PromiseKey = 'food' | 'cloth' | 'enter';
type PrecheckKey = 'food' | 'cloth';
import { saveState, state } from '../core/state';
import { WELFARE_DB } from '../data/welfare';
import { addWeekTx, esc, weekTx, won } from '../domain/aiJudge';
import { KOWEPS, LIT, NAG_LINE, OPS, PANEL, STAT_ITEMS, STAT_KEYS, STAT_LABEL, band, finView, incomeRatio, levelFromFin, man, num, pct, shopLevelsFromFin, traitScores } from '../domain/finance';
import { NOUN, SRC, STAT_META, analyzeCharacterProfile, gapText, hottestGap } from '../domain/profile';
import { applyStatChanges } from '../domain/progression';
import { broadcastPlayerToFirebase } from '../net/multiplayer';
import { playerActor } from '../plaza/world';
import { recordAchievement } from '../ui/board';
import { pushLockNotif } from '../ui/lockscreen';
import { sfx, showToast } from '../ui/sound';
import { renderQuestModal, syncAllUI } from '../ui/sync';
import { closeModal, openDataBasis, openModal } from '../ui/wiring';

// 8-B. 제안서 서비스 흐름: ① 시작(입력) → ② 약속 → ③ 일상(결제 전 확인) → ④ 성장(레벨·복지 안내)
// =========================================================================

// ---- ④ 복지서비스 매칭 (나이·지역·상황). 소득 자격은 데이터에 없어서 판단하지 않고 "복지로에서 확인"으로 안내
export const WELFARE_REGIONS = [...new Set(WELFARE_DB.map(r => r[1]).filter(r => r !== '전국'))].sort((a, b) => a.localeCompare(b, 'ko'));
export const TAG_INFO: Record<string, { title: string; why: string }> = {
  x: { title: '🚨 생활비가 모자랄 때', why: '이번 달 쓰는 돈이 버는 돈보다 많아요' },
  s: { title: '🐢 목돈 모으기 (자산형성)', why: '청년이 받을 수 있는 자산형성 지원' },
  h: { title: '🏠 주거·생활비 부담 줄이기', why: '주(살림) 비중이 청년 평균보다 커요' },
  c: { title: '👔 꾸밈·면접 비용 아끼기', why: '의(꾸밈) 비중이 청년 평균보다 커요' },
  e: { title: '🎡 문화·자기계발 지원', why: '엔터(놀거리·교육) 비중이 청년 평균보다 커요' }
};
export function welfareTags() {
  const fin = state.finance, s = state.stats, tags: string[] = [];
  if (fin && finView(fin).deficit) tags.push('x');
  if (!fin || (fin.age >= 19 && fin.age <= 34 && !fin.ytJoined)) tags.push('s');
  ([['house', 'h'], ['cloth', 'c'], ['enter', 'e']] as [StatKey, string][]).sort((a, b) => s[b[0]] - s[a[0]])
    .forEach(([k, t]) => { if (s[k] >= NAG_LINE) tags.push(t); });
  if (!tags.includes('h')) tags.push('h');
  return [...new Set(tags)];
}
export function welfareMatches(limit = 8) {
  const region = state.finance?.region || '';
  const tags = welfareTags();
  const rows = WELFARE_DB.filter(r => (r[1] === '전국' || r[1] === region) && tags.some(t => r[5].includes(t)));
  const rank = (r: WelfareRow) => tags.findIndex(t => r[5].includes(t)) * 2 + (r[1] === '전국' ? 1 : 0); // 상황 우선, 같은 상황이면 우리 지역 먼저
  return { region, tags, rows: rows.sort((a, b) => rank(a) - rank(b)).slice(0, limit) };
}
export function welfareCard(r: WelfareRow) {
  return `<div class="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1">
      <div class="flex items-center justify-between gap-2">
        <b class="text-[11px] text-slate-900 min-w-0">${esc(r[0])}</b>
        <span class="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">${esc(r[1] === '전국' ? '전국' : `${r[1]} ${r[2]}`.trim())}</span>
      </div>
      <p class="text-[10px] text-slate-600 leading-snug">${esc(r[3])}</p>
      ${r[4] ? `<a href="${esc(r[4])}" target="_blank" rel="noopener" class="inline-block text-[10px] font-black text-emerald-700 underline">복지로에서 자세히 보기 →</a>` : ''}
    </div>`;
}
export function openWelfare() {
  const m = welfareMatches(10);
  const groups = m.tags.map(t => ({ t, rows: m.rows.filter(r => r[5].includes(t)) })).filter(g => g.rows.length);
  const used = new Set<string>();
  $('welfare-body').innerHTML = `
    <div class="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-2.5 space-y-2">
      <div class="font-black text-emerald-900 text-[11px]">🎁 받을 수 있을지도 모르는 복지 · ${esc(m.region || '지역 미입력')} 기준</div>
      ${state.finance ? '' : '<p class="text-[10px] text-slate-600">재정 상황을 입력하면 지역과 상황에 맞게 골라 드려요.</p>'}
      ${groups.map(g => `<div class="space-y-1.5">
          <div class="text-[10px] font-bold text-emerald-800">${TAG_INFO[g.t].title} <span class="text-slate-500">(${TAG_INFO[g.t].why})</span></div>
          ${g.rows.filter(r => !used.has(r[0]) && used.add(r[0])).map(welfareCard).join('')}
        </div>`).join('')}
      ${state.stats.food >= NAG_LINE ? '<p class="text-[10px] text-slate-600">식(외식) 비중이 높지만 외식비를 직접 돕는 청년 복지는 데이터에서 찾지 못했어요. 대신 이번 주 약속으로 줄여 봐요.</p>' : ''}
    </div>
    <p class="text-[9px] text-slate-400 leading-snug px-1">출처: 한국사회보장정보원 복지서비스정보(중앙부처)·지자체 복지서비스 API(청년). 나이·지역·상황으로만 골랐어요. 소득 등 자격 조건과 신청 기간은 복지로에서 꼭 확인하세요.</p>`;
  openModal('modal-welfare');
}
$('btn-open-welfare').addEventListener('click', openWelfare);
$('btn-close-welfare').addEventListener('click', () => closeModal('modal-welfare'));
export let welfareNudgeIdx = 0;
export function nudgeWelfare() { // ④ 성장 단계에서만 한 번씩 안내 (복지는 보조 요소)
  const rows = welfareMatches(10).rows;
  if (!rows.length) return;
  const r = rows[welfareNudgeIdx++ % rows.length];
  pushLockNotif(`청년 혜택 '${r[0]}' 받을 수 있는 거 알아? 🎁`, `${r[1] === '전국' ? '' : r[1] + ' · '}${r[3]} · 청년 복지 ${WELFARE_DB.length}개 중 내 지역·상황에 맞는 ${rows.length}개 가운데 하나예요 ${SRC.welfare}`, openWelfare);
}

// ---- ① 시작: 재정 상황 입력
export function renderFinanceFields(fin: Finance | null | undefined) {
  $('fin-spend-fields').innerHTML = STAT_KEYS.map(k => `
    <label class="block space-y-0.5">
      <span class="flex justify-between text-[10px] font-bold text-slate-600"><span>${STAT_META[k].emoji} ${STAT_LABEL[k]}</span><span class="text-slate-400">청년 가구 평균 ${KOWEPS.amount[k]}만</span></span>
      <span class="block text-[9px] text-slate-400">${STAT_ITEMS[k]}</span>
      <input id="fin-spend-${k}" type="number" inputmode="numeric" min="0" class="w-full px-2 py-1.5 rounded-xl border border-slate-300 font-bold" placeholder="${KOWEPS.amount[k]}" value="${fin && fin.spend[k] !== undefined ? fin.spend[k] : ''}" />
    </label>`).join('');
}
export function openFinance() {
  const f = state.finance;
  const set = (id: string, v: number | undefined) => { $input(id).value = v === undefined ? '' : String(v); };
  const sel = $<HTMLSelectElement>('fin-region');
  if (!sel.options.length) sel.innerHTML = '<option value="">시·도 선택</option>' + WELFARE_REGIONS.map(r => `<option>${esc(r)}</option>`).join('');
  set('fin-age', f?.age); set('fin-income', f?.income); set('fin-save-balance', f?.saveBalance);
  set('fin-yt-pay', f?.ytPay); set('fin-yt-day', f?.ytDay);
  sel.value = f?.region || '';
  $input('fin-yt-joined').checked = !!f?.ytJoined;
  renderFinanceFields(f);
  $('fin-error').classList.add('hidden');
  ['modal-stats', 'modal-welfare', 'modal-promise'].forEach(closeModal);
  openModal('modal-finance');
}
export function readFinanceForm(): { errs: string[]; fin: Finance } {
  const raw = (id: string) => $input(id).value.trim();
  const errs: string[] = [];
  const age = Number(raw('fin-age'));
  if (!raw('fin-age') || !(age >= 15 && age <= 99)) errs.push('만 나이를 15~99 사이로 넣어 주세요.');
  if (!$input('fin-region').value) errs.push('사는 시·도를 골라 주세요.');
  if (raw('fin-income') === '' || !(Number(raw('fin-income')) >= 0)) errs.push('한 달 소득을 넣어 주세요 (없으면 0).');
  if (STAT_KEYS.every(k => raw(`fin-spend-${k}`) === '')) errs.push('지출을 넣거나 "청년 평균으로 채우기"를 눌러 주세요.');
  const joined = $input('fin-yt-joined').checked;
  if (joined && !(Number(raw('fin-yt-pay')) > 0)) errs.push('청년내일저축계좌 월 납입액을 넣어 주세요.');
  const spend = {} as Stats;
  STAT_KEYS.forEach(k => { spend[k] = num(raw(`fin-spend-${k}`)); });
  return {
    errs,
    fin: {
      age, region: $input('fin-region').value, income: num(raw('fin-income')), spend,
      saveBalance: num(raw('fin-save-balance')), ytJoined: joined,
      ytPay: num(raw('fin-yt-pay')), ytDay: Math.min(31, Math.max(1, Number(raw('fin-yt-day')) || 25))
    }
  };
}
export function applyFinance(fin: Finance) {
  state.finance = fin;
  const { stats, krw } = traitScores(fin.spend);
  state.stats = stats;
  state.krw = krw;
  state.level = levelFromFin(fin);
  state.shopLv = shopLevelsFromFin(fin);
  state.exp = 0;
  state.capital = `${num(fin.saveBalance).toLocaleString('ko-KR')}만원`;
  if (!state.accountLinked) state.accountLabel = '직접 입력 · 청년 가구와 비교';
  saveState();
  syncAllUI();
  broadcastPlayerToFirebase();
}
// 자산형성 지원사업 이탈 신호: 여윳돈이 납입액보다 적으면 납입일 전에 미리 알림 (운영통계: 납입 현금 부족·급전이 해지 사유)
export function checkYtRisk(fin: Finance) {
  if (!fin.ytJoined) return false;
  const free = finView(fin).free;
  const today = new Date().getDate();
  const dday = (fin.ytDay - today + 31) % 31;
  if (free < fin.ytPay) {
    pushLockNotif(`🛡️ 납입일 전 잔액 보호 (D-${dday})`,
      `이번 달 여윳돈 ${man(Math.max(0, free))}이 청년내일저축계좌 납입액 ${man(fin.ytPay)}보다 적어요. 해지 사유 중 '납입 현금 부족' ${OPS.reasons.cashShort}%·'급전 필요' ${OPS.reasons.urgent}%예요(참여 청년 패널에서도 급전 해지 ${PANEL.urgentQuit}%). 의·식·엔터에서 ${man(fin.ytPay - Math.max(0, free))} 줄여서 지켜 보자! ${SRC.ops}·${SRC.panel}`,
      openPromise);
    return true;
  }
  if (dday <= 3) pushLockNotif(`📅 청년내일저축계좌 납입일 D-${dday}`, `납입액 ${man(fin.ytPay)} 남겨 뒀지? 참여 청년 ${PANEL.thoughtQuit}%가 중간에 포기를 고민했대. 끝까지 유지하면 정부 지원금을 온전히 받아요. ${SRC.panel}`, openPromise);
  return false;
}
$('finance-form').addEventListener('submit', e => {
  e.preventDefault();
  const { errs, fin } = readFinanceForm();
  const errEl = $('fin-error');
  if (errs.length) { errEl.textContent = errs.join(' '); errEl.classList.remove('hidden'); return; }
  applyFinance(fin);
  closeModal('modal-finance');
  const prof = analyzeCharacterProfile(state.stats);
  showToast(`캐릭터 완성! ${prof.classTitle} · Lv.${state.level} (흑자율·예적금을 또래와 비교) ${SRC.koweps}`, '✨');
  const hk0 = hottestGap();
  playerActor.bubble = hk0 ? `나는 ${prof.classTitle}! ${NOUN[hk0]} 지출이 또래보다 ${gapText(hk0)} 많아… 약속 정해 보자` : `나는 ${prof.classTitle}! 이제 이번 달 약속을 정해 보자`;
  playerActor.bubbleTimer = 300;
  recordAchievement('✍️ 재정 입력 완료, 캐릭터 생성!');
  sfx.playLevelUp();
  setTimeout(() => pushLockNotif('📊 내 캐릭터는 이렇게 정해졌어요', '또래 청년 가구 데이터와 비교한 근거를 확인해 보세요', openDataBasis), 1800);
  const risk = checkYtRisk(fin);
  if (finView(fin).deficit) setTimeout(() => pushLockNotif('🚨 이번 달은 적자예요', `쓰는 돈이 버는 돈보다 ${man(-finView(fin).free)} 많아요. 받을 수 있는 생활비 지원부터 확인해 보자.`, openWelfare), risk ? 3000 : 0);
  setTimeout(openPromise, 600);
});
$('btn-fin-fill-avg').addEventListener('click', () => {
  STAT_KEYS.forEach(k => { $input(`fin-spend-${k}`).value = String(KOWEPS.amount[k]); });
  sfx.playTone(640, 0.1, 0.05);
});
['btn-open-finance', 'btn-open-finance-from-stat'].forEach(id => $(id).addEventListener('click', openFinance));
$('btn-close-finance').addEventListener('click', () => closeModal('modal-finance'));

// ---- ② 약속: 또래 청년 가구 비중 기준으로 현실적인 주간 예산과 저축 목표 제안
export const PENALTY_WON = 5000; // 약속을 못 지켰을 때 내 저축으로 옮기는 계약금 (예시 설정값)
export function suggestPromise(fin: Finance): SavingPromise {
  const v = finView(fin);
  const weekly: Partial<Stats> = {};
  // 식은 외식 비중(14.0%), 의·엔터는 각 비중을 청년 평균까지 맞춘 금액. 내 지출보다 크게 잡지는 않음
  const peerShare: Record<PromiseKey, number> = { food: KOWEPS.eatoutShare, cloth: KOWEPS.share.cloth, enter: KOWEPS.share.enter };
  (['food', 'cloth', 'enter'] as PromiseKey[]).forEach(k => {
    const target = Math.min(num(fin.spend[k]), peerShare[k] * v.spendTotal);
    weekly[k] = Math.max(1, Math.round(target / 4.3));
  });
  const saveGoal = Math.max(0, Math.round(num(fin.income) * KOWEPS.surplusQ[1])); // 청년 가구 흑자율 중앙값(19.8%)만큼 남기기
  return { weekly, saveGoal };
}
export function openPromise() {
  const body = $('promise-body');
  if (!state.finance) { openFinance(); return; }
  const p = state.promise || suggestPromise(state.finance);
  const fin = state.finance;
  const v = finView(fin);
  const line = (k: PromiseKey, label: string) => `
    <label class="flex items-center justify-between gap-2 py-1">
      <span class="text-[11px] text-slate-700">${STAT_META[k].emoji} ${label}<span class="block text-[10px] text-slate-400">${k === 'food' ? `청년 가구 외식 비중 ${pct(KOWEPS.eatoutShare)} 기준` : `내 비중 ${pct(num(fin.spend[k]) / (v.spendTotal || 1))} · 청년 평균 ${pct(KOWEPS.share[k])}`}</span></span>
      <span class="flex items-center gap-1"><input id="promise-${k}" type="number" min="1" inputmode="numeric" value="${p.weekly[k]}" class="w-16 px-2 py-1 rounded-lg border border-slate-300 text-right font-bold" /><span class="text-[10px] text-slate-500">만원/주</span></span>
    </label>`;
  body.innerHTML = `
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1">
      <div class="font-black text-[12px]">같은 또래 청년 가구 기준으로 골랐어</div>
      <p class="text-[10px] text-slate-600">청년 가구는 소비의 ${pct(KOWEPS.eatoutShare)}를 외식에 써요(35~64세 10.6%). 내 지출을 청년 평균 비중까지 맞추는 주간 예산이에요.</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl p-3">
      ${line('food', '식 (외식·배달·카페)')}
      ${line('cloth', '의 (쇼핑·미용)')}
      ${line('enter', '엔터 (구독·놀거리)')}
      <label class="flex items-center justify-between gap-2 py-1 border-t border-slate-100 mt-1 pt-2">
        <span class="text-[11px] text-slate-700">🏦 이번 달 남길 돈<span class="block text-[10px] text-slate-400">청년 가구 흑자율 중앙값 ${pct(KOWEPS.surplusQ[1])} 기준</span></span>
        <span class="flex items-center gap-1"><input id="promise-save" type="number" min="0" inputmode="numeric" value="${p.saveGoal}" class="w-16 px-2 py-1 rounded-lg border border-slate-300 text-right font-bold" /><span class="text-[10px] text-slate-500">만원/월</span></span>
      </label>
    </div>
    <p class="text-[10px] text-slate-500 px-1">약속을 지키면 레벨이 오르고, 못 지키면 레벨이 내려가요. 못 지킨 주에는 계약금 ${PENALTY_WON.toLocaleString()}원이 <b>내 저축으로</b> 옮겨져요(벌칙이 다시 목돈이 돼요).</p>
    <button type="button" id="btn-promise-save" class="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow">이번 주 약속하기 🤝</button>`;
  ['modal-stats', 'modal-welfare'].forEach(closeModal);
  openModal('modal-promise');
}
export function promiseQuests(p: SavingPromise): Quest[] {
  const q = (id: string, k: PromiseKey, title: string, cats: string[]): Quest => ({
    id, type: '이번 주 약속', title, rule: { kind: 'limit', cats, unit: 'amount', max: Number(p.weekly[k]) * 10000 },
    desc: `청년 가구 평균 비중(${pct(KOWEPS.share[k])})에 맞춘 예산이에요.`,
    rewardText: `달성 시: 레벨업 · ${STAT_LABEL[k]} 과열-3`,
    failText: `실패 시: 레벨 하락 · 계약금 ${PENALTY_WON.toLocaleString()}원은 내 저축으로`,
    expReward: 50, statChangesSuccess: { [k]: -3 }, statChangesFail: { [k]: 4 }, status: 'pending'
  });
  return [
    q('p-food', 'food', `🍗 이번 주 외식·배달·카페 ${p.weekly.food}만원 이하`, ['delivery', 'dining', 'cafe']),
    q('p-cloth', 'cloth', `🛍️ 이번 주 쇼핑·미용 ${p.weekly.cloth}만원 이하`, ['cloth']),
    q('p-enter', 'enter', `🎡 이번 주 구독·놀거리 ${p.weekly.enter}만원 이하`, ['sub']),
    { id: 'p-save', type: '이번 달 약속', title: `🏦 이번 달 ${p.saveGoal}만원 남기기`, desc: '월말에 직접 확인해요. 소비내역만으로는 판정하지 않아요.',
      rewardText: '달성 시: 레벨업', failText: `실패 시: 레벨 하락 · 계약금 ${PENALTY_WON.toLocaleString()}원은 내 저축으로`, expReward: 50, statChangesSuccess: {}, statChangesFail: {}, status: 'pending' }
  ];
}
$('promise-body').addEventListener('click', e => {
  if ((e.target as HTMLElement).id !== 'btn-promise-save') return;
  const val = (id: string) => Math.max(1, Math.round(Number($input(id).value) || 1));
  state.promise = { weekly: { food: val('promise-food'), cloth: val('promise-cloth'), enter: val('promise-enter') }, saveGoal: num($input('promise-save').value) };
  const promise = state.promise;
  state.quests = promiseQuests(promise);
  saveState();
  syncAllUI();
  closeModal('modal-promise');
  showToast('약속 완료! 결제 전에 내가 한 번 더 물어볼게', '🤝');
  pushLockNotif('이번 주 약속을 정했어요 🤝', `외식·배달·카페 ${promise.weekly.food}만원, 쇼핑 ${promise.weekly.cloth}만원, 놀거리 ${promise.weekly.enter}만원. 또래 청년 가구 외식 비중 ${pct(KOWEPS.eatoutShare)}·지출 비중으로 정했어요. 넘을 것 같으면 결제 전에 알려 줄게! ${SRC.koweps}`, () => { renderQuestModal(); openModal('modal-quest'); });
});
$('btn-close-promise').addEventListener('click', () => closeModal('modal-promise'));

// ---- ③ 일상: 결제 전 확인 (행동). 예시 결제로 시연, 실제 결제 보류는 제휴·제도화 단계
export const PRECHECK: Record<PrecheckKey, { merchant: string; amount: number; cats: string[]; label: string }> = {
  food:  { merchant: '배달의민족 (예시)', amount: 18900, cats: ['delivery', 'dining', 'cafe'], label: '외식·배달·카페' },
  cloth: { merchant: '무신사 (예시)', amount: 39000, cats: ['cloth'], label: '쇼핑·미용' }
};
export let precheckKey: PrecheckKey | null = null;
export function weekSpent(k: PrecheckKey) {
  const p = PRECHECK[k];
  return weekTx().filter(t => p.cats.includes(t.cat)).reduce((a, t) => a + t.amount, 0);
}
export function openPrecheck(k: PrecheckKey) {
  precheckKey = k;
  const p = PRECHECK[k];
  const fallback = k === 'food' ? KOWEPS.eatoutShare * KOWEPS.spendM : KOWEPS.amount[k]; // 약속 전: 청년 가구 평균의 1주치
  const budget = state.promise ? Number(state.promise.weekly[k]) * 10000 : Math.round(fallback / 4.3) * 10000;
  const spent = weekSpent(k), after = spent + p.amount, over = after - budget;
  $('precheck-body').innerHTML = `
    <div class="text-center space-y-1">
      <div class="text-[11px] text-slate-500">결제하려는 중</div>
      <div class="text-[15px] font-black">${esc(p.merchant)}</div>
      <div class="text-[22px] font-black">${won(p.amount)}</div>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-1.5">
      <div class="flex justify-between text-[11px]"><span>이번 주 ${p.label} 약속</span><b>${won(budget)}</b></div>
      <div class="flex justify-between text-[11px]"><span>이미 쓴 돈</span><b>${won(spent)}</b></div>
      <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${over > 0 ? 'bg-rose-500' : 'bg-emerald-500'}" style="width:${Math.min(100, Math.round(after / Math.max(1, budget) * 100))}%"></div></div>
      <div class="text-[12px] font-black ${over > 0 ? 'text-rose-600' : 'text-emerald-700'}">${over > 0 ? `결제하면 약속을 ${won(over)} 넘어요` : `결제해도 ${won(-over)} 남아요`}</div>
    </div>
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 text-[11px] font-bold text-slate-800">${state.name}: "${(() => { const peerWeek = Math.round(fallback / 4.3 * 10000); const x = after / Math.max(1, peerWeek); return `이것까지 사면 이번 주 ${p.label} ${won(after)}, 또래 청년 가구 일주일 평균(${won(peerWeek)})의 ${Math.round(x * 10) / 10}배야. ${over > 0 ? '참으면 이 돈은 저축으로 옮길게!' : '약속 안이지만 한 번 더 생각해 봐!'}`; })()}" <span class="text-[10px] text-slate-400 font-semibold">${SRC.koweps}</span></div>
    ${state.finance?.ytJoined && over > 0 ? `<div class="bg-rose-50 border border-rose-200 rounded-2xl p-2.5 text-[11px] text-slate-800">🛡️ 청년내일저축계좌를 지키는 중이지? 충동 지출로 고민하는 참여 청년은 중도해지율이 <b>${PANEL.impulseQuitX}배</b>였어(${PANEL.impulseQuit}% 대 ${PANEL.otherQuit}%).<span class="block text-[9px] text-slate-400 mt-0.5">${PANEL.source}</span></div>` : ''}
    <div class="grid grid-cols-2 gap-2">
      <button type="button" data-precheck="pay" class="py-2.5 rounded-2xl bg-slate-200 text-slate-800 font-black text-xs">그래도 결제</button>
      <button type="button" data-precheck="resist" class="py-2.5 rounded-2xl bg-emerald-600 text-white font-black text-xs">참고 저축하기 ✋</button>
    </div>
    <p class="text-[9px] text-slate-400 leading-snug">예시 결제예요. 지금은 결제 알림을 읽고 알려 주고, 결제 직전 보류는 금융기관 제휴·제도화 이후 단계예요.</p>`;
  openModal('modal-precheck');
}
$('precheck-body').addEventListener('click', e => {
  const act = (e.target as HTMLElement).closest<HTMLElement>('[data-precheck]')?.dataset.precheck;
  if (!act || !precheckKey) return;
  const p = PRECHECK[precheckKey];
  state.weekSpent = state.weekSpent || {};
  if (act === 'pay') {
    addWeekTx({ merchant: p.merchant, amount: p.amount, cat: p.cats[0] });
    applyStatChanges({ [precheckKey]: 2 } as StatChanges);
    state.exp -= 10; // 참기(+10)와 대칭
    if (state.exp < 0) {
      if (state.level > 1) { state.level -= 1; state.exp += 100; playerActor.levelEffect = { type: 'DOWN', timer: 80 }; }
      else state.exp = 0;
    }
    showToast(`결제했어요. 경험치 -10 · 이번 주 ${p.label} 약속을 기억해 줘!`, '💳');
    playerActor.bubble = '으… 이번 주는 여기까지만 쓰자 😤';
  } else {
    const saved = state.savedByResist = num(state.savedByResist) + p.amount;
    state.exp += 10;
    if (state.exp >= 100) { state.level += 1; state.exp -= 100; playerActor.levelEffect = { type: 'UP', timer: 80 }; }
    showToast(`참았다! ${won(p.amount)}은 저축으로 옮겨요 (누적 ${won(saved)})`, '✋');
    playerActor.bubble = '최고야!! 참은 돈은 저축으로 쏙 🐷';
    recordAchievement(`✋ 결제 전 참기 성공 (+${won(p.amount)} 저축)`);
    sfx.playLevelUp();
  }
  playerActor.bubbleTimer = 240;
  saveState();
  syncAllUI();
  closeModal('modal-precheck');
});
$('btn-close-precheck').addEventListener('click', () => closeModal('modal-precheck'));

// ---- ④ 성장: 내 재정 상태 (레벨 근거), 재무 점검 빈도 (금융이해력 조사 기반 지표)
export const localDay = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD in local time
export function thisMonthChecks() {
  const ym = localDay().slice(0, 7);
  return (state.checkins || []).filter(d => d.startsWith(ym)).length;
}
export function recordCheckin() {
  const today = localDay();
  state.checkins = state.checkins || [];
  if (!state.checkins.includes(today)) { state.checkins.push(today); state.checkins = state.checkins.slice(-60); saveState(); }
  renderMyFinance(); // the sheet may already be rendered before the check-in is counted
}
export function renderMyFinance() {
  const el = $('stat-finance-summary');
  if (!el) return;
  if (!state.finance) {
    el.innerHTML = '아직 입력하지 않았어요. 소득과 지출을 넣으면 청년 가구와 비교해서 캐릭터와 레벨이 정해져요.';
    return;
  }
  const f = state.finance, v = finView(f);
  const bandName = (b: number) => ['하위 25%', '25~50%', '50~75%', '상위 25%'][b];
  el.innerHTML = `
    <div>흑자율 <b>${v.surplusRate < 0 && f.income === 0 ? '-' : pct(v.surplusRate)}</b> · 청년 가구 중앙값 ${pct(KOWEPS.surplusQ[1])} (${bandName(band(v.surplusRate, KOWEPS.surplusQ))})</div>
    <div>예·적금 <b>${Math.round(v.saveMonths * 10) / 10}개월치</b> · 청년 가구 중앙값 ${KOWEPS.saveMonthsQ[1]}개월 (${bandName(band(v.saveMonths, KOWEPS.saveMonthsQ))})</div>
    <div>건물(소득 대비): ${STAT_KEYS.map(k => `${STAT_LABEL[k]} <b>Lv.${state.shopLv?.[k] || 11}</b> ${pct(incomeRatio(f, k))}<span class="text-slate-400">/중앙 ${pct(KOWEPS.incomeQ[k][1])}</span>`).join(' · ')}</div>
    <div>이번 달 재무 점검 <b>${thisMonthChecks()}회</b> · 20대 재무상황 점검 점수 ${LIT.check20s}점(2022년 ${LIT.check20s2022}점). 주 1회 확인부터!</div>
    ${f.ytJoined ? `<div>청년내일저축계좌 월 ${man(f.ytPay)} 납입 중 · 매달 ${f.ytDay}일 · 여윳돈 ${man(Math.max(0, v.free))} ${v.free >= f.ytPay ? '✅' : '⚠️ 부족'}</div>` : ''}
    ${num(state.savedByResist) ? `<div>결제 전 참기로 모은 돈 <b>${won(num(state.savedByResist))}</b></div>` : ''}`;
}

// =========================================================================
