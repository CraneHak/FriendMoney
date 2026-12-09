import { $ } from '../core/dom';

// 2. SOUND ENGINE
// =========================================================================
export class SoundFX {
  ctx: AudioContext | null = null;
  muted = true;
  bgmInterval: ReturnType<typeof setInterval> | null = null;

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggleBgm() {
    this.init();
    if (!this.ctx) return false;
    this.muted = !this.muted;
    if (!this.muted) {
      const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 659.25, 523.25];
      let idx = 0;
      this.bgmInterval = setInterval(() => {
        if (this.muted || !this.ctx) return;
        this.playTone(notes[idx % notes.length], 0.3, 0.02, 'sine');
        idx++;
      }, 520);
    } else if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    return !this.muted;
  }
  playTone(freq: number, dur = 0.14, vol = 0.05, type: OscillatorType = 'triangle') {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }
  playLevelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.22, 0.07, 'triangle'), i * 85);
    });
  }
  playLevelDown() {
    [440, 392, 349.23, 293.66].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.22, 0.07, 'sawtooth'), i * 90);
    });
  }
}
export const sfx = new SoundFX();

export function showToast(text: string, icon: string = '✨') {
  const box = $('toast-container');
  const el = document.createElement('div');
  el.className = 'glass-dark text-white px-3.5 py-2 rounded-2xl text-[11px] font-extrabold flex items-center gap-1.5 shadow-xl border border-amber-400/50 animate-pop text-center';
  el.innerHTML = `<span>${icon}</span><span>${text}</span>`;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 250);
  }, 2400);
}

// =========================================================================
