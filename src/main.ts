import './styles.css';
import { state } from './core/state';
import { checkWeekRollover } from './domain/aiJudge';
import { checkUnlocks } from './domain/progression';
import { openFinance } from './features/flow';
import { broadcastPlayerToFirebase, initFirebaseMultiplayer } from './net/multiplayer';
import { tickNews } from './plaza/community';
import { tickPlaza } from './plaza/loop';
import { syncAllUI } from './ui/sync';
import { listenCheers } from './ui/wiring';

setInterval(broadcastPlayerToFirebase, 220);

checkUnlocks(true);
syncAllUI();
if (!state.finance) setTimeout(openFinance, 700); // ① 시작: 재정 입력부터
checkWeekRollover();
setInterval(checkWeekRollover, 60000); // 실제 시간 기준 주간 마감
initFirebaseMultiplayer();
setTimeout(listenCheers, 1500);
tickNews();
setInterval(tickNews, 3500);
tickPlaza();
