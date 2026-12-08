export const presets = {
  regular: {
    name: 'Универсал',
    specialty: 'Баланс',
    life: 150,
    attack: 14,
    speed: 2,
    agility: 12,
    squadLife: 36,
    squadAttack: 10,
    march: 3,
    dodge: 0,
  },
  assault: {
    name: 'Штурмовик',
    specialty: 'Атака',
    life: 140,
    attack: 23,
    speed: 2,
    agility: 5,
    squadLife: 32,
    squadAttack: 15,
    march: 3,
    dodge: 0,
  },
  scout: {
    name: 'Разведчик',
    specialty: 'Уклонение',
    life: 135,
    attack: 11,
    speed: 3,
    agility: 34,
    squadLife: 32,
    squadAttack: 8,
    march: 4,
    dodge: 5,
  },
};

export function getPreset(id) {
  return Object.hasOwn(presets, id) ? presets[id] : presets.regular;
}
