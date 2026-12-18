(()=>{
const menu=document.querySelector('.gc-menu'), nav=document.querySelector('#navigation');
function openMenu(open){nav.classList.toggle('shown',open);menu.setAttribute('aria-expanded',String(open))}
menu.addEventListener('click',()=>openMenu(!nav.classList.contains('shown')));
const more=nav.querySelector('details');
document.addEventListener('click',e=>{
 if(!more.contains(e.target)||e.target.closest('a'))more.open=false;
 if(e.target.closest('a')||(!nav.contains(e.target)&&!menu.contains(e.target)))openMenu(false);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){more.open=false;openMenu(false)}});
const form=document.querySelector('.estimate');if(!form)return;
const select=form.elements.material,kg=form.elements.kg, find=document.querySelector('#find-material');
const items=Array.from(document.querySelectorAll('.material'));
function quote(){
 const key=select.value;
 const rate=Number(items.find(b=>b.dataset.item===key).dataset.rate);
 items.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.item===key)));
 const ok=kg.validity.valid;
 document.querySelector('#total').textContent=ok?'৳'+(kg.valueAsNumber*rate).toLocaleString('en-BD',{maximumFractionDigits:2}):'—';
 document.querySelector('#math').textContent=ok?kg.value+' kg of '+key.toLowerCase()+' × ৳'+rate+'/kg':'Use 0.1 to 200 kg, up to two decimals.';
}
for(const b of items)b.addEventListener('click',()=>{select.value=b.dataset.item;quote();if(matchMedia('(max-width:780px)').matches)form.scrollIntoView({block:'center'})});
find.addEventListener('input',()=>{
 const q=find.value.trim().toLowerCase();
 for(const b of items)b.hidden=!(b.innerText+' '+b.textContent+' '+(b.dataset.item==='Plastic'?'বোতল':'')).toLowerCase().includes(q);
 document.querySelector('#nothing').hidden=items.some(b=>!b.hidden);
});
form.addEventListener('input',quote);window.addEventListener('pageshow',quote);quote();
})();
