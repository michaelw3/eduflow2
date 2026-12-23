import { CoinIcon, FlameIcon, Icon, TicketIcon } from './icons';
import { soundOn } from '@/core/audio/sound';
import { toggleSound } from '@/app/state';
import { wallet } from '@/core/wallet';
import { PREVIEW } from '@/app/version';

/** Coins, tickets, streak and the sound switch. Balances come from the rewards in the event log. */
export function TopBar({ streak, greeting }: { streak: number; greeting?: string }) {
  const { coins, tickets } = wallet.value;
  return (
    <div class="row between wrap" style={{ gap: '8px' }}>
      {greeting && <div class="big-title tablet-only">{greeting}</div>}
      <div class="row">
        <div class="pill" aria-label={`${coins} מטבעות`}>
          <CoinIcon />
          {PREVIEW ? '∞' : coins}
        </div>
        <div class="pill" aria-label={`${tickets} כרטיסים`}>
          <TicketIcon />
          {tickets}
        </div>
      </div>
      <div class="row">
        {streak > 0 && (
          <div class="pill flame">
            <FlameIcon />
            {streak === 1 ? 'יום ראשון ברצף' : `${streak} ימים ברצף`}
          </div>
        )}
        <button class="icon-btn" aria-label={soundOn.value ? 'כיבוי צלילים' : 'הפעלת צלילים'} aria-pressed={!soundOn.value} onClick={() => void toggleSound()}>
          <Icon name={soundOn.value ? 'soundOn' : 'soundOff'} />
        </button>
      </div>
    </div>
  );
}
