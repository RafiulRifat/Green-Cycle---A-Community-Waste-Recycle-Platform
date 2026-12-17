// Shared state transitions. Only the standalone demo uses localStorage or fictional roles.
function createCycle(storage,account,drivers={}){
 const key="greencycle-demo-1";
 const dates=(n=0)=>new Date(Date.now()+21600000+86400000*n).toISOString().slice(0,10);
 const stamp=()=>new Date(Date.now()+21600000).toISOString().slice(0,16).replace('T',' ');
 const people={Resident:['r','Ayesha Rahman'],Collector:['c','Hasan Ali'],Admin:['a','Nabila Islam']};
 if(account)people[account.role]=[account.id,account.name];
 const seed=()=>{
   const history=[['Paper',8,15,-3],['Plastic',6,25,-9],['Cardboard',10,12,-16]];
   const common={Area:'Uttara',Address:'Demo home, Sector 7',Phone:'01700000000',Owner:'r',Slot:'09:00–12:00',Method:'bKash'};
   const jobs=[{...common,Material:'Plastic',Kg:5,Rate:25,Day:dates(1),Status:'Requested',Id:'7a291c',Actual:0},
     ...history.map(([Material,Kg,Rate,d],i)=>({...common,Material,Kg,Rate,Actual:Kg,Day:dates(d),Status:'Completed',Collector:'c',CollectorName:'Hasan Ali',Id:'28c21'+i,Closed:dates(d)+' 10:35'}))];
   return {jobs,changes:jobs.map(p=>({PickupId:p.Id,State:p.Status,Time:p.Closed||stamp()})),
   entries:[{Kind:'event',Text:'Uttara lake cleanup · Sector 7, 9 am',Day:dates(5),Id:'e1',Status:'Published',Owner:'a'},
   {Kind:'post',Text:'We set up a box for dry paper in our apartment lobby. Neighbours share one pickup each week.',Day:dates(-1),Id:'p1',Owner:'x',Status:'Published'}],
   drivers:{c:'Hasan Ali'},rates:{Paper:15,Plastic:25,Metal:40,Glass:5,Cardboard:12,Textiles:10},
   areas:['Uttara','Mirpur','Dhanmondi','Gulshan','Banani','Mohammadpur'],slots:['09:00–12:00','12:00–15:00','15:00–18:00'],
   rewards:{'Canvas tote':50,'Steel bottle':100,'Compost kit':150}};
 };
 function load(){
   if(account){
     const data=seed();
     return {...data,...structuredClone(storage),drivers};
   }
   const raw=localStorage.getItem(key);
   if(raw)return JSON.parse(raw);
   const d=seed();save(d);return d;
 }
 function save(d){
   if(account){storage.jobs=d.jobs;storage.entries=d.entries;storage.changes=d.changes}
   else localStorage.setItem(key,JSON.stringify(d));
 }
 function state(role){
   if(account)role=account.role;
   const d=load(),[me,name]=people[role];
   const kg=d.jobs.filter(p=>p.Status==='Completed').reduce((n,p)=>n+p.Actual,0);
   d.ranks=[{Name:'Recycler 1',Kg:38},{Name:me==='r'?'You':'Recycler 2',Kg:kg},{Name:'Recycler 3',Kg:16}].sort((a,b)=>b.Kg-a.Kg);
   if(account){
    const totals=new Map();
    for(const p of d.jobs)if(p.Status==='Completed')totals.set(p.Owner,(totals.get(p.Owner)||0)+p.Actual);
    d.ranks=[...totals.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,Kg],i)=>({Name:id===me?'You':'Recycler '+(i+1),Kg}));
   }
   d.jobs=d.jobs.filter(x=>role==='Admin'||x.Owner===me||(role==='Collector'&&x.Collector===me));
   d.entries=d.entries.filter(e=>role==='Admin'||e.Owner===me||e.Status==='Published');
   if(account&&role!=='Admin'){
     delete d.drivers;
     const visible=new Set(d.jobs.map(x=>x.Id));
     d.changes=d.changes.filter(x=>visible.has(x.PickupId));
     for(const e of d.entries)if(e.Owner!==me)delete e.Owner;
     for(const p of d.jobs)if(p.Owner!==me){
       delete p.Owner;
       if(['Completed','Cancelled'].includes(p.Status)){delete p.Address;delete p.Phone}
     }
   }
   return {...d,role,me,name};
 }
 function apply(role,c){
   if(account)role=account.role;
   const d=load(),[me]=people[role],admin=role==='Admin';
   const valid=(ok,msg='This action is no longer available.')=>{if(!ok)throw Error(msg)};
   const weight=()=>{valid(/^\d+(\.\d{1,2})?$/.test(c.Kg)&&+c.Kg>=.1&&+c.Kg<=200,'Enter 0.1–200 kg.');return +c.Kg};
   const date=()=>{valid(c.Day>=dates(1)&&c.Day<=dates(30)&&new Date(c.Day).toISOString().slice(0,10)===c.Day,'Use the next 30 days.');return c.Day};
   const text=()=>{valid(c.Text?.trim().length>=3&&c.Text.length<=400,'Please add more detail.');return c.Text.trim()};
   const id=()=>crypto.randomUUID().replaceAll('-','');
   const schedule=()=>{date();valid(d.slots.includes(c.Slot));valid(!d.jobs.some(x=>x.Owner===me&&x.Id!==p?.Id&&x.Day===c.Day&&x.Slot===c.Slot&&!['Cancelled','Missed'].includes(x.Status)),'You already have a pickup in that slot.')};
   let p=c.Op==='book'?undefined:d.jobs.find(x=>x.Id===c.Id);
   const own=p?.Owner===me,driver=p?.Collector===me&&role==='Collector',pending=['Requested','Assigned'].includes(p?.Status);
   const e={Kind:c.Op,Owner:me,Id:id(),Day:stamp(),Status:'Pending'};
   if(['post','event','join','redeem','ticket'].includes(c.Op)){
     if(c.Op==='join'){
       valid(d.entries.some(x=>x.Id===c.Id&&x.Kind==='event'&&x.Day>=dates()));
       const old=d.entries.find(x=>x.Owner===me&&x.Parent===c.Id);
       if(old){d.entries=d.entries.filter(x=>x!==old);return save(d)}
       e.Parent=c.Id;e.Status='Attending';
     }else if(c.Op==='redeem'){
       const balance=d.jobs.filter(x=>x.Owner===me&&x.Status==='Completed').reduce((n,x)=>n+Math.floor(x.Actual*10+1e-8),0)
        -d.entries.filter(x=>x.Owner===me&&x.Kind==='redeem'&&x.Status!=='Rejected').reduce((n,x)=>n+x.Cost,0);
       valid(Object.hasOwn(d.rewards,c.Text)&&balance>=d.rewards[c.Text],'Insufficient points.');
       e.Text=c.Text;e.Cost=d.rewards[c.Text];
     }else{
       e.Text=text();valid(e.Text.length>=5);
       if(c.Op==='event'){valid(admin);e.Day=date();e.Status='Published'}
     }
     d.entries.unshift(e);return save(d);
   }
   if(['approve','reject','resolve'].includes(c.Op)){
     const row=d.entries.find(x=>x.Id===c.Id);
     valid(admin&&row?.Status==='Pending');
     if(c.Op==='resolve'){valid(row.Kind==='ticket');row.Reply=text();row.Status='Resolved'}
     else{valid(['post','redeem'].includes(row.Kind));row.Status=c.Op==='reject'?'Rejected':row.Kind==='post'?'Published':'Approved'}
     return save(d);
   }
   switch(c.Op){
    case 'book':
     valid(role==='Resident'&&d.areas.includes(c.Area)&&Object.hasOwn(d.rates,c.Material));
     valid(['bKash','Nagad'].includes(c.Method)&&/^01[3-9]\d{8}$/.test(c.Phone)&&c.Address.trim().length>=5,'Check the address and phone number.');
     schedule();p={Id:id(),Owner:me,Area:c.Area,Address:c.Address.trim(),Phone:c.Phone,Day:c.Day,Slot:c.Slot,Material:c.Material,Kg:weight(),Actual:0,Rate:d.rates[c.Material],Method:c.Method,Status:'Requested'};d.jobs.unshift(p);break;
    case 'assign':valid(admin&&pending&&Object.hasOwn(d.drivers,c.Collector)&&p.Owner!==c.Collector);Object.assign(p,{Collector:c.Collector,CollectorName:d.drivers[c.Collector],Status:'Assigned'});break;
    case 'start':valid(driver&&p.Status==='Assigned');p.Status='En route';break;
    case 'miss':valid(driver&&p.Status==='En route');p.Problem=text();p.Status='Missed';break;
    case 'weigh':case 'review':
     valid(c.Op==='weigh'?driver&&p.Status==='En route':admin&&p.Status==='Disputed');p.Actual=weight();p.Status='Weighed';break;
    case 'accept':valid(own&&p.Status==='Weighed');p.Status='Completed';p.Closed=stamp();break;
    case 'cancel':valid(own&&pending);p.Status='Cancelled';break;
    case 'dispute':valid(own&&p.Status==='Weighed');p.Status='Disputed';p.Problem=text();break;
    case 'reschedule':valid(own&&(pending||p.Status==='Missed'));schedule();Object.assign(p,{Status:'Requested',Day:c.Day,Slot:c.Slot,Collector:null,CollectorName:null});break;
    default:throw Error('Unknown action');
   }
   d.changes.push({PickupId:p.Id,State:p.Status,Time:stamp()});save(d);
 }
 return {state,apply,reset:()=>save(seed())};
}
const Demo=typeof window!=='undefined'?createCycle():null;
if(typeof module!=='undefined')module.exports={...createCycle(),createCycle};
