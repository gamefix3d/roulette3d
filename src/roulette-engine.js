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

export function evaluateBet(bet, n) {
  const col = colorOf(n);
  switch (bet.type) {
    case 'straight': return n === bet.value ? bet.amount * 36 : 0;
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
    this.history = [];
  }

  placeBet(type, value = null, amount = 10) {
    if (amount <= 0 || amount > this.bankroll) return false;
    this.bankroll -= amount;
    const existing = this.bets.find((b) => b.type === type && b.value === value);
    if (existing) existing.amount += amount;
    else this.bets.push({ type, value, amount });
    return true;
  }

  clearBets() {
    for (const b of this.bets) this.bankroll += b.amount;
    this.bets = [];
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
    this.bets = [];
    return result;
  }
}
