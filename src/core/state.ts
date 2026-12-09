import type { AppState, Stats, StatTexts } from '../types';
import { STORAGE_KEY, mySid } from './session';
import { ACCOUNT_PRESETS, STAT_KEYS } from '../domain/finance';

export const SPECIES_POOL = ['bear', 'cat', 'bunny', 'squirrel'];
export const COLOR_POOL = ['#ffffff', '#fbcfe8', '#fef08a', '#bae6fd', '#bbf7d0'];
export const randomSuffix = mySid.slice(-2).toUpperCase();

export const DEFAULT_STATE: AppState = {
  name: '콩떡_' + randomSuffix,
  species: SPECIES_POOL[Math.floor(Math.random() * SPECIES_POOL.length)],
  color: COLOR_POOL[Math.floor(Math.random() * COLOR_POOL.length)],
  hat: 'crown',
  accountLinked: false,
  accountLabel: '계좌 미연동',
  aiLog: [],
  capital: ACCOUNT_PRESETS.avg20.capital,
  level: ACCOUNT_PRESETS.avg20.level,
  exp: 0,
  stats: { ...ACCOUNT_PRESETS.avg20.stats },
  krw:   { ...ACCOUNT_PRESETS.avg20.krw },
  quests: [
    { id: 'q-1', type: '기본 약속 (청년 평균)', title: '🍗 이번 주 외식·배달 5만원 이하', desc: '재정을 입력하면 내 소비에 맞춘 약속으로 바뀌어요.',
      rewardText: '달성 시: 레벨업 · 식 과열-3', failText: '실패 시: 레벨 하락 · 계약금 5,000원은 내 저축으로', expReward: 50,
      statChangesSuccess: { food: -3 }, statChangesFail: { food: 4 }, status: 'pending' },
    { id: 'q-2', type: '기본 약속 (청년 평균)', title: '☕ 카페 테이크아웃 주 2회 이하', desc: '아낀 커피값은 저축으로.',
      rewardText: '달성 시: 레벨업 · 식 과열-2', failText: '실패 시: 레벨 하락 · 계약금 5,000원은 내 저축으로', expReward: 45,
      statChangesSuccess: { food: -2 }, statChangesFail: { food: 3 }, status: 'pending' },
    { id: 'q-3', type: '기본 약속 (청년 평균)', title: '🎬 안 보는 구독 하나 해지하기', desc: '[엔터] 고정 구독료 줄이기.',
      rewardText: '달성 시: 레벨업 · 엔터 과열-3', failText: '실패 시: 레벨 하락 · 계약금 5,000원은 내 저축으로', expReward: 55,
      statChangesSuccess: { enter: -3 }, statChangesFail: { enter: 4 }, status: 'pending' },
    { id: 'q-4', type: '기본 약속 (청년 평균)', title: '🛍️ 쇼핑·미용 충동구매 0원 주간', desc: '[의] 꾸밈 예산 지키기.',
      rewardText: '달성 시: 레벨업 · 의 과열-3', failText: '실패 시: 레벨 하락 · 계약금 5,000원은 내 저축으로', expReward: 55,
      statChangesSuccess: { cloth: -3 }, statChangesFail: { cloth: 5 }, status: 'pending' }
  ],
  achievements: [],
  plazaPosts: [
    {
      id: 'pp-init',
      author: '광장안내',
      level: 99,
      charClass: '⛲ 중앙 분수대 광장',
      text: '계좌를 연결하면 내 자산과 소비 내역으로 스탯이 자동 설정돼요! 주간 목표 달성으로 레벨을 올려보세요.',
      time: '방금 전'
    }
  ]
};

export function loadState(): AppState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY + '_' + mySid);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
    const parsed = JSON.parse(raw);
    return Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), parsed, {
      stats: Object.assign({}, DEFAULT_STATE.stats, parsed.stats || {}),
      krw: Object.assign({}, DEFAULT_STATE.krw, parsed.krw || {}),
      quests: Array.isArray(parsed.quests) ? parsed.quests : DEFAULT_STATE.quests
    });
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
}

export const state: AppState = loadState();
// Keep only the 4 traits, even if an older save had more.
export function pruneStats(st: AppState) {
  const stats = st.stats || {}, krw = st.krw || {};
  st.stats = {} as Stats;
  st.krw = {} as StatTexts;
  STAT_KEYS.forEach(k => {
    st.stats[k] = stats[k] !== undefined ? stats[k] : DEFAULT_STATE.stats[k];
    st.krw[k] = krw[k] !== undefined ? krw[k] : DEFAULT_STATE.krw[k];
  });
}
pruneStats(state);

export function saveState() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(STORAGE_KEY + '_' + mySid, JSON.stringify(state));
  } catch (e) {}
}
