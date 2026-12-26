import { useState } from 'react'
import { chartScale } from '../chart'
import type { Demo } from '../demo'
import { fixed, money, type Currency } from '../money'
import { ChartFrame } from './ChartFrame'

export function ValuationHistory({ history, currency, setCurrency }: {
  history: Demo['history']
  currency: Currency
  setCurrency: (currency: Currency) => void
}) {
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const recent = history.slice(-12)
  const latest = recent.at(-1)!
  const selected = recent.find(snapshot => snapshot.day === selectedDay) ?? latest
  const key = currency === 'USD' ? 'usd' : 'sgd'
  const [min, max] = recent.reduce(([low, high], snapshot) => {
    const value = snapshot[key]
    return [value < low ? value : low, value > high ? value : high]
  }, [latest[key], latest[key]])
  const { bottom, top, ticks } = chartScale(min, max)

  return (
    <>
      <div className="trend-heading">
        <h3>Daily valuation history</h3>
        <div className="toggle" role="group" aria-label="Valuation history currency">
          <button aria-pressed={currency === 'USD'} onClick={() => setCurrency('USD')}>USD</button>
          <button aria-pressed={currency === 'SGD'} onClick={() => setCurrency('SGD')}>SGD</button>
        </div>
      </div>
      <ChartFrame ticks={ticks}>
        <ol className="chart" aria-label={`Valuations in ${currency}`}>
          {recent.map(snapshot => {
            const height = (snapshot[key] - bottom) * 10_000n / (top - bottom)
            const label = `Day ${snapshot.day} · ${money(snapshot[key], currency)}`
            return (
              <li key={snapshot.day}>
                <button type="button" className="chart-day" aria-label={label} title={label}
                  aria-pressed={snapshot.day === selected.day}
                  onClick={() => setSelectedDay(snapshot.day === latest.day ? null : snapshot.day)}>
                  <span className="chart-column" aria-hidden="true">
                    <span className="chart-bar" style={{ height: `${fixed(height, 2)}%` }} />
                  </span>
                  <span className="chart-day-label" aria-hidden="true">{snapshot.day}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </ChartFrame>
      <div className="chart-caption">
        <span>Axis starts at {money(bottom, currency)}</span>
        <strong aria-live="polite">Day {selected.day} close · {money(selected[key], currency)}</strong>
      </div>
      <details className="daily-values">
        <summary>View daily values</summary>
        <div className="table-scroll daily-values-scroll" tabIndex={0} role="region" aria-label="Daily closing values">
          <table>
            <thead><tr><th scope="col">Day</th><th scope="col">USD</th><th scope="col">SGD</th></tr></thead>
            <tbody>
              {history.slice().reverse().map(snapshot => (
                <tr key={snapshot.day}>
                  <th scope="row">Day {snapshot.day}</th>
                  <td>{money(snapshot.usd)}</td>
                  <td>{money(snapshot.sgd, 'SGD')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
