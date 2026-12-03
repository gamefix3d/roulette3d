import './style.css';
import './focus.js';
import { showEndgame } from './endgame.js';
import { sfx } from './sfx.js';
import { RouletteGame, formatBetLabel } from './roulette-engine.js';
import { RouletteRenderer } from './renderer.js';
import { TABLE_THEMES, getTableTheme, loadThemePrefs, saveThemePrefs } from './themes.js';

const $ = (id) => document.getElementById(id);
const game = new RouletteGame(1000);

let chip = 10;
let isSpinning = false;
let toastTimer = null;

const renderer = new RouletteRenderer($('board'), (hit) => {
  if (isSpinning) return;
  if (game.placeBet(hit.type, hit.value, chip, hit.pos)) {
    sfx.play('chips');
    updateUI();
  } else { sfx.play('error', { vol: 0.4 }); showToast('Insufficient bankroll'); }
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

function updateUI() {
  $('bank-pill').textContent = `$${game.bankroll.toLocaleString()}`;
  $('bet-total').textContent = `Bet: $${game.totalBet()}`;
  $('btn-spin').disabled = isSpinning || game.totalBet() === 0;
  $('btn-clear').disabled = isSpinning || game.totalBet() === 0;
  $('btn-undo').disabled = isSpinning || game.bets.length === 0;
  $('btn-double').disabled = isSpinning || game.totalBet() === 0 || game.totalBet() > game.bankroll;
  $('btn-rebet').disabled = isSpinning || game.lastBets.length === 0;

  renderer.syncBets(game.bets);

  const activeEl = $('active-bets');
  activeEl.replaceChildren();
  game.bets.forEach((b) => {
    const tag = document.createElement('span');
    tag.className = 'px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-200 mono';
    tag.textContent = `${formatBetLabel(b)}: $${b.amount}`;
    activeEl.appendChild(tag);
  });

  $('log').replaceChildren();
  game.history.slice(0, 15).forEach((r) => {
    const li = document.createElement('li');
    li.className = 'flex justify-between px-1.5 py-0.5 rounded bg-white/[0.02]';
    const sign = r.net >= 0 ? `+$${r.net}` : `-$${Math.abs(r.net)}`;
    li.innerHTML = `<span>#${r.number} (${r.color})</span><span class="${r.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${sign}</span>`;
    $('log').appendChild(li);
  });
}

document.querySelectorAll('[data-chip]').forEach((b) =>
  b.addEventListener('click', () => {
    chip = Number(b.dataset.chip);
    document.querySelectorAll('[data-chip]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    sfx.play('chip');
  })
);
document.querySelectorAll('[data-chip], [data-bet], #btn-straight, #btn-clear, #btn-undo, #btn-rebet, #btn-double, #btn-spin').forEach((b) => { b.dataset.sfx = 'off'; });

document.querySelectorAll('[data-bet]').forEach((b) =>
  b.addEventListener('click', () => {
    if (isSpinning) return;
    const [type, val] = b.dataset.bet.split(':');
    if (game.placeBet(type, val !== undefined ? Number(val) : null, chip)) {
      sfx.play('chips');
      updateUI();
    } else { sfx.play('error', { vol: 0.4 }); showToast('Insufficient bankroll'); }
  })
);

$('btn-straight').addEventListener('click', () => {
  if (isSpinning) return;
  const n = Math.max(0, Math.min(36, Number($('straight-num').value) || 0));
  if (game.placeBet('straight', n, chip)) { sfx.play('chips'); updateUI(); }
  else { sfx.play('error', { vol: 0.4 }); showToast('Insufficient bankroll'); }
});

$('btn-clear').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.totalBet() > 0) sfx.play('chips', { rate: 0.8, vol: 0.7 });
  game.clearBets();
  updateUI();
});

$('btn-undo').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.undoLastBet()) { sfx.play('chip', { rate: 0.8 }); updateUI(); }
});

$('btn-rebet').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.rebet()) { sfx.play('chips'); updateUI(); }
  else { sfx.play('error', { vol: 0.4 }); showToast('Cannot rebet'); }
});

$('btn-double').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.doubleBets()) { sfx.play('chips'); sfx.play('chip', { delay: 0.12, rate: 1.1 }); updateUI(); }
  else { sfx.play('error', { vol: 0.4 }); showToast('Insufficient bankroll to double'); }
});

function resultSounds(res, straightHit) {
  if (res.net > 0) {
    sfx.play(res.net >= 100 ? 'cash' : 'coin');
    if (straightHit) sfx.play('chime', { delay: 0.2 });
  } else if (res.totalReturn > 0) {
    sfx.play('tick');
  } else {
    sfx.play('bad');
  }
}

async function doSpin(forcedNumber = null) {
  if (isSpinning || game.totalBet() === 0) return;
  isSpinning = true;
  $('status-pill').textContent = 'Spinning…';
  updateUI();
  const bets = game.bets.slice();
  const res = game.spin(forcedNumber);
  const straightHit = bets.some((b) => b.type === 'straight' && b.value === res.number);
  sfx.play('wheel');
  await renderer.spinTo(res.number, (n) => (n === 1 ? sfx.play('tick', { vol: 0.8 }) : sfx.play('clack', { vol: 0.8 })));
  isSpinning = false;
  $('status-pill').textContent = `Landed on ${res.number} (${res.color})`;
  showToast(res.net >= 0 ? `Won $${res.totalReturn}!` : `Result: ${res.number} ${res.color}`);
  resultSounds(res, straightHit);
  if (res.net > 0) {
    showEndgame({
      container: $('board').parentElement,
      outcome: 'round',
      title: `+$${res.net} Win!`,
      subtitle: `Ball landed on ${res.number} (${res.color}) · Payout $${res.totalReturn}`,
      autoHideMs: 2400,
    });
  }
  if (game.bankroll === 0 && game.totalBet() === 0) {
    game.bankroll = 1000;
    showToast('Bankroll refilled to $1,000');
  }
  updateUI();
}
$('btn-spin').addEventListener('click', () => doSpin());
window.__gf3d = { game, spin: (n) => doSpin(n) };

document.querySelectorAll('.tab-btn').forEach((b) =>
  b.addEventListener('click', () => {
    const t = b.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === t)));
    $('panel-play').classList.toggle('hidden', t !== 'play');
    $('panel-play').classList.toggle('flex', t === 'play');
    $('panel-learn').classList.toggle('hidden', t !== 'learn');
    $('panel-learn').classList.toggle('flex', t === 'learn');
  })
);

let prefs = loadThemePrefs();
for (const t of TABLE_THEMES) {
  const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; $('table-theme').appendChild(o);
}
$('table-theme').value = prefs.tableId;
renderer.setTableTheme(getTableTheme(prefs.tableId));
$('table-theme').addEventListener('change', () => {
  prefs = { tableId: $('table-theme').value };
  renderer.setTableTheme(getTableTheme(prefs.tableId));
  saveThemePrefs(prefs);
});

updateUI();
