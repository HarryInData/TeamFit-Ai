// Browser-local synthetic assessment data. Never connects to a backend.
export function createDemoStore(now = () => Date.now()) {
  const student='Rohan Verma (Demo)', professor='Dr. Meera Sharma (Demo)';
  const people=['Aarav Mehta','Ananya Rao','Rohan Verma','Ishaan Gupta','Diya Patel','Kabir Singh','Nisha Khan','Vihaan Das','Sara Roy','Arjun Joshi','Maya Shah','Dev Kapoor'].map(n=>n+' (Demo)');
  const stamp=(days=0,minutes=0)=>new Date(now()-days*86400000-minutes*60000).toISOString();
  const topics=[
    ['Sum of an array','Arrays','Print the sum of space-separated integers.','2 3 5','10','print(sum(map(int,input().split())))',[['1 2','3'],['0','0'],['-2 2','0']]],
    ['Palindrome check','Strings','Print YES for a palindrome, otherwise NO.','level','YES','s = input()\nprint("YES" if s == s[::-1] else "NO")',[['abc','NO'],['a','YES'],['abba','YES']]],
    ['Binary search','Searching','Read a sorted array then a target. Print its zero-based index or -1.','1 3 5 7\n5','2','a=list(map(int,input().split()))\nx=int(input())\n# Write your solution',[['1 2\n2','1'],['1 2\n3','-1'],['5\n5','0']]],
    ['Count frequencies','Hash maps','Print the count of the first integer in a list.','2 2 3 2','3','a=list(map(int,input().split()))\nprint(a.count(a[0]))',[['1 2 3','1'],['0 0','2'],['8','1']]],
    ['Maximum subarray','Dynamic programming','Print the maximum sum of a non-empty contiguous subarray.','-2 3 -1 4','6','a=list(map(int,input().split()))\n# Write your solution',[['-5 -2','-2'],['1 2 3','6'],['0','0']]]
  ];
  const exams=new Map(),drafts=new Map();
  let role=null,sequence=0;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const newId=()=>`demo-new-${++sequence}`;
  function questions(id,source=topics.map(([title,concept,statement,input,output,starter_code,hidden])=>({title,concept,statement,starter_code,examples:[{input,output}],test_cases:[{stdin:input,expected_output:output,hidden:false},...hidden.map(([stdin,expected_output])=>({stdin,expected_output,hidden:true}))],max_score:20}))){
    return source.map((q,i)=>({...clone(q),id:`${id}-q${i+1}`,position:i,examples:q.examples||[],max_score:Number(q.max_score)}));
  }
  function record(exam,name,q,passed,at=stamp(),total=q.test_cases.length){
    const row={id:newId(),session_id:exam.id,question_id:q.id,question_title:q.title,concept:q.concept,student_name:name,score:Math.round(q.max_score*passed/total),max_score:q.max_score,passed_tests:passed,total_tests:total,status:passed===total?'Accepted':passed===0?'Wrong Answer':'Partial',submitted_at:at};exam.attempts.push(row);return row;
  }
  function add(id,title,status,days,pattern,count=12){
    const e={id,title:'[DEMO] '+title,status,created_by:professor,created_at:stamp(days),join_code:`TF-DEMO${exams.size+1}`,access_mode:'listed',version:0,questions:questions(id),members:people.slice(0,count),attempts:[]};
    exams.set(id,e);
    if(status!=='draft')e.members.forEach((name,i)=>(pattern[i]||[]).forEach((p,j)=>{if(p===null)return;if(p>1&&j%2===0)record(e,name,e.questions[j],p-1,stamp(days,40-j*3-i));record(e,name,e.questions[j],p,stamp(days,25-j*3-i));}));
    return e;
  }
  const pattern=[[4,4,4,4,3],[4,4,3,4,2],[4,3,4,2,null],[4,2,3,2,1],[4,3,2,1,1],[3,3,2,1,0],[2,2,1,1,0],[2,1,1,0,null],[1,1,0,null,null],[0,0,null,null,null],[],[]];
  add('demo-live','Python & DSA practical','open',0,pattern);
  add('demo-arrays','Arrays and strings lab','closed',5,pattern.map((r,i)=>i===2?[4,3,3,3,3]:r));
  add('demo-basics','Python foundations','closed',12,pattern.map((r,i)=>i===2?[3,2,3,2,2]:r));
  add('demo-algorithms','Algorithms revision','draft',0,[],0);
  function best(e){
    const groups=new Map();
    for(const r of e.attempts){const key=r.student_name+':'+r.question_id,prev=groups.get(key);const selected=!prev||r.score>prev.score||r.score===prev.score&&r.submitted_at>=prev.submitted_at?r:prev;groups.set(key,{...selected,attempts:(prev?.attempts||0)+1});}
    return [...groups.values()];
  }
  function board(e,results=best(e)){
    const max_score=e.questions.reduce((n,q)=>n+q.max_score,0);
    return e.members.map(user_name=>{const rows=results.filter(r=>r.student_name===user_name);return {user_name,score:rows.reduce((n,r)=>n+r.score,0),max_score,questions_solved:rows.filter(r=>r.score===r.max_score).length,questions_total:e.questions.length};}).sort((a,b)=>b.score-a.score||b.questions_solved-a.questions_solved||a.user_name.localeCompare(b.user_name)).map((r,i)=>({...r,rank:i+1}));
  }
  function summary(e){const {id,title,status,created_by,created_at,join_code,access_mode}=e;return {id,title,status,created_by,created_at,join_code,access_mode,member_count:e.members.length};}
  function analysis(e){return {demo:true,exam:summary(e),questions:e.questions.map(({id,title,concept,max_score,position})=>({id,title,concept,max_score,position})),leaderboard:board(e),question_results:best(e),captured_at:stamp()};}
  function workspace(e){const own=best(e).filter(r=>r.student_name===student);return {id:e.id,title:e.title,status:e.status,questions:e.questions.map(({id,title,concept,statement,max_score,position,examples,starter_code})=>({id,title,concept,statement,max_score,position,examples,starter_code})),leaderboard:board(e),question_scores:Object.fromEntries(own.map(r=>[r.question_id,r.score])),submissions:e.attempts.filter(r=>r.student_name===student).sort((a,b)=>b.submitted_at.localeCompare(a.submitted_at)).slice(0,20)};}
  function studentDashboard(){
    const joined=[...exams.values()].filter(e=>e.members.includes(student)&&e.status!=='draft'),submissions=joined.flatMap(e=>best(e).filter(r=>r.student_name===student));
    return {exams:joined.map(e=>{const own=board(e).find(r=>r.user_name===student);return {...summary(e),earned_score:own.score,possible_score:own.max_score,questions_total:own.questions_total,last_submitted_at:submissions.filter(r=>r.session_id===e.id).map(r=>r.submitted_at).sort().at(-1)||null};}),submissions,open_exams:[...exams.values()].filter(e=>e.status==='open'&&(e.access_mode==='listed'||e.members.includes(student))).map(summary)};
  }
  function requireRole(expected){if(role!==expected)throw new Error('This action is unavailable for this demo role.');}
  function requireExam(id){const e=exams.get(id);if(!e)throw new Error('Demo exam not found.');return e;}
  function create(title,source,access='listed'){if(!Array.isArray(source)||!source.length||source.some(q=>!q.test_cases?.length||!Number.isFinite(Number(q.max_score))||Number(q.max_score)<=0))throw new Error('Add valid questions and tests first.');const id=newId(),e={id,title:'[DEMO] '+String(title).replace(/^\[DEMO\]\s*/,''),status:'draft',created_by:professor,created_at:stamp(),join_code:'TF-'+id.toUpperCase(),access_mode:access,version:0,questions:questions(id,source),members:[],attempts:[]};exams.set(id,e);return {session_id:id,join_code:e.join_code};}
  function simulatePeer(){if(!role)return false;const e=exams.get('demo-live');if(e.status!=='open')return false;const results=best(e);for(const name of [...people].reverse()){if(name===student)continue;for(const q of e.questions){const row=results.find(r=>r.student_name===name&&r.question_id===q.id);if(!row||row.passed_tests<row.total_tests){record(e,name,q,row?row.passed_tests+1:1);return true;}}}return false;}
  function request(path,method='GET',body={}){
    if(!role)throw new Error('Sign in to the demo first.');
    if(path==='/health')return {status:'operational',service:'TeamFit isolated demo'};
    if(path==='/dashboard/exams'&&method==='GET'){requireRole('professor');return {sessions:[...exams.values()].map(summary),total_students:new Set([...exams.values()].flatMap(e=>e.members)).size};}
    if(path==='/student/dashboard'&&method==='GET'){requireRole('student');return studentDashboard();}
    if(path==='/session/join'&&method==='POST'){requireRole('student');const e=[...exams.values()].find(e=>e.id===body.session_id||e.join_code===body.join_code);if(!e||e.status!=='open')throw new Error('This demo exam is not open.');if(!e.members.includes(student))e.members.push(student);return {session_id:e.id,join_code:e.join_code};}
    if(path==='/session/create'&&method==='POST'){requireRole('professor');return create(body.title,body.questions,body.access_mode);}
    if(path==='/ai/generate-question'&&method==='POST'){requireRole('professor');const q=questions('sample')[0];return {question:{...q,title:'Sample question (not AI-generated)',example_input:q.examples[0].input,example_output:q.examples[0].output}};}
    if(path==='/account/exam-draft'||/^\/session\/[^/]+\/question\/[^/]+\/draft\/\d+$/.test(path)){requireRole(path==='/account/exam-draft'?'professor':'student');const key=role+path;if(method==='PUT')drafts.set(key,clone(body.draft));else if(method!=='GET')throw new Error('Unsupported demo action.');return {draft:drafts.get(key)??null};}
    const a=path.match(/^\/dashboard\/exams\/([^/]+)$/);
    if(a&&method==='GET'){requireRole('professor');return analysis(requireExam(decodeURIComponent(a[1])));}
    const match=path.match(/^\/session\/([^/]+)\/(workspace|leaderboard|start|close|draft|duplicate)$/);
    if(match){const e=requireExam(decodeURIComponent(match[1])),action=match[2];
      if (action === 'leaderboard' && method === 'GET') {
        requireRole('student');
        if (!e.members.includes(student)) throw new Error('Join this demo exam first.');
        return { session_id: e.id, leaderboard: board(e) };
      }
      if(action==='workspace'&&method==='GET'){requireRole('student');if(!e.members.includes(student))throw new Error('Join this demo exam first.');return workspace(e);}
      requireRole('professor');
      if(action==='duplicate'&&method==='POST')return create(e.title+' copy',e.questions,e.access_mode);
      if(action==='draft'&&e.status==='draft'){if(method==='GET')return {title:e.title,version:e.version,access_mode:e.access_mode,questions:e.questions};if(method==='PUT'){if(body.version!==e.version)throw new Error('Demo draft changed.');if(!body.questions?.length||body.questions.some(q=>!q.test_cases?.length||!Number.isFinite(Number(q.max_score))||Number(q.max_score)<=0))throw new Error('Add valid questions and tests first.');e.title='[DEMO] '+String(body.title).replace(/^\[DEMO\]\s*/,'');e.questions=questions(e.id,body.questions);e.version++;e.access_mode=body.access_mode;return {session_id:e.id};}}
      if(method==='POST'&&((action==='start'&&e.status==='draft')||(action==='close'&&e.status==='open'))){e.status=action==='start'?'open':'closed';return {session_id:e.id,status:e.status};}
      throw new Error('This demo action is unavailable for the current exam status.');
    }
    const run=path.match(/^\/session\/([^/]+)\/question\/([^/]+)\/run$/);
    if(run&&method==='POST'){requireRole('student');const e=requireExam(decodeURIComponent(run[1]));if(e.status!=='open'||!e.members.includes(student))throw new Error('This demo exam is not open.');const q=e.questions.find(q=>q.id===decodeURIComponent(run[2]));if(!q)throw new Error('Demo question not found.');const prev=best(e).find(r=>r.student_name===student&&r.question_id===q.id),publicCases=q.test_cases.filter(t=>!t.hidden),total=body.submit?q.test_cases.length:publicCases.length;if(!total)throw new Error('No public tests for this demo question.');const passed=body.submit?Math.min(total,(prev?.passed_tests||0)+1):total;const result=body.submit?record(e,student,q,passed,stamp(),total):{score:Math.round(q.max_score*passed/total),status:'Accepted',passed_tests:passed,total_tests:total};return {...result,max_score:q.max_score,submitted:Boolean(body.submit),stdout:'SIMULATED DEMO RESULT — code was not executed.',test_results:publicCases.map((_,i)=>({case:i+1,passed:i<passed,status:i<passed?'Passed':'Failed'}))};}
    throw new Error('This operation is not available in the isolated demo.');
  }
  function login(email,password){const roles={'demo.student@teamfit.ai':'student','demo.professor@teamfit.ai':'professor'},key=email.trim().toLowerCase();if(password!=='TeamFitDemo123!'||!Object.hasOwn(roles,key))throw new Error('Use one of the displayed demo accounts.');role=roles[key];return {id:'teamfit-demo-'+role,name:role==='student'?student:professor,email:key,role,avatar:'',demo:true};}
  return {login,logout:()=>{role=null;},simulatePeer,request:(...args)=>clone(request(...args))};
}

export const demoStore = createDemoStore();
export function isDemoPath() { return typeof window !== 'undefined' && /^\/demo(?:\/|$)/.test(window.location.pathname); }
