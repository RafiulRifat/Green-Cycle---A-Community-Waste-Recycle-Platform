const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const db=require('../lib/db.cjs');
const folder=path.join(process.env.LOCALAPPDATA,'GreenCycle');
const file=path.join(folder,'Green-Cycle-Staff-Setup.html');
async function issue(){
 fs.mkdirSync(folder,{recursive:true});
 const client=await db.connect();
 try{
  await client.query('BEGIN');
  const links=[];
  for(const role of ['Admin','Collector']){
   const token=crypto.randomBytes(32).toString('hex');
   const digest=crypto.createHash('sha256').update(token).digest('hex');
   const {rows}=await client.query("INSERT INTO gc_invites VALUES($1,$2,now()+interval '7 days') RETURNING expires",[digest,role]);
   const expiry=rows[0].expires.toLocaleString('en-GB',{timeZone:'Asia/Dhaka'});
   links.push('<p><a rel="noreferrer" target="_blank" href="https://green-cycle-bd.vercel.app/#setup='+token+'">Set up '+role+'</a> · expires '+expiry+' Dhaka time</p>');
   console.log(role,expiry);
  }
  fs.writeFileSync(file,'<!DOCTYPE html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Green Cycle staff</title><main style="font:18px/1.65 system-ui;max-width:620px;margin:10vh auto;color:#064c39"><h1>Green Cycle staff setup</h1>Keep this file private. Each link creates one account. Use different usernames and strong unique passwords. Sign out under your profile before opening the second link.'+links.join('')+'Once registered, sign in at <a href="https://green-cycle-bd.vercel.app/">Green Cycle</a>. Delete this file after claiming both roles.</main>',{flag:'wx',mode:0o600});
  await client.query('COMMIT');
  console.log('Saved both invitations locally');
 }finally{client.release(true)}
}
issue().catch(e=>{console.error(e.code||e.name);process.exitCode=1}).finally(()=>db.end());
