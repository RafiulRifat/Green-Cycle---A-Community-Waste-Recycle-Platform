'use strict';
const crypto=require('node:crypto');
const scrypt=require('node:util').promisify(crypto.scrypt);
const db=require('../lib/db.cjs');
const {createCycle}=require('../lib/engine.cjs');
const random=()=>crypto.randomBytes(32).toString('hex');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const derive=(password,salt)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
const cookie='__Host-gc';
function reject(status,message){throw Object.assign(new Error(message),{publicStatus:status})}
function session(res,key){
 res.setHeader('Set-Cookie',cookie+'='+key+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(key?43200:0));
}
async function limit(key,max){
 const {rows}=await db.query(`INSERT INTO gc_limits(bucket,hits,expires) VALUES($1,1,now()+interval '10 minutes')
 ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN gc_limits.expires<=now() THEN 1 ELSE gc_limits.hits+1 END,
 expires=CASE WHEN gc_limits.expires<=now() THEN excluded.expires ELSE gc_limits.expires END RETURNING hits`,[hash(key)]);
 if(rows[0].hits>max)reject(429,'Please wait ten minutes before trying again.');
}
async function transaction(action){
 const client=await db.connect();
 try{await client.query('BEGIN');const value=await action(client);await client.query('COMMIT');return value}
 catch(e){await client.query('ROLLBACK');throw e}
 finally{client.release()}
}
async function authenticate(input,ip,res){
 const registering=input.Op==='register',user=(input.Username||'').trim().toLowerCase(),password=input.Password||'';
 if(!/^[a-z0-9_]{4,32}$/.test(user)||password.length<12||password.length>128)
   reject(400,'Use a 4–32 character username and 12–128 character password.');
 await limit('access:'+ip,20);
 await limit('name:'+user,10);
 const key=random();
 let id;
 if(registering){
   const name=(input.Name||'').trim();
   if(!name||name.length>50||/[<>]/.test(name))reject(400,'Use a display name of up to 50 characters.');
   const salt=random();
   const digest=salt+':'+(await derive(password,salt)).toString('hex');
   id=crypto.randomUUID();
   await transaction(async t=>{
     let role='Resident';
     if(input.Invite){
       const invites=await t.query('DELETE FROM gc_invites WHERE digest=$1 AND expires>now() RETURNING role',[hash(input.Invite)]);
       if(!invites.rowCount)reject(400,'Setup link expired or already claimed.');
       role=invites.rows[0].role;
     }
     await t.query('INSERT INTO gc_accounts(id,username,name,password_hash,role) VALUES($1,$2,$3,$4,$5)',[id,user,name,digest,role]);
   });
 }else{
   const row=(await db.query('SELECT id,password_hash FROM gc_accounts WHERE username=$1',[user])).rows[0];
   const [salt,expected]=(row?.password_hash||random()+':'+('0'.repeat(128))).split(':');
   const actual=await derive(password,salt);
   if(!row||!crypto.timingSafeEqual(actual,Buffer.from(expected,'hex')))reject(401,'Username or password incorrect.');
   id=row.id;
 }
 await db.query("DELETE FROM gc_sessions WHERE expires<=now()");
 await db.query('DELETE FROM gc_limits WHERE expires<=now()');
 await db.query("INSERT INTO gc_sessions VALUES($1,$2,now()+interval '12 hours')",[hash(key),id]);
 session(res,key);return {ok:true};
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 try{
   const post=req.method==='POST';
   if(!post&&req.method!=='GET')reject(405,'Unsupported method.');
   if(post&&(req.headers.origin!=='https://'+req.headers.host||req.headers['x-green-cycle']!=='1'))reject(403,'Invalid origin.');
   const input=post?req.body:{};
   if(!input||typeof input!=='object'||Array.isArray(input)||JSON.stringify(input).length>4800||
      Object.values(input).some(v=>typeof v!=='string'||v.length>500))reject(400,'Invalid form.');
   const digest=hash(req.cookies[cookie]||'');
   const ip=(req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress||'').split(',')[0];
   if(['register','login'].includes(input.Op))return res.json(await authenticate(input,ip,res));
   if(input.Op==='logout'){
     await db.query('DELETE FROM gc_sessions WHERE digest=$1',[digest]);session(res,'');return res.json({ok:true});
   }
   const user=(await db.query('SELECT a.id,a.name,a.role FROM gc_sessions s JOIN gc_accounts a ON a.id=s.account WHERE s.digest=$1 AND s.expires>now()',[digest])).rows[0];
   if(!user)reject(401,'Sign in to continue.');
   const drivers=user.role==='Admin'?Object.fromEntries((await db.query("SELECT id,name FROM gc_accounts WHERE role='Collector'")).rows.map(u=>[u.id,u.name])):{};
   if(!post){
     const data=(await db.query('SELECT records FROM gc_pilot WHERE id=1')).rows[0].records;
     return res.json(createCycle(data,user,drivers).state());
   }
   await limit('changes:'+user.id,80);
   if((input.Address||'').length>150)reject(400,'Address is too long.');
   await transaction(async t=>{
     const data=(await t.query('SELECT records FROM gc_pilot WHERE id=1 FOR UPDATE')).rows[0].records;
     if(input.Op==='book'&&data.jobs.filter(x=>x.Owner===user.id&&!['Completed','Cancelled'].includes(x.Status)).length>=8)
       reject(400,'Close an existing pickup first.');
     try{createCycle(data,user,drivers).apply(user.role,input)}
     catch(e){reject(400,e instanceof TypeError?'Check your form.':e.message)}
     const records=JSON.stringify(data);
     if(Buffer.byteLength(records)>1500000)reject(409,'Pilot capacity reached. Contact the operator.');
     await t.query('UPDATE gc_pilot SET records=$1 WHERE id=1',[records]);
   });
   res.json({ok:true});
 }catch(e){
   if(e.code==='23505')return res.status(409).json({error:'Choose another username.'});
   if(!e.publicStatus)console.error('Green Cycle error',e.code||e.name);
   res.status(e.publicStatus||500).json({error:e.publicStatus?e.message:'Temporary server issue. Refresh to check the last action.'});
 }
};
