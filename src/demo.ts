import planData from './data/plans.json'
import userData from './data/users.json'
import { FX_SCALE, SHARE_SCALE, fixed, lesser, money, round, sgdFromUsd, splitUsd, usdFromSgd } from './money'

export const assets = [
  { symbol: 'NRTH', name: 'Northstar Equity' },
  { symbol: 'TIDE', name: 'Tidewater Index' },
  { symbol: 'CEDR', name: 'Cedar Industries' },
] as const

export const templates = planData.templates.map(({ id, name, weights }) => ({
  id, name,
  weights: { NRTH: BigInt(weights.NRTH), TIDE: BigInt(weights.TIDE), CEDR: BigInt(weights.CEDR) },
}))

export type Symbol = (typeof assets)[number]['symbol']
type TemplateId = (typeof templates)[number]['id']
export type UserId = string
export type PlanId = string
type ByAsset = Record<Symbol, bigint>
type Balances = { cash: bigint; shares: ByAsset }
export type Market = { fx: bigint; prices: ByAsset }
export type Holding = {
  id: PlanId; ordinal: number; templateId: TemplateId; shares: ByAsset; funded: bigint; withdrawnSgd: bigint
}
type PendingInvestment = { planId: PlanId; cents: bigint; purchaseDay: number }
type PendingWithdrawal = { planId: PlanId; full: boolean; saleDay: number; dueDay: number } & (
  | { stage: 'conversion'; usd: bigint }
  | { stage: 'payout'; sgd: bigint }
)
type AccountMark = { deposited: bigint; sgd: bigint; paidOut: bigint }
type Mark = { usd: bigint; sgd: bigint; day: number; accounts: Record<UserId, AccountMark> }
type Event = { title: string; detail: string; day: number }
type Audit = { ledger: Balances; statement: Balances; market: Market; day: number }
type CustodyPosition = {
  symbol: Symbol
  allocated: bigint
  inventory: bigint
  ledgerShares: bigint | null
  brokerShares: bigint
}
export type CustodyAudit = { day: number; discrepancy: boolean; positions: CustodyPosition[] }

export type Account = {
  id: UserId
  name: string
  deposited: bigint
  sgdCash: bigint
  usdCash: bigint
  brokerageCash: bigint
  plans: Holding[]
  pendingInvestments: PendingInvestment[]
  pendingWithdrawals: PendingWithdrawal[]
  statement: Balances
  audit: Audit | null
  lastWithdrawalConversion: { day: number; usd: bigint; sgd: bigint } | null
  lastWithdrawalPayout: { day: number; sgd: bigint } | null
  events: Event[]
}

export type Allocation = { planId: PlanId; cents: bigint; templateId?: TemplateId }
type Withdrawal = { type: 'withdraw'; userId: UserId; plan: PlanId; amount: bigint | 'all' }
type AccountRequest = Withdrawal | ({ userId: UserId } & (
  | { type: 'deposit'; cents: bigint; allocations: Allocation[] }
  | { type: 'rebalance'; plan: PlanId }
))
export type Request =
  | AccountRequest
  | { type: 'price'; symbol: Symbol; cents: bigint }
  | { type: 'fx'; rate: bigint }
  | { type: 'discrepancy'; enabled: boolean }

export type Demo = {
  users: Account[]
  selectedId: UserId
  day: number
  market: Market
  custody: CustodyAudit
  queue: Request[]
  history: Mark[]
}

export type Action =
  | { type: 'queue'; request: Request }
  | { type: 'next'; expectedDay: number }
  | { type: 'add'; id: UserId; name: string }
  | { type: 'select'; id: UserId }
  | { type: 'reset' }

export const maxCash = 100_000_000n

function noShares(): ByAsset {
  return { NRTH: 0n, TIDE: 0n, CEDR: 0n }
}

export function template(templateId: TemplateId) {
  return templates.find(item => item.id === templateId)!
}

export function planName(plan: Holding) {
  return `${template(plan.templateId).name} #${plan.ordinal}`
}

function emptyAccount(id: UserId, name: string): Account {
  return {
    id, name, deposited: 0n, sgdCash: 0n, usdCash: 0n, brokerageCash: 0n, plans: [], pendingInvestments: [],
    pendingWithdrawals: [], statement: { cash: 0n, shares: noShares() },
    audit: null, lastWithdrawalConversion: null, lastWithdrawalPayout: null, events: [],
  }
}

