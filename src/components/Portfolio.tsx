import type { Demo } from '../demo'
import { fixed, money, type Currency } from '../money'
import { ValuationHistory } from './ValuationHistory'

export function Portfolio({ demo, currency, setCurrency }: {
  demo: Demo
  currency: Currency
  setCurrency: (currency: Currency) => void
}) {
  const portfolio = demo.history.at(-1)!

  return (
    <section className="portfolio" aria-labelledby="portfolio-title">
      <div className="card-top">
        <h2 id="portfolio-title">Total estimated value</h2>
        <span className="market-time">Day {demo.day} close</span>
      </div>
      <div className="value-row">
        <div>
          <p className="market-total" data-testid="portfolio-usd">{money(portfolio.usd)}</p>
          <p className="converted-total" data-testid="portfolio-sgd">≈ {money(portfolio.sgd, 'SGD')}</p>
        </div>
        <div className="fx-label"><span>SGD per 1 USD</span><strong>{fixed(demo.market.fx, 4)}</strong></div>
      </div>
      <ValuationHistory history={demo.history} currency={currency} setCurrency={setCurrency} />
    </section>
  )
}
