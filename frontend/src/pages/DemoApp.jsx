import { useState } from 'react';
import { useSearchParams, BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/auth';
import { ThemeProvider } from '../context/ThemeContext';
import { demoStore } from '../services/demoStore';
import StudentDashboard from './StudentDashboard';
import ProfessorDashboard from './ProfessorDashboard';
import Workspace from './Workspace';
import ThemeToggle from '../components/ThemeToggle';
import './DemoApp.css';

const credentials={student:'demo.student@teamfit.ai',professor:'demo.professor@teamfit.ai'};
const passwordValue='TeamFitDemo123!';

function DemoLogin({onLogin}) {
  const [params] = useSearchParams();
  const [email,setEmail]=useState(params.get('role') === 'professor' ? credentials.professor : credentials.student);
  const [password,setPassword]=useState(passwordValue);
  const [error,setError]=useState('');
  return <main className="demo-login"><section className="demo-login-card">
    <p className="demo-kicker">TEAMFIT / INTERACTIVE PRODUCT DEMO</p>
    <h1>Experience TeamFit AI</h1>
    <p>Explore the real assessment screens with fictional student data. No production account or database is used.</p>
    <div className="demo-role-picker">{Object.entries(credentials).map(([role,address])=><button key={role} type="button" aria-pressed={email===address} onClick={()=>{setEmail(address);setPassword(passwordValue);setError('');}}><strong>{role==='student'?'Student dashboard':'Professor dashboard'}</strong><small>{address}</small></button>)}</div>
    <form onSubmit={event=>{event.preventDefault();try{onLogin(demoStore.login(email,password));setError('');}catch(err){setError(err.message);}}}>
      <label>Demo email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="off"/></label>
      <label>Demo password<input value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="off"/></label>
      {error&&<p role="alert">{error}</p>}
      <button className="demo-enter" type="submit">Enter interactive demo →</button>
    </form>
    <p className="demo-footnote">All scores, names and activity are simulated. Sample submissions do not execute code. Changes are temporary and reset on a full page reload.</p>
    <a href="/login">Return to actual login</a>
  </section></main>;
}

function DemoRoutes(){
  const [user,setUser]=useState(null);
  const [sessionId,setSessionId]=useState(null);
  const [sessionCode,setSessionCode]=useState(null);
  const [notice,setNotice]=useState('');
  const navigate=useNavigate();
  function logout(){demoStore.logout();setUser(null);setSessionId(null);setSessionCode(null);setNotice('');navigate('/',{replace:true});}
  function onLogin(account){setUser(account);setSessionId(null);setSessionCode(null);navigate(account.role==='professor'?'/dashboard':'/session',{replace:true});}
  const home=user?.role==='professor'?'/dashboard':'/session';
  const context={user,token:null,loading:false,googleConfigured:false,sessionId,sessionCode,logout,
    setSession:(id,code)=>{setSessionId(id);setSessionCode(code);},
    clearSession:()=>{setSessionId(null);setSessionCode(null);}};
  return <AuthContext.Provider value={context}>
    {user&&<aside className="demo-banner" aria-label="Demo controls"><div><strong>DEMO MODE · Synthetic data</strong><span>Sample grading and AI drafts are simulated; no real code execution.</span></div><button type="button" onClick={()=>setNotice(demoStore.simulatePeer()?'Sample peer submission added. Live views update within 5 seconds.':'No additional sample submission available.')}>Simulate peer submission</button><button type="button" onClick={logout}>Switch role</button><a href="/login">Exit demo</a>{notice&&<span role="status">{notice}</span>}</aside>}
    <Routes>
      <Route path="/" element={user?<Navigate to={home} replace/>:<DemoLogin onLogin={onLogin}/>}/>
      <Route path="/dashboard" element={user?.role==='professor'?<ProfessorDashboard/>:<Navigate to="/" replace/>}/>
      <Route path="/session" element={user?.role==='student'?<StudentDashboard/>:<Navigate to="/" replace/>}/>
      <Route path="/workspace" element={user?.role==='student'&&sessionId?<Workspace/>:<Navigate to={user?home:'/'} replace/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
    {!user&&<ThemeToggle/>}
  </AuthContext.Provider>;
}
export default function DemoApp(){return <BrowserRouter basename="/demo"><ThemeProvider><DemoRoutes/></ThemeProvider></BrowserRouter>;}
