import { useCallback, useEffect, useRef, useState } from 'react';
import { GARDEN_RADIUS } from '../shared/garden.js';
import { starterGarden } from '../shared/starterGarden.js';
import { digUpFlower, loadGarden, plantFlower, replaceGarden } from './garden.js';
import { ChevronIcon, DigIcon, LilyIcon, LisianthusIcon, MoonIcon, SoundOffIcon, SoundOnIcon, SunIcon } from './icons.jsx';
import { moonPhase } from './moonPhase.js';
import { GUST_LENGTH, reducedMotion } from './scene/shared.js';
import { setSound, soundOn, whoosh } from './sound.js';
import World from './scene/World.jsx';

const TOOLS = [
  { id: 'lily', color: 'White ', label: 'lily', Icon: LilyIcon },
  { id: 'lisianthus', color: 'Purple ', label: 'lisianthus', Icon: LisianthusIcon },
  { id: 'dig', label: 'Dig up', Icon: DigIcon },
];
const SIZES = [
  { id: 'tiny', label: 'Tiny' },
  { id: 'tall', label: 'Tall' },
  { id: 'towering', label: 'Towering' },
];
const TAP = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
const NAMES = { lily: 'white lily', lisianthus: 'purple lisianthus' };

function Choices({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="choices">
      <legend className="sr-only">{legend}</legend>
      {options.map(({ id, color, label, Icon }) => (
        <label key={id} className="choice">
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
          <span>{Icon && <Icon />}<b>{color && <i>{color}</i>}{label}</b></span>
        </label>
      ))}
    </fieldset>
  );
}

