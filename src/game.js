import { Demiurge, Dwarf } from './Player.js';

class Courier extends Demiurge {
  constructor(position) {
    super(position, 'Курьер из Убежища');
    this.description = 'Одинокий странник из подземного убежища. Знает цену каждому патрону.';
  }
}

class Legionary extends Dwarf {
  constructor(position) {
    super(position, 'Легионер Цезаря');
    this.description = 'Боец Легиона, привыкший к рукопашной схватке и длинным переходам.';
  }
}

export function createPlayers() {
  return [new Courier(1), new Legionary(11)];
}

export function play(players, maxRounds = Infinity) {
  const log = [];
  let round = 0;
  while (players.filter((player) => !player.isDead()).length > 1 && round < maxRounds) {
    round += 1;
    const entries = [];
    for (const player of players) {
      if (!player.isDead() && players.some((opponent) => opponent !== player && !opponent.isDead())) {
        entries.push(player.turn(players));
      }
    }
    log.push({ round, entries });
  }
  const survivors = players.filter((player) => !player.isDead());
  return {
    winner: survivors.length === 1 ? survivors[0] : null,
    rounds: round,
    log,
    draw: survivors.length !== 1,
  };
}
