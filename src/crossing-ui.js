import { Crossing, columns, rows, rocks, size, distance, cellLabel } from './crossing.js';
import { getPreset } from './presets.js';

export function showCrossing(panel, presetId, onHome) {
  let game = new Crossing(presetId);
  let timer;
  const get = id => panel.querySelector('#' + id);
  const board = get('hex-board');
  const tileButtons = [];
  board.replaceChildren();
  for (let row = 0; row < rows; row++) {
    const line = document.createElement('div');
    line.className = 'hex-row';
    for (let col = 0; col < columns; col++) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.dataset.cell = row * columns + col;
      line.append(tile);
      tileButtons.push(tile);
    }
    board.append(line);
  }

  function paintBoard(active, playerTurn) {
    const possible = playerTurn && !game.moved ? game.paths() : new Map();
    for (const [cell, tile] of tileButtons.entries()) {
      const unit = game.at(cell);
      const action = playerTurn && game.canHit(unit) ? 'attack' : playerTurn && game.canHeal(unit) ? 'heal' :
        possible.has(cell) ? 'move' : '';
      tile.dataset.order = action;
      tile.className = [
        'hex',
        unit?.side ?? '',
        unit === active ? 'current' : '',
        action,
        rocks.has(cell) ? 'rock' : '',
      ].filter(Boolean).join(' ');
      const detail = unit ? unit.name + ', ' + size(unit) + ' в строю, ' + unit.hp + ' ОЗ' :
        rocks.has(cell) ? 'завал' : 'пустая клетка';
      const command = {
        move: 'Перейти',
        heal: 'Вылечить',
        attack: 'Атаковать',
      }[action] ?? '';
      const effect = action === 'attack' ? 'Урон: ' + Math.min(unit.hp, game.damage(unit)) :
        action === 'heal' ? 'Восстановление: ' + Math.min(12, unit.maxHp - unit.hp) : '';
      tile.title = [
        cellLabel(cell),
        detail,
        command,
        effect,
      ].filter(Boolean).join(' · ');
      tile.setAttribute('aria-label', tile.title);
      tile.innerHTML = unit
        ? '<span aria-hidden="true" class="pawn face-' + unit.portrait + '"></span><b class="stack-count">' + size(unit) +
          '</b><span class="tile-hp"><i style="width:' + Math.ceil(100 * unit.hp / unit.maxHp) + '%"></i></span>'
        : rocks.has(cell) ? '<span class="rubble">▧</span>' : '<small>' + cellLabel(cell) + '</small>';
    }
  }

  function render() {
    const active = game.active;
    const playing = game.status === 'playing';
    const playerTurn = playing && active.side === 'ally';
    const preset = getPreset(presetId);
    get('cross-inspect').textContent = '';
    get('cross-round').textContent = String(game.round).padStart(2, '0');
    get('cross-turn').textContent = !playing ? 'Бой окончен' : playerTurn ? 'Твой ход · Караван' : 'Ход противника';
    get('cross-unit').textContent = !playing ? 'Переправа' : active.name;
    panel.dataset.turn = playerTurn ? 'ally' : 'enemy';
    get('cross-stats').textContent = !playing ? 'Профиль курьера · ' + preset.name :
      size(active) + ' в строю · ' + active.hp + ' ОЗ · урон ' + size(active) * active.power +
      ' · дальность ' + active.range + (active.id === 'courier' ? ' · ' + preset.name : '');
    get('cross-prompt').textContent = !playing ? '' : !playerTurn ? 'Противник выбирает приказ…' :
      (game.moved ? 'Отряд уже переместился. ' : 'Нажми на свободную светлую клетку, чтобы перейти. ') +
      'Выбери цель с красной рамкой для атаки или заверши ход обороной.' +
      (active.id === 'medics' ? ' Зелёный крест отмечает союзников для перевязки. Аптечек: ' + game.medkits + '.' : '');
    get('cross-guard').disabled = !playerTurn;
    get('cross-queue').replaceChildren();
    for (let i = 0; i < game.units.length; i++) {
      const unit = game.units[(game.cursor + i) % game.units.length];
      if (!unit.hp) {
        continue;
      }
      const chip = document.createElement('span');
      chip.className = 'queue-unit ' + unit.side;
      chip.textContent = unit.name;
      get('cross-queue').append(chip);
    }
    paintBoard(active, playerTurn);
    get('cross-log').replaceChildren(...game.log.slice(0, 5).map(message => {
      const line = document.createElement('li');
      line.textContent = message;
      return line;
    }));
    get('cross-result').hidden = playing;
    if (!playing) {
      const allyCount = game.units.filter(unit => unit.side === 'ally').reduce((total, unit) => total + size(unit), 0);
      get('cross-result-title').textContent = game.status === 'won' ? 'Караван прошёл переправу' : 'Переправа потеряна';
      get('cross-result-text').textContent = game.status === 'won'
        ? 'Грузовики добрались до Новака. В строю ' + allyCount + ' из 6. Раундов: ' + game.round + '.'
        : 'Эскорт выбыл. Можно переиграть только битву у русла.';
      get('cross-result').scrollIntoView({ block: 'center' });
    } else if (!playerTurn) {
      timer = setTimeout(() => {
        game.enemyTurn();
        render();
      }, 500);
    }
  }

  function inspect(event) {
    const tile = event.target.closest('[data-cell]');
    if (tile) {
      get('cross-inspect').textContent = tile.title;
    }
  }
  board.onpointerover = inspect;
  board.onfocusin = inspect;
  board.onclick = event => {
    const tile = event.target.closest('[data-cell]');
    if (!tile || game.status !== 'playing' || game.active.side !== 'ally') {
      return;
    }
    const cell = Number(tile.dataset.cell);
    if (game.act(tile.dataset.order, cell)) {
      render();
    } else {
      const unit = game.at(cell);
      const hint = unit && unit.side === 'enemy' ? 'До цели ' + distance(game.active.cell, cell) +
        ', дальность атаки ' + game.active.range + '.' : rocks.has(cell) ? 'Завал преграждает путь.' : '';
      get('cross-prompt').textContent = tile.title + '. ' + hint;
    }
  };
  get('cross-guard').onclick = () => {
    if (game.active.side === 'ally' && game.act('guard')) {
      render();
    }
  };
  get('cross-retry').onclick = () => {
    clearTimeout(timer);
    game = new Crossing(presetId);
    render();
    panel.scrollIntoView({ block: 'start' });
  };
  const leave = () => {
    clearTimeout(timer);
    onHome();
  };
  get('cross-home').onclick = leave;
  get('leave-crossing').onclick = leave;
  render();
}
