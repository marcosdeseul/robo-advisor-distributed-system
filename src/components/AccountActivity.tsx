import type { Account } from '../demo'

export function AccountActivity({ user }: { user: Account }) {
  return (
    <section className="card activity-card" aria-labelledby="activity-title">
      <h2 id="activity-title">Account activity</h2>
      {user.events.length === 0
        ? <p className="muted audit-copy">Activity appears after the next batch.</p>
        : <ol className="activity">
          {user.events.map((event, index) => ({ ...event, index })).reverse().map(event => (
            <li key={event.index}><strong>{event.title}</strong><span>Day {event.day} · {event.detail}</span></li>
          ))}
        </ol>}
    </section>
  )
}
