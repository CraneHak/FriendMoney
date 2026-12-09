import { $ } from '../core/dom';
import { esc } from '../domain/aiJudge';
import { sfx } from './sound';

// 8-D. LOCK-SCREEN PUSH NOTIFICATIONS FROM THE ASSISTANT
// =========================================================================
export interface LockNotif {
  title: string;
  body: string;
  action?: () => void;
  when: string;
  fresh: boolean;
}
export const lockNotifs: LockNotif[] = [];
export function tickLockClock() {
  const d = new Date();
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  $('lock-clock').textContent = hm;
  $('lock-status-time').textContent = hm;
  $('lock-date').textContent = d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
}
export function renderLockNotifs() {
  const box = $('lock-notifs');
  box.innerHTML = '';
  lockNotifs.slice(0, 4).forEach((n, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `lock-notif w-full text-left rounded-2xl px-3 py-2.5 shadow-lg ${i === 0 && n.fresh ? '' : 'opacity-95'}`;
    el.style.animation = i === 0 && n.fresh ? '' : 'none';
    el.innerHTML = `
      <div class="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold">
        <span class="w-4 h-4 rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-white text-[9px] flex items-center justify-center">₩</span>
        <span>프렌드머니 비서</span><span class="ml-auto">${esc(n.when)}</span>
      </div>
      <div class="text-[12px] font-black mt-1">${esc(n.title)}</div>
      <div class="text-[11px] text-slate-700 leading-snug">${esc(n.body)}</div>`;
    el.addEventListener('click', () => n.action && n.action());
    box.appendChild(el);
    n.fresh = false;
  });
}
export function pushLockNotif(title: string, body: string, action?: () => void) {
  lockNotifs.forEach(n => { n.when = n.when === '지금' ? '1분 전' : n.when; });
  lockNotifs.unshift({ title, body, action, when: '지금', fresh: true });
  lockNotifs.length = Math.min(lockNotifs.length, 8);
  renderLockNotifs();
  const shell = $('lock-screen-shell');
  shell.classList.remove('lock-buzz'); void shell.offsetWidth; shell.classList.add('lock-buzz');
  sfx.playTone(880, 0.08, 0.03, 'sine');
}
tickLockClock();
setInterval(tickLockClock, 15000);


// =========================================================================
