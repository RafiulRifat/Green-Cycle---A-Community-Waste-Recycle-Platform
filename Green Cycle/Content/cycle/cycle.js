'use strict';
const root=document.querySelector('#app'), modal=document.querySelector('#dialog'), notice=document.querySelector('#toast');
const hosted=root.dataset.mode==='hosted';
const demo=root.dataset.mode==='demo',mvc=root.dataset.mode==='account';
let state, role='Resident', page='', filter='All', timer, busy=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'৳'+Number(n).toLocaleString(mvc&&bangla?'bn-BD':'en-BD',{maximumFractionDigits:2});
const day=(n=0)=>new Date(Date.now()+21600000+86400000*n).toISOString().slice(0,10);
const nice=d=>new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString(mvc&&bangla?'bn-BD':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const icons={home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',truck:'M2 17V5h12v12H8m6-9h4l4 5v4h-2M5 15a3 3 0 1 0 .1 0M17 15a3 3 0 1 0 .1 0',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',users:'M9 12a4 4 0 1 0-.1 0M2 21v-2q0-5 7-5t7 5v2M16 5q6 3 0 7m2 3q4 1 4 6',wallet:'M20 8H4a2 2 0 0 1 0-4h14v4M2 6v13q0 2 2 2h16V8m1 5h-6v4h6Z',plus:'M12 4v16M4 12h16',right:'M4 12h16m-6-6 6 6-6 6',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M12 7a3 3 0 1 0 .1 0',leaf:'M3 21Q7 14 15 10M6 17C0 4 15 8 21 3q0 21-15 14',box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7 5l10 5',calendar:'M3 5h18v16H3ZM8 3v4m8-4v4M3 10h18',bell:'M4 17q2-2 2-6 0-7 6-7t6 7q0 4 2 6ZM10 20q2 3 4 0M12 2v2',help:'M12 2a10 10 0 1 0 .1 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',close:'M6 6l12 12M6 18 18 6',star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',cycle:'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6M21 13a9 9 0 0 1-16 5l-2-3m0 6v-6h6'};
const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const tips={Paper:['কাগজ','Newspapers, books and office paper','Dry and bundle. Keep oily paper out.'],Plastic:['প্লাস্টিক','PET bottles and rigid containers','Empty, rinse and dry. Separate caps.'],Metal:['ধাতু','Aluminium cans, steel and iron','Empty containers. Exclude pressurised cans.'],Glass:['কাচ','Unbroken jars and bottles','Wrap separately. Exclude broken glass.'],Cardboard:['কার্টন','Boxes and clean packaging','Flatten and remove packing tape.'],Textiles:['কাপড়','Clothes, sheets and fabric','Wash, dry and bag separately.']};
const nav={home:['Overview','home'],jobs:['Pickups','truck'],guide:['Recycling guide','book'],wallet:['Rewards','wallet'],community:['Community','users']};
const own=()=>state.jobs.filter(p=>p.Owner===state.me);
const done=()=>own().filter(p=>p.Status==='Completed');
const kg=()=>+done().reduce((n,p)=>n+p.Actual,0).toFixed(2);
const points=p=>Math.floor(p.Actual*10+1e-8);
const rows=k=>state.entries.filter(e=>e.Kind===k).sort((a,b)=>b.Day.localeCompare(a.Day));
const balance=()=>done().reduce((n,p)=>n+points(p),0)-rows('redeem').filter(e=>e.Owner===state.me&&e.Status!=='Rejected').reduce((n,e)=>n+e.Cost,0);
const active=()=>state.jobs.filter(x=>!['Completed','Cancelled'].includes(x.Status)).sort((a,b)=>(a.Day+a.Slot).localeCompare(b.Day+b.Slot));
const btn=(op,label,id='',cls='')=>`<button type="button" data-op="${op}" data-id="${esc(id)}" class="${cls}">${label}</button>`;
const book=()=>btn('book',icon('plus')+' Schedule pickup','','primary');
const pill=s=>`<span class="pill ${['Completed','Approved','Published','Resolved'].includes(s)?'good':['Missed','Disputed','Cancelled','Rejected'].includes(s)?'bad':''}">${esc(s)}</span>`;
const empty=t=>`<p class="empty">${t}</p>`;
const panel=(name,body,action='')=>`<section class="card"><div class="head"><h2>${name}</h2>${action}</div>${body}</section>`;
const tile=(k,t)=>`<i class="tile ${k}">${icon(k)}</i>${t}`;
function toast(text){notice.textContent=text;notice.hidden=false;clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,3500)}
function show(title,body){
 modal.innerHTML=`<div class="head"><h2>${title}</h2><button type="button" data-op="close" aria-label="Close" class="plain">${icon('close')}</button></div>${body}<div id="error" role="alert"></div>`;
 checkSchedule();
 if(mvc)localize(modal);
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
async function load(){
 try{
  if(demo)state=Demo.state(role);
  else{
   const res=await fetch(root.dataset.state,{cache:'no-store'});
   if(hosted&&(invitation||res.status===401))return loginScreen();
   if(!res.ok||res.redirected)throw Error('Sign in again to load your records.');
   state=await res.json();role=state.role;
   if(mvc)updateAlerts();
  }
  render();
  if(mvc && role==='Resident'){
   const query=new URLSearchParams(location.search);
   if(query.get('book')==='1'){
    const m=query.get('material'),n=Number(query.get('kg')),area=query.get('area');
    history.replaceState(null,'',location.pathname+location.hash);
    booking(Object.hasOwn(state.rates,m)?m:'Paper',false,n>=0.1&&n<=200?Number(n.toFixed(2)):5,state.areas.includes(area)?area:'');
   }
  }
 }catch(e){root.innerHTML='<main><h2>Unable to load your records</h2><p>Check your connection, sign-in or browser storage.</p>'+btn('refresh','Retry')+'</main>'}
}
async function apply(c){
 if(busy)return;busy=true;
 try{
  if(demo)Demo.apply(role,c);
  else if(hosted)await sendCommand(c);
  else{
   const data=new URLSearchParams({...c,__RequestVerificationToken:document.querySelector('[name=__RequestVerificationToken]').value});
   const res=await fetch(root.dataset.apply,{method:'POST',body:data});
   if(!res.ok||res.redirected)throw Error('Refresh before retrying. Check your session.');
   const response=await res.json();if(response.error)throw Error(response.error);
  }
  modal.close();filter='All';
  if(c.Op==='book')location.hash='jobs';
  await load();
  toast(c.Op==='book'?'Pickup requested':c.Op==='accept'?'Receipt ready · payout simulated':'Changes saved');
 }catch(e){
  if(modal.open)document.querySelector('#error').textContent=e.message;else toast(e.message);
 }finally{busy=false}
}
function render(){
 page=location.hash.slice(1)||'home';
 const admin=role==='Admin',driver=role==='Collector';
 const tabs=Object.keys(nav).filter(k=>role==='Resident'||!['guide','wallet'].includes(k));
 if(![...tabs,'help'].includes(page))page='home';
 const menu=tabs.map(k=>`<a href="#${k}" class="${k===page?'current':''}">${icon(nav[k][1])}${nav[k][0]}</a>`).join('');
 const inbox=active().filter(p=>admin?['Requested','Disputed'].includes(p.Status):driver?p.Status==='Assigned':p.Status==='Weighed'||p.Day<=day(1));
 const body=({home:overview,jobs:jobsView,guide:guide,wallet:wallet,community:community,help:help})[page]();
 root.innerHTML=`<header><div class="bar"><a class="brand" href="${mvc?esc(root.dataset.home):'#home'}"><b>${icon('cycle')}</b>GreenCycle</a><nav>${menu}</nav><div class="tools">
 <button class="plain" data-op="alerts" aria-label="Notifications">${icon('bell')}${inbox.length?'<em></em>':''}</button>
 <button data-op="profile" class="profile"><b>${esc(state.name.split(' ').map(x=>x[0]).join('').slice(0,2))}</b>${role} ⌄</button></div></div></header>
 <main><div class="context"><span>${icon('pin')} Dhaka, Bangladesh ${demo?'<a href="https://green-cycle-bd.vercel.app/"> · Sign in ↗</a>':hosted?' · Pilot':''}</span>${demo?`<div class="switch"><small>Local demo</small>${['Resident','Admin','Collector'].map(r=>btn('role',r,r,r===role?'selected':'')).join('')}</div>`:btn('refresh','Refresh')}</div>
 ${mvc?operations():''}${body}
 <footer><span>GreenCycle · Sample rates · All payouts simulated${demo?' · Data stays in this browser':''}</span><a href="#help">${icon('help')} Support</a></footer></main>`;
 if(page==='guide')rates('');
 if(mvc){document.documentElement.lang=bangla?'bn':'en';localize(root)}
 if(mvc&&location.hash==='#alerts'){
  history.replaceState(null,'',location.pathname+'#home');
  alerts();
 }
}
function list(jobs){
 return jobs.map(p=>`<button class="job" data-id="${esc(p.Id)}" data-op="detail">
 ${tile(p.Material==='Plastic'?'cycle':p.Material==='Paper'?'book':'box','')}<span class="grow"><strong>${esc(p.Material)} · ${p.Actual||p.Kg} kg</strong><small>${esc(p.Area)} · ${nice(p.Day)} · ${esc(p.Slot)}</small></span>
 ${pill(p.Status)}${icon('right')}</button>`).join('')||empty('No pickups here yet.');
}
function overview(){
 const a=active(),resident=role==='Resident',admin=role==='Admin';
 const title=resident?'Turn waste into value.':admin?'Dispatch pickups.':'Your collection route.';
 const caption=resident?'Schedule a doorstep pickup, earn points and see how much you recycle.':admin?'Assign a collector, review disputed weights and respond to your community.':'Open your assigned stops, confirm the address and record the measured weight.';
 const summary=resident?[[kg()+' kg','Recycled','leaf'],[balance(),'Eco points','star'],[money(done().reduce((v,p)=>v+p.Actual*p.Rate,0)),'Simulated payouts','wallet']]:[[a.length,'Open pickups','truck'],[state.jobs.filter(p=>p.Status==='Completed').length,'Completed','box'],[+state.jobs.filter(p=>p.Status==='Completed').reduce((v,p)=>v+p.Actual,0).toFixed(2)+' kg','Collected','leaf']];
 return `<section class="hero"><div><div class="eyebrow">${icon('leaf')} ${resident?'HOUSEHOLD RECYCLING':admin?'OPERATIONS':'COLLECTIONS'}</div><h1>${title}</h1><p>${caption}</p><div class="row">${resident?book()+btn('estimate','Check rates '+icon('right'),'','ghost'):btn('go','Open pickups '+icon('right'),'jobs','primary')}</div></div></section>
 <div class="metrics">${summary.map(([n,l,k])=>`<article>${tile(k,'')}<div><small>${l}</small><strong>${n}</strong></div></article>`).join('')}</div>
 <div class="columns"><div>${panel('Your pickups',list([...a,...state.jobs.filter(p=>p.Status==='Completed').sort((x,y)=>y.Day.localeCompare(x.Day))].slice(0,3)),'<a href="#jobs">View all →</a>')}</div>
 <div>${resident?panel('Monthly goal',goal()):panel('Work queue',`<p>${a.filter(p=>p.Status===(admin?'Requested':'Assigned')).length} pickups ${admin?'waiting for assignment':'ready to start'}</p>${btn('go','Review pickups','jobs')}`)}
 ${demo?`<aside><b>Try all three roles</b><p>Request a pickup, assign it as Admin, weigh it as Collector and return as Resident to approve.</p></aside>`:''}</div></div>`;
}
function goal(){
 const value=+done().filter(p=>p.Closed?.slice(0,7)===day().slice(0,7)).reduce((n,p)=>n+p.Actual,0).toFixed(2);
 return `<div class="goal"><strong>${value} kg</strong> / 30 kg<progress max="30" value="${value}"></progress><small>${value>=30?'Monthly goal reached!':+((30-value).toFixed(2))+' kg left this month'}</small></div>`;
}
let pickupSearch='';
function matchingJobs(){
 let items=filter==='All'?state.jobs:filter==='Active'?active():state.jobs.filter(x=>x.Status===filter);
 if(role==='Collector'||role==='Admin')items=[...items].sort((a,b)=>(a.Day+a.Slot).localeCompare(b.Day+b.Slot));
 const search=pickupSearch.trim().toLowerCase().replace(/^gc-/,'');
 return items.filter(p=>[p.Id,p.Material,p.Area,p.Day,p.Slot,p.Status,p.CollectorName].join(' ').toLowerCase().includes(search));
}
function jobsView(){
 const items=matchingJobs();
 return `<div class="head"><h1>Pickups</h1>${role==='Resident'?book():''}</div><div class="row tabs">${['All','Active','Completed','Cancelled'].map(f=>btn('filter',f,f,f===filter?'primary':'')).join('')}</div>${panel(filter+' pickups','<label>Search by reference, date, area, material or status<input type="search" id="pickup-search" value="'+esc(pickupSearch)+'" /></label><div id="pickup-results">'+list(items)+'</div>')}`;
}
function guide(){
 return `<div class="head"><h1>Recycling guide</h1>${btn('estimate','Estimate value','','primary')}</div>
 <input type="search" id="search" placeholder="Find paper, বোতল, cans…" aria-label="Search materials">
 <p>Sample BDT rates per kg · Final value depends on approved weight.</p><div class="grid" id="rates"></div>
 ${panel('Drop-off and special waste',`<p>Use a dedicated collection service for electronics, batteries, chemicals, sharps and medical waste. These are excluded from household bookings.</p>${(demo||hosted)?'<p>Sample drop-off · Uttara, Sector 7 · Paper and plastic · 9 am–5 pm. Fictional location, please do not travel.</p>':'<div class="row"><a href="../DropOffPoints">Drop-off points</a><a href="../Machines/Nearby">Nearby machines</a></div>'}`)}`;
}
function rates(q){
 document.querySelector('#rates').innerHTML=Object.entries(tips).filter(([k,v])=>([k,...v,k==='Plastic'?'বোতল':''].join(' ').toLowerCase()).includes(q.trim().toLowerCase())).map(([k,v])=>panel(k+' · '+v[0],`<p>${v[1]}</p><p>${v[2]}</p>${btn('book','Schedule pickup',k)}`,`<b>${money(state.rates[k])}/kg</b>`)).join('')||empty('No matching material. Ask support before scheduling.');
}
function wallet(){
 const orders=rows('redeem').filter(e=>e.Owner===state.me);
 return `<h1>Rewards & receipts</h1><p>Each approved kilogram earns 10 points, rounded down per pickup. Payouts are simulations. No money moves.</p>
 ${panel(balance()+' points available',`<div class="grid">${Object.entries(state.rewards).map(([k,v])=>`<div class="reward">${icon('star')}<h3>${k}</h3>${mvc?'<p>'+state.stock[k]+' available</p>':''}${mvc&&state.stock[k]<=0?'Out of stock':btn('redeem','Redeem · '+v+' pts',k)}</div>`).join('')}</div>`)}
 <div class="columns"><div>${panel('Pickup receipts',done().map(p=>`<button class="job" data-op="detail" data-id="${p.Id}"><span class="grow">${p.Material} · ${p.Actual} kg<small>${nice(p.Closed)} · ${p.Method} simulation</small></span>${money(p.Actual*p.Rate)} · +${points(p)} pts</button>`).join('')||empty('Approve a weight to earn points.'))}</div><div>${panel('Redemption history',orders.map(e=>`<p>${esc(e.Text)} · ${e.Status==='Rejected'?'Returned ':'−'}${e.Cost} pts ${pill(e.Status)}</p>`).join('')||empty('No rewards claimed.'))}</div></div>`;
}
function records(kind){
 return rows(kind).map(e=>{
 const manage=role==='Admin'&&e.Status==='Pending', event=kind==='event';
 const joined=rows('join').some(x=>x.Parent===e.Id&&x.Owner===state.me);
 return `<article class="record"><small>${nice(e.Day)} · ${esc(e.Kind)} ${pill(e.Status)}</small>
 <p>${esc(e.Text)}</p>${e.Reply?`<blockquote>${esc(e.Reply)}</blockquote>`:''}
 <div class="row">${event&&e.Day>=day()?btn('join',joined?'Leave event':'Join event',e.Id):''}
 ${manage?(kind==='ticket'?btn('resolve','Respond',e.Id):btn('approve','Approve',e.Id)+btn('reject','Reject',e.Id)):''}</div></article>`;
 }).join('')||empty('Nothing here yet.');
}
function community(){
 return `<h1>Community</h1><div class="columns"><div>
 ${panel('Events',records('event'),role==='Admin'?btn('event','Create event'):'')}
 ${panel('Recycling tips',records('post'),btn('post','Share a tip'))}</div><div>
 ${panel('Top recyclers',state.ranks.map((r,i)=>`<div class="rank"><b>${i+1}. ${esc(r.Name)}</b><span>${+r.Kg.toFixed(2)} kg</span></div>`).join('')||empty('Awaiting completed pickups.'))}
 ${role==='Admin'?panel('Redemption requests',records('redeem')):''}
 </div></div>`;
}
function help(){return `<h1>Support</h1>${panel('Support tickets',records('ticket'),btn('ticket','Open ticket','','primary'))}<p>For weighing issues, open the pickup before approving. Include your reference when contacting support. Never send a PIN or OTP.</p>`}
function select(name,caption,items,current){
 const pairs=Array.isArray(items)?items.map(v=>[v,v]):Object.entries(items||{});
 return `<label>${caption}<select required name="${name}">${pairs.map(([v,t])=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
const field=(name,label,attrs='')=>`<label>${label}<input name="${name}" required ${attrs}></label>`;
const dateField=(date=day(1))=>field('Day','Date · Dhaka',`type="date" min="${day(1)}" max="${day(30)}" value="${date}"`);
function checkSchedule(){
 const f=modal.querySelector('form');
 if(!f||!['book','reschedule'].includes(f.dataset.action))return;
 const slots=f.elements.Slot;
 const submit=f.querySelector('button.primary');
 if(!slots){submit.disabled=true;return}
 const busy=own().filter(p=>p.Day===f.elements.Day.value&&!['Missed','Cancelled'].includes(p.Status));
 const available=Array.from(slots.options).filter(o=>{
   o.disabled=busy.some(p=>p.Slot===o.value);
   return !o.disabled;
 });
 if(!available.some(o=>o.selected))slots.value=available[0]?.value||'';
 submit.disabled=!available.length;
 f.querySelector('.slot-hint').textContent=!available.length?'Your slots are full. Choose another day.':busy.length?'Times you already booked are unavailable.':'';
}
function scheduleFields(){
 const used=new Set(own().filter(p=>!['Missed','Cancelled'].includes(p.Status)).map(p=>p.Day+p.Slot));
 for(let i=1;i<=30;i++){
  const when=day(i),slot=state.slots.find(s=>!used.has(when+s));
  if(slot)return dateField(when)+select('Slot','Time slot',state.slots,slot)+'<small class="slot-hint" role="status"></small>';
 }
 return empty('No available slots in the next 30 days.');
}
const weight=(v=5)=>field('Kg','Weight (kg)',`type="number" value="${v}" step="0.01" min="0.1" max="200"`);
function form(op,id,body,action){
 return `<form data-action="${op}" data-id="${esc(id)}">${body}<button class="primary">${action}</button></form>`;
}
function estimate(){
 const f=modal.querySelector('form'),dest=modal.querySelector('output');
 if(!dest)return;
 const rate=state.rates[f.Material.value],n=Number(f.Kg.value);
 dest.textContent=f.Kg.validity.valid?money(rate*n)+' estimate · '+money(rate)+'/kg · '+Math.floor(n*10+1e-8)+' pts':'Enter a valid weight';
}
function booking(material,only=false,n=5,area=''){
 const start=`<div class="pair">${select('Material','Material',Object.keys(state.rates),material)}${weight(n)}</div><output aria-live="polite"></output>`;
 const previous=mvc&&state.jobs.find(p=>p.Owner===state.me&&p.Address&&p.Phone&&(!area||area===p.Area));
 const contact=mvc?'<small>Portfolio pilot · Use fictional details only. No real collections.</small>'+(previous?'<button type="button" data-op="reuse" data-id="'+esc(previous.Id)+'">Use previous contact · '+esc(previous.Area)+'</button>':''):hosted?'<small>Pilot · Use fictional details only. No real collections.</small>':demo?'<small>Demo · Fictional contact details only. This stays in your browser.</small>':'';
 const end=`<div class="pair">${select('Area','Area',state.areas,area)}${field('Phone','Mobile number',`type="tel" pattern="01[3-9][0-9]{8}" placeholder="01XXXXXXXXX" ${(demo||hosted)?'value="01700000000"':''}`)}</div>
 ${field('Address','Pickup address',`minlength="5" maxlength="150" placeholder="House, road and block" ${(demo||hosted)?'value="Demo home, Sector 7"':''}`)}
 <div class="pair">${scheduleFields()}</div>
 ${select('Method','Simulated payout',['bKash','Nagad'])}
 <small>Sample rates. No transfer or wallet login. Approve the measured weight before completion.</small>`;
 show(only?'Estimate value':'Schedule pickup',form(only?'quote':'book','',start+(only?'<p>Sample rates in BDT. Final amounts use measured weight.</p>':contact+end),only?'Continue to pickup':'Request pickup'));estimate();
}
function detail(p){
 if(!p)return;
 const id=p.Id,ownJob=p.Owner===state.me,driver=role==='Collector'&&p.Collector===state.me,admin=role==='Admin';
 const pending=['Requested','Assigned'].includes(p.Status), complete=p.Status==='Completed',n=p.Actual||p.Kg;
 const actions=[];
 const add=(op,label,cls='')=>actions.push(btn(op,label,id,cls));
 if(ownJob&&role==='Resident'&&(complete||p.Status==='Cancelled'))add('repeat','Book again','primary');
 if(admin&&pending)add('assign','Assign collector','primary');
 if(mvc&&driver&&p.Address&&['Assigned','En route'].includes(p.Status))actions.push('<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.Address+', '+p.Area+', Dhaka, Bangladesh')+'">Directions in Google Maps ↗</a>');
 if(driver&&p.Status==='Assigned')add('start','Start pickup','primary');
 if(driver&&p.Status==='En route'){add('weigh','Record weight','primary');add('miss','Report missed')}
 if(ownJob&&p.Status==='Weighed'){add('accept','Approve weight','primary');add('dispute','Dispute weight')}
 if(admin&&p.Status==='Disputed')add('review','Review weight','primary');
 if(ownJob&&(pending||p.Status==='Missed'))add('reschedule','Reschedule');
 if(ownJob&&pending)add('cancel','Cancel pickup');
 if(complete){
   add('print','Print / Save PDF','primary');
   if(ownJob&&navigator.clipboard)add('summary','Copy recycling summary');
 }
 else if(pending)add('calendar','Calendar reminder');
 const history=state.changes.filter(c=>c.PickupId===p.Id).map(c=>`<div class="rank">${esc(c.State)}<small>${esc(c.Time)}</small></div>`).join('');
 show(complete?'Pickup receipt':'Pickup details',`${pill(p.Status)} <small>GC-${id.slice(0,8).toUpperCase()}</small>
 <h3>${esc(p.Material)} · ${n} kg × ${money(p.Rate)} = ${money(n*p.Rate)}</h3>
 <p>${p.Actual?'Actual weight · estimated '+p.Kg+' kg':'Estimated weight'} · ${nice(p.Day)} · ${p.Slot}</p>
 <p>${esc(p.Area)} · ${esc(p.Address)} ${esc(p.Phone)}</p>
 <p>Collector · ${p.CollectorName?esc(p.CollectorName)+' · ID '+esc(p.Collector.slice(0,8)):'Awaiting assignment'}</p>
 ${p.Problem?`<p>Reported issue · ${esc(p.Problem)}</p>`:''}
 <output>${p.Method} simulation · ${complete?money(n*p.Rate)+' · +'+points(p)+' pts · ':''}No money transferred</output>
 <div class="row">${actions.join('')}</div><h3>History · Dhaka time</h3>${history}`);
}
function calendar(p){
 const t=h=>p.Day.replaceAll('-','')+'T'+String(h-6).padStart(2,'0')+'0000Z';
 const h=Number(p.Slot.slice(0,2)),a=document.createElement('a');
 const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//GreenCycle//BD//EN','BEGIN:VEVENT','UID:'+p.Id+'@greencycle.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+t(h),'DTEND:'+t(h+3),'SUMMARY:GreenCycle pickup - '+p.Material,'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:Pickup reminder','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));a.download='GreenCycle.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function alerts(){
 const jobs=active().filter(p=>role==='Admin'?['Requested','Disputed'].includes(p.Status):role==='Collector'?p.Status==='Assigned':p.Status==='Weighed'||p.Day<=day(1));
 show('Notifications',list(jobs)+rows('ticket').filter(e=>e.Status==='Resolved').map(e=>`<p>Support · ${esc(e.Reply)}</p>`).join('')+btn('refresh','Refresh records'));
}

async function click(op,id){
 const p=state.jobs.find(x=>x.Id===id);
 switch(op){
 case 'language':case 'configure':case 'notify':case 'export':case 'route':if(mvc)await operation(op);break;
 case 'go':location.hash=id;break;
 case 'refresh':modal.close();await load();break;
 case 'close':modal.close();break;
 case 'alerts':alerts();break;
 case 'summary':
  if(p&&p.Owner===state.me&&p.Status==='Completed'){
    try{
      await navigator.clipboard.writeText('GreenCycle pilot | '+p.Material+' | '+p.Actual+' kg | '+points(p)+' eco points | Simulated pickup');
      toast('Copied without contact or payment details');
    }catch{toast('Clipboard unavailable. Use Print / Save PDF.')}
  }
  break;
 case 'print':window.print();break;
 case 'calendar':calendar(p);break;
 case 'signout':if(mvc)document.getElementById('signout').requestSubmit();break;
 case 'logout':if(hosted)try{await sendCommand({Op:'logout'});location.replace('/')}catch(e){toast(e.message)}break;
 case 'profile':
  show(esc(state.name),`<p>${role} · Dhaka</p>${hosted?btn('logout','Sign out'):demo?'<p>This local demo uses sample records. All roles share this browser. Do not enter private information.</p>'+btn('reset','Reset demo'):'<a href="'+esc(root.dataset.home)+'">Back to Green Cycle</a>'}<p><a href="#help" data-op="close">Contact support</a></p>`);break;
 case 'reset':show('Reset local demo?',form('reset','','<p>Replace the pickup and community records saved by this demo with sample data?</p>','Reset now'));break;
 case 'role':if(demo){role=id;filter='All';pickupSearch='';location.hash='home';await load()}break;
 case 'filter':filter=id;render();break;
 case 'estimate':booking('Paper',true);break;
 case 'book':booking(id||'Paper');break;
 case 'reuse':
  if(mvc&&p&&p.Owner===state.me)for(const key of ['Phone','Address','Area'])modal.querySelector('[name="'+key+'"]').value=p[key];
  break;
 case 'repeat':if(p&&p.Owner===state.me&&role==='Resident')booking(p.Material,false,p.Kg,p.Area);break;
 case 'detail':detail(p);break;
 case 'assign':
  show('Assign collector',Object.keys(state.drivers).length?form(op,id,select('Collector','Collector',mvc?Object.fromEntries(Object.entries(state.drivers).map(([key,name])=>[key,name+' · '+state.jobs.filter(x=>x.Id!==id&&x.Collector===key&&x.Day===p.Day&&x.Slot===p.Slot&&!['Cancelled','Missed'].includes(x.Status)).length+'/'+state.capacity+' stops'])):state.drivers,p.Collector),'Assign pickup'):hosted?'<p>Ask the collector to claim their private setup link, then refresh.</p>':'<p>Assign the Collector role in Users & Roles first.</p>');break;
 case 'reschedule':show('Reschedule pickup',form(op,id,scheduleFields()+'<small>This returns the job to dispatch. Replace any saved calendar reminder.</small>','Save new slot'));break;
 case 'weigh':case 'review':
  show(op==='weigh'?'Measured weight':'Review dispute',form(op,id,weight(p.Actual||p.Kg)+'<p>Send the weight to the resident for approval.</p>','Submit weight'));break;
 case 'cancel':case 'accept':case 'redeem':
  show(op==='cancel'?'Cancel pickup?':op==='redeem'?'Request reward?':'Approve measured weight?',form(op,id,op==='accept'?`<p>${p.Actual} kg · ${money(p.Actual*p.Rate)} via ${p.Method} simulation. No money moves. Approval is final.</p>`:op==='redeem'?`<p>${esc(id)} · ${state.rewards[id]} points reserved until reviewed.</p>`:'<p>This request will close.</p>','Confirm'));break;
 case 'post':case 'event':case 'ticket':case 'miss':case 'dispute':case 'resolve':
  show(({post:'Share a recycling tip',event:'Create event',ticket:'Support ticket',miss:'Missed pickup',dispute:'Dispute weight',resolve:'Resolve ticket'})[op],
  form(op,id,(op==='event'?dateField():'')+`<label>${op==='event'?'Event, venue and time':'Details'}<textarea required minlength="5" maxlength="${['event','miss','dispute'].includes(op)?240:400}" name="Text"></textarea></label><small>${op==='post'?'An admin reviews your tip before publication. ':''}Do not include personal or financial information.</small>`,'Submit'));break;
 default:await apply({Op:op,Id:id});
 }
}
document.addEventListener('click',e=>{const target=e.target.closest('[data-op]');if(target&&!busy)click(target.dataset.op,target.dataset.id)});
document.addEventListener('input',e=>{if(e.target.id==='pickup-search'){pickupSearch=e.target.value;const results=document.getElementById('pickup-results');results.innerHTML=list(matchingJobs());if(mvc)localize(results)}else if(e.target.id==='search')rates(e.target.value);else if(modal.open){if(e.target.name==='Day')checkSchedule();estimate()}});
modal.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target,c={Op:f.dataset.action,Id:f.dataset.id,...Object.fromEntries(new FormData(f))};
 if(mvc&&c.Op==='book')c.Text=String(state.rates[c.Material]);
 if(c.Op==='quote')return booking(c.Material,false,c.Kg);
 if(c.Op==='redeem'){c.Text=c.Id;c.Id=''}
 if(c.Op==='reset'&&demo){Demo.reset();modal.close();role='Resident';location.hash='home';load();return}
 apply(c);
});
window.addEventListener('hashchange',()=>{filter='All';modal.close();if(state)render();window.scrollTo(0,0)});
if(demo)window.addEventListener('storage',()=>{if(!modal.open)load()});
else setInterval(()=>{if(state&&!modal.open&&(!document.hidden||(mvc&&localStorage.getItem('gc-notify-'+state.me)==='yes'))&&['home','jobs'].includes(page))load()},60000);
load();
