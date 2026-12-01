import test from 'node:test';
import assert from 'node:assert/strict';
import { RouletteGame, WHEEL_ORDER, colorOf, evaluateBet } from '../src/roulette-engine.js';

test('wheel has 37 unique pockets 0..36', () => {
  assert.equal(WHEEL_ORDER.length, 37);
  assert.equal(new Set(WHEEL_ORDER).size, 37);
  assert.equal(colorOf(0), 'green');
  assert.equal(colorOf(32), 'red');
  assert.equal(colorOf(15), 'black');
});

test('straight bet pays 35:1 and outside bets pay accurately', () => {
  const g = new RouletteGame(1000);
  assert.equal(g.placeBet('straight', 17, 10), true);
  assert.equal(g.placeBet('black', null, 50), true);
  assert.equal(g.bankroll, 940);

  const res = g.spin(17);
  assert.equal(res.totalReturn, 10 * 36 + 50 * 2);
  assert.equal(g.bankroll, 940 + 460);
});

test('zero beats red/black/even/odd/dozen bets', () => {
  const g = new RouletteGame(500);
  g.placeBet('red', null, 100);
  g.placeBet('even', null, 100);
  g.placeBet('col1', null, 100);
  const res = g.spin(0);
  assert.equal(res.totalReturn, 0);
  assert.equal(g.bankroll, 200);
});

test('clearBets refunds bankroll', () => {
  const g = new RouletteGame(500);
  g.placeBet('red', null, 120);
  g.clearBets();
  assert.equal(g.bankroll, 500);
  assert.equal(g.bets.length, 0);
});

test('dozen, column, even/odd, and low/high bets pay accurately', () => {
  const g = new RouletteGame(1000);
  g.placeBet('even', null, 10);
  g.placeBet('low', null, 10);
  g.placeBet('dozen2', null, 10);
  g.placeBet('col2', null, 10);
  // Number 14: red, even, low (1-18), dozen2 (13-24), col2 (14 % 3 === 2)
  const res = g.spin(14);
  assert.equal(res.totalBet, 40);
  assert.equal(res.totalReturn, 20 + 20 + 30 + 30);
  assert.equal(res.net, 60);
  assert.equal(g.bankroll, 1060);
});

test('rejects invalid bet amounts and accumulates same bet', () => {
  const g = new RouletteGame(100);
  assert.equal(g.placeBet('red', null, 0), false);
  assert.equal(g.placeBet('red', null, 150), false);
  assert.equal(g.placeBet('red', null, 40), true);
  assert.equal(g.placeBet('red', null, 40), true);
  assert.equal(g.bets.length, 1);
  assert.equal(g.bets[0].amount, 80);
});

test('supports split, street, corner, and sixline inside bets with accurate payouts', () => {
  assert.equal(evaluateBet({ type: 'split', value: [17, 20], amount: 10 }, 20), 180);
  assert.equal(evaluateBet({ type: 'split', value: [17, 20], amount: 10 }, 19), 0);
  assert.equal(evaluateBet({ type: 'street', value: [1, 2, 3], amount: 10 }, 2), 120);
  assert.equal(evaluateBet({ type: 'corner', value: [1, 2, 4, 5], amount: 10 }, 5), 90);
  assert.equal(evaluateBet({ type: 'sixline', value: [1, 2, 3, 4, 5, 6], amount: 10 }, 6), 60);
});

test('supports undoLastBet, doubleBets, and rebet', () => {
  const g = new RouletteGame(500);
  g.placeBet('red', null, 20);
  g.placeBet('split', [17, 20], 10);
  assert.equal(g.totalBet(), 30);
  assert.equal(g.undoLastBet(), true);
  assert.equal(g.totalBet(), 20);
  assert.equal(g.doubleBets(), true);
  assert.equal(g.totalBet(), 40);
  assert.equal(g.bankroll, 460);

  g.spin(0); // lose
  assert.equal(g.totalBet(), 0);
  assert.equal(g.rebet(), true);
  assert.equal(g.totalBet(), 40);
  assert.equal(g.bankroll, 420);
});
