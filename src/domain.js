import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
export class Fault extends Error { constructor(status,message){super(message);this.status=status;} }
export const scales=Object.freeze({USD:2,EUR:2,GBP:2,INR:2,JPY:0,KWD:3});
export function amount(value){if(typeof value!=='string'||!/^[1-9]\d{0,14}$/.test(value))throw new Fault(400,'amount must be a positive minor-unit integer string (max 15 digits)');return BigInt(value);}
export const fingerprint=p=>createHash('sha256').update(JSON.stringify([p.currency,p.amount,p.beneficiary,p.scenario])).digest('hex');
export const sha=v=>createHash('sha256').update(v).digest('hex');
export function verifySignature(raw,ts,sig,secret,now=Date.now()){if(!/^\d{10}$/.test(ts??'')||Math.abs(Math.floor(now/1000)-Number(ts))>300||!/^[a-f0-9]{64}$/i.test(sig??''))return false;const expected=createHmac('sha256',secret).update(`${ts}.`).update(raw).digest();return timingSafeEqual(expected,Buffer.from(sig,'hex'));}
export function convertMinor(input,from,to,numerator,denominator){const a=amount(input);if(!Object.hasOwn(scales,from)||!Object.hasOwn(scales,to))throw new Fault(400,'currency');const n=amount(numerator),d=amount(denominator);return (a*n*10n**BigInt(scales[to])/(d*10n**BigInt(scales[from]))).toString();}
export function canFinalize(state){return ['submitted','unknown'].includes(state);}
