import type { Bot, RemotePlayer } from '../types';
import { $, $input } from '../core/dom';
import { mySid } from '../core/session';
import { pruneStats, saveState, state } from '../core/state';
import { WELFARE_DB } from '../data/welfare';
import { AI_WEEK_TX, addWeekTx, esc, parseGoalRule, runAiAnalysis, showLinkDone, weekDeadline, weekTx } from '../domain/aiJudge';
import { ACCOUNT_PRESETS, KOWEPS, LIT, OPS, PANEL, STAT_KEYS, STAT_LABEL, band, finView, incomeRatio, man, pct, shopLevelsFromFin } from '../domain/finance';
import { SRC, analyzeCharacterProfile, gapSentence } from '../domain/profile';
import { TIERS, UNLOCKS, checkTier, checkUnlocks, isUnlocked, needText, tierUnlocked } from '../domain/progression';
import { TAG_INFO, openFinance, openPrecheck, openPromise, openWelfare, recordCheckin, thisMonthChecks, welfareMatches } from '../features/flow';
import { broadcastPlayerToFirebase, fbDb, syncPostsToFirebase } from '../net/multiplayer';
import { addNews, botLabel, botReply } from '../plaza/community';
import { playerActor } from '../plaza/world';
import { recordAchievement, renderLeftBoard } from './board';
import { pushLockNotif } from './lockscreen';
import { sfx, showToast } from './sound';
import { renderQuestModal, syncAllUI } from './sync';

// 9. WIRE ALL BUTTONS & ACCOUNT LINKING
// =========================================================================
export function openModal(id: string) {
  if (id === 'modal-stats') recordCheckin(); // 재무 점검 빈도 (금융이해력 조사 기반 성과 지표)
  const el = $(id);
  if (el) {
    el.classList.remove('hidden');
    el.classList.add('flex');
  }
}
export function closeModal(id: string) {
  const el = $(id);
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('flex');
  }
}

// Left Bulletin Board
['btn-open-left-board', 'nav-btn-board'].forEach(id => {
  $(id).addEventListener('click', () => {
    renderLeftBoard();
    openModal('modal-left-board');
  });
});
$('btn-close-left-board').addEventListener('click', () => closeModal('modal-left-board'));

export function switchBoardTab(tab: string) {
  const tRank = $('tab-board-rank');
  const tAch = $('tab-board-achieve');
  const tUsr = $('tab-board-users');
  const pRank = $('panel-board-rank');
  const pAch = $('panel-board-achieve');
  const pUsr = $('panel-board-users');

  [tRank, tAch, tUsr].forEach(b => {
    b.className = 'py-1.5 rounded-xl text-slate-600 hover:bg-white';
  });
  [pRank, pAch, pUsr].forEach(p => p.classList.add('hidden'));

  if (tab === 'rank') {
    tRank.className = 'py-1.5 rounded-xl bg-indigo-600 text-white shadow';
    pRank.classList.remove('hidden');
  } else if (tab === 'achieve') {
    tAch.className = 'py-1.5 rounded-xl bg-indigo-600 text-white shadow';
    pAch.classList.remove('hidden');
  } else {
    tUsr.className = 'py-1.5 rounded-xl bg-indigo-600 text-white shadow';
    pUsr.classList.remove('hidden');
  }
}

$('tab-board-rank').addEventListener('click', () => switchBoardTab('rank'));
$('tab-board-achieve').addEventListener('click', () => switchBoardTab('achieve'));
$('tab-board-users').addEventListener('click', () => switchBoardTab('users'));

$('btn-board-goto-chat').addEventListener('click', () => {
  closeModal('modal-left-board');
  renderPlazaFeed();
  openModal('modal-plaza-chat');
});

// Quick Bottom Live Chat Bar
export function sendPlazaChatMessage(rawText: string) {
  const text = (rawText || '').trim();
  if (!text) return;
  const prof = analyzeCharacterProfile(state.stats);
  state.plazaPosts.unshift({
    id: 'pp-' + Date.now(),
    author: state.name,
    level: state.level,
    charClass: prof.classTitle,
    text,
    time: '방금 전'
  });
  state.plazaPosts = state.plazaPosts.slice(0, 30);
  saveState();
  renderPlazaFeed();
  playerActor.bubble = text;
  playerActor.bubbleTimer = 320;
  broadcastPlayerToFirebase();
  syncPostsToFirebase();
  sfx.playTone(620, 0.1, 0.04);
}

