const fs=require('node:fs');
process.chdir(__dirname+'/..');
const src='../Green Cycle/Content/cycle/';
fs.mkdirSync('public',{recursive:true});
for(const f of ['cycle.css','cycle.js','truck.svg','demo.js'])fs.copyFileSync(src+f,'public/'+f);
fs.copyFileSync(src+'demo.js','lib/engine.cjs');
fs.copyFileSync('client/auth.js','public/auth.js');
fs.copyFileSync(src+'index.html','public/demo.html');
fs.writeFileSync('public/index.html',fs.readFileSync(src+'index.html','utf8').replace('data-mode="demo"','data-mode="hosted" data-state="/api/cycle"').replace('demo.js','auth.js'));
