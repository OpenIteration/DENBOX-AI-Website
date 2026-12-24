// Stands for the living mascot in the tests: a yellow block that counts. It has the calls of the real one and keeps a list of them in window.denbo.
export function createDenbo(canvas, bytes, options) {
  if (window.noDenbo) return null;
  const pen = canvas.getContext('2d'), calls = [], did = (name) => (...values) => { calls.push([name, ...values]); }; let live = false, ask = 0, pictures = 0;
  const frame = (seconds) => { pictures++; calls.push(['frame', seconds]); pen.clearRect(0, 0, canvas.width, canvas.height); pen.fillStyle = '#f5b301'; pen.fillRect(canvas.width * 0.3, canvas.height * (0.3 + 0.02 * Math.sin(pictures / 10)), canvas.width * 0.36, canvas.height * 0.4); };
  const tick = () => { if (!live) return; frame(0.03); ask = requestAnimationFrame(tick); }, stop = () => { live = false; cancelAnimationFrame(ask); };
  window.denbo = { calls, options, size: bytes.byteLength, pictures: () => pictures, say: (text) => options.onLine(text && { text, gesture: '', seconds: 3, ask: '' }), lose: () => { stop(); options.onLost(); }, act: (name) => { options.onAct(name, 1, true); options.onEvent(name); } };
  return { start() { calls.push(['start']); if (!live) { live = true; tick(); } }, pause() { calls.push(['pause']); stop(); }, stop, frame, running: () => live,
    hello: did('hello'), key: did('key'), pictures: () => (window.slowDenbo ? 0 : pictures), touches: () => 'body',
    unfold() { calls.push(['unfold']); return live; }, press(...p) { calls.push(['press', ...p]); return 'body'; }, set: did('set'), pointer: did('pointer'), leave: did('leave'), release: did('release'), elsewhere: did('elsewhere'), scroll: did('scroll') };
}
