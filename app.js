import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,onAuthStateChanged,updatePassword} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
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
async function admin(){const [users,subjects,sections,assignments]=await Promise.all(['users','subjects','sections','assignments'].map(n=>list(n)));app.innerHTML=header()+`<section class="dashboard"><h1>Administrator Dashboard</h1><p>Start with subjects and sections, register teachers, then assign their classes.</p></section><details open><summary>Create teacher login</summary>${form('newTeacher',field('name','Teacher full name')+field('email','Teacher email','email')+field('password','Temporary password (12+ characters)','password'),'Create teacher account')}</details><details><summary>Register account profile</summary><small>Create the login in Firebase Authentication first, then paste its UID here.</small>${form('profile',field('uid','Authentication UID')+field('name','Full name')+select('role','Role',[{id:'teacher',name:'Teacher'},{id:'student',name:'Student'}])+`<label>Section (students only)<select name="sectionId"><option value="">None</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>`,'Register profile')}</details><details><summary>Manage subjects</summary>${form('subject',field('name','Subject name'),'Add subject')}<p>${subjects.map(s=>`<p>${esc(s.name)}${controls('subjects',s.id)}</p>`).join('')}</p></details><details open><summary>Section Masterlists (Administrator)</summary><p>Choose a section, then enter student names. Teachers will see the names automatically.</p><label>Section<select id="masterSection"><option value="">Choose section</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label><label>Student ID, Full Name — one per line<textarea id="masterNames" rows="6" placeholder="20260001, Juan Dela Cruz&#10;20260002, Ana Reyes"></textarea></label><button id="addMaster">Add to Masterlist</button><div id="masterRows"></div></details><details><summary>Manage sections</summary>${form('section',field('name','Section name'),'Add section')}<p>${sections.map(s=>`<p>${esc(s.name)}${controls('sections',s.id)}</p>`).join('')}</p></details><details><summary>Assign class adviser</summary>${form('adviser',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('sectionId','Advisory section',sections),'Assign adviser')}${users.filter(u=>u.advisorySectionId).map(u=>`<p>${esc(u.name)} — ${esc(sections.find(s=>s.id===u.advisorySectionId)?.name)}${controls('advisers',u.id)}</p>`).join('')}</details><details open><summary>Teacher assignments</summary>${form('assignment',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('subjectId','Subject',subjects)+select('sectionId','Section',sections),'Assign class')}${assignments.map(a=>`<p>${esc(a.teacherName)} — ${esc(a.subjectName)} — ${esc(a.sectionName)}${controls('assignments',a.id)}</p>`).join('')}</details><details><summary>Registered accounts</summary>${users.map(u=>`<p>${esc(u.name)} · ${esc(u.role)} · ${active(u)?'Active':'Inactive'}${u.role!=='admin'?controls('users',u.id,`<button data-manage="users" data-id="${esc(u.id)}" data-action="toggle">${active(u)?'Deactivate':'Reactivate'}</button>`):''}</p>`).join('')}</details>`;logout();bindManagement({users,subjects,sections,assignments});bindMasterlist(users,sections);bind('newTeacher',async d=>{if(d.password.length<12)throw Error('Use at least 12 characters.');const secondary=initializeApp(firebaseConfig,'teacher-'+Math.random().toString(36).slice(2));try{const secondAuth=getAuth(secondary),cred=await createUserWithEmailAndPassword(secondAuth,d.email.trim(),d.password);try{await put('users',cred.user.uid,{name:d.name.trim(),role:'teacher',sectionId:'',active:true});}catch(err){throw Error('Teacher login created but profile failed. Register this UID in Administrator: '+cred.user.uid);}await signOut(secondAuth);}finally{await deleteApp(secondary);}await admin();msg.textContent='Teacher account created. Assign a subject and section next.';});bind('profile',async d=>{if(d.role==='student'&&!d.sectionId)throw Error('Choose a section');if((await getDoc(doc(db,'users',d.uid))).exists())throw Error('Profile already exists');await put('users',d.uid,{name:d.name,role:d.role,sectionId:d.role==='student'?d.sectionId:''});await admin();});for(const n of ['subject','section'])bind(n,async d=>{await addDoc(collection(db,n+'s'),{name:d.name});await admin();});bind('adviser',async d=>{const t=users.find(u=>u.id===d.teacherId&&u.role==='teacher');if(!t)throw Error('Choose a teacher');if(users.some(u=>u.id!==t.id&&u.advisorySectionId===d.sectionId))throw Error('Section already has an adviser');const {id,...data}=t;await put('users',id,{...data,advisorySectionId:d.sectionId});await admin();msg.textContent='Adviser assigned.';});bind('assignment',async d=>{const name=(arr,id)=>arr.find(x=>x.id===id).name;await put('assignments',[d.teacherId,d.subjectId,d.sectionId].join('_'),{...d,teacherName:name(users,d.teacherId),subjectName:name(subjects,d.subjectId),sectionName:name(sections,d.sectionId)});await put('teacherSections',d.teacherId+'_'+d.sectionId,{teacherId:d.teacherId,sectionId:d.sectionId});await admin();});}


