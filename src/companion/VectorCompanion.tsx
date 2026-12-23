import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { CreatureRig, CreatureShape } from '@/world/types';
import { ANCHORS, type Anchors } from './anchors';
import { parts } from './parts';
import { shade } from './color';
import type { CompanionProps, Mood } from './types';
import { companionRenderers } from './types';
import { wearLayers, wornSlots } from '@/wardrobe/render';

const INK = '#1F2340';

function Body({ shape, c }: { shape: CreatureShape; c: CreatureRig['colors'] }): JSX.Element {
  const feet = shade(c.body, -0.15);
  switch (shape) {
    case 'tall':
      return (
        <g>
          <ellipse cx="78" cy="182" rx="15" ry="8" fill={feet} />
          <ellipse cx="122" cy="182" rx="15" ry="8" fill={feet} />
          <ellipse cx="100" cy="120" rx="52" ry="66" fill={c.body} />
          <ellipse cx="100" cy="146" rx="32" ry="34" fill={c.belly} />
        </g>
      );
    case 'blob':
      return (
        <g>
          <path d="M34 174 Q30 70 100 64 Q170 70 166 174 Q150 186 132 176 Q116 188 100 178 Q84 188 68 176 Q50 186 34 174z" fill={c.body} />
          <ellipse cx="100" cy="150" rx="40" ry="22" fill={c.belly} opacity=".8" />
        </g>
      );
    case 'boxy':
      return (
        <g>
          <rect x="66" y="168" width="22" height="16" rx="6" fill={feet} />
          <rect x="112" y="168" width="22" height="16" rx="6" fill={feet} />
          <rect x="42" y="56" width="116" height="118" rx="28" fill={c.body} />
          <rect x="62" y="76" width="76" height="52" rx="16" fill={INK} opacity=".88" />
          <rect x="70" y="138" width="60" height="28" rx="10" fill={c.belly} />
        </g>
      );
    case 'owl':
      return (
        <g>
          <path d="M82 178 l-6 8 M88 180 l0 8 M118 180 l0 8 M124 178 l6 8" stroke={c.detail} stroke-width="4" stroke-linecap="round" />
          <ellipse cx="100" cy="120" rx="58" ry="64" fill={c.body} />
          <ellipse cx="100" cy="146" rx="36" ry="34" fill={c.belly} />
          <path d="M84 140 q6 6 12 0 M104 140 q6 6 12 0 M94 156 q6 6 12 0" stroke={shade(c.belly, -0.2)} stroke-width="3" fill="none" stroke-linecap="round" />
        </g>
      );
    default:
      return (
        <g>
          <ellipse cx="74" cy="176" rx="16" ry="9" fill={feet} />
          <ellipse cx="126" cy="176" rx="16" ry="9" fill={feet} />
          <ellipse cx="100" cy="118" rx="62" ry="60" fill={c.body} />
          <ellipse cx="100" cy="140" rx="38" ry="34" fill={c.belly} />
        </g>
      );
  }
}

