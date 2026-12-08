import { createPlayers, play } from './game.js';
import { getPreset } from './presets.js';
import { showCrossing } from './crossing-ui.js';
import { WastelandAdventure } from './adventure.js';
import { mountRadio, resetRadio } from './radio.js';

const embeddedScenes = JSON.parse(document.querySelector('#embedded-scenes')?.textContent ?? '{}');
let adventure = new WastelandAdventure();
const crossing = document.querySelector('#crossing');
const joinCaravan = document.querySelector('#join-caravan');
const selectedPreset = () => document.querySelector('input[name="preset"]:checked').value;
const presetNotes = {
  regular: 'Больше всего здоровья. На переправе у курьера 36 ОЗ, а его атака наносит 10 единиц урона.',
  assault: 'Сильнее бьёт, реже уклоняется. На переправе у курьера 32 ОЗ, а его атака наносит 15 единиц урона.',
  scout: 'Дальше ходит и чаще уклоняется. На переправе проходит до четырёх клеток и уменьшает первый урон каждого раунда на 5 (минимум 1).',
};
const briefing = document.querySelector('#briefing');
const campaign = document.querySelector('#campaign');
const battlefield = document.querySelector('#battlefield');
const playLayout = document.querySelector('.play-layout');
const suppliesPanel = document.querySelector('#supplies-panel');
const endingPanel = document.querySelector('#ending-panel');
const feed = document.querySelector('#feed');
const actionButtons = [...document.querySelectorAll('[data-action]')];

function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function setHidden(element, isHidden) {
  element.hidden = isHidden;
}

function renderProgress() {
  const isComplete = adventure.state === 'complete';
  const completed = isComplete ? 3 : adventure.state === 'supplies' ? adventure.encounterIndex + 1 : adventure.encounterIndex;
  const dots = document.querySelector('#progress-dots');
  dots.replaceChildren(...[0, 1, 2].map((index) => {
    const dot = document.createElement('i');
    dot.className = index < completed ? 'is-complete' : index === adventure.encounterIndex ? 'is-current' : '';
    dot.setAttribute('aria-label', index < completed ? `Участок ${index + 1} пройден` : `Участок ${index + 1}`);
    return dot;
  }));
  document.querySelector('#progress-label').textContent = isComplete
    ? 'МАРШРУТ ЗАВЕРШЁН'
    : adventure.state === 'supplies'
      ? `ПРОЙДЕНО УЧАСТКОВ: ${completed} ИЗ 3`
      : `УЧАСТОК ${adventure.encounterIndex + 1} ИЗ 3`;
}

function renderFeed() {
  feed.replaceChildren(...adventure.feed.slice(0, 7).map((entry) => {
    const row = document.createElement('p');
    row.className = `feed-entry ${entry.type}`;
    const label = document.createElement('span');
    label.className = 'feed-label';
    label.textContent = entry.label;
    const text = document.createElement('span');
    text.className = 'feed-text';
    text.textContent = entry.text;
    row.append(label, text);
    return row;
  }));
}

function positionActor(element, player) {
  const position = Math.max(0, Math.min(12, player.position));
  element.style.left = `${5 + position / 12 * 90}%`;
  element.classList.toggle('is-defeated', player.isDead());
}

