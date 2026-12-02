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
async function admin(){const [users,subjects,sections,assignments]=await Promise.all(['users','subjects','sections','assignments'].map(n=>list(n)));app.innerHTML=header()+`<section class="dashboard"><h1>Administrator Dashboard</h1><p>Start with subjects and sections, register teachers, then assign their classes.</p></section><details open><summary>Create teacher login</summary>${form('newTeacher',field('name','Teacher full name')+field('email','Teacher email','email')+field('password','Temporary password (12+ characters)','password'),'Create teacher account')}</details><details><summary>Register account profile</summary><small>Create the login in Firebase Authentication first, then paste its UID here.</small>${form('profile',field('uid','Authentication UID')+field('name','Full name')+select('role','Role',[{id:'teacher',name:'Teacher'},{id:'student',name:'Student'}])+`<label>Section (students only)<select name="sectionId"><option value="">None</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>`,'Register profile')}</details><details><summary>Manage subjects</summary>${form('subject',field('name','Subject name'),'Add subject')}<p>${subjects.map(s=>`<p>${esc(s.name)}${controls('subjects',s.id)}</p>`).join('')}</p></details><details open><summary>Section Masterlists (Administrator)</summary><p>Choose a section, then enter student names. Teachers will see the names automatically.</p><label>Section<select id="masterSection"><option value="">Choose section</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label><label>Student ID, Full Name — one per line<textarea id="masterNames" rows="6" placeholder="20260001, Juan Dela Cruz&#10;20260002, Ana Reyes"></textarea></label><button id="addMaster">Add to Masterlist</button><div id="masterRows"></div></details><details><summary>Manage sections</summary>${form('section',field('name','Section name'),'Add section')}<p>${sections.map(s=>`<p>${esc(s.name)}${controls('sections',s.id)}</p>`).join('')}</p></details><details><summary>Assign class adviser</summary>${form('adviser',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('sectionId','Advisory section',sections),'Assign adviser')}${users.filter(u=>u.advisorySectionId).map(u=>`<p>${esc(u.name)} — ${esc(sections.find(s=>s.id===u.advisorySectionId)?.name)}${controls('advisers',u.id)}</p>`).join('')}</details><details open><summary>Teacher assignments</summary>${form('assignment',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('subjectId','Subject',subjects)+select('sectionId','Section',sections),'Assign class')}${assignments.map(a=>`<p>${esc(a.teacherName)} — ${esc(a.subjectName)} — ${esc(a.sectionName)}${controls('assignments',a.id)}</p>`).join('')}</details><details><summary>Registered accounts</summary>${users.map(u=>`<p>${esc(u.name)} · ${esc(u.role)} · ${active(u)?'Active':'Inactive'}${u.role!=='admin'?controls('users',u.id,`<button data-manage="users" data-id="${esc(u.id)}" data-action="toggle">${active(u)?'Deactivate':'Reactivate'}</button>`):''}</p>`).join('')}</details>`;logout();bindManagement({users,subjects,sections,assignments});bindMasterlist(users,sections);bind('newTeacher',async d=>{if(d.password.length<12)throw Error('Use at least 12 characters.');const secondary=initializeApp(firebaseConfig,'teacher-'+Math.random().toString(36).slice(2));try{const secondAuth=getAuth(secondary),cred=await createUserWithEmailAndPassword(secondAuth,d.email.trim(),d.password);try{await put('users',cred.user.uid,{name:d.name.trim(),role:'teacher',sectionId:'',active:true});}catch(err){throw Error('Teacher login created but profile failed. Register this UID in Administrator: '+cred.user.uid);}await signOut(secondAuth);}finally{await deleteApp(secondary);}await admin();msg.textContent='Teacher account created. Assign a subject and section next.';});bind('profile',async d=>{if(d.role==='student'&&!d.sectionId)throw Error('Choose a section');if((await getDoc(doc(db,'users',d.uid))).exists())throw Error('Profile already exists');await put('users',d.uid,{name:d.name,role:d.role,sectionId:d.role==='student'?d.sectionId:''});await admin();});for(const n of ['subject','section'])bind(n,async d=>{await addDoc(collection(db,n+'s'),{name:d.name});await admin();});bind('adviser',async d=>{const t=users.find(u=>u.id===d.teacherId&&u.role==='teacher');if(!t)throw Error('Choose a teacher');if(users.some(u=>u.id!==t.id&&u.advisorySectionId===d.sectionId))throw Error('Section already has an adviser');const {id,...data}=t;await put('users',id,{...data,advisorySectionId:d.sectionId});await admin();msg.textContent='Adviser assigned.';});bind('assignment',async d=>{const name=(arr,id)=>arr.find(x=>x.id===id).name;await put('assignments',[d.teacherId,d.subjectId,d.sectionId].join('_'),{...d,teacherName:name(users,d.teacherId),subjectName:name(subjects,d.subjectId),sectionName:name(sections,d.sectionId)});await put('teacherSections',d.teacherId+'_'+d.sectionId,{teacherId:d.teacherId,sectionId:d.sectionId});await admin();});}


