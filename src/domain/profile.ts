import type { StatKey, Stats, StatTexts } from '../types';
import { state } from '../core/state';
import { KOWEPS, NAG_LINE, STAT_KEYS, incomeRatio, num, pct } from './finance';

// ---- 말 속의 데이터 근거: 또래(청년 가구)와 비교한 차이 + 출처 태그
export const SRC = { koweps: '📊한국복지패널', welfare: '📊사회보장정보원', ops: '📊자산형성 운영통계', panel: '📊자산형성 참여자 패널', lit: '📊금융이해력조사' };
export const NOUN: StatTexts = { cloth: '옷·꾸밈', food: '식비', house: '주거·생활비', enter: '놀거리·교육' };
export function peerGap(k: StatKey) { // 월급 대비 내 지출 ÷ 청년 가구 중앙값
  if (!state.finance || !num(state.finance.income)) return null;
  const mine = incomeRatio(state.finance, k), mid = KOWEPS.incomeQ[k][1];
  return { mine, mid, x: mine / mid };
}
export function gapText(k: StatKey) { // "3.2배 더" / "41% 더" / "18% 덜"
  const g = peerGap(k);
  if (!g) return '';
  if (g.x >= 2) return `${Math.round(g.x * 10) / 10}배 더`;
  const d = Math.round((g.x - 1) * 100);
  return d >= 0 ? `${d}% 더` : `${-d}% 덜`;
}
export function gapSentence(k: StatKey) { // "또래 청년보다 월급에서 식비에 41% 더 써요 (내 30.4% · 또래 21.6%)"
  const g = peerGap(k);
  if (!g) return '';
  return `또래 청년보다 월급에서 ${NOUN[k]}에 ${gapText(k)} 써요 (내 ${pct(g.mine)} · 또래 ${pct(g.mid)})`;
}
export function hottestGap() { // 의·식·엔터 중 또래보다 가장 많이 쓰는 것
  const ks = (['cloth', 'food', 'enter'] as StatKey[]).filter(k => peerGap(k));
  return ks.sort((a, b) => peerGap(b)!.x - peerGap(a)!.x)[0] || null;
}

export const STAT_META: Record<StatKey, { code: string; name: string; emoji: string; job: string; item: string }> = {
  cloth: { code: '#의', name: '의(꾸밈)', emoji: '🛍️', job: '꾸밈러', item: '🛍️' },
  food:  { code: '#식', name: '식(외식·식비)', emoji: '🍗', job: '미식가', item: '🍗' },
  house: { code: '#주', name: '주(살림)', emoji: '🛒', job: '살림꾼', item: '🔑' },
  enter: { code: '#엔터', name: '엔터(놀거리·교육)', emoji: '🎡', job: '탐험가', item: '🍿' }
};

export const SPECIES_NAME: Record<string, string> = {
  bear: '아기곰',
  cat: '줄무늬냥',
  bunny: '깡총토끼',
  squirrel: '다람쥐',
  dog: '강아지',
  capybara: '카피바라',
  giraffe: '기린',
  flyingsquirrel: '날다람쥐'
};

export function analyzeCharacterProfile(stats: Stats, species = state.species) {
  // 4가지 특성 조합: 주 성격(청년 평균 대비 가장 큰 특성) + 부 성격(두 번째가 1.2배 이상일 때)
  const entries = STAT_KEYS.map(k => [k, Number(stats[k]) || 0] as [StatKey, number]).sort((a, b) => b[1] - a[1]);
  const top1 = entries[0];
  const top2 = entries[1];
  const m1 = STAT_META[top1[0]];
  const m2 = STAT_META[top2[0]];
  const spLabel = SPECIES_NAME[species] || '아기곰';
  const classTitle = top2[1] >= NAG_LINE ? `${m1.emoji} ${m1.job}·${m2.job} ${spLabel}` : `${m1.emoji} ${m1.job} ${spLabel}`;

  const times = (k: StatKey) => (stats[k] / 50).toFixed(1);
  const hot = (['food', 'cloth', 'enter'] as StatKey[]).filter(k => stats[k] >= NAG_LINE).sort((a, b) => stats[b] - stats[a])[0];
  let nagMessage = '';
  const hk = state.finance ? hottestGap() : null;
  const hg = hk ? peerGap(hk) : null;
  if (hk && hg && hg.x > 1.2) nagMessage = `${SRC.koweps} "${NOUN[hk]}에 또래보다 ${gapText(hk)} 써요(월급 대비 내 ${pct(hg.mine)}·또래 ${pct(hg.mid)}). ${hk === 'food' ? '외식 약속 지키자 😤' : hk === 'cloth' ? '결제 전에 한 번 더! 🛍️' : '구독부터 정리하자 🎡'}"`;
  else if (hk) nagMessage = `${SRC.koweps} "의·식·엔터 모두 또래 청년 수준이야(월급 대비). 약속 지켜서 레벨업 하자 💪"`;
  else if (hot === 'food') nagMessage = `"같은 또래 청년 가구보다 식 비중이 ${times('food')}배 높아요! 이번 주 외식 약속 지켜 보자 😤"`;
  else if (hot === 'cloth') nagMessage = `"같은 또래 청년 가구보다 꾸밈(의) 비중이 ${times('cloth')}배 높아요! 결제 전에 한 번 더 생각하자 🛍️"`;
  else if (hot === 'enter') nagMessage = `"같은 또래 청년 가구보다 엔터 비중이 ${times('enter')}배 높아요! 안 쓰는 구독부터 정리해 보자 🎡"`;
  else nagMessage = `"의·식·엔터 모두 청년 평균 근처야! 이번 주 약속도 지켜서 레벨업 하자 💪"`;

  const desc = `${m1.name}(${top1[1]}) + ${m2.name}(${top2[1]}) 조합`;

  return { classTitle, nagMessage, desc, itemEmoji: m1.item };
}

// =========================================================================
