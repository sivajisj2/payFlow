import mysql from 'mysql2/promise';
export const pool=mysql.createPool({uri:process.env.MYSQL_URL??'mysql://payflow:local-password@localhost:3306/payflow',connectionLimit:10,supportBigNumbers:true,bigNumberStrings:true,timezone:'Z'});
export async function tx(fn){for(let i=0;;i++){const c=await pool.getConnection();try{await c.beginTransaction();const v=await fn(c);await c.commit();return v;}catch(e){try{await c.rollback();}catch{}if(!['ER_LOCK_DEADLOCK','ER_LOCK_WAIT_TIMEOUT'].includes(e.code)||i>=2)throw e;}finally{c.release();}await new Promise(r=>setTimeout(r,20*(i+1)+Math.random()*30));}}
export async function one(c,sql,args=[]){return (await c.execute(sql,args))[0][0];}
