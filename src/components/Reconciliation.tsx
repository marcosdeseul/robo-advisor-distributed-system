import type { Dispatch } from 'react'
import { assets, marketValue, matches, type Account, type Action, type CustodyAudit, type Request } from '../demo'
import { fixed, money } from '../money'

const wholeShares = new Intl.NumberFormat('en-US')

export function Reconciliation({ user, custody, queue, dispatch }: {
  user: Account; custody: CustodyAudit; queue: Request[]; dispatch: Dispatch<Action>
}) {
  const { audit } = user
  const pending = queue.find(request => request.type === 'discrepancy')
  const plannedDiscrepancy = pending?.enabled ?? custody.discrepancy
  const matched = custody.positions.every(position => position.ledgerShares === position.brokerShares)
    && (!audit || matches(audit))
  const ledgerValue = audit && marketValue(audit.ledger, audit.market)
  const brokerValue = audit && marketValue(audit.statement, audit.market)
  return (
    <section className="card reconciliation" aria-labelledby="audit-title">
      <div className="card-top">
        <h2 id="audit-title">Reconciliation</h2>
        <span className={`status ${matched ? 'matched' : 'mismatch'}`} role="status">
          {matched ? 'Matched' : 'Mismatch'}
        </span>
      </div>
      <p className="muted audit-copy">Pooled custody across all accounts · Day {custody.day} close</p>
      <div className="table-scroll">
        <table aria-label="Whole-share custody">
          <thead><tr>
            <th scope="col">Stock</th>
            <th scope="col">Customer allocations</th>
            <th scope="col">Platform inventory</th>
            <th scope="col">Ledger whole shares</th>
            <th scope="col">Broker whole shares</th>
          </tr></thead>
          <tbody>
            {custody.positions.map(position => (
              <tr key={position.symbol} className={position.ledgerShares === position.brokerShares ? undefined : 'break'}>
                <th scope="row">{position.symbol}</th>
                <td>{fixed(position.allocated, 3)}</td>
                <td>{fixed(position.inventory, 3)}</td>
                <td>{position.ledgerShares === null ? 'Unbalanced' : wholeShares.format(position.ledgerShares)}</td>
                <td>{wholeShares.format(position.brokerShares)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted audit-copy">Customer allocations plus platform inventory equal the ledger custody total.</p>
      <div className="scenario-actions">
        {pending && <span className="muted">{plannedDiscrepancy ? 'Broker mismatch queued' : 'Broker restore queued'}</span>}
        <button className="quiet" onClick={() => dispatch({
          type: 'queue', request: { type: 'discrepancy', enabled: !plannedDiscrepancy },
        })}>{pending ? 'Cancel queued broker change' : plannedDiscrepancy ? 'Queue broker restore' : 'Queue broker mismatch'}</button>
      </div>
      <h3 className="audit-copy">Selected account allocations</h3>
      {audit && ledgerValue && brokerValue ? (
        <>
          <p className="muted audit-copy">{user.name} · Day {audit.day} close</p>
          <div className="table-scroll">
            <table aria-label="Selected account allocation check">
              <thead><tr><th scope="col">Check</th><th scope="col">Ledger</th><th scope="col">Broker allocation</th></tr></thead>
              <tbody>
                <tr className={audit.ledger.cash === audit.statement.cash ? undefined : 'break'}>
                  <th scope="row">Brokerage cash</th><td>{money(audit.ledger.cash)}</td><td>{money(audit.statement.cash)}</td>
                </tr>
                {assets.map(({ symbol }) => (
                  <tr key={symbol} className={audit.ledger.shares[symbol] === audit.statement.shares[symbol] ? undefined : 'break'}>
                    <th scope="row">{symbol} allocated shares</th><td>{fixed(audit.ledger.shares[symbol], 3)}</td><td>{fixed(audit.statement.shares[symbol], 3)}</td>
                  </tr>
                ))}
                <tr><th scope="row">Marked value · USD</th><td>{money(ledgerValue.usd)}</td><td>{money(brokerValue.usd)}</td></tr>
                <tr><th scope="row">Marked value · SGD</th><td>{money(ledgerValue.sgd, 'SGD')}</td><td>{money(brokerValue.sgd, 'SGD')}</td></tr>
              </tbody>
            </table>
          </div>
        </>
      ) : <p className="muted audit-copy">This account’s first allocation check runs at the next close.</p>}
    </section>
  )
}