function Face({ mood, a, shape, blink, c }: { mood: Mood; a: Anchors; shape: CreatureShape; blink: boolean; c: CreatureRig['colors'] }): JSX.Element {
  const lx = 100 - a.eyeDX;
  const rx = 100 + a.eyeDX;
  const screen = shape === 'boxy';
  const eyeWhite = screen ? '#7CF3FF' : '#fff';
  const closed = mood === 'sleepy' || mood === 'cheer' || blink;
  const hasBeak = shape === 'owl';

  const eyes = closed ? (
    mood === 'cheer' ? (
      <path d={`M${lx - 11} ${a.eyeY + 4} q11 -14 22 0 M${rx - 11} ${a.eyeY + 4} q11 -14 22 0`} stroke={screen ? eyeWhite : INK} stroke-width="5" fill="none" stroke-linecap="round" />
    ) : (
      <path d={`M${lx - 12} ${a.eyeY} q12 8 24 0 M${rx - 12} ${a.eyeY} q12 8 24 0`} stroke={screen ? eyeWhite : INK} stroke-width="4.5" fill="none" stroke-linecap="round" />
    )
  ) : screen ? (
    <g fill={eyeWhite}>
      <rect x={lx - 9} y={a.eyeY - 12} width="18" height="24" rx="8" />
      <rect x={rx - 9} y={a.eyeY - 12} width="18" height="24" rx="8" />
    </g>
  ) : (
    <g>
      {shape === 'owl' && (
        <g fill={shade(c.belly, 0.3)}>
          <circle cx={lx} cy={a.eyeY} r={a.eyeR + 6} />
          <circle cx={rx} cy={a.eyeY} r={a.eyeR + 6} />
        </g>
      )}
      <circle cx={lx} cy={a.eyeY} r={a.eyeR} fill={eyeWhite} />
      <circle cx={rx} cy={a.eyeY} r={a.eyeR} fill={eyeWhite} />
      <g class="cp-look">
        <circle cx={lx + 2} cy={a.eyeY + 2} r={a.eyeR * 0.53} fill={INK} />
        <circle cx={rx - 2} cy={a.eyeY + 2} r={a.eyeR * 0.53} fill={INK} />
        <circle cx={lx + 5} cy={a.eyeY - 2} r={a.eyeR * 0.2} fill="#fff" />
        <circle cx={rx + 1} cy={a.eyeY - 2} r={a.eyeR * 0.2} fill="#fff" />
      </g>
      {mood === 'curious' && <path d={`M${rx - 12} ${a.eyeY - a.eyeR - 8} q12 -8 24 0`} stroke={INK} stroke-width="4" fill="none" stroke-linecap="round" />}
      {mood === 'comfort' && (
        <path d={`M${lx - 12} ${a.eyeY - a.eyeR - 4} q12 -6 24 -2 M${rx - 12} ${a.eyeY - a.eyeR - 6} q12 -4 24 2`} stroke={INK} stroke-width="3.5" fill="none" stroke-linecap="round" />
      )}
    </g>
  );

  const m = a.mouthY + (hasBeak ? 8 : 0);
  const mouthInk = screen ? eyeWhite : INK;
  let mouth: JSX.Element;
  if (mood === 'happy' || mood === 'cheer') {
    mouth = (
      <g>
        <path d={`M84 ${m} q16 18 32 0z`} fill={mouthInk} />
        {!screen && <path d={`M92 ${m + 7} q8 5 16 0`} fill="#FF6F91" />}
      </g>
    );
  } else if (mood === 'curious') {
    mouth = <ellipse cx="100" cy={m + 4} rx="6" ry="7" fill={mouthInk} />;
  } else if (mood === 'sleepy') {
    mouth = <ellipse cx="100" cy={m + 4} rx="5" ry="3" fill={mouthInk} />;
  } else {
    mouth = <path d={`M90 ${m + 2} q10 8 20 0`} stroke={mouthInk} stroke-width="4" fill="none" stroke-linecap="round" />;
  }

  return (
    <g>
      {eyes}
      {!screen && (
        <g fill="#FF8FB1" opacity=".75">
          <ellipse cx={100 - a.eyeDX - 14} cy={a.cheekY} rx="9" ry="5" />
          <ellipse cx={100 + a.eyeDX + 14} cy={a.cheekY} rx="9" ry="5" />
        </g>
      )}
      {!hasBeak && mouth}
      {hasBeak && (mood === 'happy' || mood === 'cheer') && <path d={`M86 ${m + 4} q14 10 28 0`} stroke={INK} stroke-width="3" fill="none" stroke-linecap="round" />}
      {mood === 'sleepy' && (
        <text x="150" y="60" font-size="22" font-weight="700" fill={INK} opacity=".55" font-family="Rubik, sans-serif">
          z
        </text>
      )}
    </g>
  );
}

/** Draws a creature from its pack description, with moods, blinking and tap reactions. */
export function VectorCompanion({ creature, mood, size, pokes = 0, still, label, worn }: CompanionProps) {
  const { rig } = creature;
  const a = ANCHORS[rig.shape];
  const [blink, setBlink] = useState(false);
  const [bounce, setBounce] = useState(0);

  useEffect(() => {
    if (still || mood === 'sleepy') return;
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      timer = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        loop();
      }, 2200 + Math.random() * 2600);
    };
    loop();
    return () => clearTimeout(timer);
  }, [still, mood]);

  useEffect(() => {
    if (pokes > 0) setBounce((b) => b + 1);
  }, [pokes]);

  const wearing = wornSlots(worn, rig.parts);
  const layers = rig.parts
    .map((id) => ({ id, part: parts.get(id) }))
    .filter((p) => p.part && !(p.part.hideWhenWearing ?? []).some((slot) => wearing.has(slot)));
  const back = layers.filter((p) => p.part!.layer === 'back');
  const front = layers.filter((p) => p.part!.layer === 'front');

  return (
    <svg
      class={`companion ${still ? '' : 'cp-alive'} cp-mood-${mood}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={label ?? `${creature.name}, ${creature.species}`}
    >
      <ellipse cx="100" cy="190" rx="58" ry="8" fill="#000" opacity=".12" />
      <g key={bounce} class={bounce ? 'cp-squish' : ''}>
        <g class="cp-bob">
          {back.map((p) => (
            <g key={p.id}>{p.part!.draw(rig.colors, a)}</g>
          ))}
          <Body shape={rig.shape} c={rig.colors} />
          <Face mood={mood} a={a} shape={rig.shape} blink={blink} c={rig.colors} />
          {front.map((p) => (
            <g key={p.id}>{p.part!.draw(rig.colors, a)}</g>
          ))}
          {wearLayers(worn, rig.parts, a)}
        </g>
      </g>
    </svg>
  );
}

companionRenderers.register('vector', VectorCompanion);
