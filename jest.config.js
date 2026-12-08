export default {
  testEnvironment: 'node',
  collectCoverageFrom: [
    'src/Weapon.js',
    'src/Player.js',
    'src/game.js',
    'src/adventure.js',
    'src/radio.js',
    'src/presets.js',
    'src/crossing.js',
  ],
  coverageThreshold: {
    global: {
      lines: 70,
    },
  },
};
