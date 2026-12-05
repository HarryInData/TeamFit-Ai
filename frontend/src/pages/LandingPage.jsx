import { useNavigate } from "react-router-dom";
import "./AcademicStudioLanding.css";

const steps = [
  ["01", "Set meaningful problems", "Create questions, hidden test cases and scoring criteria."],
  ["02", "Let students write code", "A focused editor with feedback and saved drafts."],
  ["03", "See what they understand", "Review marks, rankings and question-level outcomes."],
];
const example = ["def first_duplicate(nums):", "    seen = set()", "    for n in nums:", "        if n in seen:", "            return n", "        seen.add(n)", "    return -1"];
export default function LandingPage() {
  const navigate = useNavigate();
  return <main className="studio-landing">
    <header className="studio-nav">
      <a className="studio-wordmark" href="/" aria-label="TeamFit AI home"><span>T</span>teamfit.</a>
      <nav aria-label="Primary navigation"><button onClick={() => navigate("/login?role=professor")}>For educators</button><button onClick={() => navigate("/login?role=student")}>For students</button><a href="#how">How it works</a></nav>
      <button className="studio-primary" onClick={() => navigate("/login")}>Sign in ↗</button>
    </header>
    <section className="studio-hero">
      <div className="studio-intro">
        <p className="studio-eyebrow">PRACTICAL ASSESSMENT / REIMAGINED</p>
        <h1>Where code becomes<br className="studio-desktop-break"/> credible assessment.</h1>
        <p className="studio-lead">Run practical exams, evaluate real code and give every student a clearer view of their progress.</p>
        <div className="studio-actions"><button className="studio-primary" onClick={() => navigate("/login?role=student")}>Explore student portal →</button><button className="studio-secondary" onClick={() => navigate("/login?role=professor")}>For educators</button></div>
        <p className="studio-footnote">Built for computer science classrooms.</p>
      </div>
      <div className="studio-demo" aria-label="Illustrative practical exam">
        <p className="studio-demo-label">PRACTICAL EXAM / SAMPLE</p>
        <h2>Data structures</h2>
        <div className="studio-demo-paper">
          <p className="studio-demo-question">Question 02 / 05</p><h3>Find the first duplicate</h3>
          <div className="studio-code"><div><span>Python 3</span><span>main.py</span></div><pre>{example.map((line,index)=><span key={line}><i>{index+1}</i>{line}{"\n"}</span>)}</pre></div>
          <div className="studio-demo-bottom"><span className="studio-pass">✓ Tests passed</span><span>5 / 5 test cases</span><span className="studio-demo-submit">Sample result</span></div>
        </div>
      </div>
    </section>
    <section className="studio-how" id="how"><h2>A better practical exam, from start to finish.</h2><div>{steps.map(([n,title,desc])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{desc}</p></article>)}</div></section>
    <footer className="studio-footer"><span>TeamFit AI · Academic Studio</span><button onClick={() => navigate("/login")}>Access your workspace →</button></footer>
  </main>;
}