export function brokerage(user: Account): Balances {
  const balance = { cash: user.brokerageCash, shares: noShares() }
  for (const plan of user.plans) {
    for (const { symbol } of assets) balance.shares[symbol] += plan.shares[symbol]
  }
  return balance
}

function markedValue(balances: Balances, market: Market) {
  return assets.reduce(
    (sum, { symbol }) => sum + balances.shares[symbol] * market.prices[symbol],
    balances.cash * SHARE_SCALE,
  )
}

export function marketValue(balances: Balances, market: Market) {
  const value = markedValue(balances, market)
  return { usd: round(value, SHARE_SCALE), sgd: round(value * market.fx, FX_SCALE * SHARE_SCALE) }
}

export function accountValue(user: Account, market: Market) {
  const value = markedValue(brokerage(user), market) + user.usdCash * SHARE_SCALE
  return {
    usd: round(value * market.fx + user.sgdCash * SHARE_SCALE * FX_SCALE, market.fx * SHARE_SCALE),
    sgd: user.sgdCash + round(value * market.fx, FX_SCALE * SHARE_SCALE),
  }
}

function totalValue(users: Account[], market: Market, day: number): Mark {
  const total: Mark = { usd: 0n, sgd: 0n, day, accounts: {} }
  for (const user of users) {
    const value = accountValue(user, market)
    total.usd += value.usd
    total.sgd += value.sgd
    total.accounts[user.id] = {
      deposited: user.deposited,
      sgd: value.sgd,
      paidOut: user.plans.reduce((paid, plan) => paid + plan.withdrawnSgd, 0n),
    }
  }
  return total
}

export function matches(audit: Audit) {
  return audit.ledger.cash === audit.statement.cash
    && assets.every(({ symbol }) => audit.ledger.shares[symbol] === audit.statement.shares[symbol])
}

function closeCustody(users: Account[], day: number, discrepancy: boolean): CustodyAudit {
  const booked = users.map(user => brokerage(user).shares)
  const positions = assets.map(({ symbol }) => {
    const allocated = booked.reduce((sum, shares) => sum + shares[symbol], 0n)
    const filled = users.reduce((sum, user) => sum + user.statement.shares[symbol], 0n)
    // The platform owns the unallocated fraction of the last whole share in the pool.
    const whole = (filled + SHARE_SCALE - 1n) / SHARE_SCALE
    const inventory = whole * SHARE_SCALE - filled
    const ledgerLots = allocated + inventory
    const ledgerShares = ledgerLots % SHARE_SCALE === 0n ? ledgerLots / SHARE_SCALE : null
    const brokerShares = whole + (discrepancy && symbol === 'NRTH' ? 1n : 0n)
    return { symbol, allocated, inventory, ledgerShares, brokerShares }
  })
  return { day, discrepancy, positions }
}

function record(user: Account, day: number, title: string, detail: string): Account {
  return { ...user, events: [...user.events, { day, title, detail }] }
}

export function validDeposit(cents: bigint, allocations: Allocation[]) {
  return cents >= 100n && cents <= maxCash && allocations.length > 0
    && new Set(allocations.map(item => item.planId)).size === allocations.length
    && allocations.every(item => item.cents > 0n)
    && allocations.reduce((sum, item) => sum + item.cents, 0n) === cents
}

function fundDeposit(user: Account, request: Extract<AccountRequest, { type: 'deposit' }>,
  market: Market, day: number): Account {
  const usd = usdFromSgd(request.cents, market.fx)
  const proceeds = splitUsd(usd, request.allocations.map(item => item.cents))
  const plans = [...user.plans]
  const pendingInvestments = [...user.pendingInvestments]
  const purchaseDay = day + 1

  request.allocations.forEach((allocation, index) => {
    const funded = proceeds[index]!
    const { planId, templateId } = allocation
    if (templateId !== undefined) {
      plans.push({
        id: planId, ordinal: plans.length + 1, templateId, funded, shares: noShares(), withdrawnSgd: 0n,
      })
    } else {
      const index = plans.findIndex(plan => plan.id === planId)
      const holding = plans[index]!
      plans[index] = { ...holding, funded: holding.funded + funded }
    }
    if (funded > 0n) pendingInvestments.push({ planId, cents: funded, purchaseDay })
  })

  return record({
    ...user, deposited: user.deposited + request.cents, plans, pendingInvestments,
    brokerageCash: user.brokerageCash + usd,
    statement: { ...user.statement, cash: user.statement.cash + usd },
  }, day, 'Deposit funded automatically',
  `${money(request.cents, 'SGD')} in SGD cash → ${money(usd)} in USD cash → brokerage at ${fixed(market.fx, 4)} SGD per USD · purchases scheduled for Day ${purchaseDay}`)
}

