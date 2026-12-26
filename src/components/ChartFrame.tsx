import type { ReactNode } from 'react'

const axisNumbers = new Intl.NumberFormat('en-US')

export function ChartFrame({ ticks, children }: { ticks: bigint[]; children: ReactNode }) {
  return (
    <div className="valuation-chart">
      <div className="chart-axis" aria-hidden="true">
        {ticks.map(tick => <span key={tick.toString()}>{axisNumbers.format(tick / 100n)}</span>)}
      </div>
      <div className="chart-plot">
        <div className="chart-grid" aria-hidden="true">
          {ticks.map(tick => <span key={tick.toString()} />)}
        </div>
        {children}
      </div>
    </div>
  )
}
