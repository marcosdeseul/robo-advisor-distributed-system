import { useState, type Dispatch } from 'react'
import { assets, type Action, type Demo, type Symbol } from '../demo'
import { fixed, money, parseFixed } from '../money'

export function MarketControls({ demo, dispatch }: { demo: Demo; dispatch: Dispatch<Action> }) {
  const [symbol, setSymbol] = useState<Symbol>('NRTH')
  const stagedFx = demo.queue.find(request => request.type === 'fx')
  const stagedPrice = demo.queue.find(request => request.type === 'price' && request.symbol === symbol)
  const fx = stagedFx?.rate ?? demo.market.fx
  const price = stagedPrice?.type === 'price' ? stagedPrice.cents : demo.market.prices[symbol]

  return (
    <section className="card market-controls" aria-labelledby="market-title">
      <h2 id="market-title">Market inputs</h2>
      <p className="muted audit-copy">Queued marks apply at the next close.</p>
      <form key={fx.toString()} onSubmit={event => {
        event.preventDefault()
        const rate = parseFixed(String(new FormData(event.currentTarget).get('rate')), 4)
        if (rate !== null) dispatch({ type: 'queue', request: { type: 'fx', rate } })
      }}>
        <label htmlFor="fx-rate">SGD per 1 USD</label>
        <input id="fx-rate" name="rate" type="number" min="0.1" max="10" step="0.0001"
          defaultValue={fixed(fx, 4)} required />
        <button className="secondary" type="submit">Queue exchange rate</button>
        {stagedFx && <p className="muted">Closing rate {fixed(demo.market.fx, 4)} · Queued {fixed(fx, 4)}</p>}
      </form>
      <form onSubmit={event => {
        event.preventDefault()
        const cents = parseFixed(String(new FormData(event.currentTarget).get('price')), 2)
        if (cents !== null) dispatch({ type: 'queue', request: { type: 'price', symbol, cents } })
      }}>
        <label htmlFor="stock">Stock</label>
        <select id="stock" value={symbol} onChange={event => setSymbol(event.target.value as Symbol)}>
          {assets.map(asset => <option key={asset.symbol} value={asset.symbol}>{asset.symbol} · {asset.name}</option>)}
        </select>
        <label htmlFor="stock-price">Mark per share (USD)</label>
        <input id="stock-price" name="price" type="number" min="0.01" max="100000" step="0.01"
          key={`${symbol}-${price}`} defaultValue={fixed(price, 2)} required />
        <button className="secondary" type="submit">Queue stock price</button>
        {stagedPrice && <p className="muted">Closing mark {money(demo.market.prices[symbol])} · Queued {money(price)}</p>}
      </form>
    </section>
  )
}