function renderBattle() {
  const player = adventure.player;
  const enemy = adventure.enemy;
  const encounter = adventure.encounter;
  if (!enemy || !encounter) {
    return;
  }

  document.querySelector('#location-label').textContent = encounter.location;
  document.querySelector('#encounter-title').textContent = encounter.callsign;
  document.querySelector('#encounter-description').textContent = encounter.description;
  document.querySelector('#enemy-faction').textContent = encounter.faction;
  document.querySelector('#enemy-name').textContent = enemy.name;
  document.querySelector('#enemy-health-label').textContent = `${formatNumber(enemy.life)} / ${enemy.maxLife}`;
  document.querySelector('#enemy-health-fill').style.width = `${Math.max(0, enemy.life / enemy.maxLife * 100)}%`;
  document.querySelector('#player-health-label').textContent = `${formatNumber(player.life)} / ${player.maxLife}`;
  document.querySelector('#player-health-fill').style.width = `${Math.max(0, player.life / player.maxLife * 100)}%`;
  document.querySelector('#stimpacks-label').textContent = String(adventure.stimpacks).padStart(2, '0');
  document.querySelector('#current-profile').textContent = getPreset(adventure.presetId).name;
  document.querySelector('#weapon-label').textContent = player.weapon.name;
  document.querySelector('#weapon-range').textContent = `ДАЛЬНОСТЬ ${player.weapon.range}`;
  document.querySelector('#vats-count').textContent = `${String(adventure.vatsCharges).padStart(2, '0')} / 03`;
  document.querySelector('#vats-dots').replaceChildren(...[0, 1, 2].map((index) => {
    const dot = document.createElement('i');
    dot.className = index >= adventure.vatsCharges ? 'is-empty' : '';
    return dot;
  }));
  document.querySelector('#weapon-condition-label').textContent = player.weapon.durability === Infinity
    ? '∞ / ∞'
    : `${formatNumber(player.weapon.durability)} / ${formatNumber(player.weapon.initDurability)}`;
  const weaponCondition = player.weapon.durability === Infinity
    ? 100
    : Math.max(0, player.weapon.durability / player.weapon.initDurability * 100);
  document.querySelector('#weapon-condition-fill').style.width = `${weaponCondition}%`;
  document.querySelector('#distance-label').textContent = `ДИСТАНЦИЯ ${formatNumber(adventure.distanceToEnemy())} · ДАЛЬНОСТЬ ${player.weapon.range}`;
  document.querySelector('#round-label').textContent = `ХОД ${String(adventure.round).padStart(2, '0')}`;
  document.querySelector('#turn-message').textContent = adventure.message;
  document.querySelector('#enemy-intent-label').textContent = adventure.enemyIntentLabel;
  document.querySelector('#enemy-intent').classList.toggle('is-aiming', adventure.enemyIntent === 'aim');
  document.querySelector('#brace-hint').textContent = adventure.enemyIntent === 'aim'
    ? 'Укрыться и ответить, если враг в радиусе'
    : 'Повысить шанс блока и уклонения';
  document.querySelector('#vats-hint').textContent = !adventure.canFire
    ? 'Сначала сблизься с противником'
    : adventure.vatsCharges > 0
      ? `Усиленный выстрел. Зарядов осталось: ${adventure.vatsCharges}`
      : 'Заряды прицела израсходованы';
  const sceneImage = document.querySelector('.scene-image');
  sceneImage.src = embeddedScenes[encounter.scene] ?? `assets/${encounter.scene}`;
  sceneImage.alt = `Поле боя: ${encounter.location.toLocaleLowerCase('ru-RU')}`;
  positionActor(document.querySelector('#courier-actor'), player);
  positionActor(document.querySelector('#enemy-actor'), enemy);

  document.querySelector('#fire-button').disabled = !adventure.canFire;
  document.querySelector('#fire-hint').textContent = adventure.canFire
    ? 'Выстрел в пределах дальности'
    : 'Цель вне дальности оружия';
  document.querySelector('#advance-button').disabled = !adventure.canAdvance;
  document.querySelector('#vats-button').disabled = !adventure.canFire || adventure.vatsCharges === 0;
  document.querySelector('#retreat-button').disabled = player.position <= 0;
  document.querySelector('#stimpack-button').disabled = adventure.stimpacks === 0 || player.life >= player.maxLife;
  renderProgress();
  renderFeed();
}

