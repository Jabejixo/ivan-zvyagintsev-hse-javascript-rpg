import { getPreset } from './presets.js';

export const columns = 7;
export const rows = 5;
export const rocks = new Set([3, 10, 23, 24]);
export const cellLabel = cell => String.fromCharCode(65 + cell % columns) + (1 + Math.floor(cell / columns));

function cube(cell) {
  const row = Math.floor(cell / columns);
  const columnOffset = cell % columns - Math.floor(row / 2);
  return [
    columnOffset,
    row,
    -columnOffset - row,
  ];
}

export function distance(first, second) {
  const start = cube(first);
  return Math.max(...cube(second).map((value, i) => Math.abs(value - start[i])));
}

const cells = Array.from({ length: columns * rows }, (unused, cell) => cell);
const adjacent = cells.map(cell => cells.filter(other => distance(cell, other) === 1));

const squad = (id, name, side, cell, count, vitality, power, range, stride, portrait) => ({
  id,
  name,
  side,
  cell,
  vitality,
  maxHp: count * vitality,
  hp: count * vitality,
  power,
  range,
  stride,
  portrait,
  guarding: false,
  lastDodge: 0,
});
export const size = unit => Math.ceil(unit.hp / unit.vitality);

export class Crossing {
  constructor(presetId = 'regular') {
    const preset = getPreset(presetId);
    this.units = [
      squad('courier', 'Курьер', 'ally', 14, 1, preset.squadLife, preset.squadAttack, 3, preset.march, 0),
      squad('runners', 'Налётчики', 'enemy', 19, 3, 9, 3, 1, 3, 4),
      squad('rangers', 'Стрелки', 'ally', 1, 3, 10, 4, 4, 2, 1),
      squad('chief', 'Главарь', 'enemy', 12, 1, 32, 10, 1, 2, 3),
      squad('medics', 'Санитары', 'ally', 28, 2, 10, 3, 2, 3, 2),
      squad('lookouts', 'Дозорные', 'enemy', 33, 2, 10, 4, 3, 2, 5),
    ];
    this.dodge = preset.dodge;
    this.round = 1;
    this.cursor = 0;
    this.medkits = 2;
    this.moved = false;
    this.status = 'playing';
    this.log = ['Караван у переправы. Первый ход у курьера.'];
  }

  get active() {
    return this.units[this.cursor];
  }
  at(cell) {
    return this.units.find(unit => unit.hp > 0 && unit.cell === cell);
  }

  // Завал или отряд приходится обходить, поэтому считаем шаги по свободным клеткам.
  paths(unit = this.active, limit = unit.stride) {
    const result = new Map([[unit.cell, 0]]);
    const queue = [unit.cell];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      const steps = result.get(current);
      if (steps === limit) {
        continue;
      }
      for (const cell of adjacent[current]) {
        if (result.has(cell) || rocks.has(cell) || this.at(cell)) {
          continue;
        }
        result.set(cell, steps + 1);
        queue.push(cell);
      }
    }
    result.delete(unit.cell);
    return result;
  }

  canHit(target) {
    return Boolean(target?.hp && target.side !== this.active.side &&
      distance(this.active.cell, target.cell) <= this.active.range);
  }

  canHeal(target) {
    return this.active.id === 'medics' && this.medkits > 0 && target?.side === 'ally' &&
      target.hp > 0 && target.hp < target.maxHp && distance(this.active.cell, target.cell) <= 2;
  }

  damage(target) {
    let damage = this.active.power * size(this.active);
    if (target.guarding) {
      damage = Math.ceil(damage / 2);
    }
    if (target.id === 'courier' && target.lastDodge !== this.round) {
      damage = Math.max(1, damage - this.dodge);
    }
    return damage;
  }

  act(command, cell) {
    if (this.status !== 'playing') {
      return false;
    }
    const unit = this.active;
    const target = this.at(cell);
    switch (command) {
      case 'move':
        if (this.moved || !this.paths().has(cell)) {
          return false;
        }
        this.log.unshift(unit.name + ' → ' + cellLabel(cell) + '.');
        unit.cell = cell;
        this.moved = true;
        return true;
      case 'attack': {
        if (!this.canHit(target)) {
          return false;
        }
        const before = size(target);
        const hit = Math.min(target.hp, this.damage(target));
        target.hp -= hit;
        if (target.id === 'courier') {
          target.lastDodge = this.round;
        }
        const lost = before - size(target);
        this.log.unshift(unit.name + ' → ' + target.name + ': −' + hit + ' ОЗ.' +
          (target.hp === 0 ? ' Отряд выбыл.' : lost ? ' Потери: ' + lost + '.' : ''));
        break;
      }
      case 'heal':
        if (!this.canHeal(target)) {
          return false;
        }
        this.medkits--;
        target.hp = Math.min(target.maxHp, target.hp + 12);
        this.log.unshift('Санитары перевязали отряд «' + target.name + '». Здоровье: ' + target.hp + '.');
        break;
      case 'guard':
        unit.guarding = true;
        this.log.unshift(unit.name + ': оборона до следующего хода.');
        break;
      default:
        return false;
    }
    this.endTurn();
    return true;
  }

  endTurn() {
    if (!this.units.some(unit => unit.side === 'enemy' && unit.hp > 0)) {
      this.status = 'won';
    }
    if (!this.units.some(unit => unit.side === 'ally' && unit.hp > 0)) {
      this.status = 'lost';
    }
    if (this.status !== 'playing') {
      return;
    }
    do {
      this.cursor = (this.cursor + 1) % this.units.length;
      if (this.cursor === 0) {
        this.round++;
      }
    } while (this.active.hp === 0);
    this.moved = false;
    this.active.guarding = false;
  }

  moveIntoRange(targets) {
    const unit = this.active;
    const steps = this.paths(unit, Infinity);
    const firingCell = [...steps.keys()].find(cell =>
      targets.some(target => distance(cell, target.cell) <= unit.range));
    if (firingCell === undefined) {
      return;
    }

    // Обход может сначала увести от цели. Восстанавливаем ход от клетки атаки назад.
    let next = firingCell;
    while (steps.get(next) > unit.stride) {
      const previousStep = steps.get(next) - 1;
      next = adjacent[next].find(cell => steps.get(cell) === previousStep);
    }
    this.act('move', next);
  }

  enemyTurn() {
    if (this.status !== 'playing' || this.active.side !== 'enemy') {
      return false;
    }
    const unit = this.active;
    const allies = this.units.filter(target => target.side === 'ally' && target.hp);
    const targetsInReach = () => allies.filter(target => this.canHit(target))
      .sort((first, second) => first.hp - second.hp || distance(unit.cell, first.cell) - distance(unit.cell, second.cell));
    if (!targetsInReach().length) {
      this.moveIntoRange(allies);
    }
    const [target] = targetsInReach();
    return target ? this.act('attack', target.cell) : this.act('guard');
  }
}