export default function App() {
  const [night, setNight] = useState(document.documentElement.dataset.theme === 'night');
  const [sound, setSoundState] = useState(soundOn);
  const [flowers, setFlowers] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [tool, setTool] = useState('lily');
  const [size, setSize] = useState('tall');
  const [notice, setNotice] = useState(null); // { text, undo? }
  const [leaving, setLeaving] = useState([]); // flowers the wind is carrying off
  const [ribbon, setRibbon] = useState(true); // the controls along the bottom
  const [changing, setChanging] = useState(false);
  const sprouting = useRef(new Map()); // flower id -> seconds to wait before it grows
  const beingDug = useRef(new Set());

  const load = useCallback(() => {
    setLoadError(null);
    loadGarden().then(setFlowers, (err) => setLoadError(err.message));
  }, []);
  useEffect(load, [load]);

  const switchTheme = () => {
    try {
      localStorage.setItem('garden-theme', night ? 'day' : 'night');
    } catch { /* storage is blocked; the choice just won't be remembered */ }
    setNight(!night);
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  const plant = async (wish, message) => {
    try {
      const flower = await plantFlower(wish);
      sprouting.current.set(flower.id, 0);
      setFlowers((all) => [...all, flower]);
      setNotice(message ? { text: message } : null);
    } catch (err) {
      setNotice({ text: err.message });
    }
  };

  const plantSomewhere = () => {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (GARDEN_RADIUS - 3);
    plant({ kind: tool, size, x: Math.cos(angle) * r, z: Math.sin(angle) * r }, `Planted a ${NAMES[tool]}.`);
  };

  useEffect(() => {
    if (!leaving.length) return;
    const timer = setTimeout(() => setLeaving([]), GUST_LENGTH * 1000);
    return () => clearTimeout(timer);
  }, [leaving]);

  const swapGarden = async (wanted, then) => {
    setChanging(true);
    try {
      then(await replaceGarden(wanted));
    } catch (err) {
      setNotice({ text: err.message });
    } finally {
      setChanging(false);
    }
  };

  const regrow = (wanted, message) =>
    swapGarden(wanted, (grown) => {
      // Flowers come up in a ripple from the middle of the garden.
      for (const f of grown) sprouting.current.set(f.id, Math.hypot(f.x, f.z) * 0.14);
      setFlowers(grown);
      setNotice({ text: message });
    });

  const clear = () => {
    const before = flowers;
    swapGarden([], () => {
      if (!reducedMotion.matches) setLeaving(before);
      whoosh();
      setFlowers([]);
      setNotice({
        text: 'The wind cleared the garden.',
        undo: () => {
          setNotice(null);
          regrow(before, 'Your flowers are back.');
        },
      });
    });
  };
  const isClear = flowers?.length === 0;

  const dig = async (flower) => {
    if (beingDug.current.has(flower.id)) return;
    beingDug.current.add(flower.id);
    document.body.style.cursor = '';
    try {
      await digUpFlower(flower.id);
      setFlowers((all) => all.filter((f) => f.id !== flower.id));
      const { id, ...same } = flower; // the seed goes along, so undo regrows the identical flower
      setNotice({
        text: `Dug up a ${NAMES[flower.kind]}.`,
        undo: () => {
          setNotice(null); // a second click can't replant it twice
          plant(same, `Replanted the ${NAMES[flower.kind]}.`);
        },
      });
    } catch (err) {
      setNotice({ text: err.message });
    } finally {
      beingDug.current.delete(flower.id);
    }
  };

  return (
    <>
      <main className="world">
        <World
          night={night}
          flowers={flowers ?? []}
          leaving={leaving}
          sprouting={sprouting.current}
          tool={ribbon ? tool : 'look'}
          onPlant={(x, z) => flowers && plant({ kind: tool, size, x, z })}
          onDig={dig}
        />
      </main>

      <header className="top">
        <div>
          <h1>The Unlikely Garden</h1>
          {flowers && (
            <p>
              {isClear ? 'No flowers' : `${flowers.length} ${flowers.length === 1 ? 'flower' : 'flowers'}`}
              {night && ` under tonight’s ${moonPhase().name}`}
            </p>
          )}
        </div>
        <div className="switches">
          <button
            type="button"
            className="switch"
            aria-label={sound ? 'Mute sounds' : 'Unmute sounds'}
            title={sound ? 'Mute sounds' : 'Unmute sounds'}
            onClick={() => { setSound(!sound); setSoundState(!sound); }}
          >
            {sound ? <SoundOnIcon /> : <SoundOffIcon />}
          </button>
          <button type="button" className="switch" onClick={switchTheme}>
            {night ? <SunIcon /> : <MoonIcon />}
            <span>{night ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </header>

      <div className="bottom">
        <div className="notice" role="status">
          {notice ? (
            <p>
              {notice.text}
              {notice.undo && <button type="button" onClick={notice.undo}>Undo</button>}
            </p>
          ) : ribbon && !loadError && (
            <p>{tool === 'dig' ? `${TAP} a bloom to dig it up` : `${TAP} the grass to plant${isClear ? '' : ', or a bloom to set its petals loose'}`}</p>
          )}
        </div>
        {loadError ? (
          <div className="tray" role="alert">
            <p className="hint">{loadError}</p>
            <button type="button" className="plain" onClick={load}>Try again</button>
          </div>
        ) : ribbon && (
          <div className="tray">
            <Choices legend="What to do" name="tool" options={TOOLS} value={tool} onChange={setTool} />
            {tool !== 'dig' && (
              <>
                <Choices legend="Flower size" name="size" options={SIZES} value={size} onChange={setSize} />
                <button type="button" className="plain" onClick={plantSomewhere} disabled={!flowers}>Plant anywhere</button>
              </>
            )}
            <button
              type="button"
              className="plain sweep"
              disabled={!flowers || changing}
              onClick={isClear ? () => regrow(starterGarden(), 'The garden is back to how it began.') : clear}
            >
              {isClear ? 'Reset the garden' : 'Clear the garden'}
            </button>
          </div>
        )}
        {!loadError && (
          <button type="button" className="switch toggle" aria-expanded={ribbon} onClick={() => setRibbon(!ribbon)}>
            <ChevronIcon up={!ribbon} />
            <span>{ribbon ? 'Hide controls' : 'Show controls'}</span>
          </button>
        )}
      </div>
    </>
  );
}
