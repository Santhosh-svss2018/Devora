import { useMemo, useState } from 'react';
import { generateHeatmapData } from '../data/mockData';

const LEVELS = [
  'bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline',
  'bg-light-success-subtle dark:bg-dark-success-subtle border border-light-success/20 dark:border-dark-success/20',
  'bg-light-success/60 dark:bg-dark-success/60',
  'bg-light-success dark:bg-dark-success',
];

export default function ContributionHeatmap({ seed = 1, total = 1284, heading }) {
  const cells = useMemo(() => generateHeatmapData(seed), [seed]);
  const [hovered, setHovered] = useState(null);

  return (
    <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex items-center gap-md flex-wrap">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {heading || `${total.toLocaleString()} contributions in the last year`}
          </h2>
          {hovered && (
            <span className="font-code text-code-sm px-sm py-0.5 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline">
              {hovered.count} {hovered.count === 1 ? 'commit' : 'commits'} on {hovered.date}
            </span>
          )}
        </div>
        <div className="flex items-center gap-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>Less</span>
          {LEVELS.map((cls, idx) => (
            <span key={idx} className={`w-3 h-3 rounded-sm ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div
        className="grid grid-flow-col grid-rows-7 gap-xs overflow-x-auto pb-xs"
        aria-label="Contribution heatmap (224 days)"
        onMouseLeave={() => setHovered(null)}
      >
        {cells.map((cell) => (
          <button
            key={cell.id}
            type="button"
            onMouseEnter={() => setHovered(cell)}
            onFocus={() => setHovered(cell)}
            title={`${cell.count} contributions on ${cell.date}`}
            aria-label={`${cell.count} contributions on ${cell.date}`}
            className={`w-3.5 h-3.5 rounded-sm transition-transform duration-100 hover:scale-125 focus:scale-125 ${LEVELS[cell.level]}`}
          />
        ))}
      </div>
    </section>
  );
}
