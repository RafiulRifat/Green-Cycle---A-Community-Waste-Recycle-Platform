const db=require('../lib/db.cjs');
db.query(require('fs').readFileSync(__dirname+'/schema.sql','utf8')).then(()=>console.log('Schema ready')).catch(e=>{console.error(e.code);process.exitCode=1}).finally(()=>db.end());
