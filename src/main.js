import './style.css';
import { showEndgame } from './endgame.js';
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
    updateUI();
  } else showToast('Insufficient bankroll');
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
  })
);

document.querySelectorAll('[data-bet]').forEach((b) =>
  b.addEventListener('click', () => {
    if (isSpinning) return;
    const [type, val] = b.dataset.bet.split(':');
    if (game.placeBet(type, val !== undefined ? Number(val) : null, chip)) {
      updateUI();
    } else showToast('Insufficient bankroll');
  })
);

$('btn-straight').addEventListener('click', () => {
  if (isSpinning) return;
  const n = Math.max(0, Math.min(36, Number($('straight-num').value) || 0));
  if (game.placeBet('straight', n, chip)) updateUI();
  else showToast('Insufficient bankroll');
});

$('btn-clear').addEventListener('click', () => {
  if (isSpinning) return;
  game.clearBets();
  updateUI();
});

$('btn-undo').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.undoLastBet()) updateUI();
});

$('btn-rebet').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.rebet()) updateUI();
  else showToast('Cannot rebet');
});

$('btn-double').addEventListener('click', () => {
  if (isSpinning) return;
  if (game.doubleBets()) updateUI();
  else showToast('Insufficient bankroll to double');
});

$('btn-spin').addEventListener('click', async () => {
  if (isSpinning || game.totalBet() === 0) return;
  isSpinning = true;
  $('status-pill').textContent = 'Spinning…';
  updateUI();
  const res = game.spin();
  await renderer.spinTo(res.number);
  isSpinning = false;
  $('status-pill').textContent = `Landed on ${res.number} (${res.color})`;
  showToast(res.net >= 0 ? `Won $${res.totalReturn}!` : `Result: ${res.number} ${res.color}`);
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
});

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
