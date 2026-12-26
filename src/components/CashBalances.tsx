import type { Account } from '../demo'
import { money } from '../money'

export function CashBalances({ user }: { user: Account }) {
  const conversion = user.lastWithdrawalConversion
  const payout = user.lastWithdrawalPayout
  const reserved = user.pendingInvestments.reduce((sum, investment) => sum + investment.cents, 0n)
  const awaitingConversion = user.pendingWithdrawals.reduce((sum, withdrawal) =>
    sum + (withdrawal.stage === 'conversion' ? withdrawal.usd : 0n), 0n)
  const awaitingPayout = user.pendingWithdrawals.reduce((sum, withdrawal) =>
    sum + (withdrawal.stage === 'payout' ? withdrawal.sgd : 0n), 0n)

  return (
    <section className="balances" aria-label="Cash balances">
      <div>
        <span>SGD cash at close</span><strong data-testid="sgd-cash">{money(user.sgdCash, 'SGD')}</strong>
        {awaitingPayout > 0n && <span className="cash-transfer-detail">
          {money(awaitingPayout, 'SGD')} awaiting payout
        </span>}
        {payout && <span className="cash-transfer-detail">
          Day {payout.day} · {money(payout.sgd, 'SGD')} paid out
        </span>}
      </div>
      <div>
        <span>USD cash at close</span><strong data-testid="usd-cash">{money(user.usdCash)}</strong>
        {conversion && <span className="cash-transfer-detail">
          Day {conversion.day} · {money(conversion.usd)} credited and converted to {money(conversion.sgd, 'SGD')}
        </span>}
      </div>
      <div>
        <span>USD brokerage cash</span><strong data-testid="brokerage-cash">{money(user.brokerageCash)}</strong>
        {reserved > 0n && <span className="cash-transfer-detail">{money(reserved)} reserved for purchases</span>}
        {awaitingConversion > 0n && <span className="cash-transfer-detail">
          {money(awaitingConversion)} awaiting SGD conversion
        </span>}
      </div>
    </section>
  )
}
