import { planName, type Account, type Demo, type Request } from '../demo'
import { fixed, money } from '../money'

function requestDescription(request: Request, user?: Account) {
  switch (request.type) {
    case 'fx': return `FX · ${fixed(request.rate, 4)} SGD per USD`
    case 'price': return `${request.symbol} · ${money(request.cents)} per share`
    case 'deposit': return `Deposit ${money(request.cents, 'SGD')} · ${request.allocations.length} ${request.allocations.length === 1 ? 'plan' : 'plans'}`
    case 'withdraw':
    case 'rebalance': {
      const name = planName(user!.plans.find(plan => plan.id === request.plan)!)
      if (request.type === 'rebalance') return `Rebalance ${name}`
      return `Withdraw ${request.amount === 'all' ? 'full balance' : money(request.amount)} · ${name}`
    }
    case 'discrepancy': return request.enabled ? 'Add one NRTH share to broker statement' : 'Restore broker statement'
  }
}

export function Queue({ demo }: { demo: Demo }) {
  const scheduled = demo.users.reduce((sum, user) => sum + user.pendingInvestments.length, 0)
  const withdrawals = demo.users.flatMap(user => user.pendingWithdrawals)
  const conversions = withdrawals.filter(withdrawal => withdrawal.stage === 'conversion').length
  const payouts = withdrawals.length - conversions
  return (
    <section className="card request-queue" aria-labelledby="queue-title">
      <div className="card-top">
        <h2 id="queue-title">Day {demo.day + 1} queue</h2>
        <span className="status" data-testid="queue-count">{demo.queue.length}</span>
      </div>
      {demo.queue.length === 0 ? <p className="muted audit-copy">No requests queued.</p> : (
        <ol className="activity">
          {demo.queue.map((request, index) => {
            const user = 'userId' in request ? demo.users.find(user => user.id === request.userId) : undefined
            return (
              <li key={index}>
                <strong>{requestDescription(request, user)}</strong>
                <span>{request.type === 'discrepancy' ? 'Pooled custody' : user?.name ?? 'Shared market input'}</span>
              </li>
            )
          })}
        </ol>
      )}
      {scheduled > 0 && <p className="muted audit-copy">
        {scheduled} funded {scheduled === 1 ? 'allocation' : 'allocations'} scheduled for share purchases.
      </p>}
      {conversions > 0 && <p className="muted audit-copy">
        {conversions} {conversions === 1 ? 'withdrawal' : 'withdrawals'} scheduled for SGD conversion.
      </p>}
      {payouts > 0 && <p className="muted audit-copy">
        {payouts} SGD {payouts === 1 ? 'payout' : 'payouts'} scheduled.
      </p>}
    </section>
  )
}
