import {pool,one} from './db.js';
// Durable fake external system; separate autocommit boundary from payment transaction.
export async function send(p){const existing=await status(p.id);if(existing)return existing;const outcome=p.scenario==='failure'?'failed':'succeeded';await pool.execute('INSERT INTO provider_transfers(payment_id,amount,currency,outcome,settled) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE payment_id=payment_id',[p.id,p.amount,p.currency,outcome,outcome==='succeeded']);if(p.scenario==='timeout')throw new Error('simulated timeout after provider commit');return status(p.id);}
export const status=id=>one(pool,'SELECT * FROM provider_transfers WHERE payment_id=?',[id]);
