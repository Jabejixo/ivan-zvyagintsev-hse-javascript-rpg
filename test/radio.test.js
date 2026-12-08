import { readChannel } from '../src/radio.js';

test('только рабочая частота каравана разрешает передачу', () => {
  const frequencies = Array.from({ length: 31 }, (_, index) => 926 + index);
  expect(frequencies.filter(value => readChannel(value).locked)).toEqual([947]);
  expect(readChannel(930).label).toBe('МУЗЫКАЛЬНАЯ СТАНЦИЯ');
});

test('индикатор усиливается при приближении к несущей', () => {
  expect([940, 943, 946, 947].map(value => readChannel(value).strength)).toEqual([8, 45, 80, 100]);
});
