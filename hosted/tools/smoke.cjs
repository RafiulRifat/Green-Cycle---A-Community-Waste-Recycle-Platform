const db=require('../lib/db.cjs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const origin=process.argv[2];
assert.match(origin,/^https:\/\/green-cycle-bd\.vercel\.app$/);
const random=()=>crypto.randomBytes(32).toString('hex');
const accounts=[],invites=[];
async function run(){
 async function register(role){
  const Username='test_'+random().slice(0,14),Password=random(),Invite=role==='Resident'?'':random();
  if(Invite){
   const hash=crypto.createHash('sha256').update(Invite).digest('hex');
   await db.query("INSERT INTO gc_invites VALUES($1,$2,now()+interval '5 minutes')",[hash,role]);invites.push(hash);
  }
  let cookie='';
  async function request(body,status=200){
   const r=await fetch(origin+'/api/cycle',{method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json','x-green-cycle':'1'},body:JSON.stringify(body)});
   assert.equal(r.status,status,role+' '+(body?.Op||'GET')+' '+r.status);
   if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
   return r.json();
  }
  accounts.push(Username);
  const fields={Username,Password,Invite,Name:'Synthetic test',role:'Admin'};
  await request({...fields,Op:'register'});
  const me=await request();assert.equal(me.role,role);
  if(Invite)await request({...fields,Username:Username+'x',Op:'register'},400);
  return {request,me,fields};
 }
 const r=await register('Resident'),a=await register('Admin'),c=await register('Collector');
 console.log('Verified roles and single use');
 await r.request({Op:'book',Area:'Uttara',Material:'Paper',Method:'bKash',Kg:'5',Day:new Date(Date.now()+2*86400000).toISOString().slice(0,10),Slot:r.me.slots[0],Phone:'01700000000',Address:'Synthetic test'});
 const Id=(await r.request()).jobs[0].Id;
 assert(!(await c.request()).jobs.some(j=>j.Id===Id));
 const assign={Op:'assign',Id,Collector:c.me.me};
 await r.request(assign,400);await a.request(assign);
 await c.request({Op:'start',Id});await c.request({Op:'weigh',Id,Kg:'6'});
 await r.request({Op:'accept',Id});await r.request({Op:'accept',Id},400);
 await r.request({Op:'logout'});await r.request(undefined,401);
 await r.request({...r.fields,Op:'login'});
 assert.equal((await r.request()).jobs[0].Status,'Completed');
 console.log('Assignment, weighing, acceptance, replay rejection, logout and persistence passed');
}
async function cleanup(){
 const t=await db.connect();
 try{
  await t.query('BEGIN');
  const users=(await t.query('SELECT id FROM gc_accounts WHERE username=ANY($1) AND name=$2',[accounts,'Synthetic test'])).rows.map(x=>x.id);
  const d=(await t.query('SELECT records FROM gc_pilot WHERE id=1 FOR UPDATE')).rows[0].records;
  const ids=d.jobs.filter(j=>users.includes(j.Owner)).map(j=>j.Id);
  d.jobs=d.jobs.filter(j=>!ids.includes(j.Id));
  d.changes=d.changes.filter(c=>!ids.includes(c.PickupId));
  await t.query('UPDATE gc_pilot SET records=$1 WHERE id=1',[d]);
  await t.query('DELETE FROM gc_accounts WHERE id=ANY($1)',[users]);
  await t.query('DELETE FROM gc_invites WHERE digest=ANY($1)',[invites]);
  await t.query('COMMIT');console.log('Removed test fixtures',users.length);
 }finally{t.release(true)}
}
run().finally(cleanup).catch(e=>{process.exitCode=1;console.error(e.code==='ERR_ASSERTION'?e.message:e.code||e.name)}).finally(()=>db.end());
