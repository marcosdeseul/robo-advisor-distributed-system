import { useState, type Dispatch, type FormEvent } from 'react'
import { maxCash, templates, validDeposit, type Account, type Action, type Allocation } from '../demo'
import { createId } from '../ids'
import { money, parseFixed } from '../money'
import { DepositAllocation, type AllocationInput } from './DepositAllocation'

const emptyAllocation: AllocationInput = { target: '', amount: '' }

export function Deposit({ user, dispatch }: { user: Account; dispatch: Dispatch<Action> }) {
  const [error, setError] = useState('')
  const [rows, setRows] = useState([emptyAllocation])
  const [splitOpen, setSplitOpen] = useState(false)
  const total = rows.reduce((sum, row) => sum + (parseFixed(row.amount, 2) ?? 0n), 0n)
  const extra = rows.slice(1)
  const additionalRows = extra.every(row => row.target && (parseFixed(row.amount, 2) ?? 0n) > 0n)
    ? [...extra, emptyAllocation] : extra
  const extraCount = extra.filter(row => row.target || row.amount).length

  function updateAllocation(index: number, field: keyof AllocationInput, value: string) {
    setError('')
    setRows(previous => {
      const next = [...previous]
      next[index] = { ...(next[index] ?? emptyAllocation), [field]: value }
      return next
    })
  }

  function queueDeposit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const allocations: Allocation[] = []
    for (const [index, { target, amount: value }] of rows.entries()) {
      if (!target && !value) continue
      const amount = parseFixed(value, 2)
      const definition = templates.find(item => `new-${item.id}` === target)
      const existing = user.plans.find(item => `existing-${item.id}` === target)
      if (amount === null || amount === 0n || (!definition && !existing)) {
        if (index > 0) setSplitOpen(true)
        setError('Choose a destination and enter a positive SGD amount for each allocation.')
        return
      }
      if (definition) allocations.push({ planId: createId('plan'), templateId: definition.id, cents: amount })
      else allocations.push({ planId: existing!.id, cents: amount })
    }
    if (allocations.length === 0) {
      setError('Choose a plan and enter an amount to deposit.')
      return
    }
    if (total < 100n || total > maxCash) {
      setError(`The deposit must total between ${money(100n, 'SGD')} and ${money(maxCash, 'SGD')}.`)
      return
    }
    if (!validDeposit(total, allocations)) {
      setError('Enter one total per existing plan.')
      return
    }
    dispatch({ type: 'queue', request: { type: 'deposit', userId: user.id, cents: total, allocations } })
    setError('')
    setRows([emptyAllocation])
    setSplitOpen(false)
  }

  return (
    <section className="card journey" aria-labelledby="deposit-title">
      <h2 id="deposit-title">Deposit and invest</h2>
      <p className="muted audit-copy">{user.name} · The deposit moves to USD brokerage cash at the next close. Shares are bought at the following close.</p>
      <form className="request-form" noValidate onSubmit={queueDeposit}>
        <DepositAllocation index={0} row={rows[0]!} plans={user.plans}
          onChange={(field, value) => updateAllocation(0, field, value)} />
        <details className="deposit-split" open={splitOpen} onToggle={event => setSplitOpen(event.currentTarget.open)}>
          <summary>Split across plans{extraCount > 0 && ` · ${extraCount} additional`}</summary>
          {splitOpen && additionalRows.map((row, index) => (
            <DepositAllocation key={index} index={index + 1} row={row} plans={user.plans}
              onChange={(field, value) => updateAllocation(index + 1, field, value)} />
          ))}
        </details>
        {extraCount > 0 && <p className="muted" aria-live="polite">Deposit total {money(total, 'SGD')}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" type="submit">Queue deposit</button>
      </form>
    </section>
  )
}
