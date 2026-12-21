/* StudySprint — vanilla JS. All data lives in localStorage (key: studysprint.v1). */
'use strict';
const KEY='studysprint.v1';
const $=(s,e=document)=>e.querySelector(s);
const $$=(s,e=document)=>[...e.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const words=t=>(t||'').trim().split(/\s+/).filter(Boolean).length;
const clone=o=>JSON.parse(JSON.stringify(o));
const pad=n=>String(n).padStart(2,'0');
const fmt=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>fmt(new Date());
const parse=s=>{const [y,m,d]=String(s||'').slice(0,10).split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return fmt(d)};
const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const pct=(a,b)=>b?Math.min(100,a/b*100):0;
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${pad(Math.floor(s/60))}:${pad(s%60)}`};
const prettyDate=s=>parse(s).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});

/* ---------- State ---------- */
function defaults(){return{v:1,settings:{name:'',goal:60,theme:'light',sound:true,calm:false,onboarded:false},xp:0,sparks:0,
 streak:{count:0,last:'',best:0,freezes:0},totals:{min:0,cards:0,quests:0,teach:0,notes:0,sessions:0},
 best:{session:0,day:0,cardsDay:0,xpDay:0},log:{},sessions:[],timer:{state:'idle',start:0,acc:0,target:25,subject:'General'},
 notes:[],cards:[],teach:[],gaps:[],quests:{date:'',list:[]},events:[],ach:{},owned:{},equip:{theme:'default',skin:'◇'},
 boost:0,mystery:{date:''},undo:null,breakWorlds:['beach'],breakDecor:[],breakActive:'beach',breakSelected:'beach',breakSession:null,levelClaims:[]}}
let S=load();
function load(){try{const r=localStorage.getItem(KEY);if(r){const o=JSON.parse(r);if(o.sparks==null || (Number(o.sparks)===0 && Number(o.coins)>0))o.sparks=Math.max(0,Number(o.coins)||0);const state=deepMerge(defaults(),o);state.settings.theme=state.settings.theme||'light';state.sparks=Math.max(0,Number(state.sparks)||0);return state}}catch(e){console.error(e)}return defaults()}
function deepMerge(base,o){for(const k in o){if(o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])&&base[k]&&typeof base[k]==='object'&&!Array.isArray(base[k]))deepMerge(base[k],o[k]);else base[k]=o[k]}return base}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Could not save — browser storage may be full or blocked.','err')}}
const dayLog=(d=today())=>S.log[d]||(S.log[d]={min:0,cards:0,notes:0,teach:0,xp:0});

/* ---------- UI helpers ---------- */
function toast(msg,type=''){const t=document.createElement('div');t.className='toast '+type;t.textContent=msg;$('#toasts').append(t);setTimeout(()=>t.remove(),3800)}
function beep(f=660){if(!S.settings.sound)return;try{const c=new (window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.frequency.value=f;o.connect(g);g.connect(c.destination);g.gain.setValueAtTime(.12,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.4);o.start();o.stop(c.currentTime+.4)}catch(e){}}
const dlg=$('#dlg');
function openDlg(html){dlg.onclose=null;dlg.innerHTML=html;if(!dlg.open)dlg.showModal()}
function confirmDlg(msg,ok='Confirm'){return new Promise(res=>{dlg.innerHTML=`<form method="dialog"><h3>Are you sure?</h3><p>${esc(msg)}</p><div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn" value="no">Cancel</button><button class="btn primary" value="ok">${esc(ok)}</button></div></form>`;dlg.returnValue='';dlg.onclose=()=>res(dlg.returnValue==='ok');dlg.showModal()})}
const bar=(p)=>`<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}"><i style="width:${Math.min(100,p)}%"></i></div>`;
const empty=(m)=>`<div class="empty">${m}</div>`;

/* ---------- Gamification ---------- */
const xpFor=l=>60*(l-1)**2;
const lvl=xp=>Math.floor(Math.sqrt(xp/60))+1;
const LEVEL_REWARDS=[{level:2,sparks:40,decor:'shells',icon:'◇',name:'Shell Garland'},{level:3,sparks:60,decor:'aurora',icon:'◇',name:'Aurora Lights'},{level:5,sparks:100,decor:'campfire',icon:'◇',name:'Mountain Campfire'},{level:7,sparks:150,decor:'clouds',icon:'◇️',name:'Cloud Cushions'},{level:10,sparks:250,decor:'coral',icon:'◇',name:'Coral Garden'}];
function grantLevelRewards(){const current=lvl(S.xp);S.levelClaims=S.levelClaims||[];S.breakDecor=S.breakDecor||[];LEVEL_REWARDS.filter(r=>r.level<=current&&!S.levelClaims.includes(r.level)).forEach(r=>{S.levelClaims.push(r.level);S.sparks+=r.sparks;S.breakDecor.push(r.decor);toast(`◇ Level ${r.level} reward: +${r.sparks} Sparks · ${r.name}`,'ok')})}
function addXP(n,c=0){
 if(S.boost>Date.now())n*=2;
 const before=lvl(S.xp);S.xp+=n;S.sparks+=c;grantLevelRewards();const L=dayLog();L.xp+=n;S.best.xpDay=Math.max(S.best.xpDay,L.xp);
 toast(`+${n} XP${c?` · +${c} ◇`:''}`,'ok');
 if(lvl(S.xp)>before){toast(`◇ Level up! You are now level ${lvl(S.xp)}`,'ok');beep(880)}
 checkAch();save();
}
function touchStreak(){
 const t=today(),s=S.streak;if(s.last===t)return;
 if(s.last===addDays(t,-1))s.count++;
 else if(s.last===addDays(t,-2)&&s.freezes>0){s.freezes--;s.count++;toast('◇ Streak freeze used — streak saved!','ok')}
 else s.count=1;
 s.last=t;s.best=Math.max(s.best,s.count);
}
function streakNow(){const s=S.streak,t=today();if(!s.last)return 0;if(s.last===t||s.last===addDays(t,-1))return s.count;if(s.last===addDays(t,-2)&&s.freezes>0)return s.count;return 0}
const ACH=[
 ['first','First Spark','Log your first study session','◇',s=>s.totals.sessions>=1],
 ['h1','Hour One','Study 60 minutes in total','⏳',s=>s.totals.min>=60],
 ['h10','Ten Hour Club','Study 600 minutes in total','◇',s=>s.totals.min>=600],
 ['cards25','Recall Rookie','Review 25 flashcards','◇',s=>s.totals.cards>=25],
 ['cards200','Memory Machine','Review 200 flashcards','◇',s=>s.totals.cards>=200],
 ['teach1','Teacher Mode','Submit a Teach-Back','◇',s=>s.totals.teach>=1],
 ['notes5','Scribe','Save 5 substantial notes','◇',s=>s.totals.notes>=5],
 ['q5','Quest Hunter','Claim 5 quests','◇',s=>s.totals.quests>=5],
 ['s3','On a Roll','Reach a 3-day streak','◇',s=>s.streak.best>=3],
 ['s7','Unstoppable','Reach a 7-day streak','◇',s=>s.streak.best>=7],
 ['l5','Level 5','Reach level 5','⭐',s=>lvl(s.xp)>=5],
 ['shop','Treat Yourself','Buy something in the shop','◇️',s=>Object.keys(s.owned).length>=1]];
function checkAch(){for(const [id,n,,i,f] of ACH){if(!S.ach[id]&&f(S)){S.ach[id]=today();S.sparks+=20;toast(`◇ Achievement: ${n} (+20 ◇)`,'ok');beep(990)}}}
function companion(){
 const L=dayLog(),due=dueCards().length,sn=streakNow(),g=S.settings.goal;
 if(S.timer.state==='running')return "I'm watching the clock with you. Stay focused!";
 if(L.min>=g)return `Daily goal smashed — ${L.min} min! Anything extra is a bonus.`;
 if(L.min>0)return `${g-L.min} more minutes to hit today's goal. You've got this!`;
 if(due>0)return `${due} flashcard${due>1?'s are':' is'} due — a quick review keeps memories fresh.`;
 if(sn>=3)return `${sn}-day streak! Don't break the chain today.`;
 return "Ready when you are. One focused sprint is all it takes to begin.";
}

/* ---------- Quests (proof-based) ---------- */
const mkQ=(type,title,desc,target,xp,coins,extra={})=>({id:uid(),type,title,desc,target,xp,coins,difficulty:extra.difficulty||'Momentum',base:curVal(type),claimed:false,proof:'',...extra});
function curVal(type){const L=dayLog();return {min:L.min,cards:L.cards,notes:L.notes,teach:L.teach}[type]||0}
function genQuests(){
 const n=Math.floor(parse(today())/864e5)%3,a=[25,30,40][n],b=[8,10,12][n];
 return[mkQ('min','Deep focus',`Log ${a} minutes with the focus timer`,a,40,10,{difficulty:'Momentum'}),
  mkQ('cards','Active recall',`Review ${b} flashcards`,b,30,8,{difficulty:'Starter'}),
  mkQ('notes','Capture knowledge','Save a new note with at least 40 words',1,30,8,{difficulty:'Starter'}),
  mkQ('teach','Teach it back','Submit a Teach-Back explanation of 50+ words',1,50,12,{difficulty:'Mastery'}),
  mkQ('proof','Prove it in writing','Write 30+ words summarising what you learned today',1,35,8,{difficulty:'Momentum'})];
}
function qProg(q){return q.type==='proof'?(words(q.proof)>=30?1:0):Math.max(0,curVal(q.type)-q.base)}
const qUnit={min:'min of timer sessions',cards:'cards reviewed',notes:'qualifying notes saved',teach:'Teach-Backs submitted',proof:'written proof'};
function rollover(){
 if(S.quests.date===today())return false;
 const first=!S.quests.date;S.quests={date:today(),list:genQuests()};S.mystery={date:''};save();
 if(!first)toast('◇ New day detected — fresh quests are ready. Your progress is kept.');
 return true;
}
function questCard(q,full){
 const p=qProg(q),ok=p>=q.target;
 return `<div class="item ${q.claimed?'done':''}"><div class="row between"><b>${q.mystery?'◇ ':''}${esc(q.title)}</b><span class="pill ${q.claimed?'ok':'pink'}">${q.claimed?'Claimed':`+${q.xp} XP · +${q.coins} ◇`}</span></div>
 <small>${esc(q.desc)} · <b>${esc(q.difficulty||'Momentum')}</b></small>${bar(pct(p,q.target))}<small>Proof: ${Math.min(p,q.target)}/${q.target} ${qUnit[q.type]}</small>
 ${full?(q.type==='proof'&&!q.claimed?`<form data-form="proof" data-id="${q.id}" class="stack" style="margin-top:8px"><textarea name="proof" placeholder="What did you learn today? (30+ words)" aria-label="Written proof">${esc(q.proof)}</textarea><small>${words(q.proof)} words saved</small><button class="btn sm">Save proof</button></form>`:'')+
 `<div class="row" style="margin-top:8px"><button class="btn primary sm" data-act="claim" data-id="${q.id}" ${q.claimed||!ok?'disabled':''}>${q.claimed?'Claimed ◇':ok?'Claim reward':'Complete the proof first'}</button></div>`:''}</div>`;
}
const MYST=[['min','Lightning round','Log 10 extra focus minutes',10,60,25],['cards','Flash storm','Review 8 more flashcards',8,60,25],['teach','Explain like I\'m five','Submit another Teach-Back (50+ words)',1,80,30],['notes','Note ninja','Save another note with 40+ words',1,60,25]];

/* ---------- Cards / spaced repetition ---------- */
const INTERVALS=[0,1,3,7,14,30,60];
const dueCards=()=>S.cards.filter(c=>c.due<=today());
let R={queue:[],shown:false};
function grade(id,g){
 const c=S.cards.find(x=>x.id===id);if(!c)return;
 c.box=g===0?1:Math.min(6,c.box+g);c.reps++;c.due=g===0?today():addDays(today(),INTERVALS[c.box]);
 const L=dayLog();L.cards++;S.totals.cards++;S.best.cardsDay=Math.max(S.best.cardsDay,L.cards);touchStreak();
 R.queue=R.queue.filter(x=>x!==id);if(g===0)R.queue.push(id);R.shown=false;
 addXP(2,L.cards%5===0?1:0);
}
const subjects=()=>[...new Set(['General',...S.notes.map(n=>n.subject),...S.cards.map(c=>c.subject),...S.events.map(e=>e.subject).filter(Boolean)])].filter(Boolean);
const subjOpts=sel=>subjects().map(s=>`<option ${s===sel?'selected':''}>${esc(s)}</option>`).join('');

/* ---------- Timer ---------- */
const elapsed=()=>S.timer.acc+(S.timer.state==='running'?Date.now()-S.timer.start:0);
function tick(){
 if(S.breakSession){const left=S.breakSession.endAt-Date.now(),clock=$('#breakClock');if(clock)clock.textContent=mmss(Math.max(0,left));if(left<=0){if(window.__ssNoise){window.__ssNoise.stop();window.__ssNoise=null}S.breakSession=null;save();render();toast('Your break is complete. Welcome back.','ok')}}
 const T=S.timer;
 if(T.state==='running'&&T.target>0&&elapsed()>=T.target*60000)finishTimer(true);
 const c=$('#clock');
 if(c){const e=elapsed(),t=T.target*60000;c.textContent=T.target?mmss(t-e):mmss(e);const r=$('#ringc');if(r)r.style.strokeDashoffset=String(880*(1-(T.target?Math.min(1,e/t):(e/36e5)%1)))}
 document.title=T.state==='running'?`${$('#clock')?.textContent||mmss(T.target?T.target*60000-elapsed():elapsed())} · StudySprint`:'StudySprint — Your study life, upgraded';
 if(today()!==S.quests.date){rollover();render()}
}
function finishTimer(auto){
 const T=S.timer,e=elapsed(),mins=Math.round(e/60000);
 S.timer={...T,state:'idle',start:0,acc:0};
 if(mins<1){save();toast('Sessions under 1 minute are not logged.','err');render();return}
 const L=dayLog();L.min+=mins;S.totals.min+=mins;S.totals.sessions++;
 S.sessions.unshift({id:uid(),date:today(),mins,subject:T.subject,at:Date.now(),completed:!!auto});
 S.best.session=Math.max(S.best.session,mins);S.best.day=Math.max(S.best.day,L.min);touchStreak();
 beep(auto?880:660);addXP(mins*2+(auto?10:0),Math.floor(mins/5));render();
 if(auto)toast('⏰ Sprint complete! Nice work.','ok');
}

/* ---------- Sample content / onboarding ---------- */
function seed(){
 const t=today();
 S.notes.push(
  {id:uid(),title:'Photosynthesis basics',subject:'Biology',body:'Photosynthesis converts light energy into chemical energy stored in glucose. The light-dependent reactions occur in the thylakoid membranes and produce ATP and NADPH. The Calvin cycle occurs in the stroma and uses ATP and NADPH to fix carbon dioxide into sugars. Chlorophyll absorbs mostly red and blue light and reflects green light.',at:Date.now()},
  {id:uid(),title:'Newton\'s laws of motion',subject:'Physics',body:'The first law states that an object stays at rest or in uniform motion unless a net force acts on it. The second law states that force equals mass multiplied by acceleration. The third law states that every action force has an equal and opposite reaction force. Momentum is conserved in a closed system with no external forces.',at:Date.now()});
 [['What do the light-dependent reactions produce?','ATP and NADPH','Biology'],['Where does the Calvin cycle occur?','In the stroma of the chloroplast','Biology'],['State Newton\'s second law','F = m × a','Physics'],['What is conserved in a closed system?','Momentum','Physics'],['Derivative of sin(x)?','cos(x)','Maths'],['Integral of 1/x dx?','ln|x| + C','Maths']]
 .forEach(([f,b,s],i)=>S.cards.push({id:uid(),front:f,back:b,subject:s,box:0,due:t,reps:0}));
 S.events.push({id:uid(),title:'Biology mock exam',date:addDays(t,12),time:'09:00',type:'exam',subject:'Biology',done:false},
  {id:uid(),title:'Finish physics problem set',date:addDays(t,1),time:'18:00',type:'task',subject:'Physics',done:false},
  {id:uid(),title:'Review calculus notes',date:t,time:'20:00',type:'task',subject:'Maths',done:false},
  {id:uid(),title:'Maths unit test',date:addDays(t,25),time:'10:30',type:'exam',subject:'Maths',done:false});
}
function onboarding(){
 openDlg(`<form data-form="onboard" class="stack"><h2>Welcome to <span class="grad">StudySprint</span> ◇</h2><p class="mute">Study smarter, and prove you're actually learning. Everything is stored privately in this browser — no login, no backend.</p>
 <label>Your name<input name="name" required maxlength="30" autocomplete="given-name" placeholder="e.g. Aarav"></label>
 <label>Daily study goal (minutes)<input name="goal" type="number" min="10" max="600" value="60" required></label>
 <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="sample" checked style="width:auto"> Load sample notes, flashcards and exams so I can explore</label>
 <button class="btn primary">Start sprinting</button></form>`);
 dlg.oncancel=e=>e.preventDefault();
}

/* ---------- Views ---------- */
const VIEWS=[['dashboard','⌂','Home'],['planner','▦','Planner'],['studyhub','◇','Study'],['challengehub','⌁','Challenges'],['achievements','◇','Hall of Fame'],['breaks','◌','Breaks'],['rewards','◈','Shop'],['settings','⚙','Settings']];
const VIEW={};
const head=(t,sub,right='')=>{const v=location.hash.slice(1),child=!['dashboard','planner','studyhub','challengehub','achievements','breaks','rewards','settings'].includes(v),dest=['timer','manual','notes','cards','teach','gaps'].includes(v)?'#studyhub':'#dashboard';return `<div class="head"><div><h1>${t}</h1><p class="mute">${sub}</p>${child?`<a class="back-link" href="${dest}">← Back to ${dest==='#studyhub'?'Study':'Home'}</a>`:''}</div>${right}</div>`};
VIEW.manual=function(){
return head('Log a study session','Record learning completed away from the timer.')+
'<div class="grid"><section class="card s7"><h2>Manual session log</h2><form data-form="manual" class="stack">'+
'<label>Subject<input name="subject" required maxlength="40" value="General"></label>'+
'<label>Topic<input name="topic" maxlength="80" placeholder="e.g. Cell division"></label>'+
'<label>Duration (minutes)<input name="mins" type="number" min="1" max="1440" step="1" required></label>'+
'<label>Session type<select name="kind"><option>Practice</option><option>Revision</option><option>Mistake review</option><option>Planning</option><option>Blurt page</option></select></label>'+
'<label>What did you complete?<textarea name="outcome" required minlength="3" maxlength="500"></textarea></label>'+
'<label>Reflection (optional)<textarea name="reflection" maxlength="500"></textarea></label><button class="btn primary">Save session</button></form></section>'+
'<section class="card s5"><h2>Recent sessions</h2><div class="stack">'+S.sessions.slice(0,8).map(s=>'<div class="item"><b>'+esc(s.subject)+'</b> · '+Math.max(0,s.mins)+' min <small>'+esc(s.topic||'')+'</small><p>'+esc(s.outcome||'')+'</p></div>').join('')+'</div></section></div>';
};
const cmpEv=(a,b)=>(a.date+(a.time||'99'))<(b.date+(b.time||'99'))?-1:1;

VIEW.dashboard=()=>{
 const L=dayLog(),lv=lvl(S.xp),p=pct(S.xp-xpFor(lv),xpFor(lv+1)-xpFor(lv)),due=dueCards().length;
 const up=S.events.filter(e=>!e.done&&e.date>=today()).sort(cmpEv).slice(0,5);
 const exam=S.events.filter(e=>e.type==='exam'&&e.date>=today()).sort(cmpEv)[0];
 const m=S.mystery.date===today()?S.quests.list.find(q=>q.mystery):null;
 const h=new Date().getHours(),greet=h<12?'Good morning':h<18?'Good afternoon':'Good evening';
 return head(`${greet}${S.settings.name?', '+esc(S.settings.name):''}`,'Your study life, upgraded.')+`<div class="grid">
 <section class="card hero s8"><div class="pet" aria-hidden="true">${S.equip.skin}</div><div><h2>Sprinty says</h2><p>${esc(companion())}</p><div class="row" style="margin-top:10px"><a class="btn primary" href="#timer">Start a sprint</a><a class="btn" href="#cards">Review ${due} due</a></div></div></section>
 <section class="card s4 level-card"><div class="level-top"><span>YOUR LEVEL</span><strong>Lv ${lv}</strong></div><div class="level-track"><i style="width:${p}%"></i></div><div class="row between"><small>${S.xp} XP</small><small>${xpFor(lv+1)-S.xp} XP to next</small></div></section>
 <section class="card s4"><h2>Today's goal</h2><div class="big">${L.min}<small>/${S.settings.goal} min</small></div>${bar(pct(L.min,S.settings.goal))}</section>
 <section class="card s4"><h2>◇ Streak</h2><div class="big">${streakNow()} <small>days</small></div><small>Best ${S.streak.best} · ◇ ${S.streak.freezes} freezes</small></section>
 <section class="card s4"><h2>◇ Sparks</h2><div class="big">${S.sparks}</div><a href="#rewards">Visit the shop →</a></section>
 <section class="card s7"><div class="row between"><h2>Today's quests</h2><a href="#quests">All quests →</a></div><div class="stack">${S.quests.list.slice(0,3).map(q=>questCard(q,false)).join('')}</div></section>
 <section class="card s5"><h2>Upcoming</h2>${exam?`<p class="pill pink">${exam.title} in ${diff(today(),exam.date)} days</p>`:''}${up.length?`<div class="stack" style="margin-top:8px">${up.map(e=>`<div class="item row between"><span>${e.type==='exam'?'◇':'◇'} ${esc(e.title)}</span><small>${prettyDate(e.date)}</small></div>`).join('')}</div>`:empty('Nothing planned. <a href="#planner">Add an event</a>')}</section>
 
 <section class="card s6"><h2>Learning radar</h2><p class="mute">A snapshot of your recorded study habits.</p><div class="radar-wrap"><svg viewBox="0 0 260 220" role="img" aria-label="Radar chart showing focus, recall, planning and teaching activity"><polygon points="130,18 226,88 189,194 71,194 34,88" class="radar-grid"/><polygon points="130,54 192,99 168,165 92,165 68,99" class="radar-grid"/><polygon points="130,90 158,110 147,137 113,137 102,110" class="radar-grid"/><polygon points="130,38 196,105 148,162 92,148 74,98" class="radar-area"/><text x="130" y="12" text-anchor="middle">Focus</text><text x="235" y="88">Recall</text><text x="194" y="210">Plan</text><text x="66" y="210">Teach</text><text x="5" y="88">Notes</text></svg></div></section>
 <section class="card s6"><h2>Activity wave</h2><p class="mute">Recent daily study minutes.</p><div class="wave-wrap"><svg viewBox="0 0 520 150" role="img" aria-label="Study activity wave for the last seven days"><path d="M0 125 C45 122 55 40 105 72 S160 125 210 92 S270 25 315 68 S380 130 420 77 S475 55 520 20 L520 150 L0 150Z" class="wave-area"/><path d="M0 125 C45 122 55 40 105 72 S160 125 210 92 S270 25 315 68 S380 130 420 77 S475 55 520 20" class="wave-line"/></svg><div class="row between"><small>7 days ago</small><small>Today</small></div></div></section>
 <section class="card s4 compact-feature"><h2>Personal bests</h2><div class="row" style="gap:24px"><div><div class="big">${S.best.session}</div><small>longest session (min)</small></div><div><div class="big">${S.best.day}</div><small>best day (min)</small></div><div><div class="big">${S.best.cardsDay}</div><small>cards in a day</small></div><div><div class="big">${S.streak.best}</div><small>best streak</small></div></div></section>
 </div>`;
};

VIEW.timer=()=>{
 const T=S.timer,run=T.state!=='idle',e=elapsed();
 return head('Focus Timer','Timed sessions are the proof behind your study minutes. Pause or reload safely — the timer keeps its place.')+`<div class="grid">
 <section class="card s7"><div class="timerwrap"><svg viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="gr"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#ff3d9a"/></linearGradient></defs><circle cx="150" cy="150" r="140" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/><circle id="ringc" cx="150" cy="150" r="140" fill="none" stroke="url(#gr)" stroke-width="12" stroke-linecap="round" stroke-dasharray="880" stroke-dashoffset="${880*(1-(T.target?Math.min(1,e/(T.target*6e4)):0))}"/></svg><div class="clock" id="clock" role="timer">${T.target?mmss(T.target*6e4-e):mmss(e)}</div></div>
 <div class="row" style="justify-content:center">
 ${T.state==='idle'?`<button class="btn primary" data-act="tstart">▶ Start</button>`:T.state==='running'?`<button class="btn" data-act="tpause">⏸ Pause</button>`:`<button class="btn primary" data-act="tstart">▶ Resume</button>`}
 <button class="btn cyan" data-act="tfinish" ${run?'':'disabled'}>◇ Finish &amp; log</button><button class="btn danger" data-act="tdiscard" ${run?'':'disabled'}>Discard</button></div></section>
 <section class="card s5"><h2>Setup</h2><form data-form="timercfg" class="stack"><label>Subject<select name="subject" ${run?'disabled':''}>${subjOpts(T.subject)}</select></label>
 <label>Length in minutes (0 = free stopwatch)<input name="target" type="number" min="0" max="240" value="${T.target}" ${run?'disabled':''}></label>
 <div class="row">${[15,25,45,50].map(m=>`<button type="button" class="btn sm" data-act="preset" data-m="${m}" ${run?'disabled':''}>${m}m</button>`).join('')}<button class="btn sm" ${run?'disabled':''}>Apply</button></div></form></section>
 <section class="card s12"><h2>Today's sessions</h2>${S.sessions.filter(s=>s.date===today()).map(s=>`<div class="item row between" style="margin-bottom:6px"><span>${esc(s.subject)} · ${s.mins} min ${s.completed?'◇':''}</span><small>${new Date(s.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></div>`).join('')||empty('No sessions yet today. Start your first sprint above.')}</section></div>`;
};

VIEW.quests=()=>{
 const claimed=S.quests.list.filter(q=>q.claimed).length;
 return head('Quests',`Quests complete only from real activity — timer minutes, reviewed cards, saved notes, Teach-Backs or written proof. ${claimed}/${S.quests.list.length} claimed.`,
 `<div class="row"><button class="btn primary mystery-cta" data-act="mystery">✧ Reveal mystery quest</button><button class="btn danger" data-act="resetday">Reset day</button>${S.undo?'<button class="btn cyan" data-act="undo">↶ Undo reset</button>':''}</div>`)+
 `<section class="card mystery-feature"><div><span class="mystery-kicker">DAILY SURPRISE</span><h2>One unexpected challenge</h2><p class="mute">Reveal a bonus quest here. Complete its proof to earn extra XP and Sparks.</p></div><button class="btn primary" data-act="mystery">Reveal mystery quest</button></section><p class="mute">Quest date: ${prettyDate(S.quests.date)} · resets automatically at your local midnight. XP, Sparks, streaks and achievements are never reset.</p><div class="grid" style="margin-top:12px">${S.quests.list.map(q=>`<div class="s6">${questCard(q,true)}</div>`).join('')}</div>
 <div class="proto" style="margin-top:16px">◇ Peer verification is a <b>local prototype</b>: nobody else sees your proof. Real peer review needs a backend and accounts (future version).</div>`;
};

VIEW.notes=()=>{
 return head('Notes &amp; Active Recall','Write it, then test yourself on it.')+`<div class="grid"><section class="card s5"><h2 id="nf-title">New note</h2><form data-form="note" class="stack"><input type="hidden" name="id"><label>Title<input name="title" required maxlength="80"></label><label>Subject<input name="subject" list="sl" required maxlength="30" value="General"></label><datalist id="sl">${subjects().map(s=>`<option>${esc(s)}`).join('')}</datalist>
 <label>Notes<textarea name="body" required maxlength="5000" placeholder="Write in your own words…"></textarea></label><div class="row"><button class="btn primary">Save note</button><button type="reset" class="btn">Clear</button></div></form></section>
 <section class="card s7"><div class="row between"><h2>Your notes (${S.notes.length})</h2><input id="nsearch" type="search" placeholder="Search…" aria-label="Search notes" style="max-width:200px"></div><div class="stack" id="nlist">${S.notes.map(n=>`<div class="item note" data-t="${esc((n.title+n.subject+n.body).toLowerCase())}"><div class="row between"><b>${esc(n.title)}</b><span class="pill">${esc(n.subject)}</span></div><p class="mute">${esc(n.body.slice(0,180))}${n.body.length>180?'…':''}</p><div class="row"><button class="btn sm cyan" data-act="recall" data-id="${n.id}">◇ Recall quiz</button><button class="btn sm" data-act="n2c" data-id="${n.id}">Make flashcards</button><button class="btn sm" data-act="nedit" data-id="${n.id}">Edit</button><button class="btn sm danger" data-act="ndel" data-id="${n.id}">Delete</button></div></div>`).join('')||empty('No notes yet — write your first one.')}</div></section></div>`;
};
function clozes(body){
 return (body.match(/[^.!?]+[.!?]/g)||[]).map(s=>s.trim()).filter(s=>s.length>25).map(s=>{
  const w=(s.match(/[A-Za-z]{5,}/g)||[]).sort((a,b)=>b.length-a.length)[0];
  return w?{q:s.replace(w,'_____'),a:w,full:s}:null}).filter(Boolean);
}

VIEW.cards=()=>{
 const due=dueCards(),cur=R.queue.length?S.cards.find(c=>c.id===R.queue[0]):null;
 let rev='';
 if(cur)rev=`<div class="flash" aria-live="polite">${esc(R.shown?cur.back:cur.front)}</div><p class="mute" style="text-align:center">${R.queue.length} left · ${esc(cur.subject)} · box ${cur.box}</p><div class="row" style="justify-content:center">${R.shown?`<button class="btn danger" data-act="grade" data-g="0">Again</button><button class="btn" data-act="grade" data-g="1">Good</button><button class="btn cyan" data-act="grade" data-g="2">Easy</button>`:`<button class="btn primary" data-act="show">Reveal answer</button>`}<button class="btn sm" data-act="endrev">End session</button></div>`;
 else rev=`<div class="empty">${due.length?`${due.length} cards due.`:'All caught up! ◇'}</div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-act="startrev" ${due.length?'':'disabled'}>Start review (${due.length})</button></div>`;
 return head('Flashcards','Spaced repetition: right answers return later (1, 3, 7, 14, 30, 60 days); misses come back today.')+`<div class="grid"><section class="card s7"><h2>Review</h2>${rev}</section>
 <section class="card s5"><h2>Add card</h2><form data-form="card" class="stack"><label>Front<textarea name="front" required maxlength="400" style="min-height:70px"></textarea></label><label>Back<textarea name="back" required maxlength="400" style="min-height:70px"></textarea></label><label>Subject<input name="subject" value="General" required maxlength="30"></label><button class="btn primary">Add card</button></form></section>
 <section class="card s12"><h2>All cards (${S.cards.length})</h2><div class="grid">${S.cards.map(c=>`<div class="item s4"><b>${esc(c.front)}</b><p class="mute">${esc(c.back)}</p><div class="row between"><small>${esc(c.subject)} · box ${c.box} · due ${c.due<=today()?'now':prettyDate(c.due)}</small><button class="btn sm danger" data-act="cdel" data-id="${c.id}" aria-label="Delete card">◇</button></div></div>`).join('')||`<div class="s12">${empty('No cards yet.')}</div>`}</div></section></div>`;
};

let SR=null;
VIEW.teach=()=>{
 const open=S.gaps.filter(g=>!g.done);
 return head('Teach-Back','If you can explain it simply, you actually learned it. Gaps you find become your next study targets.')+`<div class="grid"><section class="card s7"><h2>Explain a topic</h2><form data-form="teach" class="stack"><label>Topic<input name="topic" required maxlength="80" placeholder="e.g. The Calvin cycle"></label><label>Explain it simply, as if to a friend (50+ words)<textarea id="ttext" name="text" required maxlength="4000" style="min-height:180px"></textarea></label>
 <label>Confidence (1–5)<input name="conf" type="number" min="1" max="5" value="3" required></label><label>What couldn't you explain? (one gap per line)<textarea name="gaps" style="min-height:70px" placeholder="Where does CO₂ enter the leaf?"></textarea></label>
 <div class="row"><button class="btn primary">Submit Teach-Back</button><button type="button" class="btn" data-act="dictate" id="dictbtn">◇️ Dictate</button></div><small class="mute">Voice uses your browser's speech recognition (if supported) and is transcribed to text. Audio is never stored.</small></form></section>
 <section class="card s5"><h2>Gap list (${open.length})</h2><div class="stack">${open.map(g=>`<div class="item"><b>${esc(g.text)}</b><small class="mute"> · from ${esc(g.topic)}</small><div class="row" style="margin-top:6px"><button class="btn sm cyan" data-act="g2c" data-id="${g.id}">→ Flashcard</button><button class="btn sm" data-act="gdone" data-id="${g.id}">Resolved</button></div></div>`).join('')||empty('No open gaps. Submit a Teach-Back to discover some.')}</div></section>
 <section class="card s12"><h2>History</h2><div class="proto" style="margin-bottom:10px">◇ "Simulated check" is a local keyword heuristic comparing your explanation to your own notes. It is <b>not</b> a real peer or AI review.</div><div class="stack">${S.teach.map(t=>`<div class="item"><div class="row between"><b>${esc(t.topic)}</b><small>${prettyDate(t.date)} · ${t.words} words · confidence ${t.conf}/5</small></div><p class="mute">${esc(t.text.slice(0,220))}${t.text.length>220?'…':''}</p>${t.sim!=null?`<span class="pill">Simulated keyword coverage: ${t.sim}%</span>`:`<button class="btn sm" data-act="sim" data-id="${t.id}">Run simulated check</button>`}</div>`).join('')||empty('No Teach-Backs yet.')}</div></section></div>`;
};

const PL={mode:'week',cur:today()};
const evChip=e=>`<span class="ev ${e.type} ${e.done?'done':''}" title="${esc(e.title)}">${e.time||''} ${esc(e.title)}</span>`;
function evRow(e){return `<div class="item row between"><label style="flex-direction:row;align-items:center;gap:8px;color:var(--text)">${e.type==='task'?`<input type="checkbox" style="width:auto" data-act="evdone" data-id="${e.id}" ${e.done?'checked':''}>`:'◇'}<span class="${e.done?'mute':''}">${esc(e.title)} <small>${prettyDate(e.date)} ${e.time||''} · ${esc(e.subject||'')}</small></span></label><button class="btn sm danger" data-act="evdel" data-id="${e.id}" aria-label="Delete event">◇</button></div>`}
VIEW.planner=()=>{
 const cur=PL.cur,ev=d=>S.events.filter(e=>e.date===d).sort(cmpEv);
 let body='';
 if(PL.mode==='day')body=`<h2>${prettyDate(cur)}</h2><div class="stack">${ev(cur).map(evRow).join('')||empty('Nothing planned for this day.')}</div>`;
 else if(PL.mode==='week'){const d=parse(cur),mon=addDays(cur,-((d.getDay()+6)%7));body=`<div class="planner-week-list">${Array.from({length:7},(_,i)=>{const s=addDays(mon,i),dt=parse(s),items=ev(s);return `<div class="planner-week-day ${s===today()?'today':''}"><div class="planner-week-head"><span>${dt.toLocaleDateString(undefined,{weekday:'long'})}</span><strong>${dt.toLocaleDateString(undefined,{month:'short',day:'numeric'})}</strong></div><div class="planner-week-events">${items.map(e=>`<div class="planner-week-task">${evRow(e)}</div>`).join('')||'<span class="planner-week-empty">No tasks planned</span>'}</div></div>`}).join('')}</div>`}
 else{const d=parse(cur),f=new Date(d.getFullYear(),d.getMonth(),1),off=(f.getDay()+6)%7,n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  body=`<h2>${d.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2><div class="week">${Array.from({length:Math.ceil((off+n)/7)*7},(_,i)=>{const day=i-off+1;if(day<1||day>n)return '<div class="day dim"></div>';const s=fmt(new Date(d.getFullYear(),d.getMonth(),day));return `<div class="day ${s===today()?'today':''}"><b>${day}</b>${ev(s).map(evChip).join('')}</div>`}).join('')}</div>`}
 const exams=S.events.filter(e=>e.type==='exam'&&e.date>=today()).sort(cmpEv),over=S.events.filter(e=>e.type==='task'&&!e.done&&e.date<today());
 return head('Planner','Plan days, weeks and months. Exams drive an adaptive schedule.',`<div class="tabs">${['day','week','month'].map(m=>`<button class="btn ${PL.mode===m?'on':''}" data-act="plmode" data-m="${m}">${m}</button>`).join('')}<button class="btn" data-act="plnav" data-d="-1" aria-label="Previous">‹</button><button class="btn" data-act="plnav" data-d="0">Next</button><button class="btn" data-act="plnav" data-d="1" aria-label="Next">›</button></div>`)+`<div class="grid"><section class="card s8">${body}</section>
 <section class="card s4"><h2>Add event</h2><form data-form="event" class="stack"><label>Title<input name="title" required maxlength="80"></label><label>Date<input type="date" name="date" required value="${today()}"></label><label>Time<input type="time" name="time"></label><label>Type<select name="type"><option value="task">Task</option><option value="exam">Exam</option></select></label><label>Subject<input name="subject" value="General" maxlength="30" list="sl2"></label><datalist id="sl2">${subjects().map(s=>`<option>${esc(s)}`).join('')}</datalist><button class="btn primary">Add</button></form></section>
 <section class="card s6"><h2>Exam tracker &amp; adaptive plan</h2>${exams.map(e=>{const d=diff(today(),e.date),m=d<=3?Math.max(90,S.settings.goal):d<=14?S.settings.goal:Math.round(S.settings.goal*.75);return `<div class="item"><b>◇ ${esc(e.title)}</b> <span class="pill pink">${d===0?'today':d+' days'}</span><p class="mute">Suggested: ~${m} min/day · ${dueCards().filter(c=>c.subject===e.subject).length} ${esc(e.subject)} cards due${d<=3?' · final push: daily Teach-Back!':''}</p></div>`}).join('')||empty('No exams yet.')}
 <div class="row" style="margin-top:10px"><button class="btn cyan" data-act="adapt" ${over.length?'':'disabled'}>Reschedule ${over.length} overdue task${over.length===1?'':'s'}</button></div></section>
 <section class="card s6"><h2>All events</h2><div class="stack">${[...S.events].sort(cmpEv).map(evRow).join('')||empty('No events yet.')}</div></section></div>`;
};

const SHOP=[['freeze','◇','Streak Freeze','Saves your streak if you miss one day',60,'item'],['boost','◇','2× XP (1 hour)','Double XP for 60 minutes',40,'item'],['th_sunset','◇','Sunset theme','Pink-orange accents',120,'theme','sunset'],['th_ocean','◇','Ocean theme','Cyan-violet accents',120,'theme','ocean'],['sk_cat','◇','Cat companion','Swap your companion',80,'skin','◇'],['sk_robot','◇','Robo companion','Swap your companion',150,'skin','◇'],['sk_dragon','◇','Dragon companion','Swap your companion',300,'skin','◇'],['world_mountain','◇️','Mountain escape','Unlock a quiet mountain retreat',160,'world','mountain'],['world_underwater','◇','Underwater escape','Explore a glowing ocean world',200,'world','underwater'],['world_sky','◇️','Sky escape','Unlock a floating cloud getaway',240,'world','sky']];
VIEW.rewards=()=>`${head('Shop','Spend Sparks earned from real study.',`<span class="pill">◇ ${S.sparks} Sparks</span>`)}<h2>Study upgrades &amp; customisation</h2><div class="shop">${SHOP.map(([id,ic,n,d,c,k,v])=>{const own=S.owned[id],worldOwned=k==='world'&&(S.breakWorlds||[]).includes(v),eq=k==='theme'?S.equip.theme===v:k==='skin'?S.equip.skin===v:false;return `<div class="card"><div class="symbol-mark">${ic}</div><b>${n}</b><p class="mute">${d}</p>${worldOwned?'<span class="pill ok">Unlocked</span>':k==='item'?`<button class="btn" data-act="buy" data-id="${id}" ${S.sparks<c?'disabled':''}>Buy · ${c} Sparks</button>`:own?`<button class="btn" data-act="equip" data-id="${id}" ${eq?'disabled':''}>${eq?'Equipped':'Equip'}</button>`:`<button class="btn" data-act="buy" data-id="${id}" ${S.sparks<c?'disabled':''}>Buy · ${c} Sparks</button>`}</div>`}).join('')}</div>`;

function weekData(){return Array.from({length:7},(_,i)=>{const d=addDays(today(),i-6);return{d,L:S.log[d]||{min:0,cards:0,notes:0,teach:0,xp:0}}})}
VIEW.wrapped=()=>{
 const w=weekData(),sum=k=>w.reduce((a,x)=>a+x.L[k],0),max=Math.max(30,...w.map(x=>x.L.min)),from=w[0].d;
 const subj={};S.sessions.filter(s=>s.date>=from).forEach(s=>subj[s.subject]=(subj[s.subject]||0)+s.mins);
 const top=Object.entries(subj).sort((a,b)=>b[1]-a[1]);
 const ach=Object.entries(S.ach).filter(([,d])=>d>=from).map(([id])=>ACH.find(a=>a[0]===id));
 return head('Study Wrapped','Your last 7 days.',`<button class="btn" data-act="copywrap">Copy summary</button>`)+`<div class="grid"><section class="card s8"><h2>Minutes per day</h2><div class="bars">${w.map(x=>`<div><span>${x.L.min}</span><i style="height:${pct(x.L.min,max)}%"></i><small>${parse(x.d).toLocaleDateString(undefined,{weekday:'short'})}</small></div>`).join('')}</div></section>
 <section class="card s4"><h2>Totals</h2><p class="big grad">${sum('min')} min</p><p>${sum('cards')} cards · ${sum('notes')} notes · ${sum('teach')} Teach-Backs · ${sum('xp')} XP</p></section>
 <section class="card s6"><h2>Topics studied</h2>${top.map(([s,m])=>`<p>${esc(s)} — <b>${m} min</b></p>`).join('')||empty('Log a session to see topics.')}</section>
 <section class="card s6"><h2>Achievements this week</h2>${ach.map(a=>`<p>${a[3]} ${a[1]}</p>`).join('')||empty('None yet — keep going!')}<p class="mute">Open gaps to revisit: ${S.gaps.filter(g=>!g.done).length}</p></section></div>`;
};
function wrapText(){const w=weekData(),s=k=>w.reduce((a,x)=>a+x.L[k],0);return `StudySprint Wrapped: ${s('min')} min studied, ${s('cards')} cards reviewed, ${s('notes')} notes, ${s('teach')} Teach-Backs, ${s('xp')} XP. Level ${lvl(S.xp)}, ${streakNow()}-day streak.`}

VIEW.settings=()=>head('Settings','Everything is stored in this browser only.')+`<div class="grid"><section class="card s6"><h2>Profile &amp; preferences</h2><form data-form="settings" class="stack"><label>Appearance<select name="theme"><option value="dark">Dark</option><option value="light">Light</option></select></label><label>Name<input name="name" maxlength="30" value="${esc(S.settings.name)}"></label><label>Daily goal (minutes)<input name="goal" type="number" min="10" max="600" required value="${S.settings.goal}"></label>
 <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="sound" style="width:auto" ${S.settings.sound?'checked':''}> Sound effects</label><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="calm" style="width:auto" ${S.settings.calm?'checked':''}> Reduce animations</label><button class="btn primary">Save settings</button></form></section>
 <section class="card s6"><h2>Your data</h2><div class="stack"><button class="btn" data-act="export">⬇ Export backup (JSON)</button><label>Import backup<input type="file" id="imp" accept="application/json"></label><button class="btn danger" data-act="wipe">Delete all data</button></div>
 <div class="proto" style="margin-top:12px"><b>Prototype limits:</b> no login, cloud sync or cross-device progress; peer verification is simulated and sharing is private. These need a backend.</div></section></div>`;

/* ---------- Actions ---------- */
const byId=(arr,id)=>arr.find(x=>x.id===id);
const ACT={
 tstart(){const T=S.timer;if(T.state==='running')return;T.start=Date.now();T.state='running';save();render()},
 tpause(){const T=S.timer;if(T.state!=='running')return;T.acc=elapsed();T.state='paused';T.start=0;save();render()},
 tfinish(){finishTimer(false)},
 async tdiscard(){if(await confirmDlg('Discard this session without logging it?','Discard')){S.timer={...S.timer,state:'idle',start:0,acc:0};save();render()}},
 preset(el){$('[name=target]').value=el.dataset.m},
 claim(el){const q=byId(S.quests.list,el.dataset.id);if(!q||q.claimed)return;if(qProg(q)<q.target){toast('Proof requirements not met yet.','err');return}q.claimed=true;S.totals.quests++;beep(770);const mult={Starter:1,Momentum:1.5,Mastery:2,Elite:3}[q.difficulty||'Momentum']||1;addXP(Math.round(q.xp*mult),Math.round(q.coins*mult));render()},
 mystery(){if(S.mystery.date===today()){toast('You already revealed today\'s mystery challenge.');return}
  const [type,title,desc,target,xp,coins]=MYST[Math.floor(Math.random()*MYST.length)];S.quests.list.push(mkQ(type,title,desc,target,xp,coins,{mystery:true}));S.mystery={date:today()};save();toast('◇ Mystery challenge added to Quests!','ok');render()},
 async resetday(){if(await confirmDlg('Reset today’s progress? Your XP, Sparks, streak, history, notes, cards and achievements are kept.','Reset day')){S.undo={at:Date.now(),quests:clone(S.quests),mystery:clone(S.mystery),log:clone(S.log[today()]||null)};S.quests={date:today(),list:genQuests()};S.mystery={date:''};S.log[today()]={min:0,cards:0,notes:0,teach:0,xp:0};save();toast('Today reset. Undo is available for 10 seconds.');render();setTimeout(()=>{if(S.undo&&Date.now()-S.undo.at>=10000){S.undo=null;save();render()}},10000)}},
 undo(){if(!S.undo||Date.now()-S.undo.at>10000){S.undo=null;toast('Undo window has expired.','err');return}S.quests=S.undo.quests;S.mystery=S.undo.mystery;if(S.undo.log)S.log[today()]=S.undo.log;else delete S.log[today()];S.undo=null;save();toast('Reset undone.','ok');render()},
 recall(el){const n=byId(S.notes,el.dataset.id),c=clozes(n.body);openDlg(`<form method="dialog"><h2>◇ Recall: ${esc(n.title)}</h2><p class="mute">Fill the blank in your head, then reveal.</p>${c.map(x=>`<details><summary>${esc(x.q)}</summary><p><b>${esc(x.a)}</b></p></details>`).join('')||empty('Note is too short to quiz. Add more sentences.')}<button class="btn" style="margin-top:12px">Close</button></form>`)},
 n2c(el){const n=byId(S.notes,el.dataset.id);let k=0;clozes(n.body).forEach(x=>{if(!S.cards.some(c=>c.front===x.q)){S.cards.push({id:uid(),front:x.q,back:x.a+' — '+x.full,subject:n.subject,box:0,due:today(),reps:0});k++}});save();toast(k?`Created ${k} flashcards.`:'No new flashcards to create.',k?'ok':'');render()},
 nedit(el){const n=byId(S.notes,el.dataset.id),f=$('[data-form=note]');f.id.value=n.id;f.title.value=n.title;f.subject.value=n.subject;f.body.value=n.body;$('#nf-title').textContent='Edit note';f.title.focus()},
 async ndel(el){if(await confirmDlg('Delete this note permanently?','Delete')){S.notes=S.notes.filter(n=>n.id!==el.dataset.id);save();render()}},
 startrev(){R.queue=dueCards().map(c=>c.id);R.shown=false;render()},
 show(){R.shown=true;render()},
 grade(el){grade(R.queue[0],+el.dataset.g);render()},
 endrev(){R.queue=[];R.shown=false;render()},
 async cdel(el){if(await confirmDlg('Delete this flashcard?','Delete')){S.cards=S.cards.filter(c=>c.id!==el.dataset.id);R.queue=R.queue.filter(x=>x!==el.dataset.id);save();render()}},
 g2c(el){const g=byId(S.gaps,el.dataset.id);S.cards.push({id:uid(),front:g.text,back:'(Write your answer — edit after researching)',subject:'General',box:0,due:today(),reps:0});g.done=true;save();toast('Gap converted to a flashcard.','ok');render()},
 gdone(el){byId(S.gaps,el.dataset.id).done=true;save();render()},
 sim(el){const t=byId(S.teach,el.dataset.id),kw=new Set(S.notes.filter(n=>(n.title+' '+n.subject).toLowerCase().split(/\W+/).some(w=>w.length>3&&t.topic.toLowerCase().includes(w))).flatMap(n=>n.body.toLowerCase().match(/[a-z]{6,}/g)||[]));
  if(!kw.size){toast('No related notes found to compare against. Add a note with a matching title.','err');return}t.sim=Math.round([...kw].filter(k=>t.text.toLowerCase().includes(k)).length/kw.size*100);save();render()},
 dictate(el){const SRc=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SRc){toast('Speech recognition is not supported in this browser — please type instead.','err');return}
  if(SR){SR.stop();return}SR=new SRc();SR.continuous=true;SR.interimResults=false;SR.onresult=e=>{const ta=$('#ttext');for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)ta.value+=(ta.value?' ':'')+e.results[i][0].transcript.trim()};
  SR.onend=()=>{SR=null;const b=$('#dictbtn');if(b)b.textContent='◇️ Dictate'};SR.onerror=()=>toast('Voice input error.','err');SR.start();el.textContent='⏹ Stop dictation'},
 plmode(el){PL.mode=el.dataset.m;render()},
 plnav(el){const d=+el.dataset.d;if(!d)PL.cur=today();else PL.cur=PL.mode==='month'?fmt(new Date(parse(PL.cur).getFullYear(),parse(PL.cur).getMonth()+d,1)):addDays(PL.cur,d*(PL.mode==='week'?7:1));render()},
 evdone(el){const e=byId(S.events,el.dataset.id);e.done=el.checked;save();render()},
 async evdel(el){if(await confirmDlg('Delete this event?','Delete')){S.events=S.events.filter(e=>e.id!==el.dataset.id);save();render()}},
 adapt(){const over=S.events.filter(e=>e.type==='task'&&!e.done&&e.date<today()).sort(cmpEv);over.forEach((e,i)=>e.date=addDays(today(),Math.min(i,3)));save();toast(`Rescheduled ${over.length} tasks across the next few days.`,'ok');render()},
 buy(el){const it=SHOP.find(s=>s[0]===el.dataset.id);if(!it||S.sparks<it[4]){toast('Not enough Sparks.','err');return}
  S.sparks-=it[4];if(it[0]==='freeze')S.streak.freezes++;else if(it[0]==='boost')S.boost=Math.max(S.boost,Date.now())+36e5;else if(it[5]==='world'){S.breakWorlds=S.breakWorlds||['beach'];if(!S.breakWorlds.includes(it[6]))S.breakWorlds.push(it[6])}else S.owned[it[0]]=true;
  if(it[5]==='item')S.owned[it[0]+'_used']=true;checkAch();save();toast(`Purchased ${it[2]}!`,'ok');beep(700);render()},
 equip(el){const it=SHOP.find(s=>s[0]===el.dataset.id);if(it[5]==='theme')S.equip.theme=it[6];else S.equip.skin=it[6];applyTheme();save();render()},
 chooseworld(el){if(!(S.breakWorlds||['beach']).includes(el.dataset.world))return;S.breakSelected=el.dataset.world;S.breakActive=el.dataset.world;save();render()},
 breakstart(el){const mins=Math.max(1,Math.min(120,+el.dataset.min||0));if(!mins)return;S.breakSession={world:S.breakSelected||'beach',endAt:Date.now()+mins*60000};save();render()},
 breakcustom(){const mins=+$('#breakCustom')?.value;if(!Number.isInteger(mins)||mins<1||mins>120){toast('Choose 1–120 minutes.','err');return}S.breakSession={world:S.breakSelected||'beach',endAt:Date.now()+mins*60000};save();render()},
 noiseToggle(){try{if(window.__ssNoise){window.__ssNoise.stop();window.__ssNoise=null;toast('Ambient sound off');render();return}const C=window.AudioContext||window.webkitAudioContext;if(!C){toast('Audio is not supported in this browser.','err');return}const ctx=new C(),n=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),d=n.getChannelData(0);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926}const src=ctx.createBufferSource();src.buffer=n;src.loop=true;const world=S.breakSession?.world||S.breakSelected||'beach',cutoff={beach:520,mountain:300,underwater:390,sky:680}[world]||420;const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=cutoff;low.Q.value=.35;const high=ctx.createBiquadFilter();high.type='highpass';high.frequency.value=45;const gain=ctx.createGain();gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.045,ctx.currentTime+2.2);src.connect(low);low.connect(high);high.connect(gain);gain.connect(ctx.destination);src.start();window.__ssNoise={stop(){try{gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(.0001,ctx.currentTime,.12);setTimeout(()=>{try{src.stop()}catch{}ctx.close()},650)}catch{try{src.stop()}catch{}ctx.close()}}};ctx.resume?.();toast('Soft ambient sound on');render()}catch{toast('Could not start ambient sound.','err')}},
 breakleave(){if(window.__ssNoise){window.__ssNoise.stop();window.__ssNoise=null}S.breakSession=null;save();render()},
 setdecor(el){const d=el.dataset.decor;if(!(S.breakDecor||[]).includes(d))return;S.breakActiveDecor=d;save();render()},
 copywrap(){navigator.clipboard?.writeText(wrapText()).then(()=>toast('Summary copied.','ok'),()=>toast('Copy failed.','err'))},
 export(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.download=`studysprint-backup-${today()}.json`;a.click()},
 async wipe(){if(await confirmDlg('This permanently deletes ALL StudySprint data in this browser.','Delete everything')){localStorage.removeItem(KEY);S=defaults();applyTheme();rollover();render();onboarding()}}
};
const FORMS={
 onboard(f){const n=f.get('name').trim(),g=+f.get('goal');if(!n||!(g>=10&&g<=600)){toast('Enter a name and a goal of 10–600 minutes.','err');return}
  S.settings={...S.settings,name:n,goal:g,onboarded:true};if(f.get('sample')&&!S.notes.length)seed();save();dlg.close();render()},
 timercfg(f){if(S.timer.state!=='idle')return;const t=+f.get('target');if(!(t>=0&&t<=240)||!Number.isInteger(t)){toast('Length must be a whole number from 0 to 240.','err');return}S.timer.target=t;S.timer.subject=f.get('subject');save();render()},
 proof(f,el){const q=byId(S.quests.list,el.dataset.id),t=f.get('proof').trim();if(words(t)<30){toast(`Need at least 30 words (you have ${words(t)}).`,'err');q.proof=t;save();render();return}q.proof=t;save();toast('Proof saved — you can claim now.','ok');render()},
 note(f){const t=f.get('title').trim(),b=f.get('body').trim(),s=f.get('subject').trim();if(!t||!b||!s){toast('Title, subject and body are required.','err');return}
  const id=f.get('id');if(id){Object.assign(byId(S.notes,id),{title:t,body:b,subject:s});save();toast('Note updated.','ok');render();return}
  S.notes.unshift({id:uid(),title:t,subject:s,body:b,at:Date.now()});
  if(words(b)>=40){const L=dayLog();L.notes++;S.totals.notes++;touchStreak();addXP(10,2)}else{save();toast('Saved. Notes of 40+ words earn XP and count for quests.')}render()},
 card(f){const a=f.get('front').trim(),b=f.get('back').trim(),s=f.get('subject').trim();if(!a||!b||!s){toast('All fields are required.','err');return}S.cards.push({id:uid(),front:a,back:b,subject:s,box:0,due:today(),reps:0});save();toast('Card added.','ok');render()},
 teach(f){const topic=f.get('topic').trim(),text=f.get('text').trim(),w=words(text);if(!topic){toast('Add a topic.','err');return}if(w<50){toast(`Explain in at least 50 words (you have ${w}).`,'err');return}
  const conf=+f.get('conf');if(!(conf>=1&&conf<=5)){toast('Confidence must be 1–5.','err');return}
  const gl=f.get('gaps').split('\n').map(x=>x.trim()).filter(Boolean);gl.forEach(g=>S.gaps.push({id:uid(),text:g,topic,done:false}));
  S.teach.unshift({id:uid(),topic,text,words:w,conf,date:today(),sim:null});const L=dayLog();L.teach++;S.totals.teach++;touchStreak();addXP(25+(gl.length?5:0),5);if(gl.length)toast(`${gl.length} gap(s) added to your gap list.`);render()},
 manual(f){const subject=f.get('subject').trim(),topic=f.get('topic').trim(),mins=Number(f.get('mins')),outcome=f.get('outcome').trim(),reflection=f.get('reflection').trim(),kind=f.get('kind');
if(!subject||!Number.isInteger(mins)||mins<1||mins>1440||outcome.length<3){toast('Enter a subject, a whole duration from 1–1440 minutes, and an outcome.','err');return}
const L=dayLog();L.min=Math.max(0,L.min)+mins;S.totals.min=Math.max(0,S.totals.min)+mins;S.totals.sessions=Math.max(0,S.totals.sessions)+1;
S.sessions.unshift({id:uid(),date:today(),mins,subject,topic,kind,outcome,reflection,at:Date.now(),completed:true,manual:true});
S.best.session=Math.max(S.best.session,mins);S.best.day=Math.max(S.best.day,L.min);touchStreak();addXP(Math.max(1,mins*2),Math.floor(mins/5));save();toast('Manual session saved.','ok');render()},
 event(f){const t=f.get('title').trim(),d=f.get('date');if(!t||!/^\d{4}-\d{2}-\d{2}$/.test(d)){toast('Title and a valid date are required.','err');return}
  S.events.push({id:uid(),title:t,date:d,time:f.get('time')||'',type:f.get('type')==='exam'?'exam':'task',subject:f.get('subject').trim()||'General',done:false});save();toast('Event added.','ok');render()},
 settings(f){const g=+f.get('goal');if(!(g>=10&&g<=600)){toast('Goal must be 10–600 minutes.','err');return}Object.assign(S.settings,{name:f.get('name').trim(),goal:g,theme:f.get('theme')==='light'?'light':'dark',sound:!!f.get('sound'),calm:!!f.get('calm')});applyTheme();save();toast('Settings saved.','ok');render()}
};


