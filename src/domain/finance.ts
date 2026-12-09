import type { Finance, Quartiles, StatKey, Stats, StatTexts, WeekRecord } from '../types';
// =========================================================================
// 1-A. DATA (아이디어 제안서 2장의 4개 데이터만 사용)
// =========================================================================
// ① 한국복지패널 20차(2025) 가구 원자료: 가구주 만 19~34세 청년 가구 379가구, 가구 가중치(h20_wg_n_all) 적용, 팀 분석
export const KOWEPS = {
  n: 379, members: 1.41, incomeM: 391.6, spendM: 302.4,                 // 월 가처분소득·월 소비지출(만원, 가구당)
  amount: { cloth: 13.2, food: 81.8, house: 173.4, enter: 34.1 } as Stats,        // 4대 특성 월평균(만원, 가구당)
  share:  { cloth: 0.0436, food: 0.2704, house: 0.5733, enter: 0.1127 } as Stats, // 소비지출 중 비중
  eatoutShare: 0.1402,                                                   // 외식 비중 (35~64세 0.1058)
  surplusQ: [0.004, 0.198, 0.384] as Quartiles,                                       // 흑자율 25·50·75 백분위
  saveMonthsQ: [2.0, 4.9, 9.1] as Quartiles,                                          // 예·적금 ÷ 월 가처분소득 25·50·75 백분위(개월)
  saveMonthsMeanRatio: 7.1, deficitPct: 23.7, debtPct: 50.7,
  // 항목 지출 ÷ 월 가처분소득, 청년 가구 25·50·75 백분위 (378가구, 가중치 적용, 팀 분석)
  incomeQ: { cloth: [0.016, 0.027, 0.044], food: [0.169, 0.216, 0.286], house: [0.287, 0.390, 0.532], enter: [0.028, 0.059, 0.117] } as Record<StatKey, Quartiles>
};
// ③ 자산형성 지원사업 운영통계(청년내일저축계좌 가입·해지 현황): 공개된 수치만 사용
export const OPS = {
  fullPaidPct: 73.6, unpaid: '약 499억 원',
  reasons: { jobLoss: 45.3, urgent: 20.3, cashShort: 15.7 },
  source: '한국자활복지개발원 청년내일저축계좌 해지자 조사(2024~2025), 2026년 국정감사 공개'
};
// ③-2 자산형성지원사업 참여자 패널 1~4차(한국자활복지개발원, 희망키움통장 = 청년내일저축계좌 전신), 팀 분석
//      저소득(생계급여) 참여 청년 대상이라 "참여 청년 기준"으로만 안내함
export const PANEL = {
  impulseQuitX: 1.9, impulseQuit: 12.5, otherQuit: 6.5, // 충동구매 문제 인식 청년의 중도해지율 (2021, p=0.007)
  urgentQuit: 29.2,                                    // 중도해지 사유 '급히 돈이 필요해서' (2021)
  thoughtQuit: 49.8,                                   // 참여 유지자 중 포기를 고민한 비율 (2020)
  source: '한국자활복지개발원 자산형성지원사업 참여자 패널 1~4차, 팀 분석'
};
// ④ 2024 전국민 금융이해력 조사(한국은행·금융감독원)
export const LIT = { check20s: 33.2, check20s2022: 55.8, goal20s: 36.1 };

// 4대 특성 = 의·식·주·엔터 (복지패널 소비 항목 기준)
export const STAT_KEYS: StatKey[] = ['cloth', 'food', 'house', 'enter'];
export const STAT_LABEL: StatTexts = { cloth: '의', food: '식', house: '주', enter: '엔터' };
export const STAT_ITEMS: StatTexts = {
  cloth: '피복·신발',
  food: '가정식·외식·주류담배',
  house: '월세·주거관리·광열수도·가사용품·보건·교통·통신·기타',
  enter: '교양오락·교육'
};
export const NAG_LINE = 60; // 청년 평균 비중의 1.2배
export const num = (v: unknown): number => Math.max(0, Number(v) || 0);
export const fmtMan = (v: unknown): string => `월 ${Math.round((Number(v) || 0) * 10) / 10}만`;
export const man = (v: unknown): string => `${Math.round((Number(v) || 0) * 10) / 10}만원`;
export const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

