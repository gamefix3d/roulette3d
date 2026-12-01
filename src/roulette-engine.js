export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function colorOf(n) {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

function betKey(type, value) {
  if (Array.isArray(value)) return `${type}:${[...value].sort((a, b) => a - b).join(',')}`;
  return `${type}:${value ?? ''}`;
}

export function formatBetLabel(bet) {
  switch (bet.type) {
    case 'straight': return `#${bet.value}`;
    case 'split': return `Split ${bet.value.join('/')}`;
    case 'street': return `Street ${bet.value[0]}–${bet.value[bet.value.length - 1]}`;
    case 'corner': return `Corner ${bet.value.join('/')}`;
    case 'sixline': return `Six Line ${bet.value[0]}–${bet.value[bet.value.length - 1]}`;
    case 'dozen1': return '1st 12';
    case 'dozen2': return '2nd 12';
    case 'dozen3': return '3rd 12';
    case 'col1': return 'Col 1 (2:1)';
    case 'col2': return 'Col 2 (2:1)';
    case 'col3': return 'Col 3 (2:1)';
    case 'low': return '1–18';
    case 'high': return '19–36';
    default: return bet.type.toUpperCase();
  }
}

export function evaluateBet(bet, n) {
  const col = colorOf(n);
  switch (bet.type) {
    case 'straight': return n === bet.value ? bet.amount * 36 : 0;
    case 'split': return Array.isArray(bet.value) && bet.value.includes(n) ? bet.amount * 18 : 0;
    case 'street': return Array.isArray(bet.value) && bet.value.includes(n) ? bet.amount * 12 : 0;
    case 'corner': return Array.isArray(bet.value) && bet.value.includes(n) ? bet.amount * 9 : 0;
    case 'sixline': return Array.isArray(bet.value) && bet.value.includes(n) ? bet.amount * 6 : 0;
    case 'red': return col === 'red' ? bet.amount * 2 : 0;
    case 'black': return col === 'black' ? bet.amount * 2 : 0;
    case 'even': return n > 0 && n % 2 === 0 ? bet.amount * 2 : 0;
    case 'odd': return n > 0 && n % 2 === 1 ? bet.amount * 2 : 0;
    case 'low': return n >= 1 && n <= 18 ? bet.amount * 2 : 0;
    case 'high': return n >= 19 && n <= 36 ? bet.amount * 2 : 0;
    case 'dozen1': return n >= 1 && n <= 12 ? bet.amount * 3 : 0;
    case 'dozen2': return n >= 13 && n <= 24 ? bet.amount * 3 : 0;
    case 'dozen3': return n >= 25 && n <= 36 ? bet.amount * 3 : 0;
    case 'col1': return n > 0 && n % 3 === 1 ? bet.amount * 3 : 0;
    case 'col2': return n > 0 && n % 3 === 2 ? bet.amount * 3 : 0;
    case 'col3': return n > 0 && n % 3 === 0 ? bet.amount * 3 : 0;
    default: return 0;
  }
}

export class RouletteGame {
  constructor(bankroll = 1000) {
    this.bankroll = bankroll;
    this.bets = [];
    this.lastBets = [];
    this.betStack = [];
    this.history = [];
  }

  placeBet(type, value = null, amount = 10, pos = null) {
    if (amount <= 0 || amount > this.bankroll) return false;
    const normalized = Array.isArray(value) ? [...value].sort((a, b) => a - b) : value;
    const key = betKey(type, normalized);
    this.bankroll -= amount;
    const existing = this.bets.find((b) => b.key === key);
    if (existing) {
      existing.amount += amount;
      if (pos && !existing.pos) existing.pos = pos;
    } else {
      this.bets.push({ key, type, value: normalized, amount, pos });
    }
    this.betStack.push({ key, amount });
    return true;
  }

  undoLastBet() {
    const last = this.betStack.pop();
    if (!last) return false;
    const idx = this.bets.findIndex((b) => b.key === last.key);
    if (idx === -1) return false;
    this.bets[idx].amount -= last.amount;
    this.bankroll += last.amount;
    if (this.bets[idx].amount <= 0) this.bets.splice(idx, 1);
    return true;
  }

  doubleBets() {
    const needed = this.totalBet();
    if (needed <= 0 || needed > this.bankroll) return false;
    this.bankroll -= needed;
    for (const b of this.bets) {
      this.betStack.push({ key: b.key, amount: b.amount });
      b.amount *= 2;
    }
    return true;
  }

  rebet() {
    if (this.lastBets.length === 0) return false;
    const needed = this.lastBets.reduce((s, b) => s + b.amount, 0);
    if (needed > this.bankroll) return false;
    for (const b of this.lastBets) {
      this.placeBet(b.type, b.value, b.amount, b.pos);
    }
    return true;
  }

  clearBets() {
    for (const b of this.bets) this.bankroll += b.amount;
    this.bets = [];
    this.betStack = [];
  }

  totalBet() {
    return this.bets.reduce((s, b) => s + b.amount, 0);
  }

  spin(forcedNumber = null) {
    const number = forcedNumber !== null ? forcedNumber : Math.floor(Math.random() * 37);
    const totalBet = this.totalBet();
    let totalReturn = 0;
    for (const b of this.bets) {
      totalReturn += evaluateBet(b, number);
    }
    this.bankroll += totalReturn;
    const net = totalReturn - totalBet;
    const result = { number, color: colorOf(number), totalBet, totalReturn, net };
    this.history.unshift(result);
    if (this.bets.length > 0) {
      this.lastBets = this.bets.map((b) => ({ ...b }));
    }
    this.bets = [];
    this.betStack = [];
    return result;
  }
}
