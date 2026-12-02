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
async function admin(){const [users,subjects,sections,assignments]=await Promise.all(['users','subjects','sections','assignments'].map(n=>list(n)));app.innerHTML=header()+`<details><summary>Register account profile</summary><small>Create the login in Firebase Authentication first, then paste its UID here.</small>${form('profile',field('uid','Authentication UID')+field('name','Full name')+select('role','Role',[{id:'teacher',name:'Teacher'},{id:'student',name:'Student'}])+`<label>Section (students only)<select name="sectionId"><option value="">None</option>${sections.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>`,'Register profile')}</details><details><summary>Manage subjects</summary>${form('subject',field('name','Subject name'),'Add subject')}<p>${subjects.map(s=>`<p>${esc(s.name)}${controls('subjects',s.id)}</p>`).join('')}</p></details><details><summary>Manage sections</summary>${form('section',field('name','Section name'),'Add section')}<p>${sections.map(s=>`<p>${esc(s.name)}${controls('sections',s.id)}</p>`).join('')}</p></details><details><summary>Assign class adviser</summary>${form('adviser',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('sectionId','Advisory section',sections),'Assign adviser')}${users.filter(u=>u.advisorySectionId).map(u=>`<p>${esc(u.name)} — ${esc(sections.find(s=>s.id===u.advisorySectionId)?.name)}${controls('advisers',u.id)}</p>`).join('')}</details><details open><summary>Teacher assignments</summary>${form('assignment',select('teacherId','Teacher',users.filter(u=>u.role==='teacher'&&active(u)))+select('subjectId','Subject',subjects)+select('sectionId','Section',sections),'Assign class')}${assignments.map(a=>`<p>${esc(a.teacherName)} — ${esc(a.subjectName)} — ${esc(a.sectionName)}${controls('assignments',a.id)}</p>`).join('')}</details><details><summary>Registered accounts</summary>${users.map(u=>`<p>${esc(u.name)} · ${esc(u.role)} · ${active(u)?'Active':'Inactive'}${u.role!=='admin'?controls('users',u.id,`<button data-manage="users" data-id="${esc(u.id)}" data-action="toggle">${active(u)?'Deactivate':'Reactivate'}</button>`):''}</p>`).join('')}</details>`;logout();bindManagement({users,subjects,sections,assignments});bind('profile',async d=>{if(d.role==='student'&&!d.sectionId)throw Error('Choose a section');if((await getDoc(doc(db,'users',d.uid))).exists())throw Error('Profile already exists');await put('users',d.uid,{name:d.name,role:d.role,sectionId:d.role==='student'?d.sectionId:''});await admin();});for(const n of ['subject','section'])bind(n,async d=>{await addDoc(collection(db,n+'s'),{name:d.name});await admin();});bind('adviser',async d=>{const t=users.find(u=>u.id===d.teacherId&&u.role==='teacher');if(!t)throw Error('Choose a teacher');if(users.some(u=>u.id!==t.id&&u.advisorySectionId===d.sectionId))throw Error('Section already has an adviser');const {id,...data}=t;await put('users',id,{...data,advisorySectionId:d.sectionId});await admin();msg.textContent='Adviser assigned.';});bind('assignment',async d=>{const name=(arr,id)=>arr.find(x=>x.id===id).name;await put('assignments',[d.teacherId,d.subjectId,d.sectionId].join('_'),{...d,teacherName:name(users,d.teacherId),subjectName:name(subjects,d.subjectId),sectionName:name(sections,d.sectionId)});await put('teacherSections',d.teacherId+'_'+d.sectionId,{teacherId:d.teacherId,sectionId:d.sectionId});await admin();});}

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
  app.innerHTML=header()+'<section><h2>My Class Masterlist</h2><p>Find a section, select the subject and enter scores beside each student.</p><label>Search section or subject <input id="findSection" placeholder="Example: ICT-A"></label><label>Assigned section and subject <select id="pickClass"></select></label></section><div id="classView"></div>';
  logout();
  const picker=document.querySelector('#pickClass'),search=document.querySelector('#findSection'),view=document.querySelector('#classView');
  function options(){const q=search.value.toLowerCase();picker.innerHTML='<option value="">Choose a class</option>'+classes.filter(a=>(a.sectionName+' '+a.subjectName).toLowerCase().includes(q)).map(a=>'<option value="'+esc(a.id)+'">'+esc(a.sectionName+' — '+a.subjectName)+'</option>').join('');view.innerHTML='';}
  search.oninput=options;options();
  picker.onchange=async()=>{const a=classes.find(x=>x.id===picker.value);if(!a){view.innerHTML='';return;}await load(a);};
  async function load(a){
    view.innerHTML='<section>Loading masterlist...</section>';msg.textContent='';
    try{
      const [ss,rr]=await Promise.all([list('users',where('role','==','student'),where('sectionId','==',a.sectionId)),list('scores',where('assignmentId','==',a.id),where('teacherId','==',user.uid))]);
      if(picker.value!==a.id)return;
      const students=ss.filter(active).sort((x,y)=>x.name.localeCompare(y.name));
      let records=rr.slice(),draft=new Map(),activeCategory='Activities';
      view.innerHTML='<section><h2>'+esc(a.sectionName)+' — Masterlist</h2><p>'+esc(a.subjectName)+' · '+students.length+' students</p>'+
      '<details><summary>Register a new student</summary><p>Check the class list first. Students only need one account for all subjects.</p>'+form('newClassStudent',field('name','Full name')+field('email','Email','email')+field('password','Temporary password (12+ characters)','password'),'Register student')+'</details>'+
      '<h3>Enter class scores</h3><div class="form-grid"><label>Category<select id="category">'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Record title<input id="recordTitle" value="Activity 1" maxlength="100"></label><label>Highest possible score<input id="maxScore" type="number" min="1" step="any" value="20"></label><label>Date<input id="recordDate" type="date"></label></div>'+
      '<p class="hint">Leave an empty score blank. Blank does not mean zero.</p><label>Search students<input id="findStudent" placeholder="Student name"></label><div class="scroll"><table><thead><tr><th>No.</th><th>Student name</th><th>Score</th></tr></thead><tbody id="scoreEntries"></tbody></table></div><p id="count"></p><button type="button" id="saveClass">Save class scores</button> <button type="button" id="exportClass">Export CSV</button>'+
      '<h3>Previous records</h3><div id="history"></div></section>';
      const get=id=>view.querySelector('#'+id);
      get('recordDate').value=new Date().toISOString().slice(0,10);
      function previous(){return records.filter(r=>r.category===get('category').value&&String(r.title||'').trim().toLowerCase()===get('recordTitle').value.trim().toLowerCase());}
      function count(){get('count').textContent=[...draft.values()].filter(v=>v!=='').length+' / '+students.length+' scores entered';}
      function renderRows(){const q=get('findStudent').value.toLowerCase();get('scoreEntries').innerHTML=students.filter(s=>s.name.toLowerCase().includes(q)).map(s=>'<tr><td>'+(students.indexOf(s)+1)+'</td><td>'+esc(s.name)+'</td><td><input class="scoreInput" type="number" step="any" min="0" data-id="'+esc(s.id)+'" aria-label="Score for '+esc(s.name)+'" placeholder="—" value="'+esc(draft.get(s.id)??'')+'"></td></tr>').join('')||'<tr><td colspan="3">No matching students</td></tr>';view.querySelectorAll('.scoreInput').forEach(el=>el.oninput=()=>{draft.set(el.dataset.id,el.value);count();});count();}
      function fill(){draft=new Map(previous().map(r=>[r.studentId,String(r.score)]));let old=previous()[0];if(old){get('maxScore').value=old.total;get('recordDate').value=old.date||get('recordDate').value;}renderRows();}
      function renderHistory(){get('history').innerHTML=cats.map(c=>{const x=records.filter(r=>r.category===c);return '<details '+(activeCategory===c?'open':'')+'><summary>'+esc(c)+' ('+x.length+')</summary>'+ (x.length?'<div class="scroll"><table><thead><tr><th>Record</th><th>Student</th><th>Score</th><th>Actions</th></tr></thead><tbody>'+x.map(r=>'<tr><td>'+esc(r.title)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.score)+'/'+esc(r.total)+'</td><td><button type="button" class="editScore" data-id="'+esc(r.id)+'">Edit</button> <button type="button" class="deleteScore" data-id="'+esc(r.id)+'">Delete</button></td></tr>').join('')+'</tbody></table></div>':'<p>No scores yet</p>')+'</details>';}).join('');
        view.querySelectorAll('#history details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)activeCategory=d.querySelector('summary').textContent.split(' (')[0];}));
        view.querySelectorAll('.editScore').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.id),input=prompt('New score for '+r.studentName+' out of '+r.total,String(r.score));if(input===null)return;const n=Number(input);if(input.trim()===''||!Number.isFinite(n)||n<0||n>Number(r.total)){msg.textContent='Enter a valid score.';return;}try{await updateDoc(doc(db,'scores',r.id),{score:n});r.score=n;fill();renderHistory();msg.textContent='Score corrected.';}catch(e){msg.textContent=e.message;}});
        view.querySelectorAll('.deleteScore').forEach(b=>b.onclick=async()=>{const r=records.find(x=>x.id===b.dataset.id);if(!confirm('Delete '+r.studentName+' — '+r.title+'?'))return;try{await deleteDoc(doc(db,'scores',r.id));records=records.filter(x=>x.id!==r.id);fill();renderHistory();msg.textContent='Score deleted.';}catch(e){msg.textContent=e.message;}});
      }
      get('category').onchange=fill;get('recordTitle').onchange=fill;get('findStudent').oninput=renderRows;
      get('exportClass').onclick=()=>csv(records);
      get('saveClass').onclick=async()=>{const title=get('recordTitle').value.trim(),total=Number(get('maxScore').value),date=get('recordDate').value;const entries=[...draft].filter(([,v])=>v.trim()!=='');if(!title||!(total>0)||!date||!entries.length){msg.textContent='Enter the record name, highest score, date and at least one student score.';return;}if(entries.length>400){msg.textContent='Please save no more than 400 scores at once.';return;}if(entries.some(([,v])=>!Number.isFinite(Number(v))||Number(v)<0||Number(v)>total)){msg.textContent='Scores must be between 0 and '+total+'.';return;}const old=new Map(previous().map(r=>[r.studentId,r])),batch=writeBatch(db);for(const [uid,value] of entries){const s=students.find(x=>x.id===uid);if(!s)continue;const existing=old.get(uid);if(existing)batch.update(doc(db,'scores',existing.id),{score:Number(value),total,date});else batch.set(doc(collection(db,'scores')),{studentId:uid,studentName:s.name,teacherId:user.uid,assignmentId:a.id,subjectId:a.subjectId,subjectName:a.subjectName,sectionId:a.sectionId,title,category:get('category').value,score:Number(value),total,date});}const button=get('saveClass');button.disabled=true;try{await batch.commit();msg.textContent=entries.length+' student score(s) saved.';await load(a);}catch(e){msg.textContent=e.message;}finally{button.disabled=false;}};
      bind('newClassStudent',async d=>{if(d.password.length<12)throw Error('Use at least 12 characters for the temporary password.');if(students.some(s=>s.name.toLowerCase()===d.name.trim().toLowerCase()))throw Error('A student with this name is already registered.');const secondary=initializeApp(firebaseConfig,'signup-'+Math.random().toString(36).slice(2));try{const tmp=getAuth(secondary);const account=await createUserWithEmailAndPassword(tmp,d.email.trim(),d.password);try{await put('users',account.user.uid,{name:d.name.trim(),role:'student',sectionId:a.sectionId});}catch(e){throw Error('Login created, but profile failed. Give the administrator this UID: '+account.user.uid);}await signOut(tmp);}finally{await deleteApp(secondary);}msg.textContent='Student created.';await load(a);});
      fill();renderHistory();
    }catch(e){view.innerHTML='<section>Could not load class: '+esc(e.message)+'</section>';}
  }
}
async function student(){const rows=await list('scores',where('studentId','==',user.uid));app.innerHTML=header()+'<h2>My subjects</h2>'+([...new Set(rows.map(r=>r.subjectId))].map(id=>{const rs=rows.filter(r=>r.subjectId===id);return `<details><summary>${esc(rs[0].subjectName)}</summary>${cats.map(c=>`<details><summary>${c} (${rs.filter(r=>r.category===c).length})</summary>${records(rs.filter(r=>r.category===c))}</details>`).join('')}</details>`;}).join('')||'<p>No score records yet.</p>')+'<button id="export">Export my scores (CSV)</button>';logout();document.querySelector('#export').onclick=()=>csv(rows);}
onAuthStateChanged(auth,async u=>{msg.textContent='';user=u;if(!u){app.innerHTML='<section><h2>Sign in</h2>'+form('login',field('email','Email','email')+field('password','Password','password'),'Sign in')+'</section>';bind('login',d=>signInWithEmailAndPassword(auth,d.email,d.password));return;}try{profile=(await getDoc(doc(db,'users',u.uid))).data();if(!profile)throw Error('Ask your administrator to register your account profile.');if(profile.active===false)throw Error('Account deactivated. Contact your administrator.');await ({admin,teacher,student}[profile.role])();}catch(e){app.innerHTML='<button id="logout">Log out</button>';logout();msg.textContent=e.message;}});
}