function bindMasterlist(users,sections){
 const picker=document.getElementById('masterSection'),out=document.getElementById('masterRows');
 if(!sections.length){out.textContent='Create a section first.';return;}
 picker.value=sections[0].id;picker.onchange=render;
 function members(){return users.filter(x=>x.role==='student'&&x.sectionId===picker.value&&!x.rosterId).sort((a,b)=>a.name.localeCompare(b.name));}
 function render(){out.innerHTML='<h3>Masterlist ('+members().length+')</h3><div class="scroll"><table><thead><tr><th>No.</th><th>Student ID</th><th>Name</th><th>Account</th><th>Action</th></tr></thead><tbody>'+members().map((s,n)=>'<tr><td>'+(n+1)+'</td><td>'+esc(s.studentId||'—')+'</td><td>'+esc(s.name)+'</td><td>'+(s.rosterOnly?'Not linked':'Registered')+'</td><td><button data-rename="'+esc(s.id)+'">Edit</button> '+(s.rosterOnly?'<button data-remove="'+esc(s.id)+'">Remove</button> <button data-connect="'+esc(s.id)+'">Create login</button>':'')+'</td></tr>').join('')+'</tbody></table></div>';
 out.querySelectorAll('[data-rename]').forEach(b=>b.onclick=async()=>{const s=members().find(x=>x.id===b.dataset.rename),name=prompt('Correct student name:',s.name)?.trim();if(!name)return;try{const scores=await list('scores',where('studentId','==',s.id));if(scores.length>400)throw Error('Too many scores for one change');const batch=writeBatch(db);batch.update(doc(db,'users',s.id),{name});scores.forEach(r=>batch.update(doc(db,'scores',r.id),{studentName:name}));await batch.commit();await admin();msg.textContent='Name corrected.';}catch(e){msg.textContent=e.message;}});
 out.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{const s=members().find(x=>x.id===b.dataset.remove);try{if((await list('scores',where('studentId','==',s.id))).length)throw Error('This student has scores and cannot be removed.');if(!confirm('Remove this name from the masterlist?'))return;await deleteDoc(doc(db,'users',s.id));await admin();msg.textContent='Student removed.';}catch(e){msg.textContent=e.message;}});
 out.querySelectorAll('[data-connect]').forEach(b=>b.onclick=async()=>{const s=members().find(x=>x.id===b.dataset.connect),email=prompt('Student email:');if(!email)return;const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';const bytes=new Uint32Array(18);crypto.getRandomValues(bytes);const password=Array.from(bytes,x=>chars[x%chars.length]).join('');if(!confirm('Create login for '+s.name+'? A secure temporary password will be shown once.'))return;const secondary=initializeApp(firebaseConfig,'student-link-'+Math.random().toString(36).slice(2));try{const reg=getAuth(secondary),result=await createUserWithEmailAndPassword(reg,email.trim(),password);try{await put('users',result.user.uid,{name:s.name,role:'student',sectionId:s.sectionId,rosterId:s.id,studentId:s.studentId||'',active:true});}catch(e){throw Error('Login created, but student profile failed. UID: '+result.user.uid);}await signOut(reg);await updateDoc(doc(db,'users',s.id),{linkedUid:result.user.uid});await admin();msg.textContent='Student login linked. Give this temporary password privately to the student: '+password;}catch(e){msg.textContent=e.message;}finally{await deleteApp(secondary);}});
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
 const classes=(await list('assignments',where('teacherId','==',user.uid))).sort((a,b)=>a.sectionName.localeCompare(b.sectionName));
 const labels={'Activities':'Activity 1','Quiz':'Quiz 1','Summative Test':'Summative Test 1','Exam':'Exam 1'};
 const settings=Object.fromEntries(cats.map(c=>[c,{title:labels[c],total:'20'}]));
 let chosen=null,students=[],records=[],draft={};
 app.innerHTML=header()+'<section class="dashboard"><h1>Teacher Spreadsheet</h1><p>Search your assigned section. The administrator masterlist will appear with scores beside names.</p><label>Search section<input id="findSection" placeholder="Example: ICT-A"></label><label>Assigned section &amp; subject<select id="selectClass"></select></label><p id="classCount" class="hint"></p></section><section id="scorebook" hidden></section>';
 logout();const find=document.getElementById('findSection'),sel=document.getElementById('selectClass'),book=document.getElementById('scorebook');
 function choose(){const q=find.value.toLowerCase(),items=classes.filter(x=>(x.sectionName+' '+x.subjectName).toLowerCase().includes(q));sel.innerHTML='<option value="">Choose a class</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.sectionName+' — '+x.subjectName)+'</option>').join('');document.getElementById('classCount').textContent=items.length+' assigned classes found';book.hidden=true;if(items.length===1){sel.value=items[0].id;sel.onchange();}}
 find.oninput=choose;sel.onchange=async()=>{chosen=classes.find(x=>x.id===sel.value);if(!chosen){book.hidden=true;return;}book.hidden=false;book.innerHTML='Loading students...';try{[students,records]=await Promise.all([list('users',where('role','==','student'),where('sectionId','==',chosen.sectionId)),list('scores',where('teacherId','==',user.uid),where('assignmentId','==',chosen.id))]);students=students.filter(s=>active(s)&&!s.rosterId).sort((a,b)=>a.name.localeCompare(b.name));draft={};cats.forEach(c=>fill(c));render();}catch(e){book.textContent=e.message;}};
 function fill(c){const related=records.filter(r=>r.category===c&&r.title===settings[c].title);if(related.length)settings[c].total=String(related[0].total);related.forEach(r=>draft[c+'|'+r.studentId]=String(r.score));}
 choose();
 function render(){
 book.innerHTML='<div class="section-heading"><div><h2>'+esc(chosen.sectionName)+' — '+esc(chosen.subjectName)+'</h2><p>'+students.length+' students in masterlist</p></div><button id="exportBook">Export CSV</button></div><div class="score-settings">'+cats.map((c,i)=>'<fieldset class="col-settings"><legend>'+esc(c)+'</legend><label>Record title<input data-title="'+i+'" value="'+esc(settings[c].title)+'"></label><label>Highest score<input type="number" min="1" data-max="'+i+'" value="'+esc(settings[c].total)+'"></label></fieldset>').join('')+'</div><label>Search student<input id="findStudent" placeholder="Type a student name"></label><p id="filled" class="hint"></p><div class="scroll sheet-scroll"><table class="master-sheet"><thead><tr><th>No.</th><th>Student name</th>'+cats.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody id="sheetRows"></tbody></table></div><p class="hint">Blank cell means no recorded score, not zero.</p><button class="primary" id="saveBook">Save Class Records</button><details><summary>Previous records (edit / delete)</summary><div id="history"></div></details>';
 book.querySelector('#findStudent').oninput=rows;book.querySelector('#exportBook').onclick=()=>csv(records);book.querySelector('#saveBook').onclick=save;
 book.querySelectorAll('[data-max]').forEach(el=>el.onchange=()=>settings[cats[Number(el.dataset.max)]].total=el.value);
 book.querySelectorAll('[data-title]').forEach(el=>el.onchange=()=>{const c=cats[Number(el.dataset.title)];settings[c].title=el.value.trim();students.forEach(s=>delete draft[c+'|'+s.id]);fill(c);book.querySelector('[data-max="'+cats.indexOf(c)+'"]').value=settings[c].total;rows();});
 rows();history();
 }
 function rows(){const q=book.querySelector('#findStudent').value.toLowerCase();book.querySelector('#sheetRows').innerHTML=students.filter(s=>s.name.toLowerCase().includes(q)).map(s=>'<tr><td>'+esc(students.indexOf(s)+1)+'</td><td>'+esc(s.name)+'</td>'+cats.map(c=>'<td><input type="number" min="0" step="any" class="score-cell" data-cell="'+esc(c+'|'+s.id)+'" placeholder="—" value="'+esc(draft[c+'|'+s.id]??'')+'"></td>').join('')+'</tr>').join('')||'<tr><td colspan="6">No students found. Ask administrator to add names.</td></tr>';book.querySelectorAll('[data-cell]').forEach(el=>el.oninput=()=>{draft[el.dataset.cell]=el.value;count();});count();}
 function count(){book.querySelector('#filled').textContent=Object.values(draft).filter(v=>v!=='').length+' score cells filled.';}
 async function save(){const changes=[];for(const c of cats){const o=settings[c],total=Number(o.total);if(!o.title||!Number.isFinite(total)||total<=0){msg.textContent='Enter valid record names and highest scores.';return;}for(const s of students){const value=draft[c+'|'+s.id];if(value===undefined||value==='')continue;const score=Number(value);if(!Number.isFinite(score)||score<0||score>total){msg.textContent='Invalid '+c+' score for '+s.name;return;}const old=records.find(r=>r.category===c&&r.title===o.title&&r.studentId===s.id);if(old&&old.score===score&&old.total===total)continue;changes.push({c,s,score,total,title:o.title,old});}}
 if(!changes.length){msg.textContent='No changed scores to save.';return;}if(changes.length>400){msg.textContent='Save at most 400 score changes at once.';return;}const button=book.querySelector('#saveBook');button.disabled=true;try{const batch=writeBatch(db),date=new Date().toLocaleDateString('en-CA');for(const x of changes){const payload={score:x.score,total:x.total,date};if(x.old)batch.update(doc(db,'scores',x.old.id),payload);else batch.set(doc(collection(db,'scores')),{...payload,studentId:x.s.id,studentName:x.s.name,assignmentId:chosen.id,teacherId:user.uid,subjectId:chosen.subjectId,sectionId:chosen.sectionId,subjectName:chosen.subjectName,category:x.c,title:x.title});}await batch.commit();await sel.onchange();msg.textContent=changes.length+' scores saved.';}catch(e){msg.textContent=e.message;}finally{button.disabled=false;}}
 function history(){const el=book.querySelector('#history');el.innerHTML=cats.map(c=>'<details><summary>'+esc(c)+' ('+records.filter(r=>r.category===c).length+')</summary>'+recordsTable(records.filter(r=>r.category===c))+'</details>').join('');
 function recordsTable(rs){return '<div class="scroll"><table><tr><th>Record</th><th>Student</th><th>Score</th><th>Actions</th></tr>'+rs.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.score)+'/'+esc(r.total)+'</td><td><button data-edit="'+esc(r.id)+'">Edit</button> <button data-delete="'+esc(r.id)+'">Delete</button></td></tr>').join('')+'</table></div>';}
 el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.edit),value=prompt('Correct score for '+r.studentName,r.score);if(value===null)return;const number=Number(value);if(value.trim()===''||!Number.isFinite(number)||number<0||number>r.total){msg.textContent='Invalid score.';return;}try{await updateDoc(doc(db,'scores',r.id),{score:number});await sel.onchange();msg.textContent='Score corrected.';}catch(e){msg.textContent=e.message;}});
 el.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.delete);if(!confirm('Delete this score?'))return;try{await deleteDoc(doc(db,'scores',r.id));await sel.onchange();msg.textContent='Score deleted.';}catch(e){msg.textContent=e.message;}});
 }
}
async function student(){
 const rows=await list('scores',where('studentId','==',profile.rosterId||user.uid));
 const ids=[...new Set(rows.map(r=>r.subjectId))];
 app.innerHTML=header()+'<section class="student-dashboard"><h1>My Score Records</h1><p>View your scores by subject. No averages or final grades are calculated.</p><div class="student-stats"><div><strong>'+ids.length+'</strong><span>Subjects</span></div><div><strong>'+rows.length+'</strong><span>Score records</span></div></div>'+
 (ids.length?ids.map(id=>{const sr=rows.filter(r=>r.subjectId===id);return '<details class="subject-card"><summary>'+esc(sr[0].subjectName)+' <span>View scores</span></summary><div>'+cats.map(c=>'<details class="records"><summary>'+esc(c)+' ('+sr.filter(r=>r.category===c).length+')</summary>'+records(sr.filter(r=>r.category===c))+'</details>').join('')+'</div></details>';}).join(''):'<p class="hint">No score records yet. Your teacher will add them.</p>')+
 '<button type="button" id="exportStudent">Export my scores to Excel (CSV)</button></section>';
 logout();document.querySelector('#exportStudent').onclick=()=>csv(rows);
}
onAuthStateChanged(auth,async u=>{msg.textContent='';user=u;if(!u){app.innerHTML='<section><h2>Sign in</h2>'+form('login',field('email','Email','email')+field('password','Password','password'),'Sign in')+'</section>';bind('login',d=>signInWithEmailAndPassword(auth,d.email,d.password));return;}try{profile=(await getDoc(doc(db,'users',u.uid))).data();if(!profile)throw Error('Ask your administrator to register your account profile.');if(profile.active===false)throw Error('Account deactivated. Contact your administrator.');await ({admin,teacher,student}[profile.role])();}catch(e){app.innerHTML='<button id="logout">Log out</button>';logout();msg.textContent=e.message;}});
}