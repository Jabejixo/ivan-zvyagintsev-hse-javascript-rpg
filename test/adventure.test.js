import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { WastelandAdventure } from '../src/adventure.js';

describe('WastelandAdventure', () => {
  afterEach(() => jest.restoreAllMocks());

  test('starts with the mission briefing and opens the first encounter', () => {
    const adventure = new WastelandAdventure();
    expect(adventure.state).toBe('briefing');
    expect(adventure.start()).toBe(true);
    expect(adventure.state).toBe('combat');
    expect(adventure.encounter.callsign).toBe('Пыльный стрелок');
    expect(adventure.player.maxLife).toBe(150);
    expect(adventure.enemyIntent).toBe('advance');
    expect(adventure.canAdvance).toBe(true);
    expect(adventure.canFire).toBe(false);
    expect(adventure.start()).toBe(false);
  });

  test('does not consume a turn for a shot outside the weapon range', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    const enemyPosition = adventure.enemy.position;
    const result = adventure.act('fire');
    expect(result.accepted).toBe(false);
    expect(adventure.round).toBe(0);
    expect(adventure.enemy.position).toBe(enemyPosition);
    expect(adventure.message).toContain('вне дальности');
  });

  test('advance changes position and lets the enemy respond', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const result = adventure.act('advance');
    expect(result.accepted).toBe(true);
    expect(adventure.player.position).toBeGreaterThan(1);
    expect(adventure.enemyTurns).toBe(1);
    expect(adventure.round).toBe(1);
    expect(adventure.feed[0].type).toBe('enemy');
  });

  test('normal fire and limited V.A.T.S. attacks use the player model', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    adventure.player.position = 8;
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const initialHealth = adventure.enemy.life;
    const originalAttack = adventure.player.attack;
    expect(adventure.act('vats').accepted).toBe(true);
    expect(adventure.vatsCharges).toBe(1);
    expect(adventure.player.attack).toBe(originalAttack);
    expect(adventure.enemy.life).toBeLessThan(initialHealth);
    expect(adventure.act('fire').accepted).toBe(true);
    expect(adventure.vatsCharges).toBe(1);
    adventure.vatsCharges = 0;
    const currentRound = adventure.round;
    expect(adventure.act('vats').accepted).toBe(false);
    expect(adventure.round).toBe(currentRound);
  });

  test('cover counters a telegraphed attack and restores temporary defence stats', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    adventure.player.position = 8;
    adventure.enemyTurns = 0;
    adventure.updateEnemyIntent();
    expect(adventure.enemyIntent).toBe('aim');
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const originalLuck = adventure.player.luck;
    const originalAgility = adventure.player.agility;
    const enemyLife = adventure.enemy.life;
    adventure.act('brace');
    expect(adventure.player.luck).toBe(originalLuck);
    expect(adventure.player.agility).toBe(originalAgility);
    expect(adventure.enemy.life).toBeLessThan(enemyLife);
    expect(adventure.feed.some((entry) => entry.text.includes('Контрвыстрел'))).toBe(true);
  });

  test('a stimpack heals within the limit and invalid use does not consume a turn', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    adventure.player.life = 70;
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    expect(adventure.act('stimpack').accepted).toBe(true);
    expect(adventure.player.life).toBe(105);
    expect(adventure.stimpacks).toBe(1);
    adventure.player.life = adventure.player.maxLife;
    const currentRound = adventure.round;
    expect(adventure.act('stimpack').accepted).toBe(false);
    expect(adventure.stimpacks).toBe(1);
    expect(adventure.round).toBe(currentRound);
  });

  test('supply choices support medical recovery and weapon repair', () => {
    const medical = new WastelandAdventure();
    medical.state = 'supplies';
    medical.player.life = 70;
    expect(medical.claimSupply('medical')).toBe(true);
    expect(medical.player.life).toBe(105);
    expect(medical.stimpacks).toBe(3);
    expect(medical.vatsCharges).toBe(3);
    expect(medical.encounterIndex).toBe(1);

    const repair = new WastelandAdventure();
    repair.state = 'supplies';
    repair.player.weapon.durability = 100;
    expect(repair.claimSupply('repair')).toBe(true);
    expect(repair.player.weapon.durability).toBe(220);
    expect(repair.claimSupply('unknown')).toBe(false);
  });

  test('enemy intentions distinguish advancing, aiming and steady attacks', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    expect(adventure.enemyIntentLabel).toContain('СБЛИЖАЕТСЯ');
    adventure.player.position = 8;
    adventure.enemyTurns = 0;
    adventure.updateEnemyIntent();
    expect(adventure.enemyIntentLabel).toContain('СИЛЬНАЯ АТАКА');
    adventure.enemyTurns = 1;
    adventure.updateEnemyIntent();
    expect(adventure.enemyIntentLabel).toContain('ОТВЕТНОМУ ВЫСТРЕЛУ');
  });

  test('clears three encounters and exposes the radio-tuning objective', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    for (let encounterIndex = 0; encounterIndex < 3; encounterIndex += 1) {
      adventure.enemy.life = 1;
      adventure.player.position = adventure.enemy.position - adventure.player.weapon.range;
      expect(adventure.act('fire').accepted).toBe(true);
      if (encounterIndex < 2) {
        expect(adventure.state).toBe('supplies');
        expect(adventure.claimSupply(encounterIndex % 2 === 0 ? 'medical' : 'repair')).toBe(true);
      }
    }
    expect(adventure.state).toBe('complete');
    expect(adventure.encounter.location).toBe('РАДИОВЫШКА');
    expect(adventure.message).toContain('настроить передатчик');
  });

  test('a cautious route clears the campaign across eight seeded combat sequences', () => {
    const random = jest.spyOn(Math, 'random');
    for (const seed of [
      4,
      8,
      11,
      15,
      19,
      23,
      27,
      29,
    ]) {
      let randomState = seed;
      random.mockImplementation(() => {
        randomState = (randomState * 48271) % 2147483647;
        return randomState / 2147483647;
      });
      const adventure = new WastelandAdventure();
      adventure.start();
      let turns = 0;
      while (adventure.state !== 'complete' && adventure.state !== 'failed' && turns < 90) {
        if (adventure.state === 'supplies') {
          const supply = adventure.player.life < adventure.player.maxLife * 0.85 ? 'medical' : 'repair';
          adventure.claimSupply(supply);
        } else if (adventure.player.life < adventure.player.maxLife * 0.42 && adventure.stimpacks > 0) {
          adventure.act('stimpack');
        } else if (adventure.enemyIntent === 'aim') {
          adventure.act('brace');
        } else if (adventure.canFire && adventure.vatsCharges > 0) {
          adventure.act('vats');
        } else if (adventure.canFire) {
          adventure.act('fire');
        } else if (adventure.canAdvance) {
          adventure.act('advance');
        } else {
          adventure.act('retreat');
        }
        turns += 1;
      }
      expect({ seed, state: adventure.state }).toEqual({ seed, state: 'complete' });
      expect(turns).toBeLessThan(90);
    }
  });

  test('restart after failure restores a fresh briefing and all supplies', () => {
    const adventure = new WastelandAdventure();
    adventure.start();
    adventure.player.life = 0;
    adventure.act('advance');
    expect(adventure.state).toBe('failed');
    expect(adventure.start()).toBe(true);
    expect(adventure.state).toBe('combat');
    expect(adventure.player.life).toBe(150);
    expect(adventure.stimpacks).toBe(2);
  });
});
