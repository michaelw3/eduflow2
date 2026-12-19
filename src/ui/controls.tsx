import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { Icon } from './icons';
import { play } from '@/core/audio/sound';

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      class="toggle"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        play('tap');
        onChange(!checked);
      }}
    />
  );
}

export function Chips<T extends string | number>({ options, value, onChange, label, render }: { options: T[]; value: T | null; onChange: (v: T) => void; label: string; render?: (v: T) => string }) {
  return (
    <div class="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o)}
          class="chip"
          aria-pressed={o === value}
          onClick={() => {
            play('tap');
            onChange(o);
          }}
        >
          {render ? render(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

export function PasswordInput({ id, value, onInput, placeholder, autoFocus, onEnter }: { id: string; value: string; onInput: (v: string) => void; placeholder?: string; autoFocus?: boolean; onEnter?: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div class="row" style={{ position: 'relative' }}>
      <input
        id={id}
        class="input"
        type={show ? 'text' : 'password'}
        inputMode="text"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        dir="ltr"
        style={{ paddingLeft: '56px', textAlign: 'right' }}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
      />
      <button type="button" class="icon-btn" style={{ position: 'absolute', left: '5px', background: 'transparent' }} aria-label={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'} onClick={() => setShow(!show)}>
        <Icon name={show ? 'eyeOff' : 'eye'} />
      </button>
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  // Drawn on the page itself, so no screen's own layout (scrolling area, bottom bar) can hide part of it.
  return createPortal(
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div class="row between">
          <h2 class="title">{title}</h2>
          <button class="link-btn" onClick={onClose}>
            סגירה
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
