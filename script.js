const TEAM_SESSION="sufaraaTeamSessionFirebase";
const stages=[
  {id:"intro1",title:"اجمعوا الكنوز",icon:"🥇",max:250,stage:"stage1"},
  {id:"intro2",title:"فتشوا الكتب",icon:"🥈",max:300,stage:"stage2"},
  {id:"intro3",title:"على المحك",icon:"🥉",max:380,stage:"stage3"},
  {id:"intro4",title:"اثبتوا بالحق",icon:"🏅",max:435,stage:"stage4"}
];
let session=JSON.parse(sessionStorage.getItem(TEAM_SESSION)||"{}");
let teamName=session.teamName||"", playerName=session.playerName||"", playerNumber=session.playerNumber||"";
let team=null, unsubTeam=null, unsubLocks=null, locks={};
let s1=0,timer=300,timerInt=null,s4=0,streak=0;
const $=id=>document.getElementById(id);
const teamId=n=>encodeURIComponent((n||"").trim());
const teamRef=()=>db.collection("teams").doc(teamId(teamName));
const shuffle=a=>[...a].sort(()=>Math.random()-.5);
const norm=x=>(x||"").trim().replace(/[ًٌٍَُِّْـ]/g,"").replace(/أ|إ|آ/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/\s+/g," ");
function initTeamData(t){return Object.assign({name:teamName,score:0,stageScores:{stage1:0,stage2:0,stage3:0,stage4:0},current:"intro1",done:[],finished:false,progress:{},answerLog:[],players:[],stage2Roles:{}},t||{})}
function upsertPlayer(players=[]){const n=String(playerNumber);let out=[...players];let i=out.findIndex(p=>String(p.number)===n);if(i>=0)out[i]={number:n,name:playerName};else out.push({number:n,name:playerName});return out.sort((a,b)=>Number(a.number)-Number(b.number))}
function showApp(){ $("loginScreen").classList.add("hidden"); $("appScreen").classList.remove("hidden"); }
function renderNav(){if(!$('stageNav')||!team)return;$("stageNav").innerHTML=stages.map(s=>{let cls="stage ";if((team.done||[]).includes(s.stage))cls+="done";else if(team.current===s.id||team.current===s.stage)cls+="active";else cls+="locked";return `<button class="${cls}" data-id="${s.id}">${s.icon} ${s.title}</button>`}).join("");document.querySelectorAll("#stageNav button").forEach(b=>b.onclick=()=>{if(b.classList.contains("locked")||b.classList.contains("done"))return;page(b.dataset.id,false)});$("homeCards").innerHTML=stages.map(s=>{let open=team.current===s.id||team.current===s.stage, done=(team.done||[]).includes(s.stage);return `<div class="mini-card"><h3>${s.icon} ${s.title}</h3><p>الحد الأقصى: ${s.max} نقطة</p><span class="badge ${done?'green':''}">${done?'منتهية':open?'مفتوحة':'مقفلة'}</span></div>`}).join("")}
function renderFinal(){if($("finalText")&&team)$("finalText").innerText=`مبارك لفريق ${team.name}! لقد أنهيتم المسابقة وجمعتم ${team.score||0} نقطة. شكرًا لمشاركتكم الرائعة.`}
function updateUI(){if(!team)return;$("teamTitle").innerText=`فريق: ${team.name} | اللاعب ${playerNumber}: ${playerName}`;$("score").innerText=team.score||0;if(team.current==="final")renderFinal();renderNav();const cur=team.current||"intro1";if(cur&&$(cur)){document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));$(cur).classList.add("active");if(cur==="stage2")render2();if(cur==="stage3")render3();if(cur==="stage4")render4(false)}}
function listenTeam(){
  if(unsubTeam)unsubTeam();
  unsubTeam=teamRef().onSnapshot(doc=>{
    if(!doc.exists){sessionStorage.removeItem(TEAM_SESSION);location.reload();return}
    team=initTeamData(doc.data());showApp();updateUI();
  },err=>{
    alert("تعذر الاتصال بقاعدة البيانات. تأكد أن Firestore مفعل وأن القواعد في وضع الاختبار.");
    console.error(err);
  });
  db.collection("meta").doc("control").onSnapshot(doc=>{
    const r=doc.data()?.resetAt;
    if(r && (!session.resetAt || Number(r)>Number(session.resetAt))){
      sessionStorage.removeItem(TEAM_SESSION);clearInterval(timerInt);location.reload();
    }
  },err=>console.error(err));
}
async function patchTeam(data){await teamRef().set(data,{merge:true})}
async function changeScore(delta,stage,log,extra={}){await db.runTransaction(async tx=>{const ref=teamRef(), snap=await tx.get(ref);let t=initTeamData(snap.data());t.score=Math.max(0,(t.score||0)+delta);t.stageScores=t.stageScores||{};t.stageScores[stage]=Math.max(0,(t.stageScores[stage]||0)+delta);t.answerLog=t.answerLog||[];if(log)t.answerLog.push(log);Object.assign(t,extra);tx.set(ref,t,{merge:true});});}
function page(id,setCurrent=true){document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));if($(id))$(id).classList.add("active");if(setCurrent)patchTeam({current:id});}
async function finishStage(done,next){let doneArr=Array.from(new Set([...(team.done||[]),done]));await patchTeam({done:doneArr,current:next});page(next,false)}
async function finishAll(){let doneArr=Array.from(new Set([...(team.done||[]),"stage4"]));await patchTeam({done:doneArr,finished:true,current:"final"});page("final",false)}
function markAnswer(btn,ok,correct,scope){btn.classList.add(ok?"correct":"wrong");document.querySelectorAll(scope+" .answer").forEach(x=>x.disabled=true);if(!ok){const c=[...document.querySelectorAll(scope+" .answer")].find(x=>x.dataset.a===correct);if(c)c.classList.add("reveal")}}
function makeLog(stage,question,selected,correct,ok,points,meta=""){return {time:new Date().toLocaleString('ar'),stage,question,selected:selected||"",correct:correct||"",ok:!!ok,points:points||0,meta,playerName,playerNumber}}
$("loginBtn").onclick=async()=>{
  const n=$("teamNameInput").value.trim(), pn=$("playerNameInput").value.trim(), num=$("playerNumberInput").value;
  if(!n)return alert("اكتب اسم الفريق");
  if(!pn)return alert("اكتب اسم اللاعب");
  if(!num)return alert("اختر رقم اللاعب");
  const btn=$("loginBtn"); btn.disabled=true; btn.innerText="جاري الدخول...";
  try{
    teamName=n;playerName=pn;playerNumber=num;const ref=teamRef();
    await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      let t=initTeamData(snap.exists?snap.data():{name:n});
      t.name=n;t.players=upsertPlayer(t.players);
      tx.set(ref,t,{merge:true});
    });
    session={teamName,playerName,playerNumber,resetAt:Date.now()};
    sessionStorage.setItem(TEAM_SESSION,JSON.stringify(session));
    listenTeam();
  }catch(e){
    console.error(e);
    alert("لم يتم الدخول. تأكد من تفعيل Firestore Database واختيار Start in test mode ثم جرّب مرة ثانية.");
    btn.disabled=false; btn.innerText="ابدأ";
  }
};
async function startStage(id){const intro={stage1:"intro1",stage2:"intro2",stage3:"intro3",stage4:"intro4"}[id];if((team.done||[]).includes(id))return alert("هذه المرحلة منتهية ولا يمكن إعادتها");if(team.current!==intro&&team.current!==id)return alert("هذه المرحلة غير مفتوحة بعد");await patchTeam({current:id});page(id,false);if(id==="stage1")start1();if(id==="stage2")render2();if(id==="stage3")render3();if(id==="stage4")render4(true)}
function start1(){s1=team.progress?.s1||0;timer=team.progress?.timer??300;clearInterval(timerInt);render1();timerInt=setInterval(async()=>{timer--;await patchTeam({progress:Object.assign({},team.progress,{timer})});$("timer1").innerText=String(Math.floor(timer/60)).padStart(2,"0")+":"+String(timer%60).padStart(2,"0");if(timer<=0)end1()},1000)}
function render1(){if(s1>=Math.min(50,DATA.stage1.length))return end1();const q=DATA.stage1[s1];$("count1").innerText=`سؤال ${s1+1} من 50`;$("timer1").innerText=String(Math.floor(timer/60)).padStart(2,"0")+":"+String(timer%60).padStart(2,"0");$("q1").innerText=q.q;$("progress1").style.width=(s1/50*100)+"%";$("a1").innerHTML=shuffle(q.options).map(o=>`<button class="answer" data-a="${o}">${o}</button>`).join("");document.querySelectorAll("#a1 .answer").forEach(b=>b.onclick=async()=>{const ok=b.dataset.a===q.answer;markAnswer(b,ok,q.answer,"#a1");const pts=ok?5:0;await changeScore(pts,"stage1",makeLog("اجمعوا الكنوز",q.q,b.dataset.a,q.answer,ok,pts,`سؤال ${s1+1}`),{progress:Object.assign({},team.progress,{s1:s1+1,timer})});setTimeout(()=>{s1++;render1()},550)})}
async function end1(){clearInterval(timerInt);if($("progress1"))$("progress1").style.width="100%";await patchTeam({progress:Object.assign({},team.progress,{s1:50})});finishStage("stage1","intro2")}
function flatten2(){return DATA.stage2.groups.flatMap(g=>g.questions.map(q=>({...q,group:g.title,points:g.points,type:q.type||"choice"})))}
function render2(){if(!team)return;const groups=DATA.stage2.groups,s2Done=team.progress?.s2Done||{};team.stage2Roles=team.stage2Roles||{};$("passage").innerText=DATA.stage2.passage;$("playerInfo").innerHTML=`أنت الآن: <b>${playerName}</b> — اللاعب رقم <b>${playerNumber}</b>`;const assigned=team.stage2Roles[playerNumber];const taken=Object.entries(team.stage2Roles).filter(([num])=>num!==String(playerNumber)).map(([num,role])=>role);if(!assigned){$("stage2RoleBox").innerHTML=`<h3>اختر صنف أسئلة المرحلة الثانية</h3><p>كل لاعب داخل الفريق يختار صنفًا واحدًا. الفريق الآخر يستطيع اختيار نفس الصنف لفريقه.</p><div class="answers">${groups.map(g=>`<button class="answer" data-role="${g.title}" ${taken.includes(g.title)?'disabled':''}>${g.title}${taken.includes(g.title)?' - محجوز داخل فريقك':''}</button>`).join('')}</div>`;$("stage2List").innerHTML="";$("stage2Count").innerText="اختر الصنف";document.querySelectorAll('#stage2RoleBox .answer').forEach(b=>b.onclick=async()=>{const role=b.dataset.role;await db.runTransaction(async tx=>{const ref=teamRef(),snap=await tx.get(ref);let t=initTeamData(snap.data());t.stage2Roles=t.stage2Roles||{};if(Object.entries(t.stage2Roles).some(([num,r])=>num!==String(playerNumber)&&r===role))throw new Error('محجوز');t.stage2Roles[playerNumber]=role;tx.set(ref,{stage2Roles:t.stage2Roles},{merge:true});}).catch(()=>alert('هذا الصنف محجوز داخل فريقك'));});return}
$("stage2RoleBox").innerHTML=`<h3>صنفك: ${assigned}</h3><p>اللاعبون داخل الفريق: ${Object.entries(team.stage2Roles).map(([n,r])=>`لاعب ${n}: ${r}`).join(' | ')}</p>`;const group=groups.find(g=>g.title===assigned),base=groups.slice(0,groups.indexOf(group)).reduce((a,x)=>a+x.questions.length,0);const doneCount=group.questions.filter((_,qi)=>s2Done[base+qi]).length;$("stage2Count").innerText=`${doneCount} / ${group.questions.length}`;$("stage2List").innerHTML=`<div class="mini-card"><h3>${group.title}</h3>${group.questions.map((q,qi)=>{let i=base+qi, options=shuffle(q.options||[]);return `<div class="stage2-item"><b>${qi+1}. ${q.q}</b>${q.type==="input"?`<input data-i="${i}" placeholder="اكتب الإجابة"><button class="btn check2" data-i="${i}" ${s2Done[i]?'disabled':''}>تصحيح</button>`:`<div class="answers">${options.map(o=>`<button class="answer" data-i="${i}" data-a="${o}" ${s2Done[i]?'disabled':''}>${o}</button>`).join("")}</div>`}</div>`}).join("")}</div>`;document.querySelectorAll("#stage2List .answer").forEach(b=>b.onclick=()=>check2(+b.dataset.i,b.dataset.a,b));document.querySelectorAll(".check2").forEach(b=>b.onclick=()=>{const inp=document.querySelector(`input[data-i="${b.dataset.i}"]`);check2(+b.dataset.i,inp.value,b)})}
async function check2(i,a,el){const qs=flatten2(), item=el.closest('.stage2-item'), s2Done=team.progress?.s2Done||{};if(s2Done[i])return;const ok=norm(a).includes(norm(qs[i].answer))||norm(qs[i].answer).includes(norm(a));el.classList.add(ok?"correct":"wrong");if(item){item.querySelectorAll('button,input').forEach(x=>x.disabled=true);if(!ok){const correctBtn=[...item.querySelectorAll('.answer')].find(x=>x.dataset.a===qs[i].answer);if(correctBtn)correctBtn.classList.add('reveal')}}const pts=ok?15:0;const prog=Object.assign({},team.progress);prog.s2Done=Object.assign({},prog.s2Done,{[i]:true});await changeScore(pts,"stage2",makeLog("فتشوا الكتب",qs[i].q,a,qs[i].answer,ok,pts,`${qs[i].group} - اللاعب ${playerNumber}`),{progress:prog});}
function listenLocks(){if(unsubLocks)return;unsubLocks=db.collection('stage3Locks').onSnapshot(s=>{locks={};s.forEach(d=>locks[d.id]=d.data());if(team?.current==='stage3')render3();});}
function render3(){listenLocks();if(!team)return;$("board").innerHTML=DATA.stage3.map((cat,ci)=>`<div class="board-card"><h3>${cat.cat}</h3>${cat.qs.map((q,i)=>{const key=ci+"_"+i, lock=locks[key], mine=lock?.team===teamName, disabled=lock&&(lock.answered||!mine), label=lock?(mine?(lock.answered?'مجاب':'سؤالك'):'محجوز'):`${i+1} - ${q[0]}`;return `<button class="btn" data-ci="${ci}" data-i="${i}" ${disabled?'disabled':''}>${label}</button>`}).join("")}</div>`).join("");document.querySelectorAll("#board button").forEach(b=>b.onclick=()=>open3(+b.dataset.ci,+b.dataset.i));}
async function open3(ci,i){const key=ci+"_"+i, ref=db.collection('stage3Locks').doc(key);try{await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(snap.exists&&snap.data().team!==teamName)throw new Error('محجوز');if(!snap.exists)tx.set(ref,{team:teamName,answered:false,createdAt:FieldValue.serverTimestamp()});});}catch(e){return alert('هذا السؤال محجوز لفريق آخر')}const q=DATA.stage3[ci].qs[i];$("stage3Box").classList.remove("hidden");$("stage3Meta").innerText=DATA.stage3[ci].cat+" - "+q[0];$("q3").innerText=q[1];let opts=shuffle([q[2],"يسوع","موسى","داود","بطرس","بولس"].filter((v,i,a)=>a.indexOf(v)===i)).slice(0,4);if(!opts.includes(q[2]))opts[0]=q[2];$("a3").innerHTML=shuffle(opts).map(o=>`<button class="answer" data-a="${o}">${o}</button>`).join("");document.querySelectorAll("#a3 .answer").forEach(b=>b.onclick=()=>answer3(ci,i,b))}
async function answer3(ci,i,b){const q=DATA.stage3[ci].qs[i], key=ci+"_"+i;const ok=b.dataset.a===q[2];markAnswer(b,ok,q[2],"#a3");const pts= ok?({سهل:15,متوسط:30,صعب:45}[q[0]]):({سهل:-5,متوسط:-10,صعب:-15}[q[0]]);await db.runTransaction(async tx=>{const lockRef=db.collection('stage3Locks').doc(key), ref=teamRef();const lock=await tx.get(lockRef);if(!lock.exists||lock.data().team!==teamName||lock.data().answered)throw new Error('غير متاح');let t=initTeamData((await tx.get(ref)).data());t.score=Math.max(0,(t.score||0)+pts);t.stageScores.stage3=Math.max(0,(t.stageScores.stage3||0)+pts);t.answerLog.push(makeLog("على المحك",q[1],b.dataset.a,q[2],ok,pts,`${DATA.stage3[ci].cat} - ${q[0]}`));tx.set(ref,t,{merge:true});tx.set(lockRef,{answered:true,answeredAt:FieldValue.serverTimestamp()},{merge:true});});setTimeout(()=>{$("stage3Box").classList.add("hidden");render3()},700)}
function render4(reset=false){if(reset&&team.progress?.s4==null){s4=0;streak=0}else{s4=team.progress?.s4||s4||0;streak=team.progress?.streak||streak||0}if(s4>=DATA.stage4.length)return finishAll();const q=DATA.stage4[s4];$("count4").innerText=`سؤال ${s4+1} من ${DATA.stage4.length}`;$("q4").innerText=q.q;$("streak").innerText="متتالية: "+streak;$("progress4").style.width=(s4/DATA.stage4.length*100)+"%";$("a4").innerHTML=shuffle(q.options).map(o=>`<button class="answer" data-a="${o}">${o}</button>`).join("");document.querySelectorAll("#a4 .answer").forEach(b=>b.onclick=async()=>{const ok=b.dataset.a===q.answer;markAnswer(b,ok,q.answer,"#a4");let newStreak=ok?streak+1:0, pts=ok?15+((newStreak-1)*2):0;await changeScore(pts,"stage4",makeLog("اثبتوا بالحق",q.q,b.dataset.a,q.answer,ok,pts,`متتالية ${newStreak}`),{progress:Object.assign({},team.progress,{s4:s4+1,streak:newStreak})});setTimeout(()=>{s4++;streak=newStreak;render4(false)},700)})}
document.addEventListener("DOMContentLoaded",()=>{if(teamName){listenTeam();}else{$("loginScreen").classList.remove("hidden");}});
