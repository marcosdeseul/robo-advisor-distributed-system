import { useState, type Dispatch } from 'react'
import { isFullWithdrawal, type Action, type PlanId, type UserId } from '../demo'
import { money, parseFixed } from '../money'

export function WithdrawalForm({ userId, plan, available, dispatch }: {
  userId: UserId; plan: PlanId; available: bigint; dispatch: Dispatch<Action>
}) {
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const inputId = `withdraw-${plan}`
  const cents = parseFixed(amount, 2)
  const full = cents !== null && cents <= available && isFullWithdrawal(cents, available)
  const queueWithdrawal = (requested: bigint | 'all') => dispatch({
    type: 'queue', request: { type: 'withdraw', userId, plan, amount: requested },
  })

  return (
    <details className="plan-withdrawal">
      <summary>Withdraw</summary>
      <form className="request-form" onSubmit={event => {
        event.preventDefault()
        if (cents === null || cents === 0n) {
          setError('Enter a positive USD amount with up to two decimal places.')
          return
        }
        if (cents > available) {
          setError(`Enter up to ${money(available)}, the available balance at the last close.`)
          return
        }
        queueWithdrawal(cents)
      }}>
        <label htmlFor={inputId}>Withdrawal amount (USD)</label>
        <input id={inputId} type="number" min="0.01" step="0.01" required
          aria-describedby={`${inputId}-help`} value={amount} onChange={event => {
            setAmount(event.target.value)
            setError('')
          }} />
        <p className="muted" id={`${inputId}-help`}>{money(available)} available at the last close. Sale, SGD conversion, and payout happen on successive closes. Requests above 90% withdraw the full balance.</p>
        {full && <p className="muted" role="status">The next close will sell the full plan.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="plan-actions">
          <button className="quiet" type="submit">{full ? 'Queue full withdrawal' : 'Queue withdrawal'}</button>
          {!full && <button className="quiet" type="button" onClick={() => queueWithdrawal('all')}>Queue full withdrawal</button>}
        </div>
      </form>
    </details>
  )
}
