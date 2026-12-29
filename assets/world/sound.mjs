// The quiet sounds of the world, made here while it runs: wind over the crest, small tones of ice, a low rush while the way goes on. No recording is used.
export function createSound() {
  const c = new AudioContext(), all = c.createGain(); all.gain.value = 0; all.connect(c.destination);
  const noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), data = noise.getChannelData(0); let low = 0; for (let i = 0; i < data.length; i++) { low = low * 0.985 + (Math.random() * 2 - 1) * 0.06; data[i] = low * 2.4 + (Math.random() * 2 - 1) * 0.06; }
  // The ends of the noise meet softly, so that its round can't be heard.
  const soft = Math.floor(c.sampleRate * 0.25); for (let i = 0; i < soft; i++) { const k = i / soft, j = data.length - soft + i; data[j] = data[j] * (1 - k) + data[i] * k; }
  const hiss = (type, tone, q) => { const from = c.createBufferSource(), filter = c.createBiquadFilter(), out = c.createGain(); from.buffer = noise; from.loop = true; from.loopStart = 0.25; from.loopEnd = 4; filter.type = type; filter.frequency.value = tone; filter.Q.value = q; out.gain.value = 0; from.connect(filter).connect(out).connect(all); from.start(); return { filter, out }; };
  const wind = hiss('bandpass', 420, 0.8), high = hiss('bandpass', 1500, 2.4), rush = hiss('lowpass', 180, 0.5), hum = [55, 82.5, 110.3].map((f, i) => { const o = c.createOscillator(), out = c.createGain(); o.frequency.value = f; out.gain.value = 0; o.connect(out).connect(all); o.start(); return { out, much: [0.05, 0.022, 0.012][i] }; });
  // A long echo for the tones of ice.
  const echo = c.createDelay(1), back = c.createGain(), wet = c.createBiquadFilter(); echo.delayTime.value = 0.31; back.gain.value = 0.46; wet.type = 'lowpass'; wet.frequency.value = 2600; echo.connect(wet).connect(back).connect(echo); wet.connect(all);
  const to = (param, value, time = 0.4) => param.setTargetAtTime(value, c.currentTime, time); let next = 0, on = false;
  /** One small tone of ice. tone: 0 low to 1 high. */
  function ice(tone = Math.random(), much = 1) {
    if (!on) return; const at = c.currentTime + 0.01, f = 620 * 2 ** (Math.round(tone * 9) * 2.4 / 12);
    for (const [k, g, d] of [[1, 0.030, 1.3], [2.76, 0.012, 0.6], [5.4, 0.005, 0.25]]) { const o = c.createOscillator(), out = c.createGain(); o.frequency.value = f * k; out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(g * much, at + 0.004); out.gain.exponentialRampToValueAtTime(1e-5, at + d); o.connect(out); out.connect(all); out.connect(echo); o.start(at); o.stop(at + d + 0.05); }
  }
  return {
    ice,
    /** p: the place on the way. speed: how fast it goes on. Called with every picture. */
    follow(p, speed, time) {
      if (!on) return; const top = Math.max(0, 1 - p / 0.24), gust = 0.5 + 0.5 * Math.sin(time * 0.37) * Math.sin(time * 0.23 + 1.3);
      to(wind.out.gain, 0.05 + 0.30 * top * (0.55 + 0.6 * gust)); to(wind.filter.frequency, 300 + 330 * gust); to(high.out.gain, 0.05 * top * gust * gust); to(rush.out.gain, Math.min(0.75, speed * 3.2), 0.18); to(rush.filter.frequency, 130 + Math.min(620, speed * 1700), 0.2);
      for (const h of hum) to(h.out.gain, h.much * (1 - top) * (0.8 + 0.2 * gust), 1.2);
      if (time > next) { if (next && p > 0.02) ice(Math.random(), 0.5 + 0.5 * Math.random()); next = time + 2.6 + Math.random() * 5; }
    },
    async turn(want) { on = want; if (want) await Promise.race([c.resume(), new Promise((go) => setTimeout(go, 1500))]); if (on !== want) return false; to(all.gain, want ? 0.55 : 0, want ? 0.5 : 0.12); if (!want) setTimeout(() => { if (!on) c.suspend(); }, 700); return !want || c.state === 'running'; },
    hold(quiet) { if (quiet) c.suspend(); else if (on) c.resume(); },
    end() { on = false; c.close(); },
  };
}