/* ---------- StudySprint navigation, search and analytics upgrade ---------- */
VIEW.studyhub=()=>head('Study workspace','Choose how you want to learn.')+`<div class="grid">
<section class="card s4"><h2>Focus timer</h2><p class="mute">Pomodoro, flowtime and free stopwatch.</p><a class="btn primary" href="#timer">Open timer →</a></section>
<section class="card s4"><h2>Manual log</h2><p class="mute">Record study completed away from the timer.</p><a class="btn" href="#manual">Log a session →</a></section>
<section class="card s4"><h2>Notes</h2><p class="mute">Capture knowledge and create recall prompts.</p><a class="btn" href="#notes">Open notes →</a></section>
<section class="card s4"><h2>Flashcards</h2><p class="mute">Review due cards with spaced repetition.</p><a class="btn" href="#cards">Review cards →</a></section>
<section class="card s4"><h2>Teach-Back</h2><p class="mute">Explain topics from memory and find gaps.</p><a class="btn" href="#teach">Teach a topic →</a></section>
<section class="card s4"><h2>Learning gaps</h2><p class="mute">Revisit concepts that need another pass.</p><a class="btn" href="#teach">View gaps →</a></section></div>`;
VIEW.challengehub=()=>head('Challenges','Build momentum through meaningful learning.')+`<div class="grid">
<section class="card s6"><h2>Daily quests</h2><p>Proof-based challenges with XP and Sparks.</p><a class="btn primary" href="#quests">Open quests →</a></section>
<section class="card s6"><h2>Mystery challenge</h2><p>Reveal a surprise learning task each day.</p><a class="btn" href="#quests">Reveal challenge →</a></section>
<section class="card s6"><h2>Difficulty levels</h2><p>Starter, Momentum, Mastery and Elite challenge tiers.</p><div class="row wrap"><span class="pill">Starter · 1×</span><span class="pill">Momentum · 1.5×</span><span class="pill">Mastery · 2×</span><span class="pill">Elite · 3×</span></div></section>
<section class="card s6"><h2>Teach-back challenge</h2><p>Test whether you can explain a topic clearly without notes.</p><a class="btn" href="#teach">Start Teach-Back →</a></section></div>`;
VIEW.breaks=()=>{const worlds=[['beach','Beach','A quiet shoreline, pastel dusk and slow, glassy waves.',0],['mountain','Dachstein Glacier','A spring dawn above an alpine valley.',160],['underwater','Underwater','A quiet blue world of reefs, drifting light and slow currents.',200],['sky','Above the clouds','A floating island among soft clouds.',240]],unlocked=S.breakWorlds||['beach'],active=worlds.find(w=>w[0]===S.breakSession?.world)||worlds.find(w=>w[0]===S.breakSelected)||worlds[0],decor=LEVEL_REWARDS.find(d=>(S.breakDecor||[]).includes(d.decor)&&d.decor===S.breakActiveDecor),images={beach:'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2400&q=90',mountain:'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&q=90',underwater:'https://images.unsplash.com/photo-1546026423-cc4642628d2b?auto=format&fit=crop&w=2400&q=90',sky:'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=2400&q=90'},art=world=>'<img class="escape-image" referrerpolicy="no-referrer" src="'+images[world]+'" alt="'+world+' scenery" onerror="this.onerror=null;this.src=\'assets/breaks/'+world+'.svg\'"><div class="scene-sun"></div><div class="scene-cloud cloud-a"></div><div class="scene-cloud cloud-b"></div><div class="scene-mist mist-a"></div><div class="scene-mist mist-b"></div><div class="scene-birds">⌁　⌁　⌁</div><div class="scene-glow"></div><div class="scene-water-shimmer"></div>';if(S.breakSession){const w=worlds.find(x=>x[0]===S.breakSession.world)||worlds[0];return '<main class="escape-screen scene-'+w[0]+'"><div class="escape-landscape">'+art(w[0])+'<div class="escape-atmosphere"></div></div><div class="escape-top"><button class="escape-return" type="button" data-act="breakleave"><span aria-hidden="true">←</span> Return to StudySprint</button><span class="escape-label">A STUDYSPRINT BREAK</span></div><aside class="escape-panel"><span class="escape-caption">YOUR QUIET MOMENT</span><h1>'+w[1]+'</h1><p>'+w[2]+'</p><div class="escape-clock" id="breakClock">'+mmss(Math.max(0,S.breakSession.endAt-Date.now()))+'</div><small>TIME TO UNWIND</small><div class="escape-panel-note">Take a breath. There is nowhere else you need to be right now.</div><button class="noise-toggle" type="button" data-act="noiseToggle">'+(window.__ssNoise?'Ⅱ  Turn white noise off':'♫  Play white noise')+'</button></aside><div class="escape-bottom"><span>Move gently. Breathe. Enjoy the view.</span><span>'+(decor?decor.name:'')+'</span></div></main>'}const selected=S.breakSelected||'beach',sel=worlds.find(w=>w[0]===selected)||worlds[0];return head('Breaks','Choose a destination, set a break timer, and step into a quiet little world.', '<span class="pill">'+unlocked.length+'/4 destinations</span>')+'<div class="shop break-destinations">'+worlds.map(w=>'<button class="card destination-card '+(selected===w[0]?'destination-selected':'')+'" data-act="chooseworld" data-world="'+w[0]+'" '+(unlocked.includes(w[0])?'':'disabled')+'><img class="destination-image" referrerpolicy="no-referrer" src="'+images[w[0]]+'" alt="'+w[1]+' scenery" onerror="this.onerror=null;this.src=\'assets/breaks/'+w[0]+'.svg\'"><span class="destination-symbol">◇</span><b>'+w[1]+'</b><p class="mute">'+w[2]+'</p><small>'+(unlocked.includes(w[0])?(selected===w[0]?'Selected destination':'Choose this place'):'Unlock in Shop · '+w[3]+' Sparks')+'</small></button>').join('')+'</div><section class="card break-setup"><div><span class="mystery-kicker">YOUR DESTINATION</span><h2>'+sel[1]+'</h2><p class="mute">'+sel[2]+'</p>'+(decor?'<small class="decor-label">'+decor.name+'</small>':'')+'</div><div class="break-timer-picks"><span class="mystery-kicker">HOW LONG IS YOUR BREAK?</span><div class="row wrap">'+[5,10,15,20,30,45].map(m=>'<button class="btn '+(m===15?'primary':'')+'" data-act="breakstart" data-min="'+m+'">'+m+' min</button>').join('')+'</div><label class="break-custom">Custom minutes <input id="breakCustom" type="number" min="1" max="120" value="25"><button class="btn" data-act="breakcustom">Start custom break</button></label></div></section><section class="card section-gap"><h2>Decorate your getaway</h2><p class="mute">Level rewards appear in your escape worlds.</p>'+((S.breakDecor||[]).length?'<div class="row wrap">'+LEVEL_REWARDS.filter(d=>(S.breakDecor||[]).includes(d.decor)).map(d=>'<button class="btn '+(S.breakActiveDecor===d.decor?'selected':'')+'" data-act="setdecor" data-decor="'+d.decor+'">'+d.name+'</button>').join('')+'</div>':'<div class="empty">Level up to unlock decorations for your break worlds.</div>')+'</section>'};
VIEW.achievements=()=>head('Hall of Fame','Your milestones, personal records and level rewards.')+`<div class="grid"><section class="card s12"><div class="row between"><div><h2>Achievements</h2><p class="mute">Earned through real activity. Each achievement grants 20 Sparks.</p></div><span class="pill">${Object.keys(S.ach).length}/${ACH.length} unlocked</span></div><div class="shop">${ACH.map(([id,n,d,i])=>`<div class="card ${S.ach[id]?'':'locked'}"><div class="symbol-mark">${i}</div><b>${n}</b><p class="mute">${d}</p><small>${S.ach[id]?'Unlocked '+prettyDate(S.ach[id])+' · +20 Sparks':'Locked · +20 Sparks on unlock'}</small></div>`).join('')}</div></section><section class="card s6"><h2>Personal records</h2><div class="record-grid"><div><b>${S.best.session}</b><small>Longest session · min</small></div><div><b>${S.best.day}</b><small>Best day · min</small></div><div><b>${S.streak.best}</b><small>Longest streak</small></div><div><b>${S.best.cardsDay}</b><small>Cards in a day</small></div></div></section><section class="card s6"><h2>Level rewards</h2><p class="mute">Level-ups grant Sparks and Breaks decorations.</p><div class="stack">${LEVEL_REWARDS.map(r=>`<div class="item row between"><div><b>Level ${r.level} · ${r.name}</b><small>+ ${r.sparks} Sparks · Breaks decoration</small></div><span class="pill ${lvl(S.xp)>=r.level?'ok':''}">${lvl(S.xp)>=r.level?'Unlocked':'Locked'}</span></div>`).join('')}</div></section><section class="card s12"><h2>Study Wrapped</h2><p>Review your activity using waves and percentage indicators.</p><a class="btn" href="#wrapped">Open analytics →</a></section></div>`;
function globalSearch(){
 const old=$('#globalSearch');if(old)return;
 const el=document.createElement('button');el.id='globalSearch';el.className='search-launch';el.type='button';el.innerHTML='⌕ <span>Search notes, subjects, tasks…</span><kbd>Ctrl K</kbd>';el.onclick=showSearch;
 $('#main').prepend(el);
}
function showSearch(){
 const items=[];
 S.notes.forEach(n=>items.push({title:n.title,sub:'Note · '+n.subject,href:'#notes',terms:n.title+' '+n.subject+' '+n.body}));
 S.cards.forEach(c=>items.push({title:c.front,sub:'Flashcard · '+c.subject,href:'#cards',terms:c.front+' '+c.back+' '+c.subject}));
 S.events.forEach(e=>items.push({title:e.title,sub:'Planner · '+e.date,href:'#planner',terms:e.title+' '+e.subject}));
 [['Home','Dashboard','#dashboard'],['Planner','Calendar and exams','#planner'],['Focus timer','Timed study','#timer'],['Manual session log','Record study without timer','#manual'],['Notes','Your notes','#notes'],['Flashcards','Spaced repetition','#cards'],['Teach-Back','Explain from memory','#teach'],['Daily quests','Proof-based challenges','#quests'],['Rewards and Wall of Fame','Achievements and Sparks','#rewards'],['Breaks','Vacation worlds and decorations','#breaks'],['Study Wrapped','Analytics','#wrapped'],['Settings','Preferences and data','#settings']].forEach(x=>items.push({title:x[0],sub:x[1],href:x[2],terms:x.join(' ')}));
 openDlg('<div class="search-dialog"><h2>Quick search</h2><input id="globalQuery" type="search" placeholder="Search everything…" autofocus><div id="globalResults" class="stack"></div><p class="mute">Press Esc to close · Ctrl K to open</p></div>');
 const inp=$('#globalQuery'),out=$('#globalResults');
 const draw=()=>{const q=inp.value.trim().toLowerCase();const found=items.filter(x=>!q||(x.terms||'').toLowerCase().includes(q)).slice(0,12);out.innerHTML=found.map(x=>'<a class="item search-result" href="'+x.href+'"><b>'+esc(x.title)+'</b><small>'+esc(x.sub)+'</small></a>').join('')||empty('No matching results.')};
 inp.addEventListener('input',draw);draw();setTimeout(()=>inp.focus(),30);
}