$('btn-quick-plaza-send').addEventListener('click', () => {
  const inp = $input('quick-plaza-chat-input');
  sendPlazaChatMessage(inp.value);
  inp.value = '';
});
$input('quick-plaza-chat-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const inp = $input('quick-plaza-chat-input');
    sendPlazaChatMessage(inp.value);
    inp.value = '';
  }
});

// Stat Window Openers
['nav-btn-stats', 'btn-hud-profile', 'btn-top-stat-bar'].forEach(id => {
  $(id).addEventListener('click', () => {
    syncAllUI();
    openModal('modal-stats');
  });
});
$('btn-close-stats').addEventListener('click', () => closeModal('modal-stats'));

// Quest Modal
['nav-btn-quest', 'btn-floating-quest'].forEach(id => {
  $(id).addEventListener('click', () => {
    renderQuestModal();
    openModal('modal-quest');
  });
});
$('btn-close-quest').addEventListener('click', () => closeModal('modal-quest'));
$('btn-open-promise-from-stat').addEventListener('click', openPromise);
// ---- 📊 데이터 근거: for each dataset, show 기준값 → 내 값 → 앱 결과 in plain words
export function dataCard(no: number | string, title: string, org: string, rows: string[][], uses: string, note = '') {
  return `<div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-2">
      <div><div class="text-[10px] font-bold text-slate-500">데이터 ${no} · ${esc(org)}</div><div class="text-[13px] font-black text-slate-900">${esc(title)}</div></div>
      ${rows.length ? `<table class="w-full text-[11px]"><thead><tr class="text-slate-400 text-[10px]"><th class="text-left font-bold">항목</th><th class="text-right font-bold">기준값</th><th class="text-right font-bold">내 값</th><th class="text-right font-bold">결과</th></tr></thead>
        <tbody>${rows.map(r => `<tr class="border-t border-slate-100"><td class="py-1">${r[0]}</td><td class="text-right">${r[1]}</td><td class="text-right font-bold">${r[2]}</td><td class="text-right">${r[3]}</td></tr>`).join('')}</tbody></table>` : ''}
      <div class="text-[11px] text-slate-700 leading-snug">👉 ${uses}</div>
      ${note ? `<div class="text-[10px] text-slate-400 leading-snug">${note}</div>` : ''}
    </div>`;
}
export function openDataBasis() {
  const f = state.finance;
  const v = f ? finView(f) : null;
  const p1 = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const mine = (fn: () => string) => f ? fn() : '입력 전';
  const sc = ['0점', '1점', '2점', '3점'];
  // ① 복지패널
  const shopRows = STAT_KEYS.map(k => {
    const q = KOWEPS.incomeQ[k];
    return [`${STAT_LABEL[k]} 지출 ÷ 소득`, `중앙 ${p1(q[1])}`, mine(() => p1(incomeRatio(f!, k))), f ? `건물 Lv.${shopLevelsFromFin(f)[k]}` : '-'];
  });
  const b1 = f ? band(v!.surplusRate, KOWEPS.surplusQ) : 0, b2 = f ? band(v!.saveMonths, KOWEPS.saveMonthsQ) : 0;
  const rows1 = [
    ...shopRows,
    ['흑자율', `중앙 ${p1(KOWEPS.surplusQ[1])}`, mine(() => p1(v!.surplusRate)), f ? `+${sc[b1]}` : '-'],
    ['예·적금 ÷ 월 소득', `중앙 ${KOWEPS.saveMonthsQ[1]}개월`, mine(() => `${Math.round(v!.saveMonths * 10) / 10}개월`), f ? `+${sc[b2]}` : '-'],
    ['외식 비중', p1(KOWEPS.eatoutShare), '-', '약속 예산'],
  ];
  const lv = f ? `캐릭터 첫 레벨 = 8 + ${b1} + ${b2} = <b>Lv.${8 + b1 + b2}</b>` : '재정을 입력하면 내 첫 레벨이 계산돼요';
  const card1 = dataCard('①', '한국복지패널 20차(2025) 가구 원자료', '한국보건사회연구원·서울대 사회복지연구소', rows1,
    `${lv}. 건물 처음 레벨은 소득 대비 지출이 청년 가구 중 어디쯤인지로 정해요(하위 25% 이하 Lv.16 ~ 상위 25% 초과 Lv.1). 성격은 지출 비중을 청년 평균(50점)과 비교해요. 약속 예산은 외식 비중 ${p1(KOWEPS.eatoutShare)}, 저축 목표는 흑자율 중앙값 ${p1(KOWEPS.surplusQ[1])}을 써요.`,
    `기준: 가구주 만 19~34세 청년 가구 ${KOWEPS.n}곳, 가구 가중치 적용, 팀 분석. 금액은 가구 기준이라 비율로 비교해요.`);
  // ② 복지서비스
  const wm = welfareMatches(50);
  const tagNames = wm.tags.map(tg => TAG_INFO[tg]?.title).filter(Boolean).join(', ');
  const card2 = dataCard('②', '복지서비스정보 (중앙부처·지자체 복지서비스)', '한국사회보장정보원', [
    ['청년 복지서비스', `${WELFARE_DB.length}개`, f ? esc(f.region || '-') : '입력 전', `${wm.rows.length}개 추천`]
  ], `내 지역과 지금 상황(${esc(tagNames) || '-'})에 맞는 서비스만 골라서 🎁 복지 안내소와 레벨업 알림에 보여 줘요. 소득 자격은 데이터에 없어서 "복지로에서 확인"으로 안내해요.`);
  // ③ 자산형성
  const yt = f && f.ytJoined;
  const card3 = dataCard('③', '자산형성 지원사업 (청년내일저축계좌 등)', '보건복지부·한국자활복지개발원', [
    ['해지 사유: 납입 현금 부족', `${OPS.reasons.cashShort}%`, '-', '납입일 알림'],
    ['해지 사유: 급전 필요', `${OPS.reasons.urgent}%`, '-', '납입일 알림'],
    ['충동 지출 청년 중도해지율', `${PANEL.impulseQuitX}배`, '-', '결제 전 경고'],
    ['참여 중 포기 고민', `${PANEL.thoughtQuit}%`, '-', 'D-3 알림'],
    ['내 납입액 vs 여윳돈', '-', yt ? `${man(f.ytPay)} / ${man(Math.max(0, v!.free))}` : '미가입', yt ? (v!.free >= f.ytPay ? '✅ 안전' : '⚠️ 보호 알림') : '-']
  ], '청년내일저축계좌 가입자에게 납입일 전 잔액을 지켜 주는 알림과, 결제 전 확인 창의 경고 문장에 써요.',
    `운영통계: ${esc(OPS.source)}. 참여자 패널: ${esc(PANEL.source)} (생계급여 수급 청년 대상이라 "참여 청년 기준"으로만 안내).`);
  // ④ 금융이해력
  const card4 = dataCard('④', '2024 전국민 금융이해력 조사', '한국은행·금융감독원', [
    ['20대 재무상황 점검 점수', `${LIT.check20s}점`, `${thisMonthChecks()}회 점검`, '점검 습관 지표'],
    ['(2022년)', `${LIT.check20s2022}점`, '-', '-']
  ], '20대가 "알지만 점검하지 않는다"는 근거예요. 앱을 열어 스탯 창을 확인한 횟수를 이번 달 점검 횟수로 세어서 보여 줘요.');
  $('data-body').innerHTML = `
    <div class="bg-slate-50 rounded-2xl p-3 text-[11px] text-slate-700 leading-snug">
      <b>읽는 법</b>: <b>기준값</b>은 공공데이터에서 나온 또래 청년 수치예요. <b>내 값</b>은 내가 입력한 숫자예요. 두 값을 비교해서 <b>결과</b>(레벨·건물·알림)가 정해져요.
    </div>
    ${card1}${card2}${card3}${card4}
    <p class="text-[10px] text-slate-400 leading-snug px-1">🤖 봇 주민의 레벨·스탯과 계좌 연결 시 보이는 결제 내역은 데이터가 아니라 시연용 예시예요.</p>`;
  openModal('modal-data');
}
$('btn-close-data').addEventListener('click', () => closeModal('modal-data'));
$('modal-data').addEventListener('click', e => { if ((e.target as HTMLElement).id === 'modal-data') closeModal('modal-data'); });
$('btn-open-data-from-stat').addEventListener('click', () => { closeModal('modal-stats'); openDataBasis(); });

