/** Bulles et étoiles derrière les pages. Purement décoratif. */
export const Backdrop = () => (
  <div className="backdrop" aria-hidden="true">
    <i className="bubble" style={{ left: '4%', top: '62%', width: 120, animationDuration: '19s' }} />
    <i className="bubble" style={{ left: '88%', top: '24%', width: 84, animationDuration: '15s' }} />
    <i className="bubble" style={{ left: '76%', top: '80%', width: 160, animationDuration: '23s' }} />
    <i className="bubble" style={{ left: '30%', top: '90%', width: 54, animationDuration: '13s' }} />
    <i className="spark" style={{ left: '94%', top: '58%', width: 38 }} />
    <i className="spark" style={{ left: '1.5%', top: '30%', width: 30, animationDelay: '-3s' }} />
    <i className="spark" style={{ left: '56%', top: '95%', width: 26, animationDelay: '-5s' }} />
  </div>
)
