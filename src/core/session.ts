// =========================================================================
// 1. 20s AVERAGE CAPITAL & SPENDING PATTERN DATA + PLAYER STATE
// =========================================================================
export const STORAGE_KEY = 'friendmoney_final_v2'; // 제안서 최종본: 4대 특성 + 4개 데이터
export const SESSION_ID_KEY = 'ai_contest_session_uid_v6';

export function getOrCreateSessionId() {
  try {
    let sid = sessionStorage.getItem(SESSION_ID_KEY);
    if (!sid) {
      sid = 'user_' + Math.random().toString(36).substring(2, 9);
      sessionStorage.setItem(SESSION_ID_KEY, sid);
    }
    return sid;
  } catch (e) {
    return 'user_' + Math.random().toString(36).substring(2, 9);
  }
}
export const mySid = getOrCreateSessionId();
