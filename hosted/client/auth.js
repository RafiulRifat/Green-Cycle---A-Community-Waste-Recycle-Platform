'use strict';
let invitation=location.hash.startsWith('#setup=')?location.hash.slice(7):'';
if(invitation)history.replaceState(null,'',location.pathname);
async function sendCommand(data){
 const response=await fetch('/api/cycle',{method:'POST',headers:{'Content-Type':'application/json','X-Green-Cycle':'1'},body:JSON.stringify(data)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Please try again.');
}
function loginScreen(register=!!invitation){
 state=null;
 modal.close();
 const title=invitation?'Set up staff access':register?'Create resident account':'Sign in';
 root.innerHTML=`<main style="max-width:480px;margin:6vh auto;padding:16px">
 <div class="brand"><b>${icon('cycle')}</b>GreenCycle</div>
 <h1>Dhaka recycling</h1>
 <section class="card"><h2>${title}</h2>
 <p>Portfolio pilot · Use fictional details. Pickups and payouts are simulated.</p>
 <form method="post">
 ${register?'<label>Display name<input name="Name" required maxlength="50"></label>':''}
 <label>Username<input name="Username" required pattern="[a-zA-Z0-9_]{4,32}" autocomplete="username" placeholder="4–32 letters, numbers or underscores"></label>
 <label>Password<input type="password" name="Password" required minlength="12" maxlength="128" autocomplete="${register?'new':'current'}-password" placeholder="At least 12 characters"></label>
 <p role="alert"></p><button class="primary">${title}</button>
 </form><br>${invitation?'Use a separate username for each role.':'<button type="button" id="toggle">'+(register?'Already registered? Sign in':'Create resident account')+'</button>'}</section>
 <p><a href="/demo.html">Explore the local demo without signing in →</a></p></main>`;
 const form=root.querySelector('form');
 root.querySelector('#toggle')?.addEventListener('click',()=>loginScreen(!register));
 form.onsubmit=async e=>{
  e.preventDefault();
  form.querySelector('button').disabled=true;
  try{
    await sendCommand({...Object.fromEntries(new FormData(form)),Op:register?'register':'login',Invite:invitation});
    invitation='';
    await load();
  }catch(err){form.querySelector('[role=alert]').textContent=err.message}
  finally{form.querySelector('button').disabled=false}
 };
}
