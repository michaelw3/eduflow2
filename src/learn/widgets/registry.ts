import type { ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Registry } from '@/core/registry';
import { speak } from '@/core/audio/voice';
import { play } from '@/core/audio/sound';

export type Vars = Record<string, number | string>;

/** Step ids a widget reports; the skill's pack has a mentor line for each ("rest" is optional). */
export type WidgetStep = 'intro' | 'act' | 'rest' | 'result';

export interface WidgetProps {
  vars: Vars;
  /** "learn": the child acts it out step by step. "show": the finished picture (hint 2, solutions). */
  mode: 'learn' | 'show';
  /** Increments when the child presses "next step": the widget does one action for them. */
  auto?: number;
  onStep?: (step: WidgetStep) => void;
}

export interface LearnWidget {
  /** Short name shown above the picture, e.g. "מסגרת עשר". */
  label: string;
  component: ComponentType<WidgetProps>;
}

/**
 * Learn pictures by id. Skills name the widget they use in their pack ("widget": "tenFrame"),
 * so a new kind of picture is one new file plus one register() call.
 */
export const widgets = new Registry<LearnWidget>('learn widgets');

export const num = (v: Vars, k: string) => Number(v[k] ?? 0);

/**
 * Shared step logic: a widget has `total` actions. Each tap (or "next step") does one.
 * `restAt` is the action after which the "rest" line plays (e.g. the ten is full).
 * `say` returns the number to read aloud after an action (count readback).
 */
export function useActions(total: number, restAt: number | null, props: WidgetProps, say?: (k: number) => number | string | null) {
  const show = props.mode === 'show';
  const [n, setN] = useState(show ? total : 0);
  const nRef = useRef(n);
  const act = () => {
    if (show) return;
    const c = nRef.current;
    if (c >= total) return;
    const k = c + 1;
    nRef.current = k;
    setN(k);
    play(k >= total ? 'happy' : 'tap');
    const spoken = say?.(k);
    if (spoken !== null && spoken !== undefined) void speak(String(spoken));
    if (k >= total) props.onStep?.('result');
    else if (restAt !== null && k === restAt) props.onStep?.('rest');
    else if (k === 1) props.onStep?.('act');
  };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!show && total === 0) props.onStep?.('result');
      return;
    }
    act();
  }, [props.auto]);
  return { n, act, done: n >= total, show };
}
