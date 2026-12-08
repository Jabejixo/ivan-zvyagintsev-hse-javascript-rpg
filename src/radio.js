// Частоту храним в десятых долях МГц: 947 соответствует 94,7 МГц.
const caravanChannel = 947;

export function readChannel(tenths) {
  const offset = Math.abs(tenths - caravanChannel);
  if (offset === 0) {
    return {
      locked: true,
      strength: 100,
      voice: '«Курьер, слышу тебя! Где нам пересечь русло? Приём».',
      label: 'КАРАВАН НКР',
    };
  }
  if (tenths === 930) {
    return {
      locked: false,
      strength: 60,
      voice: '«Станция Мохаве. У микрофона мистер Нью-Вегас…»',
      label: 'МУЗЫКАЛЬНАЯ СТАНЦИЯ',
    };
  }
  if (offset <= 2) {
    return {
      locked: false,
      strength: 80,
      voice: '«…курьер… русло… приём…» Почти разобрать слова.',
      label: 'НЕСТАБИЛЬНАЯ НЕСУЩАЯ',
    };
  }
  if (offset <= 6) {
    return {
      locked: false,
      strength: 45,
      voice: 'Сквозь треск пробивается чей-то голос.',
      label: 'СЛАБЫЙ СИГНАЛ',
    };
  }
  return {
    locked: false,
    strength: 8,
    voice: 'Только шум пустоши.',
    label: 'ЭФИР СВОБОДЕН',
  };
}

export function resetRadio() {
  document.getElementById('radio-terminal')?.remove();
}

export function mountRadio(panel, onTransmitted) {
  if (panel.querySelector('#radio-terminal')) {
    return;
  }
  const title = panel.querySelector('#ending-title');
  const kicker = panel.querySelector('#ending-kicker');
  const message = panel.querySelector('#ending-message');
  title.textContent = 'Радиовышка в твоих руках';
  kicker.textContent = 'ПОСЛЕДНЯЯ ПЕРЕДАЧА';
  message.textContent = 'На крышке рации карандашом выведено «Караван НКР · 94,7». Найди их в эфире и передай координаты переправы.';
  const terminal = document.createElement('section');
  terminal.id = 'radio-terminal';
  terminal.className = 'radio-terminal';
  terminal.setAttribute('aria-label', 'Передатчик радиовышки');
  terminal.innerHTML = `
    <div class="radio-display"><span>ПОЛЕВАЯ РАДИОСТАНЦИЯ</span><strong><output id="dial-frequency" for="radio-dial"></output> МГц</strong></div>
    <div class="dial-controls"><button type="button" class="dial-step" data-step="-1" aria-label="Уменьшить частоту">−</button>
    <label class="dial-track">Настройка частоты<input id="radio-dial" type="range" min="926" max="956" value="930" step="1"></label>
    <button type="button" class="dial-step" data-step="1" aria-label="Увеличить частоту">+</button></div>
    <div class="radio-status"><span id="radio-band"></span><meter id="radio-strength" min="0" max="100" aria-label="Сила сигнала"></meter></div>
    <p id="radio-voice" aria-live="polite"></p>
    <button type="button" id="radio-transmit" class="primary-button">Передать координаты →</button>`;
  panel.insertBefore(terminal, panel.querySelector('#restart-button'));
  const dial = terminal.querySelector('#radio-dial');
  const send = terminal.querySelector('#radio-transmit');

  function tune() {
    const value = Number(dial.value);
    const signal = readChannel(value);
    const frequency = (value / 10).toFixed(1).replace('.', ',');
    terminal.querySelector('#dial-frequency').textContent = frequency;
    dial.setAttribute('aria-valuetext', frequency + ' мегагерца');
    terminal.querySelector('#radio-strength').value = signal.strength;
    terminal.querySelector('#radio-band').textContent = signal.label;
    terminal.querySelector('#radio-voice').textContent = signal.voice;
    send.disabled = !signal.locked;
  }

  for (const step of terminal.querySelectorAll('[data-step]')) {
    step.addEventListener('click', () => {
      dial.value = Number(dial.value) + Number(step.dataset.step);
      tune();
    });
  }
  dial.addEventListener('input', tune);
  send.addEventListener('click', () => {
    if (!readChannel(Number(dial.value)).locked) {
      return;
    }
    kicker.textContent = 'ПЕРЕДАЧА ПРИНЯТА';
    title.textContent = 'Караван услышал сигнал';
    message.textContent = '«Координаты получил. Вижу огни Новака». Из динамика доносится гудок первого грузовика. Курьера ждут у сухого русла: каравану нужен эскорт.';
    terminal.remove();
    title.tabIndex = -1;
    title.focus();
    onTransmitted();
  });
  tune();
}