// 내 돈 sheet: the plaza shows one button; finance, promise, welfare, account live here.
export function openMoneyHub() {
  $('money-sub-finance').textContent = state.finance
    ? `이번 달 여윳돈 ${man(finView(state.finance).free)} · 다시 입력하기`
    : '소득·지출·예적금을 넣으면 캐릭터와 레벨이 정해져요';
  openModal('modal-money');
}
$('btn-money-hub').addEventListener('click', openMoneyHub);
$('btn-close-money').addEventListener('click', () => closeModal('modal-money'));
$('modal-money').addEventListener('click', e => {
  if ((e.target as HTMLElement).id === 'modal-money') { closeModal('modal-money'); return; }
  const act = (e.target as HTMLElement).closest<HTMLElement>('[data-money]')?.dataset.money;
  if (!act) return;
  closeModal('modal-money');
  if (act === 'finance') openFinance();
  else if (act === 'promise') openPromise();
  else if (act === 'welfare') openWelfare();
  else if (act === 'data') openDataBasis();
  else $('btn-quick-create-open').click();
});


$('btn-add-custom-quest').addEventListener('click', () => {
  const input = $input('custom-quest-input');
  const title = input.value.trim();
  if (!title) return;
  input.value = '';
  state.quests.unshift({
    id: 'q-' + Date.now(),
    type: '나만의 주간목표',
    title: `🌱 ${title}`,
    desc: parseGoalRule(title) ? '이번 주 소비내역을 추적해 달성 여부를 알려 드려요.' : '⚠️ 항목과 금액을 찾지 못해 소비내역으로 확인할 수 없어요.',
    rule: parseGoalRule(title),
    rewardText: '달성 시: 레벨업(EXP +50%)',
    failText: '실패 시: 레벨 하락 · 계약금 5,000원은 내 저축으로',
    expReward: 50,
    statChangesSuccess: {},
    statChangesFail:    {},
    status: 'pending'
  });
  saveState();
  syncAllUI();
  renderQuestModal();
  sfx.playTone(640, 0.12, 0.05);
  if (state.accountLinked) setTimeout(runAiAnalysis, 600);
});

