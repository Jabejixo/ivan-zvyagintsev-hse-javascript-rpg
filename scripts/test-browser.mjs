import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { distance } from '../src/crossing.js';

const url = new URL('../игра.html', import.meta.url).href;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });

async function playCrossing(page, defendOnly = false) {
  const panel = page.locator('#crossing');
  await panel.waitFor();
  for (let turn = 0; turn < 120; turn++) {
    await page.waitForFunction(() => !document.querySelector('#cross-result').hidden ||
      document.querySelector('#crossing').dataset.turn === 'ally');
    if (await page.locator('#cross-result').isVisible()) {
      break;
    }
    const board = page.locator('#hex-board');
    if (!defendOnly) {
      if (await board.locator('.hex.heal').count()) {
        await board.locator('.hex.heal').first().click();
        continue;
      }
      if (!await board.locator('.hex.attack').count()) {
        const enemies = (await board.locator('.hex.enemy').evaluateAll(nodes => nodes.map(tile => Number(tile.dataset.cell))));
        const moves = (await board.locator('.hex.move').evaluateAll(nodes => nodes.map(tile => Number(tile.dataset.cell))));
        const nearest = cell => Math.min(...enemies.map(enemy => distance(cell, enemy)));
        moves.sort((firstCell, secondCell) => nearest(firstCell) - nearest(secondCell));
        if (moves.length) {
          await board.locator('[data-cell="' + moves[0] + '"]').click();
        }
      }
      if (await board.locator('.hex.attack').count()) {
        await board.locator('.hex.attack').first().click();
        continue;
      }
    }
    await page.locator('#cross-guard').click();
  }
  assert.equal(await page.locator('#cross-result-title').innerText(),
    defendOnly ? 'Переправа потеряна' : 'Караван прошёл переправу');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

async function runRoute(width, height, seed, aimForVictory) {
  const context = await browser.newContext({ viewport: { width, height }, offline: true });
  try {
    await context.addInitScript(initial => {
      let state = initial;
      Math.random = () => {
        state = state * 16807 % 2147483647;
        return state / 2147483647;
      };
    }, seed);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/^https?:/.test(request.url())) {
        errors.push('Внешний запрос: ' + request.url());
      }
    });
    await page.goto(url);
    await page.locator('.duel-demo summary').click();
    await page.locator('#duel-start').click();
    assert.match(await page.locator('#duel-result').innerText(), /Победитель/);
    assert.ok(await page.locator('#duel-log li').count() > 0);
    await page.locator('.duel-demo summary').click();
    // После поединка начинаем кампанию с той же последовательностью случайных чисел.
    await page.reload();
    await page.locator('#start-button').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const scenes = new Set();
    for (let turn = 0; turn < 150 && !await page.locator('#ending-panel').isVisible(); turn++) {
      if (await page.locator('#supplies-panel').isVisible()) {
        assert.equal(await page.locator('#enemy-intent').isVisible(), false);
        assert.equal(await page.locator('#progress-dots .is-current').count(), 0);
        const cleared = await page.locator('#progress-dots .is-complete').count();
        assert.equal(await page.locator('#progress-label').innerText(), `ПРОЙДЕНО УЧАСТКОВ: ${cleared} ИЗ 3`);
        await page.locator(aimForVictory ? '[data-supply="medical"]' : '[data-supply="repair"]').click();
        continue;
      }
      scenes.add(await page.locator('#location-label').innerText());
      const btn = action => page.locator('#' + action + '-button');
      let action = 'fire';
      if (aimForVictory) {
        const health = parseFloat(await page.locator('#player-health-label').innerText());
        const intent = await page.locator('#enemy-intent-label').innerText();
        if (health < 55 && await btn('stimpack').isEnabled()) {
          action = 'stimpack';
        }
        else if (await btn('advance').isEnabled()) {
          action = 'advance';
        }
        else if (intent.includes('СИЛЬНАЯ АТАКА')) {
          action = 'brace';
        }
        else if (await btn('vats').isEnabled()) {
          action = 'vats';
        }
      } else if (await btn('retreat').isEnabled()) {
        action = 'retreat';
      }
      else if (await btn('advance').isEnabled()) {
        action = 'advance';
      }
      await btn(action).click();
    }

    if (aimForVictory) {
      assert.equal(scenes.size, 3);
      assert.equal(await page.locator('#radio-transmit').isEnabled(), false);
      await page.locator('#radio-dial').focus();
      await page.keyboard.press('Home');
      for (let frequency = 926; frequency < 947; frequency++) {
        await page.keyboard.press('ArrowRight');
      }
      await page.locator('#radio-transmit').click();
      assert.equal(await page.locator('#ending-title').innerText(), 'Караван услышал сигнал');
      await page.locator('#join-caravan').click();
      await playCrossing(page);
      await page.locator('#cross-home').click();
    } else {
      assert.equal(await page.locator('#ending-title').innerText(), 'Связь оборвалась');
    }
    if (!aimForVictory) {
      await page.locator('#restart-button').click();
    }
    assert.ok(await page.locator('#start-button').isVisible());
    assert.deepEqual(errors, []);
    console.log(width + ' × ' + height + ': ' + (aimForVictory ? 'обе главы пройдены' : 'поражение') + ', повторный старт работает.');
  } finally {
    await context.close();
  }
}

async function checkDirectEntry(preset, defendOnly) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, offline: true });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await page.locator('input[value="' + preset + '"]').check();
    await page.locator('#quick-crossing').click();
    assert.match(await page.locator('#cross-stats').innerText(), preset === 'scout' ? /Разведчик/ : /Штурмовик/);
    await playCrossing(page, defendOnly);
    await page.locator('#cross-retry').click();
    assert.equal(await page.locator('#cross-round').innerText(), '01');
    assert.equal(await page.locator('#hex-board .pawn').count(), 6);
  } finally {
    await context.close();
  }
}

try {
  await runRoute(1440, 920, 37, true);
  await runRoute(390, 844, 253, true);
  await runRoute(1250, 840, 1, false);
  await checkDirectEntry('scout', false);
  await checkDirectEntry('assault', true);
  console.log('Прямой вход с двумя профилями, победа, поражение и повтор боя проверены.');
} finally {
  await browser.close();
}
