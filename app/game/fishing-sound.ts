type Sweep = {
  at: number;
  length: number;
  peak: number;
  from: number;
  to?: number;
  attack?: number;
};
type Session = { ctx: BaseAudioContext; out: GainNode; hiss: AudioBuffer; now: number };

function makeHiss(ctx: BaseAudioContext) {
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return hiss;
}

function envelope({ ctx, out }: Session, source: AudioNode, { at, length, peak, attack = .004 }: Sweep) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, at + length);
  source.connect(gain).connect(out);
}

function noise(session: Session, sweep: Sweep & { q?: number }) {
  const { at, length, from, to = from, q = 1 } = sweep;
  const source = session.ctx.createBufferSource();
  const filter = session.ctx.createBiquadFilter();
  source.buffer = session.hiss;
  source.loop = true;
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter);
  envelope(session, filter, sweep);
  source.start(at, Math.random() * 1.5);
  source.stop(at + length + .02);
}

function tone(session: Session, sweep: Sweep & { type?: OscillatorType }) {
  const { at, length, from, to = from, type = "sine" } = sweep;
  const source = session.ctx.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, at);
  source.frequency.exponentialRampToValueAtTime(to, at + length);
  envelope(session, source, sweep);
  source.start(at);
  source.stop(at + length + .02);
}

function click(session: Session, at: number, peak: number, pitch: number) {
  noise(session, { at, length: .028, peak, from: pitch, q: 3, attack: .001 });
  tone(session, { at, length: .02, peak: peak * .22, from: pitch * .55, to: pitch * .4, attack: .001, type: "triangle" });
}

function plop(session: Session, at: number, strength: number) {
  tone(session, { at, length: .16, peak: .34 * strength, from: 190, to: 520, attack: .012 });
  tone(session, { at: at + .09, length: .12, peak: .15 * strength, from: 360, to: 760, attack: .01 });
  noise(session, { at, length: .42, peak: .26 * strength, from: 2100, to: 520, q: .7, attack: .01 });
}

/** The rod whips forward, line runs off the spool and the float lands. */
export function playCast(session: Session, whipAt: number, splashAt: number) {
  const whip = session.now + whipAt / 1000;
  const splash = session.now + splashAt / 1000;
  noise(session, { at: whip, length: .36, peak: .5, from: 480, to: 2500, q: 1.3, attack: .13 });
  let gap = .02;
  for (let at = whip + .15; at < splash - .03; at += gap) {
    click(session, at, .16, 3300 + Math.random() * 300);
    gap *= 1.04;
  }
  plop(session, splash, 1);
}

/** The float or bottle leaves the water while the reel's ratchet winds in. */
export function playReel(session: Session, duration: number) {
  const length = duration / 1000;
  plop(session, session.now, .65);
  noise(session, { at: session.now, length: length * .95, peak: .05, from: 620, to: 1150, q: 2.5, attack: .15 });
  let count = 0;
  for (let at = session.now + .06; at < session.now + length * .9; count++) {
    click(session, at, count % 2 ? .28 : .38, 1750 + Math.random() * 180 + (count % 2) * 240);
    // The handle speeds up and slows down on each turn.
    at += .045 + .012 * Math.sin(count * .7);
  }
  for (const [delay, peak] of [[.86, .09], [.97, .06]]) {
    tone(session, { at: session.now + length * delay, length: .07, peak, from: 620, to: 1080, attack: .008 });
  }
}

/**
 * The letter is rolled into the bottle, the cork pops in, the bottle is thrown and lands in the bay.
 * Times are in milliseconds from now.
 */
export function playRelease(session: Session, { sealAt, throwAt, splashAt }: { sealAt: number; throwAt: number; splashAt: number }) {
  const seal = session.now + sealAt / 1000;
  const thrown = session.now + throwAt / 1000;
  const splash = session.now + splashAt / 1000;
  // Paper rustling as the letter is rolled up and slid in.
  for (let at = seal - .9; at < seal - .3; at += .07 + Math.random() * .06) {
    noise(session, { at, length: .06, peak: .07 + Math.random() * .05, from: 3800 + Math.random() * 1400, q: 1.4, attack: .008 });
  }
  // The rolled letter taps the glass.
  tone(session, { at: seal - .26, length: .22, peak: .09, from: 2650, attack: .002 });
  tone(session, { at: seal - .26, length: .16, peak: .05, from: 3970, attack: .002 });
  // The cork squeaks in, then pops home.
  tone(session, { at: seal - .12, length: .1, peak: .06, from: 820, to: 1250, attack: .01, type: "triangle" });
  tone(session, { at: seal, length: .09, peak: .32, from: 520, to: 170, attack: .002 });
  noise(session, { at: seal, length: .05, peak: .12, from: 1500, q: 2, attack: .001 });
  // The arm swings and the bottle flies.
  noise(session, { at: thrown - .2, length: .42, peak: .42, from: 420, to: 2300, q: 1.2, attack: .17 });
  noise(session, { at: thrown + .15, length: Math.max(.2, splash - thrown - .2), peak: .05, from: 1800, to: 900, q: 3, attack: .05 });
  // A heavier splash than the float, then the bottle bobs.
  tone(session, { at: splash, length: .22, peak: .22, from: 130, to: 60, attack: .006 });
  plop(session, splash, 1.1);
  plop(session, splash + .32, .35);
  plop(session, splash + .55, .2);
}

// The sounds are synthesized, so the first cast never waits for an audio file.
export function createFishingSound() {
  let context: AudioContext | null = null;
  let output: GainNode | null = null;
  let hiss: AudioBuffer | null = null;

  function begin(): Session | null {
    if (typeof AudioContext === "undefined") return null;
    context ??= new AudioContext();
    void context.resume().catch(() => {});
    hiss ??= makeHiss(context);
    output?.disconnect();
    output = context.createGain();
    output.gain.value = 1.4;
    output.connect(context.destination);
    return { ctx: context, out: output, hiss, now: context.currentTime + .02 };
  }

  return {
    /** Times are in milliseconds. */
    cast(whipAt: number, splashAt: number) {
      const session = begin();
      if (session) playCast(session, whipAt, splashAt);
    },
    release(times: Parameters<typeof playRelease>[1]) {
      const session = begin();
      if (session) playRelease(session, times);
    },
    reel(duration: number) {
      const session = begin();
      if (session) playReel(session, duration);
    },
    stop() {
      output?.disconnect();
      output = null;
    },
    close() {
      void context?.close().catch(() => {});
      context = output = hiss = null;
    },
  };
}
