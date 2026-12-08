import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { Axe, Arm, Bow, Knife, LongBow, Staff, StormStaff, Sword, Weapon } from '../src/Weapon.js';
import { Archer, Crossbowman, Demiurge, Dwarf, Mage, Player, Warrior } from '../src/Player.js';
import { createPlayers, play } from '../src/game.js';

describe('Weapon and weapon upgrades', () => {
  test('tracks damage, durability threshold and broken state', () => {
    const weapon = new Weapon('Старый меч', 20, 10, 1);
    expect(weapon.takeDamage(5)).toBe(5);
    expect(weapon.getDamage()).toBe(20);
    weapon.takeDamage(3);
    expect(weapon.getDamage()).toBe(10);
    expect(weapon.takeDamage(50)).toBe(0);
    expect(weapon.getDamage()).toBe(0);
    expect(weapon.isBroken()).toBe(true);
  });

  test('preserves the weapon table and infinite arm durability', () => {
    expect(new Arm()).toMatchObject({
      name: 'Рука',
      attack: 1,
      durability: Infinity,
      range: 1,
    });
    expect(new Bow()).toMatchObject({
      name: 'Лук',
      attack: 10,
      durability: 200,
      range: 3,
    });
    expect(new Sword()).toMatchObject({
      name: 'Меч',
      attack: 25,
      durability: 500,
      range: 1,
    });
    expect(new Knife()).toMatchObject({
      name: 'Нож',
      attack: 5,
      durability: 300,
      range: 1,
    });
    expect(new Staff()).toMatchObject({
      name: 'Посох',
      attack: 8,
      durability: 300,
      range: 2,
    });
    const arm = new Arm();
    arm.takeDamage(500);
    expect(arm.durability).toBe(Infinity);
  });

  test('creates all enhanced weapon classes with their inherited fields', () => {
    expect(new LongBow()).toMatchObject({
      name: 'Длинный лук',
      attack: 15,
      durability: 200,
      range: 4,
    });
    expect(new Axe()).toMatchObject({
      name: 'Секира',
      attack: 27,
      durability: 800,
      range: 1,
    });
    expect(new StormStaff()).toMatchObject({
      name: 'Посох Бури',
      attack: 10,
      durability: 300,
      range: 3,
    });
  });
});

