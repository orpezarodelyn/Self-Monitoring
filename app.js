import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,addDoc,deleteDoc,query,where,serverTimestamp,writeBatch,updateDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './config.js';
const app=document.querySelector('#app'), msg=document.querySelector('#message'), cats=['Activities','Quiz','Summative Test','Exam'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const field=(name,label,type='text')=>`<label>${label}<input name="${name}" type="${type}" required></label>`;
const select=(name,label,items)=>`<label>${label}<select name="${name}" required><option value="">Choose…</option>${items.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`;
const form=(id,body,button)=>`<form id="${id}">${body}<button>${button}</button></form>`;
const bind=(id,fn)=>document.getElementById(id).onsubmit=async e=>{e.preventDefault();msg.textContent='';const b=e.target.querySelector('button');b.disabled=true;try{await fn(Object.fromEntries(new FormData(e.target)));}catch(err){msg.textContent=err.message;}finally{b.disabled=false;}};
if(!firebaseConfig.apiKey){app.innerHTML='<section><h2>Setup required</h2><p>Follow README.md to connect Firebase before signing in.</p></section>'; }else{
const fb=initializeApp(firebaseConfig),auth=getAuth(fb),db=getFirestore(fb);let user,profile;
const list=async(n,...filters)=>(await getDocs(query(collection(db,n),...filters))).docs.map(d=>({id:d.id,...d.data()}));
const put=(n,id,data)=>setDoc(doc(db,n,id),data);
const active=u=>u.active!==false;
const controls=(n,id,extra='')=>` <button data-manage="${n}" data-id="${esc(id)}" data-action="edit">Edit</button> <button data-manage="${n}" data-id="${esc(id)}" data-action="delete">Delete</button> ${extra}`;
const header=()=>`<section><strong>${esc(profile.name)}</strong> · ${esc(profile.role)} <button id="logout">Log out</button></section>`;
function logout(){document.getElementById('logout').onclick=()=>signOut(auth);}
function csv(rows){const safe=x=>'"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';const text=['Student,Subject,Category,Title,Score,Total,Date',...rows.map(r=>[r.studentName,r.subjectName,r.category,r.title,r.score,r.total,r.date].map(safe).join(','))].join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv'}));a.download='scores.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function records(rows,del=false){return `<div class="scroll"><table><thead><tr><th>Record</th><th>Score</th><th>Date</th>${del?'<th>Student / action</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.title)}</td><td>${r.score}/${r.total}</td><td>${esc(r.date)}</td>${del?`<td>${esc(r.studentName)} <button data-delete="${esc(r.id)}">Delete</button></td>`:''}</tr>`).join('')}</tbody></table></div>`;}
async function admin(){const [users,subjects,sections,assignments]=await Promise.all(['users','subjects','sections','assignments'].map(n=>list(n)));app.innerHTML=header()+`<section class="dashboard"><h1>Administrator Dashboard</h1><p>Start with subjects and sections, register teachers, then assign their classes.</p></section><details open><summary>Create teacher login</summary>${form('newTeacher',field('name','Teacher full name')+field('email','Teacher email','email')+field('password','Temporary password (12+ characters)','password'),'Create teacher account')}</details><details><summary>Register account profile</summary><small>Create the login in Firebase Authentication first, then paste its UID here.</small>${form('profile',field('uid','Authentication UID')+field('name','Full name')+select('role','Role',[{id:'teacher',name:'Teacher'},{id:'student',name:'Student'}])+`<label>Section (students only)<select name="sectionId"><option value="">None</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>`,'Register profile')}</details><details><summary>Manage subjects</summary>${form('subject',field('name','Subject name'),'Add subject')}<p>${subjects.map(s=>`<p>${esc(s.name)}${controls('subjects',s.id)}</p>`).join('')}</p></details><details><summary>Manage sections</summary>${form('section',field('name','Section name'),'Add section')}<p>${sections.map(s=>`<p>${esc(s.name)}${controls('sections',s.id)}</p>`).join('')}</p></details><details><summary>Assign class adviser</summary>${form('adviser',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('sectionId','Advisory section',sections),'Assign adviser')}${users.filter(u=>u.advisorySectionId).map(u=>`<p>${esc(u.name)} — ${esc(sections.find(s=>s.id===u.advisorySectionId)?.name)}${controls('advisers',u.id)}</p>`).join('')}</details><details open><summary>Teacher assignments</summary>${form('assignment',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('subjectId','Subject',subjects)+select('sectionId','Section',sections),'Assign class')}${assignments.map(a=>`<p>${esc(a.teacherName)} — ${esc(a.subjectName)} — ${esc(a.sectionName)}${controls('assignments',a.id)}</p>`).join('')}</details><details><summary>Registered accounts</summary>${users.map(u=>`<p>${esc(u.name)} · ${esc(u.role)} · ${active(u)?'Active':'Inactive'}${u.role!=='admin'?controls('users',u.id,`<button data-manage="users" data-id="${esc(u.id)}" data-action="toggle">${active(u)?'Deactivate':'Reactivate'}</button>`):''}</p>`).join('')}</details>`;logout();bindManagement({users,subjects,sections,assignments});bind('newTeacher',async d=>{if(d.password.length<12)throw Error('Use at least 12 characters.');const secondary=initializeApp(firebaseConfig,'teacher-'+Math.random().toString(36).slice(2));try{const secondAuth=getAuth(secondary),cred=await createUserWithEmailAndPassword(secondAuth,d.email.trim(),d.password);try{await put('users',cred.user.uid,{name:d.name.trim(),role:'teacher',sectionId:'',active:true});}catch(err){throw Error('Teacher login created but profile failed. Register this UID in Administrator: '+cred.user.uid);}await signOut(secondAuth);}finally{await deleteApp(secondary);}await admin();msg.textContent='Teacher account created. Assign a subject and section next.';});bind('profile',async d=>{if(d.role==='student'&&!d.sectionId)throw Error('Choose a section');if((await getDoc(doc(db,'users',d.uid))).exists())throw Error('Profile already exists');await put('users',d.uid,{name:d.name,role:d.role,sectionId:d.role==='student'?d.sectionId:''});await admin();});for(const n of ['subject','section'])bind(n,async d=>{await addDoc(collection(db,n+'s'),{name:d.name});await admin();});bind('adviser',async d=>{const t=users.find(u=>u.id===d.teacherId&&u.role==='teacher');if(!t)throw Error('Choose a teacher');if(users.some(u=>u.id!==t.id&&u.advisorySectionId===d.sectionId))throw Error('Section already has an adviser');const {id,...data}=t;await put('users',id,{...data,advisorySectionId:d.sectionId});await admin();msg.textContent='Adviser assigned.';});bind('assignment',async d=>{const name=(arr,id)=>arr.find(x=>x.id===id).name;await put('assignments',[d.teacherId,d.subjectId,d.sectionId].join('_'),{...d,teacherName:name(users,d.teacherId),subjectName:name(subjects,d.subjectId),sectionName:name(sections,d.sectionId)});await put('teacherSections',d.teacherId+'_'+d.sectionId,{teacherId:d.teacherId,sectionId:d.sectionId});await admin();});}

function bindManagement(data){
 const choose=(items,label)=>{const v=prompt(label+'\n'+items.map((x,i)=>(i+1)+'. '+x.name).join('\n'));if(v===null)return null;const x=items[Number(v)-1];if(!x)throw Error('Invalid selection');return x;};
 app.querySelectorAll('[data-manage]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{
 const n=b.dataset.manage,id=b.dataset.id,action=b.dataset.action;
 const item=(n==='advisers'?data.users:data[n]).find(x=>x.id===id);if(!item)throw Error('Record not found');
 const batch=writeBatch(db);let count=0;
 const update=(col,key,fields)=>{batch.update(doc(db,col,key),fields);count++;};
 const remove=(col,key)=>{batch.delete(doc(db,col,key));count++;};
 const set=(col,key,fields)=>{batch.set(doc(db,col,key),fields);count++;};
 const linked=async(col,key,value)=>list(col,where(key,'==',value));
 if(n==='advisers'){
   if(action==='delete'){if(!confirm('Remove advisory assignment?'))return;update('users',id,{advisorySectionId:''});}
   else{const section=choose(data.sections,'Choose new advisory section');if(!section)return;if(data.users.some(u=>u.id!==id&&u.advisorySectionId===section.id))throw Error('Section already has an adviser');update('users',id,{advisorySectionId:section.id});}
 }else if(action==='toggle'){
   if(!confirm(active(item)?'Deactivate this account?':'Reactivate this account?'))return;
   update('users',id,{active:!active(item)});
 }else if(n==='assignments'){
   if((await linked('scores','assignmentId',id)).length)throw Error('This assignment has score records. Keep it to preserve history.');
   let replacement=null;
   if(action==='edit'){
     const t=choose(data.users.filter(u=>u.role==='teacher'&&active(u)),'Choose teacher');if(!t)return;
     const sub=choose(data.subjects,'Choose subject');if(!sub)return;
     const sec=choose(data.sections,'Choose section');if(!sec)return;
     const key=[t.id,sub.id,sec.id].join('_');if(key===id)return;
     if(data.assignments.some(a=>a.id===key))throw Error('Assignment already exists');
     replacement={id:key,teacherId:t.id,subjectId:sub.id,sectionId:sec.id,teacherName:t.name,subjectName:sub.name,sectionName:sec.name};
   }else if(!confirm('Delete this assignment?'))return;
   remove('assignments',id);
   if(replacement){const {id:key,...fields}=replacement;set('assignments',key,fields);set('teacherSections',fields.teacherId+'_'+fields.sectionId,{teacherId:fields.teacherId,sectionId:fields.sectionId});}
   if(![...data.assignments.filter(a=>a.id!==id),...(replacement?[replacement]:[])].some(a=>a.teacherId===item.teacherId&&a.sectionId===item.sectionId))remove('teacherSections',item.teacherId+'_'+item.sectionId);
 }else if(action==='edit'){
   const name=prompt('Correct name:',item.name)?.trim();if(!name)return;
   if(name.length>200)throw Error('Name is too long');update(n,id,{name});
   const key=n==='subjects'?'subjectId':n==='sections'?'sectionId':item.role==='teacher'?'teacherId':'studentId';
   const label=n==='subjects'?'subjectName':n==='sections'?'sectionName':item.role==='teacher'?'teacherName':'studentName';
   for(const a of data.assignments.filter(a=>a[key]===id))update('assignments',a.id,{[label]:name});
   if(label==='studentName'||label==='subjectName')for(const s of await linked('scores',key,id))update('scores',s.id,{[label]:name});
 }else if(action==='delete'){
   const key=n==='subjects'?'subjectId':n==='sections'?'sectionId':item.role==='teacher'?'teacherId':'studentId';
   if(data.assignments.some(a=>a[key]===id)||(n==='sections'&&data.users.some(u=>u.sectionId===id||u.advisorySectionId===id))||(n==='users'&&item.advisorySectionId)||(await linked('scores',key,id)).length)
     throw Error('Linked records exist. Edit the name or deactivate the account instead.');
   if(!confirm('Delete this record?'+(n==='users'?' This removes the profile only; delete its login separately in Firebase Console.':'')))return;
   remove(n,id);
 }
 if(count>450)throw Error('Too many linked records for one update. No changes saved.');
 if(count)await batch.commit();await admin();msg.textContent='Changes saved.';
 }catch(e){msg.textContent=e.message;}finally{b.disabled=false;}});
}


async function teacher(){
 const classes=(await list('assignments',where('teacherId','==',user.uid))).sort((a,b)=>a.sectionName.localeCompare(b.sectionName));
 app.innerHTML=header()+'<section class="dashboard"><h1>Teacher Dashboard</h1><p>Choose your class to open its spreadsheet-like masterlist.</p><div class="class-grid">'+classes.map(a=>'<button class="class-card" data-open="'+esc(a.id)+'"><b>'+esc(a.sectionName)+'</b><small>'+esc(a.subjectName)+'</small><span>Open masterlist →</span></button>').join('')+(classes.length?'':'<p>No classes assigned. Ask your administrator to assign you a subject and section.</p>')+'</div></section><section id="classView" hidden></section>';
 logout();
 const view=document.querySelector('#classView');let current=null,students=[],records=[],draft={},cat='Activities',title='Activity 1',maximum='20',date=new Date().toLocaleDateString('en-CA');
 app.querySelectorAll('[data-open]').forEach(b=>b.onclick=async()=>{current=classes.find(x=>x.id===b.dataset.open);view.hidden=false;await load();view.scrollIntoView({behavior:'smooth',block:'start'});});
 async function load(){
  view.innerHTML='<p>Loading class...</p>';msg.textContent='';
  try{
   [students,records]=await Promise.all([list('users',where('role','==','student'),where('sectionId','==',current.sectionId)),list('scores',where('assignmentId','==',current.id),where('teacherId','==',user.uid))]);
   students=students.filter(active).sort((a,b)=>a.name.localeCompare(b.name));
   render();
  }catch(e){view.textContent=e.message;}
 }
 const previous=()=>records.filter(r=>r.category===cat&&String(r.title||'').trim().toLowerCase()===title.trim().toLowerCase());
 function render(){
  view.innerHTML='<div class="section-heading"><div><h2>'+esc(current.sectionName)+' — '+esc(current.subjectName)+'</h2><p>'+students.length+' students · Class Masterlist</p></div><button id="backClasses">Back to classes</button></div>'+
   '<div class="tabs"><button data-tab="scores">Enter Scores</button><button data-tab="history">Previous Records</button><button data-tab="register">Register Student</button></div><div id="tabContent"></div>';
  document.querySelector('#backClasses').onclick=()=>{view.hidden=true;window.scrollTo({top:0,behavior:'smooth'});};
  view.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{view.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('chosen',x===b));if(b.dataset.tab==='scores')scoreTab();else if(b.dataset.tab==='history')historyTab();else registerTab();});
  view.querySelector('[data-tab="scores"]').click();
 }
 function scoreTab(){
  const body=view.querySelector('#tabContent');body.innerHTML='<h3>Class Score Sheet</h3><div class="score-settings"><label>Category<select id="category">'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Record title<input id="recordTitle" maxlength="100"></label><label>Highest possible score<input id="total" type="number" min="1" step="any"></label><label>Date<input id="date" type="date"></label></div>'+
   '<label>Find a student<input id="findStudent" placeholder="Type student name"></label><p id="entered" class="hint"></p><div class="scroll"><table class="score-sheet"><thead><tr><th>#</th><th>Student name</th><th>Score</th></tr></thead><tbody id="scoreRows"></tbody></table></div><p class="hint">Leave scores blank if no score has been recorded. Empty scores are not zero.</p><div class="actions"><button id="saveAll" class="primary">Save Class Scores</button><button id="exportCsv">Export Excel (CSV)</button></div>';
  const get=id=>body.querySelector('#'+id);
  get('category').value=cat;get('recordTitle').value=title;get('total').value=maximum;get('date').value=date;
  function refresh(){
   const q=get('findStudent').value.toLowerCase();
   get('scoreRows').innerHTML=students.filter(s=>s.name.toLowerCase().includes(q)).map(s=>'<tr><td>'+esc(students.indexOf(s)+1)+'</td><td>'+esc(s.name)+'</td><td><input type="number" step="any" min="0" data-student="'+esc(s.id)+'" aria-label="Score for '+esc(s.name)+'" placeholder="—" value="'+esc(draft[s.id]??'')+'"></td></tr>').join('')||'<tr><td colspan="3">No students found.</td></tr>';
   body.querySelectorAll('[data-student]').forEach(x=>x.oninput=()=>{draft[x.dataset.student]=x.value;count();});count();
  }
  function count(){get('entered').textContent=students.filter(s=>draft[s.id]!==undefined&&draft[s.id]!=='').length+' / '+students.length+' scores entered';}
  function preload(){draft={};const matches=previous();if(matches.length){maximum=String(matches[0].total);date=matches[0].date||date;matches.forEach(r=>draft[r.studentId]=String(r.score));get('total').value=maximum;get('date').value=date;}refresh();}
  get('findStudent').oninput=refresh;
  get('category').onchange=e=>{cat=e.target.value;preload();};
  get('recordTitle').onchange=e=>{title=e.target.value;preload();};
  get('total').onchange=e=>maximum=e.target.value;
  get('date').onchange=e=>date=e.target.value;
  preload();
  get('exportCsv').onclick=()=>csv(records);
  get('saveAll').onclick=async()=>{
    title=get('recordTitle').value.trim();maximum=get('total').value;date=get('date').value;
    const total=Number(maximum),entered=Object.entries(draft).filter(([id,v])=>students.some(s=>s.id===id)&&v!=='');
    if(!title||!date||!Number.isFinite(total)||total<=0||!entered.length){msg.textContent='Enter a record title, date, maximum and at least one score.';return;}
    if(entered.length>400){msg.textContent='Save no more than 400 student scores at a time.';return;}
    if(entered.some(([id,v])=>!Number.isFinite(Number(v))||Number(v)<0||Number(v)>total)){msg.textContent='Every score must be between 0 and '+total+'.';return;}
    const b=get('saveAll');b.disabled=true;
    try{const old=new Map(previous().map(r=>[r.studentId,r])),batch=writeBatch(db);
      entered.forEach(([id,v])=>{const s=students.find(x=>x.id===id),r=old.get(id),payload={score:Number(v),total,date};if(r)batch.update(doc(db,'scores',r.id),payload);else batch.set(doc(collection(db,'scores')),{...payload,studentId:id,studentName:s.name,assignmentId:current.id,teacherId:user.uid,sectionId:current.sectionId,subjectId:current.subjectId,subjectName:current.subjectName,category:cat,title});});
      await batch.commit();const count=entered.length;await load();msg.textContent=count+' student score(s) saved.';
    }catch(e){msg.textContent=e.message;}finally{b.disabled=false;}
  };
 }
 function historyTab(){
  const body=view.querySelector('#tabContent');body.innerHTML='<h3>Previous Score Records</h3><p>Open each category to review, edit or delete records.</p>'+cats.map(c=>'<details class="records"><summary>'+esc(c)+' ('+records.filter(r=>r.category===c).length+')</summary>'+recordsList(records.filter(r=>r.category===c))+'</details>').join('')+'<button id="exportHistory">Export Excel (CSV)</button>';
  function recordsList(rows){return '<div class="scroll"><table><thead><tr><th>Record</th><th>Student</th><th>Score</th><th>Actions</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.score)+'/'+esc(r.total)+'</td><td><button data-edit="'+esc(r.id)+'">Edit</button><button data-delete="'+esc(r.id)+'">Delete</button></td></tr>').join('')+'</tbody></table></div>';}
  body.querySelector('#exportHistory').onclick=()=>csv(records);
  body.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.edit),v=prompt('Correct score for '+r.studentName+' (out of '+r.total+'):',String(r.score));if(v===null)return;const score=Number(v);if(!v.trim()||!Number.isFinite(score)||score<0||score>Number(r.total)){msg.textContent='Invalid score.';return;}try{await updateDoc(doc(db,'scores',r.id),{score});r.score=score;historyTab();msg.textContent='Score corrected.';}catch(e){msg.textContent=e.message;}});
  body.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.delete);if(!confirm('Delete '+r.title+' for '+r.studentName+'?'))return;try{await deleteDoc(doc(db,'scores',r.id));records=records.filter(x=>x.id!==r.id);historyTab();msg.textContent='Record deleted.';}catch(e){msg.textContent=e.message;}});
 }
 function registerTab(){
  const body=view.querySelector('#tabContent');body.innerHTML='<h3>Register a student</h3><p>Check the masterlist first. Students only need one account for all subjects.</p>'+form('newStudent',field('name','Student full name')+field('email','Email','email')+field('password','Temporary password (12+ characters)','password'),'Create Student Account')+'<h3>Current masterlist</h3>'+students.map(s=>'<p>'+esc(s.name)+'</p>').join('');
  bind('newStudent',async d=>{if(d.password.length<12)throw Error('Use a password with at least 12 characters.');if(students.some(s=>s.name.toLowerCase()===d.name.trim().toLowerCase()))throw Error('This name already appears in the class.');const secondary=initializeApp(firebaseConfig,'signup-'+Math.random().toString(36).slice(2));try{const newAuth=getAuth(secondary),cred=await createUserWithEmailAndPassword(newAuth,d.email.trim(),d.password);try{await put('users',cred.user.uid,{name:d.name.trim(),role:'student',sectionId:current.sectionId});}catch(e){throw Error('Login created, but profile failed. Ask administrator to register UID '+cred.user.uid);}await signOut(newAuth);}finally{await deleteApp(secondary);}await load();msg.textContent='Student created successfully.';});
 }
}
async function student(){
 const rows=await list('scores',where('studentId','==',user.uid));
 const ids=[...new Set(rows.map(r=>r.subjectId))];
 app.innerHTML=header()+'<section class="student-dashboard"><h1>My Score Records</h1><p>View your scores by subject. No averages or final grades are calculated.</p><div class="student-stats"><div><strong>'+ids.length+'</strong><span>Subjects</span></div><div><strong>'+rows.length+'</strong><span>Score records</span></div></div>'+
 (ids.length?ids.map(id=>{const sr=rows.filter(r=>r.subjectId===id);return '<details class="subject-card"><summary>'+esc(sr[0].subjectName)+' <span>View scores</span></summary><div>'+cats.map(c=>'<details class="records"><summary>'+esc(c)+' ('+sr.filter(r=>r.category===c).length+')</summary>'+records(sr.filter(r=>r.category===c))+'</details>').join('')+'</div></details>';}).join(''):'<p class="hint">No score records yet. Your teacher will add them.</p>')+
 '<button type="button" id="exportStudent">Export my scores to Excel (CSV)</button></section>';
 logout();document.querySelector('#exportStudent').onclick=()=>csv(rows);
}
onAuthStateChanged(auth,async u=>{msg.textContent='';user=u;if(!u){app.innerHTML='<section><h2>Sign in</h2>'+form('login',field('email','Email','email')+field('password','Password','password'),'Sign in')+'</section>';bind('login',d=>signInWithEmailAndPassword(auth,d.email,d.password));return;}try{profile=(await getDoc(doc(db,'users',u.uid))).data();if(!profile)throw Error('Ask your administrator to register your account profile.');if(profile.active===false)throw Error('Account deactivated. Contact your administrator.');await ({admin,teacher,student}[profile.role])();}catch(e){app.innerHTML='<button id="logout">Log out</button>';logout();msg.textContent=e.message;}});
}