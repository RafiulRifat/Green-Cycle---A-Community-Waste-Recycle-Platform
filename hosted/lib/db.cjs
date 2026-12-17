const {Pool}=require('pg');
const connectionString=process.env.DATABASE_URL;
if(!connectionString)throw Error('Missing Green Cycle database');
const url=new URL(connectionString);
url.searchParams.delete('sslmode');
url.searchParams.delete('channel_binding');
module.exports=new Pool({connectionString:url.href,ssl:{rejectUnauthorized:true},max:3,connectionTimeoutMillis:12000,idleTimeoutMillis:5000});