// Account Linking Modal (`🏦 계좌연동`)
export let selectedPresetKey = 'avg20';

export function updateAccountModalPreview(presetKey: string) {
  selectedPresetKey = presetKey;
  const p = ACCOUNT_PRESETS[presetKey] || ACCOUNT_PRESETS.avg20;
  $('account-sync-status-text').textContent = p.label;
  $('preview-capital-badge').textContent = `총 자본 ${p.capital}`;

  STAT_KEYS.forEach(k => {
    const el = $(`val-stat-${k}`);
    if (el) el.textContent = `${p.stats[k]}점 (${p.krw[k]})`;
  });

  const prof = analyzeCharacterProfile(p.stats, state.species);
  $('preview-char-class').textContent = prof.classTitle;
  $('preview-char-desc').textContent = `${p.label} 소비내역 기반`;
  $('preview-char-level').textContent = `Lv.${p.level}`;
}

['btn-top-account-sync', 'btn-quick-create-open', 'btn-open-create-from-stat', 'nav-btn-create'].forEach(id => {
  const btn = $(id);
  if (btn) {
    btn.addEventListener('click', () => {
      closeModal('modal-stats');
      updateAccountModalPreview('avg20');
      openModal('modal-create');
    });
  }
});
$('btn-close-create').addEventListener('click', () => closeModal('modal-create'));

document.querySelectorAll('.preset-account-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-preset') || 'avg20';
    updateAccountModalPreview(key);
    sfx.playTone(640, 0.1, 0.05);
  });
});

