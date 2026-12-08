import { Arm, Axe, Bow, Knife, LongBow, Staff, StormStaff, Sword } from './Weapon.js';

export class Player {
  constructor(position, name) {
    this.life = 100;
    this.magic = 20;
    this.speed = 1;
    this.attack = 10;
    this.agility = 5;
    this.luck = 10;
    this.description = 'Игрок';
    this.weapon = new Arm();
    this.position = position;
    this.name = name;
    this.maxLife = this.life;
    this.weaponFallbacks = [new Arm()];
    this.actionMessage = '';
  }

  getLuck() {
    return (Math.random() * 100 + this.luck) / 100;
  }

  getDamage(distance = 1) {
    if (distance > this.weapon.range || distance <= 0) {
      return 0;
    }
    return (this.attack + this.weapon.getDamage()) * this.getLuck() / distance;
  }

  takeDamage(damage) {
    this.life = Math.max(0, this.life - damage);
    this.actionMessage = `${this.name} получает ${damage.toFixed(1)} урона.`;
    return this.life;
  }

  isDead() {
    return this.life === 0;
  }

  moveLeft(distance) {
    const step = Math.min(Math.abs(distance), this.speed);
    this.position -= step;
    return this.position;
  }

  moveRight(distance) {
    const step = Math.min(Math.abs(distance), this.speed);
    this.position += step;
    return this.position;
  }

  move(distance) {
    if (distance < 0) {
      return this.moveLeft(distance);
    }
    return this.moveRight(distance);
  }

  isAttackBlocked() {
    return this.getLuck() > (100 - this.luck) / 100;
  }

  dodged() {
    return this.getLuck() > (100 - this.agility - this.speed * 3) / 100;
  }

  takeAttack(damage) {
    if (this.isAttackBlocked()) {
      this.weapon.takeDamage(damage);
      this.actionMessage = `${this.name} блокирует атаку оружием.`;
      return this.actionMessage;
    }
    if (this.dodged()) {
      this.actionMessage = `${this.name} уклоняется от атаки.`;
      return this.actionMessage;
    }
    this.takeDamage(damage);
    return this.actionMessage;
  }

  checkWeapon() {
    if (!this.weapon.isBroken()) {
      return this.weapon;
    }
    const replacement = this.weaponFallbacks.find((weapon) => weapon.constructor !== this.weapon.constructor);
    if (replacement) {
      this.weaponFallbacks = this.weaponFallbacks.filter((weapon) => weapon !== replacement);
      this.weapon = replacement;
      this.actionMessage = `${this.name} берёт оружие: ${this.weapon.name}.`;
    }
    return this.weapon;
  }

  tryAttack(enemy) {
    if (!enemy || enemy.isDead() || this.isDead()) {
      return false;
    }
    this.checkWeapon();
    let distance = Math.abs(this.position - enemy.position);
    if (distance > this.weapon.range) {
      return false;
    }
    if (distance === 0) {
      distance = 1;
    }
    const luck = this.getLuck();
    this.weapon.takeDamage(10 * luck);
    const damage = this.getDamage(distance);
    if (this.position === enemy.position) {
      enemy.position += 1;
      enemy.takeAttack(damage * 2);
      this.actionMessage = `${this.name} атакует в упор и отбрасывает ${enemy.name}.`;
      return true;
    }
    enemy.takeAttack(damage);
    this.actionMessage = `${this.name} атакует ${enemy.name}. ${enemy.actionMessage}`;
    return true;
  }

  chooseEnemy(players) {
    return players
      .filter((player) => player !== this && !player.isDead())
      .sort((first, second) => first.life - second.life)[0] ?? null;
  }

  moveToEnemy(enemy) {
    if (!enemy) {
      return this.position;
    }
    this.checkWeapon();
    const distance = enemy.position - this.position;
    const closingDistance = Math.max(0, Math.abs(distance) - this.weapon.range);
    const step = Math.min(closingDistance, this.speed);
    if (distance < 0) {
      return this.moveLeft(step);
    }
    return this.moveRight(step);
  }

  turn(players) {
    if (this.isDead()) {
      return `${this.name} выбыл из боя.`;
    }
    const enemy = this.chooseEnemy(players);
    if (!enemy) {
      return `${this.name} остался единственным бойцом.`;
    }
    this.actionMessage = '';
    this.moveToEnemy(enemy);
    const attacked = this.tryAttack(enemy);
    return attacked ? this.actionMessage : `${this.name} не может достать до ${enemy.name}.`;
  }
}

export class Warrior extends Player {
  constructor(position, name) {
    super(position, name);
    this.life = 120;
    this.speed = 2;
    this.description = 'Воин';
    this.weapon = new Sword();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
  }

  takeDamage(damage) {
    if (this.life < this.maxLife * 0.5 && this.magic > 0 && this.getLuck() > 0.8) {
      const magicDamage = Math.min(this.magic, damage);
      this.magic -= magicDamage;
      if (damage > magicDamage) {
        super.takeDamage(damage - magicDamage);
      }
      this.actionMessage = `${this.name} теряет ${magicDamage.toFixed(1)} маны и ${(damage - magicDamage).toFixed(1)} здоровья.`;
      return this.life;
    }
    return super.takeDamage(damage);
  }
}

export class Archer extends Player {
  constructor(position, name) {
    super(position, name);
    this.life = 80;
    this.magic = 35;
    this.attack = 5;
    this.agility = 10;
    this.description = 'Лучник';
    this.weapon = new Bow();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
  }

  getDamage(distance = 1) {
    if (distance > this.weapon.range || distance <= 0) {
      return 0;
    }
    return (this.attack + this.weapon.getDamage()) * this.getLuck() * distance / this.weapon.range;
  }
}

export class Mage extends Player {
  constructor(position, name) {
    super(position, name);
    this.life = 70;
    this.magic = 100;
    this.maxMagic = this.magic;
    this.attack = 5;
    this.agility = 8;
    this.description = 'Маг';
    this.weapon = new Staff();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
  }

  takeDamage(damage) {
    if (this.magic > this.maxMagic * 0.5) {
      this.magic -= 12;
      return super.takeDamage(damage / 2);
    }
    return super.takeDamage(damage);
  }

}

export class Dwarf extends Warrior {
  constructor(position, name) {
    super(position, name);
    this.life = 130;
    this.attack = 15;
    this.luck = 20;
    this.description = 'Гном';
    this.weapon = new Axe();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
    this.incomingHits = 0;
  }

  takeDamage(damage) {
    this.incomingHits += 1;
    const adjustedDamage = this.incomingHits % 6 === 0 && this.getLuck() > 0.5 ? damage / 2 : damage;
    return super.takeDamage(adjustedDamage);
  }
}

export class Crossbowman extends Archer {
  constructor(position, name) {
    super(position, name);
    this.life = 85;
    this.attack = 8;
    this.agility = 20;
    this.luck = 15;
    this.description = 'Арбалетчик';
    this.weapon = new LongBow();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
  }
}

export class Demiurge extends Mage {
  constructor(position, name) {
    super(position, name);
    this.life = 80;
    this.magic = 120;
    this.maxMagic = this.magic;
    this.attack = 6;
    this.luck = 12;
    this.description = 'Демиург';
    this.weapon = new StormStaff();
    this.weaponFallbacks = [new Knife(), new Arm()];
    this.maxLife = this.life;
  }

  getDamage(distance = 1) {
    const damage = super.getDamage(distance);
    return this.magic > 0 && this.getLuck() > 0.6 ? damage * 1.5 : damage;
  }
}
