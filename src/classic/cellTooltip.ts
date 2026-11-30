import type { TooltipContent } from '../ui/TooltipManager';
import { listCounts, type Translate } from './rules';
import type { ClassicCellInfo } from './types';

/** Tooltip for a classic board cell: live neighbours and what the rule does to it next generation. */
export function formatClassicCellInfo(cell: ClassicCellInfo, t: Translate): TooltipContent {
  const next = cell.alive
    ? t(cell.nextAlive ? 'classic.tooltip.survives' : 'classic.tooltip.dies')
    : t(cell.nextAlive ? 'classic.tooltip.born' : 'classic.tooltip.staysEmpty');
  const counts = cell.counts.length
    ? t('classic.tooltip.counts', listCounts(cell.counts, t))
    : t('classic.tooltip.never');
  return {
    header: t(cell.alive ? 'classic.tooltip.alive' : 'classic.tooltip.dead'),
    rows: [
      { label: t('classic.tooltip.neighbours'), value: t('classic.tooltip.neighboursValue', cell.neighbours) },
      { label: t('classic.tooltip.next'), value: next },
      { label: t(cell.alive ? 'classic.tooltip.survivesWith' : 'classic.tooltip.bornWith'), value: counts },
    ],
    sectionRows: [],
  };
}