export function executeAccountSync(presetKey: string = 'avg20') {
  const p = ACCOUNT_PRESETS[presetKey] || ACCOUNT_PRESETS.avg20;
  state.accountLinked = true;
  state.accountLabel = p.label;
  if (!state.finance) { // 재정을 직접 입력했다면 내 레벨·특성은 그대로 둬요
    state.capital = p.capital;
    state.level = p.level;
    state.exp = 55;
    state.stats = { ...p.stats };
    state.krw = { ...p.krw };
    pruneStats(state);
  }
  if (!weekTx().some(t => t.sample)) AI_WEEK_TX.forEach(tx => addWeekTx({ ...tx, merchant: `${tx.merchant} (예시)`, sample: true }));

  state.quests.forEach(q => { q.status = 'pending'; q.aiNote = ''; });
  state.recentOutcomes = [];
  state.monthHistory = (p.history || []).map(w => ({ ...w }));
  checkTier();
  checkUnlocks();
  state.aiLog = [];
  saveState();
  syncAllUI();
  closeModal('modal-create');
  showLinkDone(p.label);
  pushLockNotif('계좌 연결 완료 🏦', `이번 주 소비내역 추적을 시작할게요. 일요일 자정(D-${weekDeadline().days})에 약속을 판정해요!`, () => { renderQuestModal(); openModal('modal-quest'); });

  const prof = analyzeCharacterProfile(state.stats);
  playerActor.bubble = `🏦 ${p.label} 연동 완료! (자본 ${p.capital} · Lv.${state.level})`;
  playerActor.bubbleTimer = 280;
  recordAchievement('🏦 계좌 연결 완료!');
  sfx.playLevelUp();
  broadcastPlayerToFirebase();
}

$('btn-sync-20s-account').addEventListener('click', () => {
  executeAccountSync('avg20');
});
$('btn-apply-create').addEventListener('click', () => {
  executeAccountSync(selectedPresetKey);
});

document.querySelectorAll('.species-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const sp = btn.getAttribute('data-species');
    if (!sp) return;
    state.species = sp;
    saveState();
    syncAllUI();
    updateAccountModalPreview(selectedPresetKey);
    sfx.playTone(600, 0.1, 0.05);
  });
});


$('btn-quick-resist').addEventListener('click', () => {
  renderQuestModal();
  openModal('modal-quest');
});

$('btn-sound-toggle').addEventListener('click', () => {
  const on = sfx.toggleBgm();
  $('hud-sound-icon').textContent = on ? '🔊' : '🔇';
  if (on) showToast('광장 힐링 BGM이 켜졌어요 🎵', '🔊');
});