function proceeds(shares: bigint, price: bigint) {
  return shares * price / SHARE_SCALE
}

export function withdrawalBalance(plan: Holding, market: Market) {
  return assets.reduce((sum, { symbol }) => sum + proceeds(plan.shares[symbol], market.prices[symbol]), 0n)
}

export function isFullWithdrawal(amount: bigint, available: bigint) {
  return amount * 10n > available * 9n
}

function sellForWithdrawal(plan: Holding, target: bigint, full: boolean, market: Market) {
  if (full) return { ...plan.shares }
  const sales = noShares()
  const liquidValue = withdrawalBalance(plan, market)
  let remaining = target
  // Sell a proportional number of lots first, then top up any cent shortfall.
  for (const { symbol } of assets) {
    sales[symbol] = plan.shares[symbol] * target / liquidValue
    remaining -= proceeds(sales[symbol], market.prices[symbol])
  }
  for (const { symbol } of assets) {
    if (remaining <= 0n) break
    const price = market.prices[symbol]
    const prior = proceeds(sales[symbol], price)
    const lots = ((prior + remaining) * SHARE_SCALE + price - 1n) / price
    sales[symbol] = lesser(plan.shares[symbol], lots)
    remaining -= proceeds(sales[symbol], price) - prior
  }
  return sales
}

function sellWithdrawal(user: Account, request: Withdrawal, market: Market, day: number): Account {
  const plan = user.plans.find(holding => holding.id === request.plan)!
  const name = planName(plan)
  const available = withdrawalBalance(plan, market)
  const requested = request.amount === 'all' ? available : request.amount
  const convertedAtClose = request.amount !== 'all' && isFullWithdrawal(requested, available)
  const full = request.amount === 'all' || convertedAtClose
  const usd = full ? available : requested
  if (usd === 0n) {
    return record(user, day, `${name} · withdrawal rejected`, 'Proceeds are below one USD cent.')
  }

  const sales = sellForWithdrawal(plan, usd, full, market)
  const remaining = { ...plan.shares }
  const brokerShares = { ...user.statement.shares }
  let sold = 0n
  for (const { symbol } of assets) {
    sold += proceeds(sales[symbol], market.prices[symbol])
    remaining[symbol] -= sales[symbol]
    brokerShares[symbol] -= sales[symbol]
  }
  return record({
    ...user,
    plans: user.plans.map(holding => holding.id === plan.id ? { ...holding, shares: remaining } : holding),
    brokerageCash: user.brokerageCash + sold,
    statement: { cash: user.statement.cash + sold, shares: brokerShares },
    pendingWithdrawals: [...user.pendingWithdrawals, {
      planId: plan.id, full, saleDay: day, dueDay: day + 1, stage: 'conversion', usd,
    }],
  }, day, `${name} · withdrawal sold`,
  `${money(sold)} sold · ${money(usd)} reserved in brokerage for conversion on Day ${day + 1}`
    + (convertedAtClose ? ' · Requested amount exceeded 90% at close.' : ''))
}

function advanceWithdrawal(user: Account, pending: PendingWithdrawal, market: Market, day: number): Account {
  if (pending.dueDay > day) {
    return { ...user, pendingWithdrawals: [...user.pendingWithdrawals, pending] }
  }

  const { planId, saleDay, full } = pending
  const name = planName(user.plans.find(plan => plan.id === planId)!)
  if (pending.stage === 'conversion') {
    const { usd } = pending
    const sgd = sgdFromUsd(usd, market.fx)
    if (sgd === 0n) {
      return record({
        ...user,
        pendingWithdrawals: [...user.pendingWithdrawals, { ...pending, dueDay: day + 1 }],
      }, day, `${name} · conversion deferred`, `${money(usd)} remains in brokerage. The closing FX rate gives less than one SGD cent.`)
    }
    const prior = user.lastWithdrawalConversion?.day === day ? user.lastWithdrawalConversion : null
    return record({
      ...user, brokerageCash: user.brokerageCash - usd, sgdCash: user.sgdCash + sgd,
      statement: { ...user.statement, cash: user.statement.cash - usd },
      lastWithdrawalConversion: { day, usd: (prior?.usd ?? 0n) + usd, sgd: (prior?.sgd ?? 0n) + sgd },
      pendingWithdrawals: [...user.pendingWithdrawals, { planId, saleDay, full, stage: 'payout', sgd, dueDay: day + 1 }],
    }, day, `${name} · withdrawal converted to SGD`,
    `${money(usd)} from brokerage → USD cash → ${money(sgd, 'SGD')} at ${fixed(market.fx, 4)} SGD per USD · payout scheduled for Day ${day + 1}`)
  }

  const { sgd } = pending
  const paidToday = user.lastWithdrawalPayout?.day === day ? user.lastWithdrawalPayout.sgd : 0n
  return record({
    ...user, sgdCash: user.sgdCash - sgd,
    plans: user.plans.map(plan => plan.id === planId ? { ...plan, withdrawnSgd: plan.withdrawnSgd + sgd } : plan),
    lastWithdrawalPayout: { day, sgd: paidToday + sgd },
  }, day, `${name} · ${full ? 'full withdrawal' : 'withdrawal'} paid out`, `${money(sgd, 'SGD')} paid to the user`)
}

