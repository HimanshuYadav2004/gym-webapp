import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { formatINR } from '../utils/currency';

// Money collected per day, one column per day. Single series, so no legend —
// the readout line above the plot names it, and tapping a column swaps the
// readout to that day's value (the payment list below is the table view).
const BAR_COLOR = '#3987e5'; // categorical slot 1, dark-surface step of the validated palette
const HEIGHT = 120;

// Round a max up to a clean gridline value: 1,000 / 2,500 / 5,000 / 10,000 …
const niceCeil = (n) => {
  if (n <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= n);
};

const CollectionsChart = ({ days }) => {
  const [active, setActive] = useState(null);
  const top = useMemo(() => niceCeil(Math.max(0, ...days.map((d) => d.amount))), [days]);
  const total = days.reduce((s, d) => s + d.amount, 0);
  const picked = active != null ? days[active] : null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-3 min-h-[1.75rem]">
        {picked ? (
          <>
            <span className="text-sm text-muted-foreground">{format(picked.date, 'EEE, d MMM')}</span>
            <span className="text-lg font-bold tabular-nums">{formatINR(picked.amount)}</span>
          </>
        ) : (
          <>
            <span className="text-sm text-muted-foreground">Collected per day</span>
            <span className="text-sm text-muted-foreground">Tap a bar to see the day</span>
          </>
        )}
      </div>

      <div className="relative" style={{ height: HEIGHT }} onMouseLeave={() => setActive(null)}>
        {/* Two recessive gridlines: the clean top value and half of it */}
        {[1, 0.5].map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: HEIGHT * (1 - f) }}>
            <span className="absolute right-0 -top-[1.15rem] text-[0.7rem] text-muted-foreground tabular-nums">
              {formatINR(top * f)}
            </span>
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 border-t border-border" />

        <div className="absolute inset-0 flex items-end gap-[2px]">
          {days.map((d, i) => {
            const h = d.amount > 0 ? Math.max((d.amount / top) * HEIGHT, 3) : 0;
            return (
              // The hit target is the whole column slot, taller and wider than the bar.
              <button
                key={i}
                type="button"
                aria-label={`${format(d.date, 'd MMM')}: ${formatINR(d.amount)}`}
                onClick={() => setActive(active === i ? null : i)}
                onMouseEnter={() => setActive(i)}
                className="flex-1 h-full flex items-end justify-center"
              >
                <span
                  className="block w-full max-w-[24px] rounded-t-[4px] transition-opacity"
                  style={{
                    height: h,
                    background: BAR_COLOR,
                    opacity: active == null || active === i ? 1 : 0.35
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-between mt-1.5 text-[0.7rem] text-muted-foreground tabular-nums">
        <span>{days.length ? format(days[0].date, 'd MMM') : ''}</span>
        <span>{days.length ? format(days[days.length - 1].date, 'd MMM') : ''}</span>
      </div>

      <p className="sr-only">Total {formatINR(total)}</p>
    </div>
  );
};

export default CollectionsChart;