// Nagging Chat Modal
export let nagInit = false;
export function appendNagMsg(sender: string, text: string, isUser: boolean) {
  const log = $('nag-chat-log');
  const div = document.createElement('div');
  if (isUser) {
    div.className = 'flex justify-end';
    div.innerHTML = `<div class="bg-slate-900 text-white px-3 py-2 rounded-2xl rounded-tr-sm max-w-[82%] font-semibold">${text}</div>`;
  } else {
    div.className = 'flex items-start gap-2';
    div.innerHTML = `
      <div class="w-7 h-7 rounded-xl bg-pink-100 border border-pink-300 flex items-center justify-center text-sm shrink-0">🐻</div>
      <div class="bg-amber-50 border border-amber-200 px-3 py-2 rounded-2xl rounded-tl-sm max-w-[84%] text-slate-800 leading-relaxed font-semibold">
        <div class="text-[10px] font-black text-rose-600 mb-0.5">${sender} (Lv.${state.level})</div>
        <div>${text}</div>
      </div>
    `;
  }
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

export function openNagModal() {
  if (!nagInit) {
    nagInit = true;
    const prof = analyzeCharacterProfile(state.stats);
    appendNagMsg(state.name, `응애! 연결된 내 계좌를 보니까 지금 난 [${prof.classTitle}] 상태야! 스탯은 임의로 못 올리고 이번 주 목표를 달성해야만 내 레벨이랑 스탯이 올라간다구!`, false);
  }
  openModal('modal-nag');
}

$('nav-btn-nag').addEventListener('click', openNagModal);
$('btn-open-nag-chat').addEventListener('click', openNagModal);
$('btn-close-nag').addEventListener('click', () => closeModal('modal-nag'));

document.querySelectorAll('.nag-trigger-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const t = btn.getAttribute('data-nag');
    const s = state.stats;
    if (t === 'tempt_food') {
      appendNagMsg('나', '배고픈데 배달앱으로 야식 시킬까...? 🍗', true);
      setTimeout(() => {
        sfx.playTone(350, 0.14, 0.06);
        appendNagMsg(state.name, `잠깐!! 🛑 ${state.finance ? gapSentence('food') : `식 비중이 청년 평균의 ${(s.food / 50).toFixed(1)}배`}. 결제 전에 이번 주 약속부터 같이 보자! ${SRC.koweps}`, false);
        openPrecheck('food');
      }, 200);
    } else if (t === 'tempt_shop') {
      appendNagMsg('나', '옷 세일하는데 결제할까? 🛍️', true);
      setTimeout(() => {
        sfx.playTone(380, 0.14, 0.06);
        appendNagMsg(state.name, `손 내려놔!! ✋ ${state.finance ? gapSentence('cloth') : `꾸밈(의) 비중이 청년 평균의 ${(s.cloth / 50).toFixed(1)}배`}. 결제 전에 약속부터 확인하자! ${SRC.koweps}`, false);
        openPrecheck('cloth');
      }, 200);
    } else if (t === 'check_me') {
      appendNagMsg('나', '내 계좌 팩트체크 해줘! 📊', true);
      setTimeout(() => {
        sfx.playTone(520, 0.14, 0.06);
        appendNagMsg(state.name, `4대 특성은 [의:${s.cloth} / 식:${s.food} / 주:${s.house} / 엔터:${s.enter}]! 50이 같은 또래 청년 가구 평균이야. ${state.finance ? `흑자율은 ${pct(finView(state.finance).surplusRate)}, 청년 가구 중앙값은 ${pct(KOWEPS.surplusQ[1])}야.` : '재정을 입력하면 레벨 근거도 알려 줄게!'}`, false);
      }, 200);
    } else if (t === 'saved_today') {
      appendNagMsg('나', '나한테 맞는 청년 복지 있어? 🎁', true);
      setTimeout(() => {
        const names = welfareMatches(3).rows.map(r => r[0]).join(', ');
        appendNagMsg(state.name, `소비 패턴을 보니까 이런 게 도움 될 것 같아! ${esc(names)}. 자세한 건 청년 복지 창에서 볼 수 있어 🎁 ${SRC.welfare}`, false);
        openWelfare();
      }, 200);
    }
  });
});

export function handleSendNag() {
  const input = $input('nag-chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  appendNagMsg('나', text, true);
  setTimeout(() => {
    sfx.playTone(460, 0.14, 0.05);
    const s = state.stats;
    appendNagMsg(state.name, `"${text}"? 기억해! 우리는 임의로 스탯을 못 올리고 오직 이번 주 약속을 지켜야만 레벨이 올라가고, 못 지키면 계약금이 내 저축으로 가! 오늘 꼭 목표 지키자 😤🐾`, false);
  }, 220);
}
$('btn-send-nag-chat').addEventListener('click', handleSendNag);
$input('nag-chat-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSendNag();
});

// Dress-Up Modal
$('nav-btn-dress').addEventListener('click', () => {
  $input('dress-name-input').value = state.name;
  refreshDressLocks();
  openModal('modal-dress');
});
$('btn-close-dress').addEventListener('click', () => closeModal('modal-dress'));

