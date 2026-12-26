# Tempofolio · Robo-advisor demo

A robo-advisor is an investment service that uses software to build and manage portfolios according to an investment strategy. Tempofolio is a one-page React demo of a fictional robo-advisor. Each plan template sets a target percentage for each stock in the portfolio. For example, Northstar Growth targets 50% Northstar Equity, 30% Tidewater Index, and 20% Cedar Industries.

## How client money gets invested

1. **Choose plans and deposit SGD.** The client decides how much to put into each plan. They can open a plan from a template or add money to an existing plan. The combined amount is the deposit.
2. **Fund the brokerage account at the next close.** The demo converts the deposit to USD at that day's exchange rate, transfers the USD to the brokerage account, and sets aside each plan's share for purchases.
3. **Buy fractional shares at the following close.** The demo invests each plan's reserved USD according to its target percentages, using the stock prices at that close. Any unspent USD stays in the client's brokerage cash balance.
4. **Update the portfolio value at each close.** Stock prices determine what the holdings are worth in USD, and the exchange rate determines their SGD equivalent. A client can request a rebalance to bring their holdings closer to the plan's target percentages.

## Demo data

At the Day 1 close, five sample users have original deposits of SGD 5,000–10,000 and hold one, two, or three plans. The demo includes three templates: Northstar Growth, Balanced Mix, and Cedar Tilt. Select a user to see their own plans and account activity, or add a user to start with an empty account.

The demo loads users from [users.json](src/data/users.json) and plan templates and instances from [plans.json](src/data/plans.json). Each seeded plan instance has its own ID and references its user and template by ID. Seed amounts are strings containing whole SGD cents. Users and plan instances created in the demo receive unique IDs when added or queued.

## Run locally

Use Node.js 20.19+ or 22.12+ with npm.

```sh
npm ci
npm run dev
```

`npm ci` installs the dependency versions recorded in [package-lock.json](package-lock.json). Open the URL printed by Vite. Run `npm run build` to type-check and build the app.

## Walk through the daily batches

1. **Queue Day 2.** Add a user. Select **Northstar Growth** under **Open a new plan** and enter SGD 600. Open **Split across plans**, select a new Balanced Mix, and enter SGD 750. The form totals the amounts to SGD 1,350. Click **Queue deposit**. In **Market inputs**, queue an exchange rate of 1.5000 SGD per USD and a USD 140.00 mark for NRTH. Day 1 balances, positions, and valuations stay in place until the next close.
2. **Close Day 2.** Press **Next day**. The deposit moves through SGD cash and USD cash into brokerage automatically. The account shows USD 900.00 in brokerage cash, with USD 400.00 reserved for Northstar Growth and USD 500.00 for Balanced Mix.
3. **Close Day 3.** Press **Next day** again. The reserved amounts fund fractional purchases at Day 3's marks. Unused cents stay in the user's **USD brokerage cash**.
4. **Queue Day 4.** Queue a new NRTH mark of USD 250.00 and click **Queue rebalance** on Northstar Growth. Open **Withdraw** on Balanced Mix and queue USD 40.00. Queue a broker mismatch from **Reconciliation**.
5. **Close Day 4.** Press **Next day**. Northstar Growth rebalances. Balanced Mix sells fractional shares and reserves USD 40.00 in brokerage cash for conversion. Check the one-share NRTH difference in pooled **Reconciliation** and queue **broker restore**.
6. **Close Day 5.** Press **Next day**. The USD 40.00 moves through USD cash and converts to SGD 60.00 at the carried-forward rate of 1.5000. The SGD balance awaits payout and the broker discrepancy clears.
7. **Close Day 6.** Press **Next day**. The mock pays SGD 60.00 to the user. Find the sale, FX conversion, and payout on their respective days in **Account activity**.

The latest staged FX quote and price per stock apply at the next close. Inputs with no staged edit carry forward. Select a bar in the portfolio chart to see the exact valuation for that day, or open **View daily values** to see every completed close in USD and SGD. Both **Reset demo** and a page refresh restore Day 1 and clear the history and queued requests.

## Daily processing and implementation boundary

The frontend simulates each close in memory. It applies the shared market snapshot, funds deposits, executes purchases for contributions funded on a prior day, processes requested rebalances and withdrawals, then reconciles and publishes the closing view. A new deposit fixes its USD funding at the funding day's FX rate and waits until the following close to buy at that day's stock marks. A rebalance uses contributions eligible for purchase that day and the plan's sale proceeds. Partial withdrawals sell fractional lots from the selected plan. Any extra sale proceeds remain in the user's USD brokerage cash.

The mock broker pools positions across all customers and holds whole shares. Customer plans own their fractional allocations. The platform owns the part of the last whole share that customers have yet to allocate. Reconciliation compares customer allocations plus platform inventory with the broker's whole-share statement. It separately checks the selected account's allocated shares, cash and marked values.

Withdrawal amounts are entered in USD. The first close sells shares and reserves the requested proceeds in USD brokerage cash. The second converts the reserved USD using that day's FX rate and credits SGD cash. The third pays out the fixed SGD amount. Pending proceeds stay in account value and are recorded as payouts only after they leave the account.

A request above 90% of the plan's available sale proceeds becomes a full withdrawal. The batch checks the threshold again at the sale day's prices for requests still queued as partial. Exactly 90% remains partial if it still meets that threshold at sale. A full withdrawal sells all remaining holdings in the selected plan. The user's existing brokerage cash stays available, and an emptied plan can receive a later deposit.

The **Account performance** chart compares cumulative deposits with the selected user's closing account value plus cumulative SGD payouts. Net growth is that combined value minus original deposits and top-ups.

The three predefined allocations act like workflow definitions. Each funded plan is a separate instance with its own shares. For each allocation, open a new instance or top up an existing one. A user can open several instances of the same template, with no plan-count cap. Each instance can be rebalanced or withdrawn independently.

Dinero.js with `bigint` supports exact currency allocation and formatting. The model also uses integer cents, four-decimal FX units, and 0.001-share lots. Conversion and valuation round to the nearest cent. Mock buy debits round up and sell credits round down. Amounts left after fractional buys stay in the user's USD brokerage cash. The plan card reports the value of its holdings. Account value and reconciliation also include the user's brokerage cash.

The UI is labeled **Mock mode · Backend disconnected**. Marco owns the future Temporal workflows, Activities, and backend connection.