// 특성 점수: 내 소비 비중 ÷ 청년 가구 소비 비중 × 50 (50 = 청년 평균, 10~100)
export function traitScores(spend: Partial<Stats>): { stats: Stats; krw: StatTexts } {
  const total = STAT_KEYS.reduce((a, k) => a + num(spend[k]), 0) || 1;
  const stats = {} as Stats, krw = {} as StatTexts;
  STAT_KEYS.forEach(k => {
    stats[k] = Math.max(10, Math.min(100, Math.round(50 * (num(spend[k]) / total) / KOWEPS.share[k])));
    krw[k] = fmtMan(spend[k]);
  });
  return { stats, krw };
}
export function band(v: number, q: readonly number[]) { return v < q[0] ? 0 : v < q[1] ? 1 : v < q[2] ? 2 : 3; }
export function finView(fin: Finance) {
  const spendTotal = STAT_KEYS.reduce((a, k) => a + num(fin.spend[k]), 0);
  const income = num(fin.income);
  const free = income - spendTotal;                       // 이번 달 여윳돈
  return {
    spendTotal: Math.round(spendTotal * 10) / 10,
    free: Math.round(free * 10) / 10,
    surplusRate: income > 0 ? free / income : -1,         // 흑자율 (복지패널 정의: 송금은 입력받지 않아 0으로 둠)
    saveMonths: income > 0 ? num(fin.saveBalance) / income : 0, // 예·적금 ÷ 월 소득 (복지패널 정의)
    deficit: free < 0
  };
}
// 건물 레벨 = 소득 대비 얼마나 현명하게 쓰는지. 청년 가구보다 적은 비율일수록 높아요.
// 건물 Lv.1~25, 5레벨마다 모양이 바뀌어요(1단계 작은 가게 ~ 5단계 빌딩).
// 처음: 하위 25% 이하 Lv.16, 25~50% Lv.11, 50~75% Lv.6, 75% 초과 Lv.1. 5단계(Lv.21~)는 약속을 지켜야만 가요.
export const BUILD_STEP = 5;
export const BUILD_MAX = 25;
export function incomeRatio(fin: Finance, k: StatKey) { return num(fin.income) > 0 ? num(fin.spend[k]) / num(fin.income) : 1; }
export function shopLevelsFromFin(fin: Finance): Stats {
  const lv = {} as Stats;
  STAT_KEYS.forEach(k => { lv[k] = 1 + (3 - band(incomeRatio(fin, k), KOWEPS.incomeQ[k])) * BUILD_STEP; });
  return lv;
}
// 첫 레벨: 흑자율·예적금 개월수가 청년 가구 분포에서 어느 구간인지 (각 0~3점) -> Lv.8~14
export function levelFromFin(fin: Finance) {
  const v = finView(fin);
  return 8 + band(v.surplusRate, KOWEPS.surplusQ) + band(v.saveMonths, KOWEPS.saveMonthsQ);
}

// 예시 계좌: 복지패널 청년 가구 평균 (실제 계좌 데이터 아님)
export interface AccountPreset {
  label: string;
  capital: string;
  level: number;
  history: WeekRecord[];
  stats: Stats;
  krw: StatTexts;
}
export const ACCOUNT_PRESETS: Record<string, AccountPreset> = {
  avg20: {
    label: '청년 가구 평균 (한국복지패널 예시)',
    capital: `${Math.round(KOWEPS.saveMonthsMeanRatio * KOWEPS.incomeM).toLocaleString('ko-KR')}만원`,
    level: 8 + band(KOWEPS.surplusQ[1], KOWEPS.surplusQ) + band(KOWEPS.saveMonthsQ[1], KOWEPS.saveMonthsQ),
    history: [] as WeekRecord[],
    ...traitScores(KOWEPS.amount)
  }
};