export function rewardLocked(btn: Element) {
  const need = btn.getAttribute('data-unlock');
  if (!need || tierUnlocked(need)) return false;
  const t = TIERS.find(x => x.key === need);
  if (!t) return true;
  showToast(`이번 달 목표 달성률 ${Math.round(t.min * 100)}% 이상이면 열려요 (${t.name})`, '🔒');
  return true;
}
export function refreshDressLocks() {
  const boxes = { species: 'dress-lock-species', fx: 'dress-lock-fx', color: 'dress-lock-color' };
  Object.entries(boxes).forEach(([g, id]) => {
    $(id).innerHTML = UNLOCKS.filter(u => u.group === g).map(u => {
      const open = isUnlocked(u);
      const on = (g === 'species' && state.species === u.id) || (g === 'fx' && state.fx === u.id) || (g === 'color' && state.color === u.id);
      const swatch = g === 'color'
        ? `<span class="inline-block w-2.5 h-2.5 rounded-full align-middle mr-0.5 border border-slate-300" style="background:${u.id === 'rainbow' ? 'linear-gradient(90deg,#f87171,#fbbf24,#34d399,#60a5fa,#c084fc)' : u.id}"></span>`
        : '';
      return `<button type="button" data-lock-group="${g}" data-lock-id="${u.id}" aria-disabled="${open ? 'false' : 'true'}"
          class="py-1.5 px-1 rounded-xl border text-[10px] font-bold leading-tight ${open ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-100 border-dashed border-slate-300 text-slate-400'} ${on ? 'ring-2 ring-amber-400' : ''}">
          <div class="whitespace-nowrap">${open ? '' : '🔒'}${swatch}${u.label}</div>
          <div class="text-[8px] ${open ? 'text-emerald-600' : 'text-slate-400'}">${open ? (on ? '사용 중' : '해금됨') : needText(u)}</div>
        </button>`;
    }).join('');
  });
}
['dress-lock-species', 'dress-lock-fx', 'dress-lock-color'].forEach(id => {
  $(id).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-lock-id]');
    if (!b) return;
    const u = UNLOCKS.find(x => x.group === b.dataset.lockGroup && x.id === b.dataset.lockId);
    if (!u) return;
    if (!isUnlocked(u)) { showToast(`🔒 ${needText(u)} 시 열려요`, '🔒'); return; }
    if (u.group === 'species') state.species = u.id;
    else if (u.group === 'fx') state.fx = state.fx === u.id ? '' : u.id;
    else state.color = u.id;
    sfx.playTone(620, 0.1, 0.05);
    refreshDressLocks();
  });
});
export function openDress() {
  $input('dress-name-input').value = state.name;
  refreshDressLocks();
  openModal('modal-dress');
}

document.querySelectorAll('.dress-hat-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (rewardLocked(btn)) return;
    state.hat = btn.getAttribute('data-hat') ?? state.hat;
    sfx.playTone(580, 0.1, 0.05);
  });
});
document.querySelectorAll('.dress-color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (rewardLocked(btn)) return;
    state.color = btn.getAttribute('data-color') ?? state.color;
    sfx.playTone(620, 0.1, 0.05);
  });
});
$('btn-save-dress').addEventListener('click', () => {
  const nv = $input('dress-name-input').value.trim();
  if (nv) state.name = nv;
  saveState();
  syncAllUI();
  closeModal('modal-dress');
  playerActor.bubble = '헤헤 새 모습 어때? 🎀';
  playerActor.bubbleTimer = 220;
  broadcastPlayerToFirebase();
});

