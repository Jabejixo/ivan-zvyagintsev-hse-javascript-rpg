/** @jest-environment jsdom */
import { jest } from '@jest/globals';
import { mountRadio, resetRadio } from '../src/radio.js';

beforeEach(() => {
  document.body.innerHTML = `
    <section id="ending">
      <p id="ending-kicker"></p><h2 id="ending-title"></h2><p id="ending-message"></p>
      <button id="restart-button">Заново</button>
    </section>`;
});

test('повторный рендер сохраняет одну шкалу; сброс удаляет передатчик', () => {
  const panel = document.querySelector('#ending');
  mountRadio(panel, jest.fn());
  mountRadio(panel, jest.fn());
  expect(panel.querySelectorAll('#radio-terminal')).toHaveLength(1);
  resetRadio();
  expect(panel.querySelector('#radio-terminal')).toBeNull();
});

test('кнопки и ползунок настраивают передатчик; координаты уходят один раз', () => {
  const transmit = jest.fn();
  const panel = document.querySelector('#ending');
  mountRadio(panel, transmit);
  const dial = panel.querySelector('#radio-dial');
  const send = panel.querySelector('#radio-transmit');
  expect(send.disabled).toBe(true);
  send.dispatchEvent(new Event('click'));
  expect(transmit).not.toHaveBeenCalled();
  panel.querySelector('[data-step="1"]').click();
  expect(dial.value).toBe('931');
  panel.querySelector('[data-step="-1"]').click();
  expect(dial.value).toBe('930');
  dial.value = '947';
  dial.dispatchEvent(new Event('input'));
  expect(send.disabled).toBe(false);
  expect(dial.getAttribute('aria-valuetext')).toBe('94,7 мегагерца');
  send.click();
  expect(transmit).toHaveBeenCalledTimes(1);
  expect(panel.querySelector('#radio-terminal')).toBeNull();
  expect(document.activeElement.id).toBe('ending-title');
});
