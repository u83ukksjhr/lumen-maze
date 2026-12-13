// Quiet oscillator-only sound. The context is created on the first key/pointer press and every
// call is guarded, so a suspended or unavailable AudioContext can never break the game.

export function createAudio() {
  let context = null;
  let muted = false;

  function unlock() {
    try {
      if (context === null) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        context = new AudioCtor();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      context = null;
    }
  }

  function tone(frequency, duration, type, volume, delay = 0, endFrequency = frequency) {
    if (muted || context === null || context.state === 'closed') return;
    try {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // A browser can refuse a node after a tab change; sound is optional.
    }
  }

  return {
    unlock,
    start() { tone(392, 0.13, 'sine', 0.045); tone(587, 0.2, 'sine', 0.04, 0.1); },
    pickup() { tone(760, 0.1, 'triangle', 0.035); tone(1140, 0.16, 'sine', 0.03, 0.045); },
    step() { tone(180, 0.035, 'sine', 0.008); },
    hit() { tone(140, 0.28, 'sawtooth', 0.035, 0, 55); },
    open() { tone(330, 0.22, 'triangle', 0.035); tone(495, 0.24, 'triangle', 0.03, 0.08); tone(660, 0.36, 'sine', 0.03, 0.16); },
    win() { [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, 0.42, 'sine', 0.035, index * 0.09)); },
    click() { tone(520, 0.06, 'sine', 0.022); },
    toggleMute() {
      muted = !muted;
      if (!muted) { unlock(); tone(660, 0.08, 'sine', 0.025); }
      return muted;
    },
    get muted() { return muted; },
  };
}
