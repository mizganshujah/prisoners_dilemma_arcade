import { exchange } from './c1-exchange.ts';
import { ledger } from './c2-ledger.ts';
import { arena } from './c3-tournament.ts';
import { island } from './c4-island.ts';
import { frontier } from './c5-frontier.ts';
import { staticCh } from './c6-static.ts';
import { longGame } from './c7-long.ts';
import { isDone } from '../ui/state.ts';

export const CHAPTERS = [exchange, ledger, arena, island, frontier, staticCh, longGame];
export const isOpen = (i: number) => i === 0 || isDone(CHAPTERS[i - 1].id);