// Fractional lots are 0.001 shares. Round a sell credit down and a buy debit up.
function tradePlan(plan: Holding, contribution: bigint, rebalance: boolean, market: Market) {
  const next = { ...plan, shares: { ...plan.shares } }
  const weights = assets.map(({ symbol }) => template(plan.templateId).weights[symbol])
  const budget = rebalance ? markedValue({ cash: contribution, shares: plan.shares }, market) / SHARE_SCALE : contribution
  const targets = splitUsd(budget, weights)
  let sold = 0n
  let bought = 0n

  if (rebalance) {
    assets.forEach(({ symbol }, index) => {
      const target = targets[index]! * SHARE_SCALE / market.prices[symbol]
      const excess = next.shares[symbol] - target
      if (excess <= 0n) return
      const credit = proceeds(excess, market.prices[symbol])
      if (credit === 0n) return
      next.shares[symbol] -= excess
      sold += credit
    })
  }

  assets.forEach(({ symbol }, index) => {
    const price = market.prices[symbol]
    const target = targets[index]! * SHARE_SCALE
    const available = rebalance ? target - next.shares[symbol] * price : target
    if (available <= 0n) return
    const cashBudget = contribution + sold - bought
    const lots = lesser(available, cashBudget * SHARE_SCALE) / price
    const debit = (lots * price + SHARE_SCALE - 1n) / SHARE_SCALE
    next.shares[symbol] += lots
    bought += debit
  })

  return { next, sold, bought }
}

function closeAccount(user: Account, requests: AccountRequest[], market: Market, day: number): Account {
  const contributions = new Map<PlanId, bigint>()
  const rebalances = new Set<PlanId>()
  const withdrawals: Withdrawal[] = []
  const pendingInvestments: PendingInvestment[] = []

  for (const investment of user.pendingInvestments) {
    if (investment.purchaseDay > day) {
      pendingInvestments.push(investment)
    } else {
      const { planId, cents } = investment
      contributions.set(planId, (contributions.get(planId) ?? 0n) + cents)
    }
  }
  user = { ...user, pendingInvestments }

  for (const request of requests) {
    switch (request.type) {
      case 'deposit':
        user = fundDeposit(user, request, market, day)
        break
      case 'withdraw':
        withdrawals.push(request)
        break
      case 'rebalance':
        rebalances.add(request.plan)
        break
    }
  }

  const statement = { cash: user.statement.cash, shares: { ...user.statement.shares } }
  const plans = user.plans.map(plan => {
    const contribution = contributions.get(plan.id) ?? 0n
    const rebalance = rebalances.has(plan.id)
    if (!rebalance && contribution === 0n) return plan
    const { next, sold, bought } = tradePlan(plan, contribution, rebalance, market)
    statement.cash += sold - bought
    for (const { symbol } of assets) statement.shares[symbol] += next.shares[symbol] - plan.shares[symbol]
    user = record({ ...user, brokerageCash: user.brokerageCash + sold - bought },
      day, `${planName(plan)} · ${rebalance ? 'rebalanced' : 'allocation processed'}`,
      `${money(bought)} bought · ${money(sold)} sold · ${money(contribution + sold - bought)} left in user brokerage cash`)
    return next
  })

  const settled = user.pendingWithdrawals.reduce<Account>((account, pending) => advanceWithdrawal(account, pending, market, day),
    { ...user, plans, statement, pendingWithdrawals: [] })
  const account = withdrawals.reduce((next, request) => sellWithdrawal(next, request, market, day), settled)
  const audit = { ledger: brokerage(account), statement: account.statement, market, day }
  return { ...account, audit }
}

