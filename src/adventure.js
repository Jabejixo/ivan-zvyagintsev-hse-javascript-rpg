import { getPreset, presets } from './presets.js';
import { Archer, Crossbowman, Demiurge, Dwarf } from './Player.js';

const encounters = [
  {
    callsign: 'Пыльный стрелок',
    faction: 'ПУСТОШЬ',
    location: 'СТАРОЕ ШОССЕ',
    scene: 'wasteland.webp',
    description: 'На дороге стоит разведчик. Он не хочет, чтобы ты дошёл до радиовышки.',
    create: () => new Archer(11, 'Пыльный стрелок'),
  },
  {
    callsign: 'Патрульный Цезаря',
    faction: 'ЛЕГИОН ЦЕЗАРЯ',
    location: 'СОЛЯНОЙ КАНЬОН',
    scene: 'salt-canyon.webp',
    description: 'Легионер заметил сигнал. Он пытается перехватить передатчик.',
    create: () => new Crossbowman(11, 'Патрульный Цезаря'),
  },
  {
    callsign: 'Клык',
    faction: 'ЛАГЕРЬ РЕЙДЕРОВ',
    location: 'РАДИОВЫШКА',
    scene: 'radio-tower.webp',
    description: 'Главарь держит вышку. За его спиной мигает аварийный ретранслятор.',
    create: () => new Dwarf(11, 'Клык'),
  },
];

class WastelandCourier extends Demiurge {
  constructor(preset) {
    super(1, 'Курьер из Убежища');
    this.description = 'Одинокий связной. Несёт координаты застрявшего каравана.';
    this.life = preset.life;
    this.maxLife = preset.life;
    this.speed = preset.speed;
    this.attack = preset.attack;
    this.agility = preset.agility;
    this.luck = 18;
    this.weapon.attack = 16;
    this.weapon.name = 'Карабин «Волтек»';
  }
}

export class WastelandAdventure {
  constructor(presetId = 'regular') {
    this.presetId = Object.hasOwn(presets, presetId) ? presetId : 'regular';
    this.state = 'briefing';
    this.player = new WastelandCourier(getPreset(this.presetId));
    this.encounterIndex = 0;
    this.enemy = null;
    this.stimpacks = 2;
    this.vatsCharges = 2;
    this.round = 0;
    this.enemyTurns = 0;
    this.enemyIntent = 'advance';
    this.feed = [];
    this.message = 'Найди радиовышку и передай координаты каравана до наступления темноты.';
  }

  get encounter() {
    return encounters[this.encounterIndex] ?? null;
  }

  start() {
    if (this.state !== 'briefing' && this.state !== 'failed') {
      return false;
    }
    if (this.state === 'failed') {
      this.reset();
    }
    this.state = 'combat';
    this.enemy = this.encounter.create();
    this.enemy.description = this.encounter.description;
    this.setEnemyAppearance();
    this.updateEnemyIntent();
    this.addFeed('radio', 'Новый сигнал. Караван остановился у сухого русла.', 'РАДИО');
    this.addFeed('system', `Препятствие на маршруте. ${this.encounter.callsign} перекрывает дорогу.`, 'ЗАДАНИЕ');
    this.message = 'Выбери действие. Если враг далеко, сначала сблизься.';
    return true;
  }

  setEnemyAppearance() {
    this.enemy.name = this.encounter.callsign;
    this.enemy.description = this.encounter.description;
    const encounterLife = [55, 72, 84][this.encounterIndex];
    this.enemy.life = encounterLife;
    this.enemy.maxLife = encounterLife;
    if (this.encounterIndex === 2) {
      this.enemy.attack = 8;
    }
    const weaponNames = [
      'Обрез с оптикой',
      'Гаусс-карабин',
      'Силовая секира',
    ];
    this.enemy.weapon.name = weaponNames[this.encounterIndex];
  }

  addFeed(type, text, label = '') {
    this.feed.unshift({
      type,
      text,
      label,
      turn: this.round,
    });
  }

