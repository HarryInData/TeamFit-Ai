import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoStore } from '../src/services/demoStore.js';
const pw='TeamFitDemo123!';
test('demo data is consistent and private to its roles',()=>{
 const s=createDemoStore(()=>Date.parse('2026-12-11T12:00:00Z'));
 assert.throws(()=>s.request('/dashboard/exams'));
 assert.throws(()=>s.login('real@school.edu',pw));
 s.login('demo.professor@teamfit.ai',pw);
 const snap=s.request('/dashboard/exams/demo-live');
 assert.equal(snap.leaderboard.length,12);
 assert.equal(snap.leaderboard[0].score,95);
 assert.equal(snap.leaderboard.find(r=>r.user_name==='Rohan Verma (Demo)').score,65);
 assert.equal(snap.leaderboard.reduce((n,r)=>n+r.score,0),465);
 assert.equal(new Set(snap.question_results.map(r=>r.student_name)).size,10);
 assert.throws(()=>s.request('/student/dashboard'));
 assert.equal(s.simulatePeer(),true);
 assert.equal(s.request('/dashboard/exams/demo-live').leaderboard.reduce((n,r)=>n+r.score,0),470);
 s.logout(); assert.throws(()=>s.request('/dashboard/exams'));
 s.login('demo.student@teamfit.ai',pw);
 assert.throws(()=>s.request('/dashboard/exams/demo-live'));
 const w=s.request('/session/demo-live/workspace');
 assert.equal(w.questions.length,5);assert.ok(w.questions.every(q=>!('test_cases' in q)));
 const before=w.leaderboard.find(r=>r.user_name==='Rohan Verma (Demo)').score;
 const r=s.request('/session/demo-live/question/demo-live-q5/run','POST',{submit:true});
 assert.match(r.stdout,/SIMULATED/);
 assert.equal(s.request('/session/demo-live/workspace').leaderboard.find(r=>r.user_name==='Rohan Verma (Demo)').score,before+5);
 assert.equal(s.request('/student/dashboard').exams.length,3);
 assert.throws(()=>s.request('/session/demo-arrays/question/demo-arrays-q1/run','POST',{submit:true}));
 s.request('/session/demo-live/question/demo-live-q5/draft/71','PUT',{draft:'print(1)'});
 assert.equal(s.request('/session/demo-live/question/demo-live-q5/draft/71').draft,'print(1)');
 s.login('demo.professor@teamfit.ai',pw);
 assert.equal(s.request('/dashboard/exams/demo-live').leaderboard.find(r=>r.user_name==='Rohan Verma (Demo)').score,before+5);
 s.request('/session/demo-live/close','POST');assert.equal(s.simulatePeer(),false);
 assert.equal(s.request('/dashboard/exams/demo-live').exam.status,'closed');
 assert.equal(createDemoStore().login('demo.student@teamfit.ai',pw).role,'student');
});

test('The dashboard receives the same class positions as the live workspace without exam content', () => {
  const store = createDemoStore();
  store.login('demo.student@teamfit.ai', pw);
  const { leaderboard } = store.request('/session/demo-live/workspace');
  assert.deepEqual(store.request('/session/demo-live/leaderboard'), {
    session_id: 'demo-live', leaderboard,
  });
});

test('Preview standings respect membership and student role', () => {
  const store = createDemoStore();
  const standings = () => store.request('/session/demo-live/leaderboard');
  assert.throws(standings);
  store.login('demo.professor@teamfit.ai', pw);
  assert.throws(standings);
  store.login('demo.student@teamfit.ai', pw);
  assert.throws(() => store.request('/session/demo-algorithms/leaderboard'), /Join this demo exam first/);
});