function renderState() {
  const hasStarted = adventure.state !== 'briefing';
  setHidden(briefing, hasStarted);
  setHidden(campaign, !hasStarted);
  if (!hasStarted) {
    joinCaravan.hidden = true;
    return;
  }

  const isCombat = adventure.state === 'combat';
  const hasSupplies = adventure.state === 'supplies';
  const hasEnding = adventure.state === 'complete' || adventure.state === 'failed';
  setHidden(playLayout, !isCombat);
  setHidden(document.querySelector('#enemy-intent'), !isCombat);
  setHidden(suppliesPanel, !hasSupplies);
  setHidden(endingPanel, !hasEnding);
  setHidden(battlefield, adventure.state === 'failed');

  if (hasEnding) {
    const won = adventure.state === 'complete';
    document.querySelector('#ending-kicker').textContent = won ? 'РАДИОВЫШКА ЗАХВАЧЕНА' : 'СИГНАЛ ПОТЕРЯН';
    document.querySelector('#ending-title').textContent = won ? 'Осталось найти караван' : 'Связь оборвалась';
    document.querySelector('#ending-message').textContent = adventure.message;
    if (won) {
      mountRadio(endingPanel, () => {
        joinCaravan.hidden = false;
      });
    }
  }
  if (hasSupplies) {
    document.querySelector('#supplies-message').textContent = adventure.message;
  }
  renderBattle();
}

function focusPanel(panel) {
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'start' });
}

function startAdventure() {
  resetRadio();
  adventure = new WastelandAdventure(selectedPreset());
  adventure.start();
  renderState();
  focusPanel(battlefield);
}

function takeAction(action) {
  adventure.act(action);
  renderState();
  if (adventure.state === 'supplies') {
    focusPanel(suppliesPanel);
  }
  if (adventure.state === 'complete' || adventure.state === 'failed') {
    focusPanel(endingPanel);
  }
}

function claimSupply(choice) {
  adventure.claimSupply(choice);
  renderState();
  focusPanel(battlefield);
}

function enterCrossing(presetId) {
  briefing.hidden = true;
  campaign.hidden = true;
  document.querySelector('.mission-heading').hidden = true;
  crossing.hidden = false;
  showCrossing(crossing, presetId, () => {
    crossing.hidden = true;
    document.querySelector('.mission-heading').hidden = false;
    adventure = new WastelandAdventure(presetId);
    resetRadio();
    renderState();
    document.querySelector('#loadout').scrollIntoView();
    document.querySelector('input[name="preset"]:checked').focus();
  });
  focusPanel(crossing);
}

document.querySelector('#loadout').addEventListener('change', () => {
  document.querySelector('#preset-note').textContent = presetNotes[selectedPreset()];
});
joinCaravan.addEventListener('click', () => enterCrossing(adventure.presetId));
document.querySelector('#quick-crossing').addEventListener('click', () => enterCrossing(selectedPreset()));

document.querySelector('#duel-start').addEventListener('click', () => {
  const { winner, log, rounds } = play(createPlayers(), 500);
  const result = document.querySelector('#duel-result');
  result.textContent = winner ? `Победитель: ${winner.name}. Раундов: ${rounds}.` : 'Лимит раундов исчерпан. Ничья.';
  const list = document.querySelector('#duel-log');
  list.replaceChildren(...log.map(({ entries }) => {
    const row = document.createElement('li');
    row.textContent = entries.join(' ');
    return row;
  }));
  list.hidden = false;
});

document.querySelector('#start-button').addEventListener('click', startAdventure);
document.querySelector('#restart-button').addEventListener('click', () => {
  resetRadio();
  adventure.reset();
  renderState();
  document.querySelector('#start-button').focus();
});

for (const button of actionButtons) {
  button.addEventListener('click', () => takeAction(button.dataset.action));
}

for (const button of document.querySelectorAll('[data-supply]')) {
  button.addEventListener('click', () => claimSupply(button.dataset.supply));
}

document.addEventListener('keydown', (event) => {
  if (adventure.state !== 'combat' || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const action = {
    '1': 'fire',
    '2': 'vats',
    '3': 'advance',
    '4': 'brace',
    '5': 'stimpack',
    '6': 'retreat',
  }[event.key];
  if (!action) {
    return;
  }
  const button = document.querySelector(`[data-action="${action}"]`);
  if (button && !button.disabled) {
    event.preventDefault();
    takeAction(action);
  }
});

renderState();
