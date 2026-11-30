import { afterEach, describe, expect, it } from 'vitest';
import { formatClassicCellInfo } from '../../src/classic/cellTooltip';
import type { ClassicCellInfo } from '../../src/classic/types';
import { i18n } from '../../src/i18n/i18n';
import { Language } from '../../src/i18n/types';

const t = (key: string, ...args: (string | number)[]) => i18n.t(key, ...args);
const cell = (over: Partial<ClassicCellInfo>): ClassicCellInfo => ({
  x: 0,
  y: 0,
  alive: true,
  neighbours: 2,
  nextAlive: true,
  counts: [2, 3],
  ...over,
});
const text = (info: ClassicCellInfo) => {
  const c = formatClassicCellInfo(info, t);
  return [c.header, ...c.rows.map((r) => `${r.label}: ${r.value}`)];
};

describe('formatClassicCellInfo', () => {
  afterEach(() => i18n.setLanguage(Language.EN));

  it('a live cell: neighbours, whether it survives and the counts it survives with', () => {
    i18n.setLanguage(Language.EN);
    expect(text(cell({}))).toEqual([
      '⬛ Live cell',
      'Live neighbours: 2 of 8',
      'Next generation: ✅ stays alive',
      'Survives with: 2 or 3 neighbours',
    ]);
    expect(text(cell({ neighbours: 4, nextAlive: false }))[2]).toBe('Next generation: 💀 dies');
    expect(text(cell({ nextAlive: false, counts: [] }))[3]).toBe('Survives with: never');
  });

  it('an empty cell: whether it comes to life and the counts it needs', () => {
    i18n.setLanguage(Language.EN);
    expect(text(cell({ alive: false, neighbours: 3, counts: [3] }))).toEqual([
      '⬜ Empty cell',
      'Live neighbours: 3 of 8',
      'Next generation: 🌱 comes to life',
      'Comes to life with: exactly 3 neighbours',
    ]);
    expect(text(cell({ alive: false, neighbours: 1, nextAlive: false, counts: [3] }))[2]).toBe(
      'Next generation: ⬜ stays empty',
    );
  });

  it('is translated to Polish', () => {
    i18n.setLanguage(Language.PL);
    expect(text(cell({ alive: false, neighbours: 3, counts: [3, 6] }))).toEqual([
      '⬜ Pusta komórka',
      'Żywi sąsiedzi: 3 z 8',
      'Następne pokolenie: 🌱 ożyje',
      'Ożywa przy: 3 lub 6 sąsiadach',
    ]);
  });
});