  act(action) {
    if (this.state !== 'combat') {
      return { accepted: false, message: 'Сейчас ход недоступен.' };
    }
    const playerMessage = this.performAction(action);
    if (!playerMessage) {
      return { accepted: false, message: this.message };
    }
    this.round += 1;
    this.addFeed('player', playerMessage, 'ТЫ');

    if (!this.enemy.isDead()) {
      const enemyMessage = action === 'brace' ? this.performEnemyTurnWhileBraced() : this.performEnemyTurn();
      this.addFeed('enemy', enemyMessage, this.encounter.faction);
    }

    this.player.checkWeapon();
    this.enemy.checkWeapon();
    if (this.player.isDead()) {
      this.state = 'failed';
      this.message = 'Связь оборвалась. Караван всё ещё ждёт координаты.';
      this.addFeed('system', this.message, 'СИГНАЛ ПОТЕРЯН');
    } else if (this.enemy.isDead()) {
      this.resolveEncounter();
    } else {
      this.updateEnemyIntent();
      this.message = 'Противник на ногах. Продумай следующий ход.';
    }
    return { accepted: true, message: this.message };
  }

  performAction(action) {
    if (action === 'fire') {
      return this.attackEnemy(false);
    }
    if (action === 'vats') {
      if (this.vatsCharges <= 0) {
        this.message = 'Зарядов V.A.T.S. не осталось. Выбери другое действие.';
        return '';
      }
      return this.attackEnemy(true);
    }
    if (action === 'advance') {
      const previousPosition = this.player.position;
      if (this.distanceToEnemy() > this.player.weapon.range) {
        this.player.moveToEnemy(this.enemy);
      } else {
        const distance = this.distanceToEnemy();
        const step = Math.min(this.player.speed, Math.max(0, distance - 1));
        this.player.move(this.enemy.position > this.player.position ? step : -step);
      }
      if (this.player.position === previousPosition) {
        this.message = 'Ты уже держишь дистанцию выстрела.';
        return '';
      }
      return `Сближаешься с ${this.enemy.name}. Теперь расстояние ${this.distanceToEnemy()}.`;
    }
    if (action === 'retreat') {
      if (this.player.position <= 0) {
        this.message = 'Дальше отступать некуда.';
        return '';
      }
      this.player.moveLeft(Math.min(this.player.speed, this.player.position));
      return `Отходишь к укрытию. До цели ${this.distanceToEnemy()} шагов.`;
    }
    if (action === 'brace') {
      return 'Занимаешь укрытие и готовишься принять ответный огонь.';
    }
    if (action === 'stimpack') {
      if (this.stimpacks <= 0) {
        this.message = 'Стимуляторов не осталось. Выбери другое действие.';
        return '';
      }
      if (this.player.life >= this.player.maxLife) {
        this.message = 'Здоровье уже полное. Сохрани стимулятор.';
        return '';
      }
      const previousLife = this.player.life;
      this.player.life = Math.min(this.player.maxLife, this.player.life + 35);
      this.stimpacks -= 1;
      return `Используешь стимулятор. Здоровье: ${previousLife.toFixed(1)} → ${this.player.life.toFixed(1)}.`;
    }
    return '';
  }

  attackEnemy(isVatsShot) {
    if (!this.canFire) {
      this.message = 'Цель вне дальности. Сблизься или дождись её подхода.';
      return '';
    }
    if (isVatsShot) {
      this.vatsCharges -= 1;
    }
    const originalAttack = this.player.attack;
    if (isVatsShot) {
      this.player.attack += 10;
    }
    let attacked;
    try {
      attacked = this.player.tryAttack(this.enemy);
    } finally {
      this.player.attack = originalAttack;
    }
    if (!attacked) {
      this.message = 'Оружие не готово к выстрелу. Проверь снаряжение.';
      return '';
    }
    return isVatsShot
      ? `V.A.T.S. · ${this.player.actionMessage} Осталось зарядов: ${this.vatsCharges}.`
      : this.player.actionMessage;
  }

  performEnemyTurn() {
    const isPowerAttack = this.enemyIntent === 'aim';
    const originalAttack = this.enemy.attack;
    if (isPowerAttack) {
      this.enemy.attack = Math.ceil(originalAttack * 1.65);
    }
    let result;
    try {
      result = this.enemy.turn([this.enemy, this.player]);
    } finally {
      this.enemy.attack = originalAttack;
    }
    this.enemyTurns += 1;
    return isPowerAttack ? `Подготовленная атака. ${result}` : result;
  }

  updateEnemyIntent() {
    if (this.distanceToEnemy() > this.enemy.weapon.range) {
      this.enemyIntent = 'advance';
      return;
    }
    this.enemyIntent = this.enemyTurns % 2 === 0 ? 'aim' : 'steady';
  }

