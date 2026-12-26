import type { Dispatch } from 'react'
import { assets, marketValue, planName, template, withdrawalBalance, type Account, type Action, type Market, type Request } from '../demo'
import { fixed, money } from '../money'
import { WithdrawalForm } from './WithdrawalForm'

export function Plans({ user, market, queue, dispatch }: {
  user: Account; market: Market; queue: Request[]; dispatch: Dispatch<Action>
}) {
  return (
    <section className="card positions" aria-labelledby="positions-title">
      <h2 id="positions-title">Investment plans</h2>
      {user.plans.length === 0 && <p className="muted audit-copy">Plan positions appear after the first deposit batch.</p>}
      {user.plans.map(plan => {
        const definition = template(plan.templateId)
        const name = planName(plan)
        const value = marketValue({ cash: 0n, shares: plan.shares }, market).usd
        const isQueued = (type: 'rebalance' | 'withdraw') =>
          queue.some(request => request.type === type && request.userId === user.id && request.plan === plan.id)
        const hasBalance = assets.some(({ symbol }) => plan.shares[symbol] > 0n)
        const available = withdrawalBalance(plan, market)
        const pending = user.pendingInvestments.filter(investment => investment.planId === plan.id)
        const reserved = pending.reduce((sum, investment) => sum + investment.cents, 0n)
        return (
          <section className="holding" key={plan.id} aria-label={name}>
            <div className="card-top">
              <h3>{name}</h3>
              <strong>Plan value {money(value)}</strong>
            </div>
            <p className="muted">Allocated {money(plan.funded)}</p>
            {reserved > 0n && <p className="muted">{money(reserved)} reserved for purchases at the next close</p>}
            {user.pendingWithdrawals.filter(withdrawal => withdrawal.planId === plan.id).map(withdrawal => (
              <p className="muted" key={withdrawal.saleDay}>
                {withdrawal.stage === 'conversion'
                  ? `${money(withdrawal.usd)} scheduled for SGD conversion on Day ${withdrawal.dueDay}`
                  : `${money(withdrawal.sgd, 'SGD')} scheduled for payout on Day ${withdrawal.dueDay}`}
              </p>
            ))}
            {plan.withdrawnSgd > 0n && <p className="muted">Paid out {money(plan.withdrawnSgd, 'SGD')}</p>}
            <div className="table-scroll">
              <table>
                <thead><tr><th>Stock</th><th>Target</th><th>Shares</th><th>Mark / share</th></tr></thead>
                <tbody>
                  {assets.map(({ symbol, name }, index) => (
                    <tr key={symbol}>
                      <th scope="row"><span className={`asset asset-${index}`}>{symbol}</span><span className="asset-name">{name}</span></th>
                      <td>{definition.weights[symbol].toString()}%</td>
                      <td>{fixed(plan.shares[symbol], 3)}</td>
                      <td>{money(market.prices[symbol])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasBalance && (
              <div className="plan-actions">
                <button className="quiet" disabled={isQueued('rebalance')} onClick={() => dispatch({
                  type: 'queue', request: { type: 'rebalance', userId: user.id, plan: plan.id },
                })}>{isQueued('rebalance') ? 'Rebalance queued' : 'Queue rebalance'}</button>
                {isQueued('withdraw') ? <span className="muted">Withdrawal queued</span> : available > 0n && (
                  <WithdrawalForm userId={user.id} plan={plan.id} available={available} dispatch={dispatch} />
                )}
              </div>
            )}
          </section>
        )
      })}
    </section>
  )
}