describe('Player attributes and specializations', () => {
  afterEach(() => jest.restoreAllMocks());

  test('sets the base character properties and computes luck and damage', () => {
    const player = new Player(10, 'Путник');
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(player).toMatchObject({
      life: 100,
      magic: 20,
      speed: 1,
      attack: 10,
      agility: 5,
      luck: 10,
      description: 'Игрок',
      position: 10,
      name: 'Путник',
    });
    expect(player.getLuck()).toBeCloseTo(0.6);
    expect(player.getDamage(1)).toBeCloseTo(6.6);
    expect(player.getDamage(2)).toBe(0);
  });

  test('sets the starting attributes of a warrior, archer and mage', () => {
    expect(new Warrior(1, 'Воин')).toMatchObject({
      life: 120,
      magic: 20,
      speed: 2,
      attack: 10,
      agility: 5,
      luck: 10,
      description: 'Воин',
      weapon: { name: 'Меч' },
    });
    expect(new Archer(1, 'Лучник')).toMatchObject({
      life: 80,
      magic: 35,
      attack: 5,
      agility: 10,
      weapon: { name: 'Лук' },
    });
    expect(new Mage(1, 'Маг')).toMatchObject({
      life: 70,
      magic: 100,
      attack: 5,
      agility: 8,
      weapon: { name: 'Посох' },
    });
  });

  test('sets the starting attributes of advanced characters', () => {
    expect(new Dwarf(1, 'Гном')).toMatchObject({
      life: 130,
      attack: 15,
      luck: 20,
      weapon: { name: 'Секира' },
    });
    expect(new Crossbowman(1, 'Арбалетчик')).toMatchObject({
      life: 85,
      attack: 8,
      agility: 20,
      luck: 15,
      weapon: { name: 'Длинный лук' },
    });
    expect(new Demiurge(1, 'Демиург')).toMatchObject({
      life: 80,
      magic: 120,
      attack: 6,
      luck: 12,
      weapon: { name: 'Посох Бури' },
    });
  });

  test('clamps health and reports death', () => {
    const player = new Player(0, 'Путник');
    expect(player.takeDamage(35)).toBe(65);
    expect(player.takeDamage(100)).toBe(0);
    expect(player.isDead()).toBe(true);
  });

  test('uses the archer distance-to-range damage formula', () => {
    const archer = new Archer(0, 'Лучник');
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(archer.getDamage(2)).toBeCloseTo((5 + 10) * 0.6 * 2 / 3);
    expect(archer.getDamage(4)).toBe(0);
  });

  test('warrior can absorb a late hit with magic when lucky', () => {
    const warrior = new Warrior(0, 'Воин');
    warrior.life = 50;
    jest.spyOn(Math, 'random').mockReturnValue(0.9);
    warrior.takeDamage(5);
    expect(warrior.life).toBe(50);
    expect(warrior.magic).toBe(15);
    warrior.magic = 0;
    warrior.takeDamage(7);
    expect(warrior.life).toBe(43);
  });

  test('mage spends mana to halve damage while above half mana', () => {
    const mage = new Mage(0, 'Маг');
    mage.takeDamage(50);
    expect(mage.life).toBe(45);
    expect(mage.magic).toBe(88);
    mage.magic = 50;
    mage.takeDamage(20);
    expect(mage.life).toBe(25);
    expect(mage.magic).toBe(50);
  });

  test('dwarf halves each sixth hit when lucky', () => {
    const dwarf = new Dwarf(0, 'Гном');
    jest.spyOn(Math, 'random').mockReturnValue(0.9);
    for (let hit = 0; hit < 5; hit += 1) {
      dwarf.takeDamage(1);
    }
    dwarf.takeDamage(10);
    expect(dwarf.life).toBe(120);
  });

  test('demiurge increases damage when mana and luck qualify', () => {
    const demiurge = new Demiurge(0, 'Демиург');
    jest.spyOn(Math, 'random').mockReturnValue(0.9);
    const baseDamage = (demiurge.attack + demiurge.weapon.getDamage()) * 1.02 / 1;
    expect(demiurge.getDamage(1)).toBeCloseTo(baseDamage * 1.5);
    demiurge.magic = 0;
    expect(demiurge.getDamage(1)).toBeCloseTo(baseDamage);
  });
});

describe('Combat, movement and weapon wear', () => {
  afterEach(() => jest.restoreAllMocks());

  test('moves in both directions and caps one movement by speed', () => {
    const warrior = new Warrior(6, 'Воин');
    expect(warrior.moveLeft(5)).toBe(4);
    expect(warrior.moveRight(2)).toBe(6);
    expect(warrior.move(1)).toBe(7);
    expect(warrior.move(-9)).toBe(5);
  });

  test('blocks with the current weapon and dodges when the luck thresholds pass', () => {
    const player = new Warrior(0, 'Воин');
    jest.spyOn(Math, 'random').mockReturnValue(0.95);
    expect(player.isAttackBlocked()).toBe(true);
    expect(player.dodged()).toBe(true);
    const oldDurability = player.weapon.durability;
    player.takeAttack(10);
    expect(player.weapon.durability).toBe(oldDurability - 10);
    Math.random.mockReturnValueOnce(0).mockReturnValueOnce(0.95);
    expect(player.takeAttack(10)).toContain('уклоняется');
    expect(player.weapon.durability).toBe(oldDurability - 10);
    expect(player.life).toBe(120);
  });

  test('takes an unblocked hit when block and dodge fail', () => {
    const player = new Warrior(0, 'Воин');
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    player.takeAttack(10);
    expect(player.life).toBe(110);
  });

  test('replaces broken weapons through each fighter weapon chain', () => {
    const warrior = new Warrior(0, 'Воин');
    warrior.weapon.takeDamage(500);
    expect(warrior.checkWeapon().name).toBe('Нож');
    warrior.weapon.takeDamage(300);
    expect(warrior.checkWeapon().name).toBe('Рука');
    warrior.weapon.takeDamage(5);
    expect(warrior.checkWeapon().durability).toBe(Infinity);
  });

  test('does not attack out of range and pushes back a target at the same position', () => {
    const warrior = new Warrior(0, 'Воин');
    const archer = new Archer(2, 'Лучник');
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(warrior.tryAttack(archer)).toBe(false);
    warrior.position = archer.position;
    expect(warrior.tryAttack(archer)).toBe(true);
    expect(archer.position).toBe(3);
    expect(archer.life).toBeLessThan(80);
  });

  test('chooses the living enemy with least health and moves toward weapon range', () => {
    const warrior = new Warrior(0, 'Воин');
    const archer = new Archer(10, 'Лучник');
    const mage = new Mage(7, 'Маг');
    archer.life = 20;
    expect(warrior.chooseEnemy([
      warrior,
      archer,
      mage,
    ])).toBe(archer);
    expect(warrior.moveToEnemy(mage)).toBe(2);
    archer.takeDamage(100);
    expect(warrior.chooseEnemy([
      warrior,
      archer,
      mage,
    ])).toBe(mage);
  });

  test('runs turns and returns the winner of the wasteland duel', () => {
    const fighters = createPlayers();
    const result = play(fighters);
    expect(result.rounds).toBeGreaterThan(0);
    expect(result.draw).toBe(false);
    expect(result.winner).not.toBeNull();
    expect(fighters.filter((fighter) => !fighter.isDead())).toHaveLength(1);
    expect(result.log).toHaveLength(result.rounds);
  });
});