  get enemyIntentLabel() {
    if (this.enemy.weapon.range === 1 && this.enemyIntent !== 'advance') {
      return this.enemyIntent === 'aim' ? 'ЗАМАХИВАЕТСЯ · СИЛЬНАЯ АТАКА СЛЕДУЮЩИМ ХОДОМ' : 'ГОТОВ К УДАРУ ВБЛИЗИ';
    }
    if (this.enemyIntent === 'aim') {
      return 'ПРИЦЕЛИВАЕТСЯ · СИЛЬНАЯ АТАКА СЛЕДУЮЩИМ ХОДОМ';
    }
    if (this.enemyIntent === 'steady') {
      return 'ГОТОВ К ОТВЕТНОМУ ВЫСТРЕЛУ';
    }
    return 'СБЛИЖАЕТСЯ · ИЩЕТ ЛИНИЮ ОГНЯ';
  }

  performEnemyTurnWhileBraced() {
    const originalLuck = this.player.luck;
    const originalAgility = this.player.agility;
    this.player.luck += 30;
    this.player.agility += 25;
    const intent = this.enemyIntent;
    let result;
    try {
      result = this.performEnemyTurn();
    } finally {
      this.player.luck = originalLuck;
      this.player.agility = originalAgility;
    }
    if (intent === 'aim' && !this.player.isDead() && !this.enemy.isDead()) {
      const counterAttack = this.player.tryAttack(this.enemy);
      if (counterAttack) {
        return `${result} Контрвыстрел! ${this.player.actionMessage}`;
      }
    }
    return intent === 'aim'
      ? `Укрытие против прицельного огня. ${result}`
      : `Ты держишься за укрытием. ${result}`;
  }

  distanceToEnemy() {
    return Math.abs(this.player.position - this.enemy.position);
  }

  resolveEncounter() {
    this.addFeed('system', `${this.encounter.callsign} повержен. Участок дороги свободен.`, 'УЧАСТОК ПРОЙДЕН');
    if (this.encounterIndex === encounters.length - 1) {
      this.state = 'complete';
      this.message = 'Радиовышка свободна. Осталось настроить передатчик на частоту каравана.';
      this.addFeed('radio', this.message, 'ЦЕЛЬ ДОСТИГНУТА');
      return;
    }
    this.state = 'supplies';
    this.message = 'У тебя есть минута до следующего патруля. Выбери, что забрать из тайника.';
  }

  claimSupply(choice) {
    if (this.state !== 'supplies') {
      return false;
    }
    if (choice === 'medical') {
      this.player.life = Math.min(this.player.maxLife, this.player.life + 35);
      this.stimpacks = Math.min(3, this.stimpacks + 1);
      this.vatsCharges = Math.min(3, this.vatsCharges + 1);
      this.addFeed('system', 'В тайнике: медицинский набор и стимулятор. Здоровье восстановлено.', 'ТАЙНИК');
    } else if (choice === 'repair') {
      const repairAmount = Math.ceil(this.player.weapon.initDurability * 0.4);
      this.player.weapon.durability = Math.min(
        this.player.weapon.initDurability,
        this.player.weapon.durability + repairAmount,
      );
      this.stimpacks = Math.min(3, this.stimpacks + 1);
      this.vatsCharges = Math.min(3, this.vatsCharges + 1);
      this.addFeed('system', 'В тайнике: детали для ремонта карабина и стимулятор.', 'ТАЙНИК');
    } else {
      return false;
    }

    this.encounterIndex += 1;
    this.enemy = this.encounter.create();
    this.enemy.description = this.encounter.description;
    this.setEnemyAppearance();
    this.enemyTurns = 0;
    this.state = 'combat';
    this.updateEnemyIntent();
    this.message = `${this.encounter.callsign} перекрывает путь. Реши, как вступить в бой.`;
    this.addFeed('system', `Новый участок: ${this.encounter.location}.`, 'МАРШРУТ');
    return true;
  }

  reset() {
    const freshAdventure = new WastelandAdventure(this.presetId);
    Object.assign(this, freshAdventure);
  }

  get canFire() {
    if (this.state !== 'combat') {
      return false;
    }
    return this.distanceToEnemy() <= this.player.weapon.range;
  }

  get canAdvance() {
    return this.state === 'combat' && this.distanceToEnemy() > 1;
  }
}
