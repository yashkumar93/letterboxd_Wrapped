// D minor, B-flat major, F major and C major share enough notes to overlap.
const chords = [
  { bass: 38, upper: [57, 64, 65, 69] },
  { bass: 34, upper: [57, 60, 62, 65] },
  { bass: 41, upper: [57, 60, 64, 67] },
  { bass: 36, upper: [55, 62, 64, 67] },
];

type PianoNote = [offset: number, voice: number, volume: number];

const cues: { warmth: number; piano: PianoNote[] }[] = [
  { warmth: 0.78, piano: [[1.4, 3, 0.05], [3.9, 1, 0.028]] }, // Lobby
  { warmth: 0.88, piano: [[0.8, 2, 0.056], [2.7, 3, 0.034]] }, // The Numbers
  { warmth: 1, piano: [[1.1, 1, 0.065], [2.7, 3, 0.044], [4.7, 2, 0.024]] }, // Your Taste
  { warmth: 0.72, piano: [[2.2, 2, 0.044]] }, // Your Voice
  { warmth: 0.93, piano: [[0.9, 0, 0.056], [2.5, 2, 0.046], [4.2, 3, 0.034]] }, // What's Next
];

const chordLength = 6;
const fadeOut = 0.2;

export function createCinemaScore(act: number | null, identity: string) {
  const context = new AudioContext();
  const mix = context.createGain();
  const output = context.createGain();
  const reverb = context.createDelay();
  const reflectedSound = context.createGain();
  const pad = context.createPeriodicWave([0, 1, 0.28, 0.16, 0.07], [0, 0, 0, 0, 0]);
  const piano = context.createPeriodicWave([0, 1, 0.45, 0.16, 0.06], [0, 0, 0, 0, 0]);
  const voices = new Set<OscillatorNode>();

  output.gain.value = 0;
  reverb.delayTime.value = 0.31;
  reflectedSound.gain.value = 0.17;
  mix.connect(output).connect(context.destination);
  mix.connect(reverb).connect(reflectedSound).connect(output);

  let cue = cues[0];
  let brightVoicing = false;
  let chordIndex = 0;
  let nextChord = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  function setScene(act: number | null, identity: string) {
    cue = cues[(act ?? -1) + 1];
    const seed = Array.from(identity).reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
    brightVoicing = act !== null && seed % 2 === 1;
  }

  function playNote(
    note: number,
    time: number,
    duration: number,
    volume: number,
    wave?: PeriodicWave,
    pan = 0,
  ) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const position = context.createStereoPanner();
    const end = time + duration;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    if (wave) oscillator.setPeriodicWave(wave);
    position.pan.value = pan;
    envelope.gain.setValueAtTime(0, time);
    if (wave === piano) {
      envelope.gain.linearRampToValueAtTime(volume, time + 0.045);
      envelope.gain.exponentialRampToValueAtTime(volume * 0.23, time + 0.32);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    } else {
      oscillator.detune.value = pan * 4;
      envelope.gain.linearRampToValueAtTime(volume, time + 1.5);
      envelope.gain.linearRampToValueAtTime(volume * 0.72, end - 1.5);
      envelope.gain.linearRampToValueAtTime(0, end);
    }
    oscillator.connect(envelope).connect(position).connect(mix);
    voices.add(oscillator);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      position.disconnect();
      voices.delete(oscillator);
    };
    oscillator.start(time);
    oscillator.stop(end);
  }

  function schedule() {
    if (context.state !== "running") return;
    const now = context.currentTime;
    // Skip missed time after a stalled main thread instead of piling up notes.
    if (nextChord < now) nextChord = now + 0.035;
    if (nextChord > now + 0.2) return;

    const chord = chords[chordIndex];
    playNote(chord.bass, nextChord, 7.7, 0.055 * cue.warmth);
    chord.upper.forEach((note, index) => {
      playNote(note, nextChord, 7.7, 0.028 * cue.warmth, pad, (index - 1.5) * 0.33);
    });
    for (const [offset, voice, volume] of cue.piano) {
      const octave = brightVoicing && voice < 2 ? 12 : 0;
      playNote(chord.upper[voice] + 12 + octave, nextChord + offset, 2.2, volume, piano, (voice - 1.5) * 0.24);
    }

    chordIndex = (chordIndex + 1) % chords.length;
    nextChord += chordLength;
  }

  function setAudible(audible: boolean) {
    if (audible === (timer !== undefined)) return;
    const now = context.currentTime;
    if (audible) {
      output.gain.setTargetAtTime(0.68, now, 0.12);
      nextChord = now + 0.035;
      schedule();
      timer = setInterval(schedule, 100);
    } else {
      clearInterval(timer);
      timer = undefined;
      output.gain.setTargetAtTime(0, now, 0.03);
      for (const voice of voices) voice.stop(now + fadeOut);
    }
  }

  setScene(act, identity);
  return {
    ready: context.resume(),
    setScene,
    setAudible,
    dispose() {
      setAudible(false);
      setTimeout(() => void context.close().catch(() => {}), fadeOut * 1000);
    },
  };
}
