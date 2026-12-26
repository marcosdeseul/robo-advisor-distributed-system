import { useState } from 'react'
import { chartScale } from '../chart'
import type { Demo, UserId } from '../demo'
import { fixed, money } from '../money'
import { ChartFrame } from './ChartFrame'

export function AccountPerformance({ userId, history }: { userId: UserId; history: Demo['history'] }) {
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const recent = history.flatMap(({ day, accounts }) => {
    const value = accounts[userId]
    return value ? [{ day, deposited: value.deposited, total: value.sgd + value.paidOut }] : []
  }).slice(-12)
  const latest = recent.at(-1)

  if (!latest) {
    return (
      <section className="card account-performance" aria-labelledby="performance-title">
        <h2 id="performance-title">Account performance</h2>
        <p className="muted audit-copy">Performance history starts at this account’s first daily close.</p>
      </section>
    )
  }

  const selected = recent.find(snapshot => snapshot.day === selectedDay) ?? latest
  const [min, max] = recent.flatMap(snapshot => [snapshot.deposited, snapshot.total]).reduce(
    ([low, high], value) => [value < low ? value : low, value > high ? value : high],
    [latest.deposited, latest.deposited],
  )
  const { bottom, top, ticks } = chartScale(min, max)
  const height = (value: bigint) => `${fixed((value - bottom) * 10_000n / (top - bottom), 2)}%`

  return (
    <section className="card account-performance" aria-labelledby="performance-title">
      <div className="card-top">
        <h2 id="performance-title">Account performance</h2>
        <span className="muted account-performance-day">Day {selected.day} close</span>
      </div>
      <dl className="performance-values" aria-live="polite">
        <div><dt>Deposited</dt><dd>{money(selected.deposited, 'SGD')}</dd></div>
        <div><dt>Value incl. payouts</dt><dd>{money(selected.total, 'SGD')}</dd></div>
        <div><dt>Net growth</dt><dd>{money(selected.total - selected.deposited, 'SGD')}</dd></div>
      </dl>
      <div className="performance-legend">
        <span><i className="contribution-bar" aria-hidden="true" /> Deposited</span>
        <span><i className="performance-bar" aria-hidden="true" /> Account value plus payouts</span>
      </div>
      <ChartFrame ticks={ticks}>
        <ol className="chart" aria-label="Deposits and account growth in SGD">
          {recent.map(snapshot => {
            const label = `Day ${snapshot.day} · Deposited ${money(snapshot.deposited, 'SGD')} · Value incl. payouts ${money(snapshot.total, 'SGD')}`
            return (
              <li key={snapshot.day}>
                <button type="button" className="chart-day" aria-label={label} title={label}
                  aria-pressed={snapshot.day === selected.day}
                  onClick={() => setSelectedDay(snapshot.day === latest.day ? null : snapshot.day)}>
                  <span className="chart-column account-series" aria-hidden="true">
                    <span className="chart-bar contribution-bar" style={{ height: height(snapshot.deposited) }} />
                    <span className="chart-bar performance-bar" style={{ height: height(snapshot.total) }} />
                  </span>
                  <span className="chart-day-label" aria-hidden="true">{snapshot.day}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </ChartFrame>
      <p className="muted chart-scale-note">Axis starts at {money(bottom, 'SGD')}</p>
    </section>
  )
}