// Plaza Chat Modal
export function renderPlazaFeed() {
  const list = $('plaza-feed-list');
  list.innerHTML = '';
  state.plazaPosts.forEach(p => {
    const div = document.createElement('div');
    div.className = 'bg-slate-50 border border-slate-200 rounded-2xl p-2.5 space-y-1';
    div.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1">
          <span class="px-1.5 py-0.5 rounded bg-amber-500 text-white font-black text-[9px]">Lv.${p.level || 10}</span>
          <span class="font-extrabold text-slate-900">${p.author}</span>
          <span class="text-[9px] text-emerald-700 font-bold truncate">${p.charClass || ''}</span>
        </div>
        <span class="text-[9px] text-slate-400">${p.time || '방금'}</span>
      </div>
      <p class="text-slate-800 font-semibold leading-snug">${p.text}</p>
    `;
    list.appendChild(div);
  });
}

['nav-btn-plaza-chat', 'btn-open-multiplayer-info'].forEach(id => {
  const el = $(id);
  if (el) {
    el.addEventListener('click', () => {
      renderPlazaFeed();
      openModal('modal-plaza-chat');
    });
  }
});
$('btn-close-plaza-chat').addEventListener('click', () => closeModal('modal-plaza-chat'));

$('btn-send-plaza-post').addEventListener('click', () => {
  const input = $input('plaza-post-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  sendPlazaChatMessage(text);
});
$input('plaza-post-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const input = $input('plaza-post-input');
    sendPlazaChatMessage(input.value);
    input.value = '';
  }
});

// Peer Inspect Modal
type Peer = RemotePlayer | Bot;
const isBot = (p: Peer): p is Bot => 'isBot' in p && p.isBot === true;
export let inspectedPeer: Peer | null = null;
export function openPeerInspectModal(peer: Peer) {
  inspectedPeer = peer;
  $('peer-level-badge').textContent = `Lv.${peer.level || 10}`;
  $('peer-name').textContent = peer.name;
  $('peer-class').textContent = peer.classTitle || '🌱 광장 유저';
  $('peer-name').textContent = isBot(peer) ? botLabel(peer) : peer.name;
  $('peer-bio').textContent = (peer.bubble ? `💬 "${peer.bubble}"` : '현재 광장에 접속해 있는 유저예요.') + (isBot(peer) ? ' · 🤖 시연용 봇 주민이에요 (실제 사용자가 아니에요)' : '');
  const ps = peer.stats || { cloth: 50, food: 50, house: 50, enter: 50 };
  $('peer-stats-box').innerHTML = `
    <div class="bg-slate-50 p-1.5 rounded-xl border">1.의 <b>${ps.cloth}</b></div>
    <div class="bg-slate-50 p-1.5 rounded-xl border">2.식 <b>${ps.food}</b></div>
    <div class="bg-slate-50 p-1.5 rounded-xl border">3.주 <b>${ps.house}</b></div>
    <div class="bg-slate-50 p-1.5 rounded-xl border">4.엔터 <b>${ps.enter}</b></div>

  `;
  openModal('modal-inspect-peer');
}
$('btn-close-peer').addEventListener('click', () => closeModal('modal-inspect-peer'));
$('btn-wave-to-peer').addEventListener('click', () => {
  const inp = $input('peer-direct-msg-input');
  const customMsg = inp.value.trim();
  inp.value = '';
  closeModal('modal-inspect-peer');
  if (inspectedPeer && isBot(inspectedPeer)) { // bots answer on this screen only
    playerActor.bubble = customMsg || `${inspectedPeer.name}님 안녕하세요! 👋`; playerActor.bubbleTimer = 240;
    botReply(inspectedPeer, 'wave');
    return;
  }
  if (inspectedPeer) {
    const msg = customMsg || `@${inspectedPeer.name}님 반가워요! 이번 주 목표 같이 달성해요 👋`;
    sendPlazaChatMessage(msg);
  }
});
// 👏 Cheer: bots reply here; real people get a lock-screen notification through the plaza
$('btn-cheer-peer').addEventListener('click', () => {
  const p = inspectedPeer;
  closeModal('modal-inspect-peer');
  if (!p) return;
  const label = isBot(p) ? botLabel(p) : p.name;
  showToast(`👏 ${label}님의 이번 주 약속을 응원했어요`, '👏');
  addNews(`👏 ${state.name}님이 ${label}님을 응원했어요`);
  if (isBot(p)) { botReply(p, 'cheer'); return; }
  if (fbDb && p.sid) { try { fbDb.ref(`maple_plaza_v5/cheers/${p.sid}`).push({ from: state.name, at: Date.now() }); } catch (e) {} }
});
export function listenCheers() {
  if (!fbDb) return;
  try {
    fbDb.ref(`maple_plaza_v5/cheers/${mySid}`).on('child_added', snap => {
      const v = snap.val() || {};
      pushLockNotif('👏 응원이 도착했어요', `${v.from || '광장 친구'}님이 이번 주 약속을 응원했어요!`, () => { renderQuestModal(); openModal('modal-quest'); });
      addNews(`👏 ${v.from || '광장 친구'}님이 나를 응원했어요`);
      snap.ref.remove();
    });
  } catch (e) {}
}

// =========================================================================