/* ---------- Router / events ---------- */
function applyTheme(){const theme=S.settings.theme==='light'?'light':'dark';document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;document.body.classList.toggle('calm',!!S.settings.calm);const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='light'?'#f4f5fb':'#0d0f17'}
function render(){
 const v=VIEW[location.hash.slice(1)]?location.hash.slice(1):'dashboard';
 try{$('#main').innerHTML=VIEW[v]()}catch(e){console.error(e);$('#main').innerHTML=`<div class="card"><h2>Something went wrong</h2><p class="mute">This view failed to load. Your data is safe.</p></div>`}
 globalSearch();
 const themeSelect=$('[name=theme]');if(themeSelect)themeSelect.value=S.settings.theme||'dark';
 $('#nav').innerHTML=VIEWS.map(([id,i,n])=>`<a href="#${id}" class="${id===v?'on':''} ${id==='settings'?'nav-settings':''}" ${id===v?'aria-current="page"':''}><span aria-hidden="true">${i}</span>${n}</a>`).join('');
 $('#sideFoot').innerHTML=`${S.equip.skin} Level ${lvl(S.xp)} · ◇ ${S.sparks}<br>◇ ${streakNow()}-day streak`;
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.tagName==='INPUT')return;const f=ACT[el.dataset.act];if(f)f(el,e)});
document.addEventListener('change',e=>{const el=e.target;if(el.name==='theme'&&el.closest('form[data-form="settings"]')){S.settings.theme=el.value==='light'?'light':'dark';applyTheme();save();toast(S.settings.theme==='light'?'Light mode enabled.':'Dark mode enabled.','ok')}if(el.dataset?.act==='evdone')ACT.evdone(el);if(el.id==='imp'&&el.files[0]){const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(!o||typeof o!=='object'||!Array.isArray(o.notes))throw 0;S=deepMerge(defaults(),o);save();applyTheme();render();toast('Backup imported.','ok')}catch{toast('That file is not a valid StudySprint backup.','err')}};r.readAsText(el.files[0])}});
document.addEventListener('input',e=>{if(e.target.id==='nsearch'){const q=e.target.value.toLowerCase();$$('.note').forEach(n=>n.hidden=!n.dataset.t.includes(q))}});
document.addEventListener('submit',e=>{const f=e.target.dataset?.form;if(!f)return;e.preventDefault();FORMS[f]?.(new FormData(e.target),e.target)});
window.addEventListener('hashchange',()=>{render();$('#main').focus()});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();render()}});
window.addEventListener('storage',e=>{if(e.key===KEY){S=load();render()}});

applyTheme();rollover();render();setInterval(tick,500);
if(!S.settings.onboarded)onboarding();