describe('Границы правил поединка', () => {
  afterEach(() => jest.restoreAllMocks());

  test('при ровно 30% урон полный, ниже порога половинный; ноль завершает износ', () => {
    const weapon = new Bow();
    weapon.takeDamage(140);
    expect(weapon.getDamage()).toBe(10);
    weapon.takeDamage(1);
    expect(weapon.getDamage()).toBe(5);
    weapon.takeDamage(60);
    expect(weapon.getDamage()).toBe(0);
  });

  test('сломанный лук сменяется ножом до расчёта шага к противнику', () => {
    const archer = new Archer(0, 'Лучник');
    const enemy = new Warrior(2, 'Воин');
    archer.weapon.takeDamage(200);
    jest.spyOn(Math, 'random').mockReturnValue(0);
    archer.turn([archer, enemy]);
    expect(archer.weapon).toBeInstanceOf(Knife);
    expect(archer.position).toBe(1);
    expect(enemy.life).toBeLessThan(enemy.maxLife);
  });

  test('при нехватке маны остаток удара проходит по здоровью воина', () => {
    const warrior = new Warrior(0, 'Воин');
    warrior.life = 40;
    warrior.magic = 2;
    jest.spyOn(warrior, 'getLuck').mockReturnValue(0.9);
    warrior.takeDamage(7);
    expect([warrior.life, warrior.magic]).toEqual([35, 0]);
  });

  test('удар в упор ровно вдвое сильнее и сдвигает противника вправо', () => {
    const fighter = new Warrior(0, 'Воин');
    const target = new Player(0, 'Цель');
    jest.spyOn(Math, 'random').mockReturnValue(0.4);
    fighter.tryAttack(target);
    expect(target.life).toBe(65);
    expect(target.position).toBe(1);
  });

  test('в бою троих выбирается слабейший, павший пропускает свой ход', () => {
    const warrior = new Warrior(0, 'А');
    const weakOpponent = new Player(1, 'Б');
    const otherOpponent = new Player(1, 'В');
    weakOpponent.life = 1;
    jest.spyOn(Math, 'random').mockReturnValue(0.4);
    const missed = jest.spyOn(weakOpponent, 'turn');
    const {winner, log} = play([
      warrior,
      weakOpponent,
      otherOpponent,
    ]);
    expect(missed).not.toHaveBeenCalled();
    expect(weakOpponent.isDead()).toBe(true);
    expect(winner).toBe(warrior);
    expect(log[0].entries[0]).toContain('атакует Б');
  });

  test('пустое поле, единственный боец и ограничение числа раундов', () => {
    const players = createPlayers();
    const [fighter, opponent] = players;
    expect(fighter.moveToEnemy(null)).toBe(fighter.position);
    expect(fighter.tryAttack(null)).toBe(false);
    opponent.life = 0;
    expect(fighter.tryAttack(opponent)).toBe(false);
    expect(opponent.tryAttack(fighter)).toBe(false);
    expect(opponent.turn(players)).toContain('выбыл');
    const duelists = createPlayers();
    expect(play([])).toMatchObject({winner: null, rounds: 0});
    expect(play([players[0]])).toMatchObject({winner: players[0], rounds: 0});
    expect(play(duelists, 0)).toMatchObject({
      winner: null,
      rounds: 0,
      draw: true,
    });
  });
});
