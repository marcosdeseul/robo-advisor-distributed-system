export function AppHeader({ onReset }: { onReset: () => void }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand"><span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>Tempofolio</div>
        <div className="header-actions"><span className="mock"><i aria-hidden="true" /> Mock mode <span>· Backend disconnected</span></span><button className="quiet" onClick={onReset}>Reset demo</button></div>
      </div>
    </header>
  )
}
