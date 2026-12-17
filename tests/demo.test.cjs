const test=require('node:test');
const assert=require('node:assert/strict');
const storage=new Map();
global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
const api=require('../Green Cycle/Content/cycle/demo.js');
const resident=(Op,Id,fields={})=>api.apply('Resident',{Op,Id,...fields});
const admin=(Op,Id,fields={})=>api.apply('Admin',{Op,Id,...fields});
const driver=(Op,Id,fields={})=>api.apply('Collector',{Op,Id,...fields});

test('an assigned collection requires owner approval and cannot pay twice',()=>{
 api.reset();
 const id=api.state('Resident').jobs[0].Id;
 assert.ok(!api.state('Collector').jobs.find(p=>p.Id===id));
 assert.throws(()=>resident('assign',id,{Collector:'c'}));
 admin('assign',id,{Collector:'c'});
 driver('start',id);
 assert.throws(()=>resident('cancel',id));
 driver('weigh',id,{Kg:'6.25'});
 resident('dispute',id,{Text:'Check scale'});
 assert.throws(()=>resident('accept',id));
 admin('review',id,{Kg:'6.75'});
 resident('accept',id);
 assert.throws(()=>resident('accept',id));
 assert.equal(api.state('Resident').jobs[0].Actual,6.75);
});

test('new booking validates phone, slot, method, weight and date',()=>{
 api.reset();
 const request={...api.state('Resident').jobs[0],Slot:'15:00–18:00',Method:'Nagad',Kg:'1.5',Id:''};
 for(const fields of [{Slot:'09:00–12:00'},{Phone:'xxx'},{Day:'2000-01-01'},{Kg:'200.1'},{Kg:'0.001'},{Method:'Cash'},{Area:'Unknown'}]){
  assert.throws(()=>resident('book','',{...request,...fields}));
 }
 resident('book','',request);
 const id=api.state('Resident').jobs[0].Id;
 admin('assign',id,{Collector:'c'});
 driver('start',id);
 driver('miss',id,{Text:'No answer'});
 resident('reschedule',id,{Day:request.Day,Slot:'12:00–15:00'});
 assert.ok(!api.state('Collector').jobs.find(p=>p.Id===id));
 resident('cancel',id);
 assert.equal(api.state('Resident').jobs[0].Status,'Cancelled');
});

test('reservations prevent overspending and rejection restores balance',()=>{
 api.reset();
 resident('redeem','',{Text:'Compost kit'});
 assert.throws(()=>resident('redeem','',{Text:'Steel bottle'}));
 admin('reject',api.state('Admin').entries[0].Id);
 resident('redeem','',{Text:'Steel bottle'});
});

test('tickets stay private and public tips require review',()=>{
 api.reset();
 resident('ticket','',{Text:'Review this ticket'});
 resident('post','',{Text:'Fold the boxes'});
 const id=api.state('Admin').entries[0].Id;
 assert.equal(api.state('Collector').entries.length,2);
 assert.throws(()=>driver('approve',id));
 admin('approve',id);
 assert.equal(api.state('Collector').entries.length,3);
});
