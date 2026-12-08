import { Crossing, cellLabel, distance, rocks, size } from '../src/crossing.js';
import { WastelandAdventure } from '../src/adventure.js';
import { presets } from '../src/presets.js';

test('у трёх профилей разные характеристики в дуэли и в отряде', () => {
  for (const [id, preset] of Object.entries(presets)) {
    const adventure = new WastelandAdventure(id);
    adventure.start();
    expect(adventure.player.attack).toBe(preset.attack);
    expect(adventure.player.agility).toBe(preset.agility);
    expect(adventure.player.speed).toBe(preset.speed);
    adventure.reset();
    expect(adventure.player.maxLife).toBe(preset.life);
    const game = new Crossing(id);
    expect([game.active.power, game.active.stride]).toEqual([preset.squadAttack, preset.march]);
  }
});

test('ход по шестиугольникам учитывает занятость, завалы и дальность', () => {
  const battle = new Crossing();
  expect(cellLabel(14)).toBe('A3');
  expect(distance(7, 1)).toBe(1);
  expect(distance(6, 7)).toBeGreaterThan(1);
  const paths = battle.paths();
  for (const cell of [...rocks, ...battle.units.map(unit => unit.cell)]) {
    expect(paths.has(cell)).toBe(false);
  }
  expect(battle.act('move', 3)).toBe(false);
  expect(battle.act('attack', 33)).toBe(false);
  expect(battle.act('move', 16)).toBe(true);
  expect(battle.act('move', 15)).toBe(false);
  expect(battle.act('attack', 19)).toBe(true);
  expect(battle.at(19).hp).toBe(17);
  expect(size(battle.at(19))).toBe(2);
  expect(battle.active.id).toBe('runners');
});

test('оборона действует до следующего хода, разведчик уменьшает только первое попадание за раунд', () => {
  const battle = new Crossing('scout');
  const courier = battle.active;
  battle.act('guard');
  expect(courier.guarding).toBe(true);
  battle.active.cell = 15;
  expect(battle.damage(courier)).toBe(1);
  battle.act('attack', 14);
  expect(courier.hp).toBe(31);
  battle.act('guard');
  expect(battle.active.id).toBe('chief');
  expect(battle.damage(courier)).toBe(5);
  for (let remaining = 3; remaining > 0; remaining--) {
    battle.act('guard');
  }
  expect([
    battle.round,
    battle.active.id,
    courier.guarding,
  ]).toEqual([
    2,
    'courier',
    false,
  ]);
});

test('санитары лечат живой отряд в радиусе двух клеток и тратят аптечку', () => {
  const battle = new Crossing();
  for (let turn = 0; turn < 4; turn++) {
    battle.act('guard');
  }
  const ally = battle.units[0];
  expect(battle.canHeal(ally)).toBe(false);
  ally.hp -= 15;
  expect(battle.act('heal', ally.cell)).toBe(true);
  expect(ally.hp).toBe(ally.maxHp - 3);
  expect(battle.medkits).toBe(1);
  expect(battle.active.id).toBe('lookouts');
});

function friendlyOrder(battle) {
  const enemies = battle.units.filter(unit => unit.side === 'enemy' && unit.hp);
  const nearest = cell => Math.min(...enemies.map(unit => distance(cell, unit.cell)));
  const targets = () => enemies.filter(unit => battle.canHit(unit)).sort((left, right) => left.hp - right.hp);
  const wounded = battle.units.find(unit => battle.canHeal(unit) && unit.maxHp - unit.hp >= 8);
  if (wounded) {
    battle.act('heal', wounded.cell);
    return;
  }
  if (!targets().length) {
    const [cell] = [...battle.paths().keys()].sort((left, right) => nearest(left) - nearest(right));
    if (cell !== undefined) {
      battle.act('move', cell);
    }
  }
  const [target] = targets();
  battle.act(target ? 'attack' : 'guard', target?.cell);
}

test.each(Object.keys(presets))('переправа проходима профилем %s', presetId => {
  const battle = new Crossing(presetId);
  for (let turn = 0; turn < 150 && battle.status === 'playing'; turn++) {
    if (battle.active.side === 'enemy') {
      battle.enemyTurn();
    }
    else {
      friendlyOrder(battle);
    }
  }
  expect(battle.status).toBe('won');
  expect(battle.act('guard')).toBe(false);
});

test('пассивный эскорт проигрывает, поле после поражения блокируется', () => {
  const battle = new Crossing();
  for (let turn = 0; turn < 180 && battle.status === 'playing'; turn++) {
    if (battle.active.side === 'enemy') {
      battle.enemyTurn();
    }
    else {
      battle.act('guard');
    }
  }
  expect(battle.status).toBe('lost');
  expect(battle.enemyTurn()).toBe(false);
});

test('главарь обходит завалы, даже когда за один ход не может приблизиться к стрелкам', () => {
  const battle = new Crossing();
  const chief = battle.units.find(unit => unit.id === 'chief');
  const rangers = battle.units.find(unit => unit.id === 'rangers');
  for (const unit of battle.units) {
    if (unit !== chief && unit !== rangers) {
      unit.hp = 0;
    }
  }
  chief.cell = 4; // E1, два завала отрезают прямой путь к B1.
  rangers.cell = 1;
  battle.cursor = battle.units.indexOf(chief);
  const startingDistance = distance(chief.cell, rangers.cell);
  const firstMoves = battle.paths(chief);
  expect([...firstMoves.keys()].every(cell => distance(cell, rangers.cell) >= startingDistance)).toBe(true);

  const initialHealth = rangers.hp;
  for (let turn = 0; turn < 4 && rangers.hp === initialHealth; turn++) {
    const legalMoves = battle.paths(chief);
    const previousCell = chief.cell;
    expect(battle.enemyTurn()).toBe(true);
    expect(chief.cell === previousCell || legalMoves.has(chief.cell)).toBe(true);
    expect(battle.act('guard')).toBe(true);
  }
  expect(rangers.hp).toBeLessThan(initialHealth);
});
