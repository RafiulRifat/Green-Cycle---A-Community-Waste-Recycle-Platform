// GitHub Pages for this repository serves the root of main.
// Embed only the five files intended for the public demo.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,'Green Cycle','Content','cycle',name),'utf8').replace(/\r\n/g,'\n');
const truck = Buffer.from(read('truck.svg')).toString('base64');
const style = read('cycle.css').replace('url("truck.svg")','url("data:image/svg+xml;base64,'+truck+'")');
let page = read('index.html').replace('<link rel="stylesheet" href="cycle.css">',()=>'<style>\n'+style+'</style>');
for(const name of ['demo.js','cycle.js']){
 const script=read(name);
 if (/<\/script/i.test(script)) throw Error('Unsafe inline script');
 page=page.replace('<script src="'+name+'"></script>',()=>'<script>\n'+script+'</script>');
}
if (!page.includes('data-mode="demo"') || page.includes('data-mode="account"')) throw Error('Invalid mode');
const output=path.join(root,'index.html');
if(process.argv.includes('--check')){
 if(fs.readFileSync(output,'utf8').replace(/\r\n/g,'\n')!==page)throw Error('Regenerate index.html with node tools/build-demo.cjs');
}else fs.writeFileSync(output,page);
