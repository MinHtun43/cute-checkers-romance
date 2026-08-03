let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, gain = 0.08, type: OscillatorType = "sine") {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime + start);
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, a.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + dur + 0.05);
}

export type SoundName = "move" | "capture" | "king" | "win" | "lose" | "pop" | "turn";

export function playSound(name: SoundName, muted: boolean) {
  if (muted) return;
  switch (name) {
    case "move":
      tone(520, 0, 0.12, 0.05, "triangle");
      break;
    case "capture":
      tone(300, 0, 0.1, 0.09, "square");
      tone(180, 0.06, 0.16, 0.07, "sawtooth");
      break;
    case "king":
      [660, 880, 1174].forEach((f, i) => tone(f, i * 0.09, 0.22, 0.07, "triangle"));
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 0.08, "triangle"));
      break;
    case "lose":
      [440, 349, 262].forEach((f, i) => tone(f, i * 0.14, 0.32, 0.07, "sine"));
      break;
    case "pop":
      tone(880, 0, 0.08, 0.05, "sine");
      break;
    case "turn":
      tone(659, 0, 0.16, 0.05, "sine");
      tone(988, 0.1, 0.22, 0.045, "triangle");
      break;

  }
}
