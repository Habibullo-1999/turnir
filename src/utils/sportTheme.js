// Акцентный цвет и короткое описание каждого вида спорта для интерфейса.
export const SPORT_THEME = {
  football: { accent: '#22c55e', hint: 'Плей-офф, группы или лига · клубы и пенальти' },
  'football-2x2': { accent: '#2dd4bf', hint: 'Американо: пары меняются каждый раунд' },
  'football-real': { accent: '#a3e635', hint: 'Матч на поле · автобаланс команд и статистика' },
  'table-tennis-1x1': { accent: '#fb923c', hint: 'Сетка или группы, без ничьих' },
  'table-tennis-2x2': { accent: '#f472b6', hint: 'Американо для пар за столом' },
  turnik: { accent: '#38bdf8', hint: 'Лестница: не подтянулся — выбыл' },
};

const DEFAULT_THEME = { accent: '#22c55e', hint: '' };

export function getSportTheme(sport) {
  return SPORT_THEME[sport || 'football'] || DEFAULT_THEME;
}

// «⚽👥» и подобные значки из двух эмодзи не помещаются в квадрат — уменьшаем.
export function iconClass(base, icon) {
  return Array.from(icon || '').length > 1 ? `${base} multi` : base;
}
