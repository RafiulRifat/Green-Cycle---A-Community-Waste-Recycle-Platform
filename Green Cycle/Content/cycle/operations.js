'use strict';
// This extension is only loaded by the Razor hub.
let routeDay='',routeArea='',routeSearch='',lastUpdates;
function operations(){
 const admin=role==='Admin',staff=role!=='Resident';
 const tools=admin?btn('configure','Rates & inventory')+btn('export','Export totals')+'<a href="'+esc(root.dataset.reports)+'">Monthly report</a>':'';
 const account='<a href="'+esc(root.dataset.account)+'">My account</a>';
 const alerts='Notification' in window? btn('notify',localStorage.getItem('gc-notify-'+state.me)==='yes'?'Disable desktop alerts':'Enable desktop alerts'):'';
 const links=admin?'<a href="'+esc(root.dataset.users)+'">Users & roles</a>':staff?'<a href="'+esc(root.dataset.stops)+'">Daily routes</a>':'<a href="'+esc(root.dataset.drop)+'">Drop-off points</a>';
 return '<div class="actions">'+links+btn('language',bangla?'English':'বাংলা')+tools+(staff?btn('route','Plan route'):'')+alerts+account+btn('signout','Sign out')+'</div>';
}
function updateAlerts(){
 const current=new Map(state.jobs.map(p=>[p.Id,p.Status]));
 const changed=lastUpdates&&state.jobs.some(p=>lastUpdates.get(p.Id)!==p.Status);
 lastUpdates=current;
 if(changed && 'Notification' in window && Notification.permission==='granted' &&
    localStorage.getItem('gc-notify-'+state.me)==='yes'){
   try{new Notification('GreenCycle',{body:'Your pickup list has changed. Open the hub for details.',tag:'gc-update'})}catch{}
 }
}
function setting(op,name,value,caption,min,max){
 return form(op,'','<input type="hidden" name="Material" value="'+esc(name)+'">'+
    field('Text',esc(caption),'type="number" min="'+min+'" max="'+max+'" value="'+value+'"'),'Save');
}
function routeRows(){
 const items=active().filter(p=>(!routeDay||p.Day===routeDay)&&(!routeArea||p.Area===routeArea)&&
    [p.Id,p.Material,p.CollectorName,p.Address,p.Status].join(' ').toLowerCase().includes(routeSearch.toLowerCase()));
 items.sort((a,b)=>(a.Day+a.Slot+a.Area).localeCompare(b.Day+b.Slot+b.Area));
 document.getElementById('route-results').innerHTML='<h3>'+items.length+' active stops</h3>'+list(items);
}
function exportTotals(){
 const totals=new Map();
 for(const p of state.jobs.filter(x=>x.Status==='Completed'&&x.Closed)){
   const k=p.Closed.slice(0,7)+','+p.Material;
   const v=totals.get(k)||[0,0,0];
   v[0]++;v[1]+=p.Actual;v[2]+=p.Actual*p.Rate;totals.set(k,v);
 }
 const csv=['Month,Material,Pickups,Kg,Simulated BDT',...[...totals].map(([k,v])=>k+','+v[0]+','+v[1].toFixed(2)+','+v[2].toFixed(2))].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
 a.download='green-cycle-monthly.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
}
async function operation(op){
 if(op==='language'){
   bangla=!bangla;localStorage.setItem('gc-language',bangla?'bn':'en');render();
 }else if(op==='configure'&&role==='Admin'){
   const rate=Object.entries(state.rates).map(([k,v])=>setting('rate',k,v,k+' · BDT/kg',1,10000)).join('');
   const stock=Object.entries(state.stock).map(([k,v])=>setting('stock',k,v,k+' · available',0,10000)).join('');
   show('Dispatch settings','<p>Existing bookings keep their quoted rate. Stock excludes pending and approved rewards.</p>'+
     setting('capacity','Stops',state.capacity,'Stops per collector per slot',1,50)+'<h3>Rates</h3>'+rate+'<h3>Reward inventory</h3>'+stock);
 }else if(op==='export'&&role==='Admin')exportTotals();
 else if(op==='route'&&role!=='Resident'){
   show('Plan route','<p>Active pickups grouped by day, shift and area.</p><label>Date<input id="route-day" type="date" value="'+esc(routeDay)+'"></label>'+
     select('routeArea','Area',Object.fromEntries(['',...state.areas].map(a=>[a,a||'All areas'])),routeArea)+
     '<label>Reference, street or material<input id="route-search" type="search" value="'+esc(routeSearch)+'"></label><div id="route-results"></div>');
   modal.querySelector('#route-day').oninput=e=>{routeDay=e.target.value;routeRows()};
   modal.querySelector('[name=routeArea]').onchange=e=>{routeArea=e.target.value;routeRows()};
   modal.querySelector('#route-search').oninput=e=>{routeSearch=e.target.value;routeRows()};
   routeRows();
 }else if(op==='notify'){
   const key='gc-notify-'+state.me;
   if(localStorage.getItem(key)==='yes')localStorage.removeItem(key);
   else if(await Notification.requestPermission()==='granted'){
     localStorage.setItem(key,'yes');toast('Alerts work while the hub is open.');
   }else toast('Notifications are blocked by this browser.');
   render();
 }
}
