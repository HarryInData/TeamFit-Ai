import StudioIcon from './StudioIcon';

export default function StudioHero({ user, children, summary }) {
  const name = user?.name?.replace(/\s*\(Demo\)$/, '').trim();
  const firstName = name?.split(/\s+/)[0];
  const greeting = user?.role === 'professor' ? name?.split(/\s+/).slice(0, 2).join(' ') : firstName;
  const today = new Date();
  return <section className="kinetic-hero" id="overview">
    <div className="kinetic-sky" aria-hidden="true" />
    <div className="kinetic-starfield" aria-hidden="true">
      <i /><i /><i /><i /><i /><i /><i />
    </div>
    <div className="kinetic-intro">
      <time dateTime={today.toLocaleDateString('sv-SE')}>
        <StudioIcon name="calendar" size={16} />
        {today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
      </time>
      <h1>Welcome back{greeting && <>, {greeting}</>}<span>.</span></h1>
      <p>{summary}</p>
      <div className="kinetic-actions">{children}</div>
    </div>
  </section>;
}