function bindMasterlist(users,sections){
 const picker=document.getElementById('masterSection'),out=document.getElementById('masterRows');
 if(!sections.length){out.textContent='Create a section first.';return;}
 picker.value=sections[0].id;picker.onchange=render;
 function members(){return users.filter(x=>x.role==='student'&&x.sectionId===picker.value&&!x.rosterId).sort((a,b)=>a.name.localeCompare(b.name));}
 function render(){out.innerHTML='<h3>Masterlist ('+members().length+')</h3><div class="scroll"><table><thead><tr><th>No.</th><th>Student ID</th><th>Name</th><th>Account</th><th>Action</th></tr></thead><tbody>'+members().map((s,n)=>'<tr><td>'+(n+1)+'</td><td>'+esc(s.studentId||'—')+'</td><td>'+esc(s.name)+'</td><td>'+(s.rosterOnly?'Not linked':'Registered')+'</td><td><button data-rename="'+esc(s.id)+'">Edit</button> '+(s.rosterOnly?'<button data-remove="'+esc(s.id)+'">Remove</button> <button data-connect="'+esc(s.id)+'">Create login</button>':'')+'</td></tr>').join('')+'</tbody></table></div>';
 out.querySelectorAll('[data-rename]').forEach(b=>b.onclick=async()=>{const s=members().find(x=>x.id===b.dataset.rename),name=prompt('Correct student name:',s.name)?.trim();if(!name)return;try{const scores=await list('scores',where('studentId','==',s.id));if(scores.length>400)throw Error('Too many scores for one change');const batch=writeBatch(db);batch.update(doc(db,'users',s.id),{name});scores.forEach(r=>batch.update(doc(db,'scores',r.id),{studentName:name}));await batch.commit();await admin();msg.textContent='Name corrected.';}catch(e){msg.textContent=e.message;}});
 out.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{const s=members().find(x=>x.id===b.dataset.remove);try{if((await list('scores',where('studentId','==',s.id))).length)throw Error('This student has scores and cannot be removed.');if(!confirm('Remove this name from the masterlist?'))return;await deleteDoc(doc(db,'users',s.id));await admin();msg.textContent='Student removed.';}catch(e){msg.textContent=e.message;}});
 out.querySelectorAll('[data-connect]').forEach(b=>b.onclick=()=>{
 const student=members().find(x=>x.id===b.dataset.connect);
 if(!student.studentId){msg.textContent='Add a student ID before creating a login.';return;}
 const row=b.closest('td');
 if(row.querySelector('.accountSetup')){row.querySelector('.accountSetup').remove();return;}
 const formEl=document.createElement('form');formEl.className='accountSetup';
 formEl.innerHTML='<label>Temporary password (12 or more characters)<input type="password" minlength="12" autocomplete="new-password" required placeholder="Use a memorable phrase"></label><button type="submit">Create student login</button> <button type="button" data-cancel>Cancel</button>';
 row.append(formEl);formEl.querySelector('[data-cancel]').onclick=()=>formEl.remove();
 formEl.onsubmit=async e=>{
 e.preventDefault();const password=formEl.querySelector('input').value;
 if(password.length<12){msg.textContent='Use at least 12 characters.';return;}
 const email='student-'+student.studentId.toLowerCase()+'@self-monitoring-a46d1.firebaseapp.com';
 const submit=formEl.querySelector('[type="submit"]');submit.disabled=true;
 const secondary=initializeApp(firebaseConfig,'student-link-'+crypto.randomUUID());
 try{
  const reg=getAuth(secondary),result=await createUserWithEmailAndPassword(reg,email,password);
  try{const batch=writeBatch(db);batch.set(doc(db,'users',result.user.uid),{name:student.name,role:'student',sectionId:student.sectionId,rosterId:student.id,studentId:student.studentId,active:true});batch.update(doc(db,'users',student.id),{linkedUid:result.user.uid});await batch.commit();}
  catch(err){throw Error('Login created but profile linking failed. Give administrator UID '+result.user.uid+'. '+err.message);}
  await signOut(reg);await admin();msg.textContent='Account created. Student ID: '+student.studentId+'. Give the password privately to the student.';
 }catch(err){msg.textContent=err.message;submit.disabled=false;}
 finally{formEl.querySelector('input').value='';await deleteApp(secondary);}
 };
});
 }
 render();
 document.getElementById('addMaster').onclick=async()=>{
const sectionId=picker.value;
const entries=document.getElementById('masterNames').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{const p=line.indexOf(',');return {studentId:line.slice(0,p).trim(),name:line.slice(p+1).trim(),valid:p>=0};});
if(!sectionId||!entries.length){msg.textContent='Choose a section and enter student IDs and names.';return;}
if(entries.length>200){msg.textContent='Add at most 200 students per import.';return;}
if(entries.some(e=>!e.valid||!/^[A-Za-z0-9_-]{4,32}$/.test(e.studentId)||!e.name||e.name.length>150)){msg.textContent='Use Student ID, Full Name on each line. IDs require 4–32 letters or digits.';return;}
if(new Set(entries.map(e=>e.studentId)).size!==entries.length){msg.textContent='Duplicate student ID in pasted list.';return;}
const existingIds=new Set(users.filter(x=>x.role==='student').map(x=>x.studentId).filter(Boolean));
if(entries.some(e=>existingIds.has(e.studentId))){msg.textContent='Student ID already exists.';return;}
const b=document.getElementById('addMaster');b.disabled=true;try{const batch=writeBatch(db);entries.forEach(e=>batch.set(doc(collection(db,'users')),{name:e.name,studentId:e.studentId,role:'student',sectionId,rosterOnly:true,active:true}));await batch.commit();await admin();msg.textContent=entries.length+' student(s) added to masterlist.';}catch(e){msg.textContent=e.message;}finally{b.disabled=false;}
};
}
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
 const assignments=(await list('assignments',where('teacherId','==',user.uid))).sort((a,b)=>a.sectionName.localeCompare(b.sectionName));
 const sections=[...new Map(assignments.map(a=>[a.sectionId,{id:a.sectionId,name:a.sectionName}])).values()];
 app.innerHTML=header()+'<section class="dashboard"><h1>Teacher Scorebook</h1><p>Search a section. Its administrator masterlist appears automatically.</p><label>Search Section<input id="findSection" placeholder="Type the section name"></label><label>Section<select id="pickSection"></select></label><div id="subjectChoice"></div></section><section id="sheetArea" hidden></section>';
 logout();
 const find=document.getElementById('findSection'),pick=document.getElementById('pickSection'),subjectChoice=document.getElementById('subjectChoice'),area=document.getElementById('sheetArea');
 let current=null,students=[],scores=[],category='Activities',activity='Activity 1',total='20',date=new Date().toLocaleDateString('en-CA'),draft={};
 function findSections(){const q=find.value.trim().toLowerCase(),match=sections.filter(s=>s.name.toLowerCase().includes(q));pick.innerHTML='<option value="">Choose a section</option>'+match.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('');area.hidden=true;if(match.length===1){pick.value=match[0].id;pick.onchange();}}
 find.oninput=findSections;
 pick.onchange=()=>{const items=assignments.filter(a=>a.sectionId===pick.value);subjectChoice.innerHTML='<label>Subject<select id="pickSubject"><option value="">Choose subject</option>'+items.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.subjectName)+'</option>').join('')+'</select></label>';area.hidden=true;const selector=document.getElementById('pickSubject');selector.onchange=openClass;if(items.length===1){selector.value=items[0].id;openClass();}};
 findSections();
 async function openClass(){
  current=assignments.find(a=>a.id===document.getElementById('pickSubject')?.value);
  if(!current){area.hidden=true;return;}area.hidden=false;area.innerHTML='<p>Opening masterlist...</p>';msg.textContent='';
  try{[students,scores]=await Promise.all([list('users',where('role','==','student'),where('sectionId','==',current.sectionId)),list('scores',where('assignmentId','==',current.id),where('teacherId','==',user.uid))]);students=students.filter(s=>active(s)&&!s.rosterId).sort((a,b)=>a.name.localeCompare(b.name));loadExisting();render();}
  catch(err){area.innerHTML='<p>'+esc(err.message)+'</p>';}
 }
 const matching=()=>scores.filter(r=>r.category===category&&String(r.title||'').trim().toLowerCase()===activity.trim().toLowerCase());
 function loadExisting(){draft={};const old=matching();if(old[0]){total=String(old[0].total);date=old[0].date||date;}old.forEach(r=>draft[r.studentId]=String(r.score));}
 function render(){
  area.classList.toggle('touch-score-mode', window.matchMedia('(pointer: coarse)').matches || window.innerWidth<=1000);
  area.innerHTML='<div class="section-heading"><div><h2>'+esc(current.sectionName)+' — '+esc(current.subjectName)+'</h2><p>'+students.length+' students in the masterlist</p></div><button id="exportScores">Export Excel (CSV)</button></div>'+
  '<div class="entry-fields"><label>Category<select id="category">'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Activity / Record Name<input id="activity" maxlength="100"></label><label>Highest Possible Score<input id="highest" type="number" min="1" step="any"></label><label>Date<input id="date" type="date"></label></div>'+
  '<label>Search Student<input id="findStudent" placeholder="Student name or ID"></label><p class="hint" id="entryStatus"></p><p class="sheet-help">Tap the score box beside a student to enter their score.</p><div id="mobileScoreCards" class="mobile-score-cards" aria-label="Student score entry"></div><div class="scroll spreadsheet"><table class="master-sheet"><thead><tr><th class="row-number">No.</th><th class="student-name">Student Name</th><th>Student ID</th><th>Score</th></tr></thead><tbody id="scoreRows"></tbody></table></div>'+
  '<p class="hint">Leave a score blank if it has not been recorded. Blank is not zero.</p><div class="actions"><button id="saveAll" class="primary">Save Class Scores</button><button id="showHistory">Previous Records</button></div><div id="history"></div>';
  document.getElementById('category').value=category;document.getElementById('activity').value=activity;document.getElementById('highest').value=total;document.getElementById('date').value=date;
  document.getElementById('category').onchange=e=>{category=e.target.value;activity={Activities:'Activity 1',Quiz:'Quiz 1','Summative Test':'Summative Test 1',Exam:'Exam 1'}[category];loadExisting();document.getElementById('activity').value=activity;document.getElementById('highest').value=total;document.getElementById('date').value=date;rows();};
  document.getElementById('activity').onchange=e=>{activity=e.target.value.trim();loadExisting();document.getElementById('highest').value=total;document.getElementById('date').value=date;rows();};
  document.getElementById('highest').onchange=e=>total=e.target.value;
  document.getElementById('date').onchange=e=>date=e.target.value;
  document.getElementById('findStudent').oninput=rows;
  document.getElementById('exportScores').onclick=()=>csv(scores);
  document.getElementById('saveAll').onclick=save;
  document.getElementById('showHistory').onclick=()=>{const block=document.getElementById('history');if(block.innerHTML)block.innerHTML='';else showHistory(block);};
  rows();
 }
 function rows(){
 const q=document.getElementById('findStudent').value.toLowerCase();
 const filtered=students.filter(s=>(s.name+' '+(s.studentId||'')).toLowerCase().includes(q));
 document.getElementById('scoreRows').innerHTML=filtered.map(s=>'<tr><td class="row-number">'+(students.indexOf(s)+1)+'</td><td class="student-name">'+esc(s.name)+'</td><td>'+esc(s.studentId||'—')+'</td><td><input class="score-cell" type="number" inputmode="decimal" min="0" step="any" placeholder="—" aria-label="Score for '+esc(s.name)+'" data-uid="'+esc(s.id)+'" value="'+esc(draft[s.id]??'')+'"></td></tr>').join('')||'<tr><td colspan="4">No students yet. Ask the administrator to add the section masterlist.</td></tr>';
 document.getElementById('mobileScoreCards').innerHTML=filtered.map(s=>'<div class="mobile-score-row"><div class="mobile-student"><strong>'+esc(s.name)+'</strong><small>Student ID: '+esc(s.studentId||'—')+'</small></div><label class="mobile-score-label">Score<input type="number" inputmode="decimal" step="any" min="0" class="mobile-score-input" data-uid="'+esc(s.id)+'" aria-label="Score for '+esc(s.name)+'" placeholder="—" value="'+esc(draft[s.id]??'')+'"></label></div>').join('')||'<p class="hint">No matching students.</p>';
 area.querySelectorAll('[data-uid]').forEach(el=>el.oninput=()=>{
   draft[el.dataset.uid]=el.value;
   area.querySelectorAll('[data-uid]').forEach(peer=>{if(peer!==el&&peer.dataset.uid===el.dataset.uid)peer.value=el.value;});
   count();
 });
 count();
}
 function count(){document.getElementById('entryStatus').textContent=students.filter(s=>draft[s.id]!==undefined&&draft[s.id]!=='').length+' of '+students.length+' scores entered.';}
 async function save(){
  activity=document.getElementById('activity').value.trim();total=document.getElementById('highest').value;date=document.getElementById('date').value;
  const max=Number(total),values=Object.entries(draft).filter(([id,v])=>v!==''&&students.some(s=>s.id===id));
  if(!activity||!date||!Number.isFinite(max)||max<=0||!values.length){msg.textContent='Enter the record name, highest score, date and at least one student score.';return;}
  if(values.length>400){msg.textContent='Save a maximum of 400 scores at once.';return;}
  if(values.some(([id,v])=>!Number.isFinite(Number(v))||Number(v)<0||Number(v)>max)){msg.textContent='Scores must be between 0 and '+max+'.';return;}
  const batch=writeBatch(db),old=new Map(matching().map(r=>[r.studentId,r]));let changed=0;
  for(const [id,value] of values){const s=students.find(x=>x.id===id),previous=old.get(id),score=Number(value);if(previous&&Number(previous.score)===score&&Number(previous.total)===max)continue;changed++;if(previous)batch.update(doc(db,'scores',previous.id),{score,total:max,date});else batch.set(doc(collection(db,'scores')),{studentId:id,studentNumber:s.studentId||'',studentName:s.name,teacherId:user.uid,assignmentId:current.id,sectionId:current.sectionId,subjectId:current.subjectId,subjectName:current.subjectName,category,title:activity,score,total:max,date});}
  if(!changed){msg.textContent='There are no new changes to save.';return;}
  const b=document.getElementById('saveAll');b.disabled=true;try{await batch.commit();await openClass();msg.textContent=changed+' score record(s) saved.';}catch(e){msg.textContent=e.message;}finally{b.disabled=false;}
 }
 function showHistory(block){
  block.innerHTML='<h3>Previous score records</h3>'+cats.map(c=>'<details class="records"><summary>'+esc(c)+' ('+scores.filter(s=>s.category===c).length+')</summary><div class="scroll"><table><tr><th>Record</th><th>Student</th><th>Score</th><th>Action</th></tr>'+scores.filter(s=>s.category===c).map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.score)+' / '+esc(r.total)+'</td><td><button data-edit="'+esc(r.id)+'">Edit</button> <button data-del="'+esc(r.id)+'">Delete</button></td></tr>').join('')+'</table></div></details>').join('');
  block.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{const r=scores.find(x=>x.id===b.dataset.edit),v=prompt('Correct '+r.studentName+' score (max '+r.total+')',String(r.score));if(v===null)return;const score=Number(v);if(!v.trim()||!Number.isFinite(score)||score<0||score>Number(r.total)){msg.textContent='Invalid score.';return;}try{await updateDoc(doc(db,'scores',r.id),{score});await openClass();msg.textContent='Score corrected.';}catch(e){msg.textContent=e.message;}});
  block.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const r=scores.find(x=>x.id===b.dataset.del);if(!confirm('Delete this score for '+r.studentName+'?'))return;try{await deleteDoc(doc(db,'scores',r.id));await openClass();msg.textContent='Score deleted.';}catch(e){msg.textContent=e.message;}});
 }
}
async function student(){
 const rows=await list('scores',where('studentId','==',profile.rosterId||user.uid));
 const ids=[...new Set(rows.map(r=>r.subjectId))];
 app.innerHTML=header()+'<section class="student-dashboard"><h1>My Score Records</h1><p>View your scores by subject. No averages or final grades are calculated.</p><div class="student-stats"><div><strong>'+ids.length+'</strong><span>Subjects</span></div><div><strong>'+rows.length+'</strong><span>Score records</span></div></div>'+
 (ids.length?ids.map(id=>{const sr=rows.filter(r=>r.subjectId===id);return '<details class="subject-card"><summary>'+esc(sr[0].subjectName)+' <span>View scores</span></summary><div>'+cats.map(c=>'<details class="records"><summary>'+esc(c)+' ('+sr.filter(r=>r.category===c).length+')</summary>'+records(sr.filter(r=>r.category===c))+'</details>').join('')+'</div></details>';}).join(''):'<p class="hint">No score records yet. Your teacher will add them.</p>')+
 '<button type="button" id="exportStudent">Export my scores to Excel (CSV)</button></section>';
 logout();document.querySelector('#exportStudent').onclick=()=>csv(rows);
const changeBox=document.createElement('details');changeBox.className='passwordSettings';
changeBox.innerHTML='<summary>Change my password</summary><form id="studentPasswordForm"><label>New password (12+ characters)<input type="password" name="newPassword" minlength="12" autocomplete="new-password" required></label><button>Save new password</button></form><small>For security, you may need to sign in again if your session is no longer recent.</small>';
app.querySelector('.student-dashboard').append(changeBox);
bind('studentPasswordForm',async d=>{if(d.newPassword.length<12)throw Error('Use 12 or more characters.');await updatePassword(user,d.newPassword);msg.textContent='Your password has been changed.';});
}
onAuthStateChanged(auth,async u=>{msg.textContent='';user=u;if(!u){
app.innerHTML='<section class="loginPanel"><h2>Welcome to ScoreTrack</h2><p>Students: use Student ID. Teachers and administrators: use email.</p>'+form('login',field('identifier','Student ID or Email','text')+field('password','Password','password'),'Sign in')+'<p><small>No Gmail is needed for student logins. If you forget your password, contact the administrator.</small></p></section>';
bind('login',d=>{const id=d.identifier.trim();if(!id)throw Error('Enter Student ID or email.');const email=id.includes('@')?id:('student-'+id.toLowerCase()+'@self-monitoring-a46d1.firebaseapp.com');return signInWithEmailAndPassword(auth,email,d.password);});
return;}try{profile=(await getDoc(doc(db,'users',u.uid))).data();if(!profile)throw Error('Ask your administrator to register your account profile.');if(profile.active===false)throw Error('Account deactivated. Contact your administrator.');await ({admin,teacher,student}[profile.role])();}catch(e){app.innerHTML='<button id="logout">Log out</button>';logout();msg.textContent=e.message;}});
}