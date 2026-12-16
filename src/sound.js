// Chirps are made on the spot, so there are no audio files to load.
const KEY = 'garden-sound';
let context = null;
let on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch { /* storage is blocked; sound starts on */ }

export const soundOn = () => on;

export function setSound(next) {
  on = next;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch { /* the choice just won't be remembered */ }
  wake();
}

// Browsers only allow sound after the visitor has clicked, tapped or pressed a key.
function wake() {
  if (!on) return;
  context ??= new AudioContext();
  if (context.state !== 'running') context.resume().catch(() => {});
}
for (const event of ['pointerup', 'keydown']) window.addEventListener(event, wake);

// A few quick falling whistles. Each chick has its own pitch. 0.16s a note, matching the beak.
export function chirp(notes, id) {
  if (!on || context?.state !== 'running') return;
  for (let i = 0; i < notes; i++) {
    const start = context.currentTime + i * 0.16;
    const pitch = (3500 + (id % 4) * 330) * (0.96 + Math.random() * 0.08);
    const whistle = context.createOscillator();
    const volume = context.createGain();
    whistle.frequency.setValueAtTime(pitch * 0.85, start);
    whistle.frequency.exponentialRampToValueAtTime(pitch * 1.25, start + 0.03);
    whistle.frequency.exponentialRampToValueAtTime(pitch * 0.75, start + 0.11);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.035, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0005, start + 0.12);
    whistle.connect(volume).connect(context.destination);
    whistle.start(start);
    whistle.stop(start + 0.13);
  }
}
