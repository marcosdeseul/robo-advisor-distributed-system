import { useReducer, useState } from 'react'
import { AccountActivity } from './components/AccountActivity'
import { AccountPerformance } from './components/AccountPerformance'
import { AppHeader } from './components/AppHeader'
import { CashBalances } from './components/CashBalances'
import { Deposit } from './components/Deposit'
import { MarketControls } from './components/MarketControls'
import { Plans } from './components/Plans'
import { Portfolio } from './components/Portfolio'
import { Queue } from './components/Queue'
import { Reconciliation } from './components/Reconciliation'
import { Users } from './components/Users'
import { demoReducer, initialDemo } from './demo'
import type { Currency } from './money'

export function App() {
  const [demo, dispatch] = useReducer(demoReducer, undefined, initialDemo)
  const [currency, setCurrency] = useState<Currency>('USD')
  const [resetCount, setResetCount] = useState(0)
  const user = demo.users.find(account => account.id === demo.selectedId)!

  function reset() {
    dispatch({ type: 'reset' })
    setCurrency('USD')
    setResetCount(count => count + 1)
  }

  return (
    <>
      <AppHeader onReset={reset} />
      <main>
        <div className="intro">
          <div>
            <h1>Investment dashboard</h1>
            <p aria-live="polite">Day {demo.day} closed · {demo.queue.length} queued for Day {demo.day + 1}</p>
          </div>
          <button className="primary advance-day" onClick={event => {
            if (event.detail <= 1) dispatch({ type: 'next', expectedDay: demo.day })
          }}>Next day</button>
        </div>
        <div className="layout">
          <div className="primary-column">
            <Portfolio key={`portfolio-${resetCount}`} demo={demo} currency={currency} setCurrency={setCurrency} />
            <Users key={resetCount} demo={demo} dispatch={dispatch} />
            <div className="account-heading"><h2>{user.name}</h2><span className="muted">Selected account</span></div>
            <CashBalances user={user} />
            <AccountPerformance key={`performance-${resetCount}-${user.id}`} userId={user.id} history={demo.history} />
            <Plans key={`${resetCount}-${user.id}`} user={user} market={demo.market} queue={demo.queue} dispatch={dispatch} />
            <Reconciliation user={user} custody={demo.custody} queue={demo.queue} dispatch={dispatch} />
          </div>
          <aside className="side-column" aria-label="Batch controls and activity">
            <Queue demo={demo} />
            <Deposit key={`deposit-${resetCount}-${user.id}`} user={user} dispatch={dispatch} />
            <MarketControls key={resetCount} demo={demo} dispatch={dispatch} />
            <AccountActivity user={user} />
          </aside>
        </div>
      </main>
    </>
  )
}
