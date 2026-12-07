const themes = [
  [0, 7, 12, 9, 7, 4, 2, 7],
  [0, 3, 7, 10, 7, 3, 5, 2],
  [0, 4, 7, 11, 14, 11, 9, 7],
  [0, 5, 7, 12, 11, 7, 4, 0],
];

export function playCinemaScore(
  context: AudioContext,
  act: number,
  identity: string,
) {
  const seed = Array.from(identity).reduce(
    (sum, letter) => sum + letter.charCodeAt(0),
    0,
  );
  const root = 110 * 2 ** ((seed % 9) / 12);
  const beat = 0.44 + (seed % 6) * 0.045;
  const theme = themes[act];
  const start = context.currentTime + 0.035;
  const gain = context.createGain();
  gain.connect(context.destination);
  gain.gain.setValueAtTime(0.22, start);
  const notes: OscillatorNode[] = [];
  function note(
    frequency: number,
    offset: number,
    duration: number,
    bass = false,
  ) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const time = start + offset;
    oscillator.type = bass || act === 2 ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.001, time);
    envelope.gain.exponentialRampToValueAtTime(
      bass ? 0.09 : 0.12,
      time + 0.037,
    );
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration);
    oscillator.connect(envelope).connect(gain);
    oscillator.start(time);
    oscillator.stop(time + duration);
    notes.push(oscillator);
  }
  theme.forEach((step, i) =>
    note(root * 2 ** ((12 + step) / 12), i * beat, beat * 1.7),
  );
  note(root, 0, beat * 4);
  note(root * 2 ** (theme[4] / 12), beat * 4, beat * 4);
  return () => {
    for (const note of notes) note.stop();
    gain.disconnect();
  };
}
