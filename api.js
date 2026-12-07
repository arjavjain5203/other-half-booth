import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {validateInvite} from './codec.js';
const ID=/^[A-Za-z0-9_-]{24}$/;
export function createApi({store,allowedOrigins,now=Date.now,ttlMs=7*86400000,limit=20}){
  const buckets=new Map();
  const json=(res,code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(data));};
  const clean=async()=>{await store.cleanup(now());};
  const cleanup=setInterval(()=>{for(const [ip,b]of buckets)if(b.until<now())buckets.delete(ip);clean().catch(()=>console.error('Invitation cleanup failed'));},60000);cleanup.unref();
  const server=http.createServer(async(req,res)=>{
    const origin=req.headers.origin;
    if(origin){if(!allowedOrigins.includes(origin))return json(res,403,{error:'This website is not allowed to use this photo booth API.'});res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Max-Age','600');res.writeHead(204);return res.end();}
    const path=new URL(req.url,'http://localhost').pathname;
    try{
      if(req.method==='GET'&&path==='/health'){await store.health();return json(res,200,{ok:true});}
      if(req.method==='POST'&&path==='/api/invitations'){
        if(!req.headers['content-type']?.startsWith('application/json'))return json(res,415,{error:'Send an invitation as JSON.'});
        const ip=req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()||req.socket.remoteAddress;
        let bucket=buckets.get(ip);if(!bucket||bucket.until<now()){bucket={count:0,until:now()+3600000};buckets.set(ip,bucket);}
        if(++bucket.count>limit){res.setHeader('Retry-After',String(Math.ceil((bucket.until-now())/1000)));return json(res,429,{error:'You have made lots of invitations. Please try again in an hour.'});}
        let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>750000){json(res,413,{error:'These photos are too large. Please retake your strip.'});req.resume();return;}chunks.push(chunk);}
        let value;try{value=JSON.parse(Buffer.concat(chunks).toString());value=validateInvite(value);}catch{return json(res,400,{error:'This invitation is incomplete or contains unreadable photos.'});}
        await clean();const id=randomBytes(18).toString('base64url');const expiresAt=new Date(now()+ttlMs).toISOString();await store.put(id,value,expiresAt);
        return json(res,201,{id,expiresAt});
      }
      if(req.method==='GET'&&path.startsWith('/api/invitations/')){
        const id=path.slice('/api/invitations/'.length);if(!ID.test(id))return json(res,404,{error:'This invitation could not be found.'});
        const row=await store.get(id,now());if(!row)return json(res,404,{error:'This invitation has expired or could not be found. Ask your person for a new link.'});
        return json(res,200,{invitation:row.payload,expiresAt:row.expiresAt});
      }
      json(res,404,{error:'Not found.'});
    }catch{console.error('Invitation API request failed');if(!res.headersSent)json(res,503,{error:'The photo booth is warming up. Please try again in a moment.'});else res.end();}
  });
  server.on('close',()=>clearInterval(cleanup));server.requestTimeout=20000;server.headersTimeout=15000;
  return server;
}