export function initialDemo(): Demo {
  const market: Market = { fx: 13_500n, prices: { NRTH: 12_300n, TIDE: 8_175n, CEDR: 5_640n } }
  const users = userData.map(({ id, name, initialDepositSgdCents }) => {
    const cents = BigInt(initialDepositSgdCents)
    const allocations = planData.instances.filter(plan => plan.userId === id).map(plan => ({
      planId: plan.id, templateId: plan.templateId, cents: BigInt(plan.initialAllocationSgdCents),
    }))
    const funded = closeAccount(emptyAccount(id, name), [
      { type: 'deposit', userId: id, cents, allocations },
    ], market, 0)
    return closeAccount(funded, [], market, 1)
  })
  return {
    users, day: 1, market, selectedId: users[0]!.id, queue: [],
    custody: closeCustody(users, 1, false),
    history: [totalValue(users, market, 1)],
  }
}

function closeDay(state: Demo): Demo {
  const day = state.day + 1
  const market = { fx: state.market.fx, prices: { ...state.market.prices } }
  const accountRequests: AccountRequest[] = []
  let discrepancy = state.custody.discrepancy
  for (const request of state.queue) {
    if (request.type === 'fx') market.fx = request.rate
    else if (request.type === 'price') market.prices[request.symbol] = request.cents
    else if (request.type === 'discrepancy') discrepancy = request.enabled
    else accountRequests.push(request)
  }
  const users = state.users.map(user =>
    closeAccount(user, accountRequests.filter(request => request.userId === user.id), market, day))
  return {
    ...state, day, market, users, queue: [],
    custody: closeCustody(users, day, discrepancy),
    history: [...state.history, totalValue(users, market, day)],
  }
}

function prepareRequest(state: Demo, request: Request): Request | null {
  if (request.type === 'fx') return request.rate >= 1_000n && request.rate <= 100_000n ? request : null
  if (request.type === 'price') return request.cents >= 1n && request.cents <= 10_000_000n ? request : null
  if (request.type === 'discrepancy') return request
  const user = state.users.find(account => account.id === request.userId)
  if (!user) return null
  if (request.type === 'deposit') {
    const usedPlanIds = new Set(state.users.flatMap(account => account.plans.map(plan => plan.id)))
    for (const queued of state.queue) {
      if (queued.type !== 'deposit') continue
      for (const allocation of queued.allocations) usedPlanIds.add(allocation.planId)
    }
    const valid = validDeposit(request.cents, request.allocations)
      && request.allocations.every(({ planId, templateId }) => templateId === undefined
        ? user.plans.some(plan => plan.id === planId)
        : !usedPlanIds.has(planId) && templates.some(definition => definition.id === templateId))
    return valid ? request : null
  }
  if (request.type === 'withdraw') {
    const plan = user.plans.find(holding => holding.id === request.plan)
    if (!plan) return null
    const available = withdrawalBalance(plan, state.market)
    if (request.amount === 'all') return available > 0n ? request : null
    if (request.amount <= 0n || request.amount > available) return null
    return isFullWithdrawal(request.amount, available) ? { ...request, amount: 'all' } : request
  }
  if (request.type === 'rebalance' && !user.plans.some(plan => plan.id === request.plan)) return null
  return request
}

function replaceKey(request: Request) {
  switch (request.type) {
    case 'fx': return 'fx'
    case 'price': return `price/${request.symbol}`
    case 'rebalance': return `rebalance/${request.userId}/${request.plan}`
    case 'withdraw': return `withdraw/${request.userId}/${request.plan}`
    case 'discrepancy': return 'discrepancy'
    default: return null
  }
}

export function demoReducer(state: Demo, action: Action): Demo {
  switch (action.type) {
    case 'reset':
      return initialDemo()
    case 'next':
      return action.expectedDay === state.day ? closeDay(state) : state
    case 'select':
      return state.users.some(user => user.id === action.id) ? { ...state, selectedId: action.id } : state
    case 'add': {
      const name = action.name.trim()
      if (!name || name.length > 60 || state.users.some(user => user.id === action.id)) return state
      const user = emptyAccount(action.id, name)
      return { ...state, users: [...state.users, user], selectedId: user.id }
    }
    case 'queue': {
      const request = prepareRequest(state, action.request)
      if (!request) return state
      const key = replaceKey(request)
      const queue = key ? state.queue.filter(item => replaceKey(item) !== key) : state.queue
      if (request.type === 'discrepancy' && state.custody.discrepancy === request.enabled) return { ...state, queue }
      return { ...state, queue: [...queue, request] }
    }
  }
}
