// 직접 만든 짧은 칩튠 (Web Audio)
const Sound = (() => {
  let ac, timer, step = 0, muted = false;
  function tone(freq, dur, type = 'square', vol = 0.05, slide = 0) {
    if (!ac || muted) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  const melody = [392,0,440,523, 587,0,523,440, 392,0,330,392, 440,0,0,0, 349,0,392,440, 523,0,440,392, 330,0,294,330, 262,0,0,0];
  const bass = [131,131,175,175,147,147,131,131];
  return {
    start() {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      if (timer) return;
      timer = setInterval(() => {
        if (document.hidden) return;
        const n = melody[step % melody.length];
        if (n) tone(n, 0.22, 'triangle', 0.035);
        if (step % 4 === 0) tone(bass[(step / 4) % bass.length], 0.4, 'triangle', 0.045);
        step++;
      }, 220);
    },
    toggle() { muted = !muted; return muted; },
    hit()   { tone(220, 0.07, 'square', 0.05, -120); },
    swing() { tone(500, 0.06, 'sawtooth', 0.025, -300); },
    skill() { tone(330, 0.25, 'sawtooth', 0.05, 500); },
    hurt()  { tone(130, 0.15, 'square', 0.07, -70); },
    pick()  { tone(880, 0.08, 'square', 0.035, 400); },
    level() { [523,659,784,1047].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'square', 0.06), i * 90)); }
  };
})();
