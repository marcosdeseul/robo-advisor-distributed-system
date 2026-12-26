import type { Dispatch } from 'react'
import { accountValue, type Action, type Demo } from '../demo'
import { createId } from '../ids'
import { money } from '../money'

export function Users({ demo, dispatch }: { demo: Demo; dispatch: Dispatch<Action> }) {
  return (
    <section className="card users" aria-labelledby="users-title">
      <div className="card-top">
        <h2 id="users-title">Users</h2>
        <span className="muted">{demo.users.length} accounts</span>
      </div>
      <form className="add-user" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const name = String(new FormData(form).get('name')).trim()
        if (name) {
          dispatch({ type: 'add', id: createId('user'), name })
          form.reset()
        }
      }}>
        <label htmlFor="user-name">New user name</label>
        <input id="user-name" name="name" placeholder="e.g. Taylor Wong" maxLength={60} required />
        <button className="primary" type="submit">Add user</button>
      </form>
      <div className="table-scroll">
        <table>
          <thead><tr><th>User</th><th>Deposited · SGD</th><th>Est. value · USD</th><th>Est. value · SGD</th></tr></thead>
          <tbody>
            {demo.users.map(user => {
              const valuation = accountValue(user, demo.market)
              return (
                <tr key={user.id} data-selected={user.id === demo.selectedId}>
                  <th scope="row">
                    <button className="user-picker" aria-pressed={user.id === demo.selectedId}
                      onClick={() => dispatch({ type: 'select', id: user.id })}>{user.name}</button>
                  </th>
                  <td>{money(user.deposited, 'SGD')}</td>
                  <td>{money(valuation.usd)}</td>
                  <td>{money(valuation.sgd, 'SGD')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
