import { assets, maxCash, planName, templates, type Account } from '../demo'
import { fixed } from '../money'

export type AllocationInput = { target: string; amount: string }
const maxCashInput = fixed(maxCash, 2)

export function DepositAllocation({ index, row, plans, onChange }: {
  index: number
  row: AllocationInput
  plans: Account['plans']
  onChange: (field: keyof AllocationInput, value: string) => void
}) {
  const targetId = `target-${index + 1}`
  const amountId = `amount-${index + 1}`
  return (
    <fieldset className="allocation-field">
      {index > 0 && <legend>Allocation {index + 1}</legend>}
      <label htmlFor={targetId}>Plan destination</label>
      <select id={targetId} value={row.target} onChange={event => onChange('target', event.target.value)}>
        <option value="">Choose a destination</option>
        <optgroup label="Open a new plan">
          {templates.map(item => (
            <option key={item.id} value={`new-${item.id}`}>
              {item.name} ({assets.map(({ symbol }) => `${item.weights[symbol]}% ${symbol}`).join(', ')})
            </option>
          ))}
        </optgroup>
        {plans.length > 0 && <optgroup label="Top up an existing plan">
          {plans.map(plan => <option key={plan.id} value={`existing-${plan.id}`}>{planName(plan)}</option>)}
        </optgroup>}
      </select>
      <label htmlFor={amountId}>Plan amount (SGD)</label>
      <input id={amountId} type="number" min="0.01" max={maxCashInput} step="0.01"
        value={row.amount} onChange={event => onChange('amount', event.target.value)} />
    </fieldset>
  )
}
