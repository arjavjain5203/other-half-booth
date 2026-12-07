import pg from 'pg';
import {createApi} from './api.js';
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required. Invitations need durable storage.');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:5000,idleTimeoutMillis:20000});
pool.on('error',()=>console.error('Database connection interrupted'));
await pool.query(`CREATE TABLE IF NOT EXISTS other_half_invitations (
 id varchar(24) PRIMARY KEY,
 payload jsonb NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
)`);
await pool.query('CREATE INDEX IF NOT EXISTS other_half_expiry_idx ON other_half_invitations (expires_at)');
const store={
 health:()=>pool.query('SELECT 1'),
 put:(id,value,expiresAt)=>pool.query('INSERT INTO other_half_invitations (id,payload,expires_at) VALUES ($1,$2,$3)',[id,value,expiresAt]),
 get:async(id,now)=>{const {rows}=await pool.query('SELECT payload,expires_at FROM other_half_invitations WHERE id=$1 AND expires_at>$2',[id,new Date(now)]);return rows[0]?{payload:rows[0].payload,expiresAt:rows[0].expires_at.toISOString()}:null;},
 cleanup:now=>pool.query('DELETE FROM other_half_invitations WHERE expires_at<=$1',[new Date(now)])
};
const allowedOrigins=(process.env.ALLOWED_ORIGINS||'https://other-half-booth-three.vercel.app').split(',').map(x=>x.trim());
const server=createApi({store,allowedOrigins});
server.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('Other Half invitation API ready'));
process.on('SIGTERM',()=>{server.close(async()=>{await pool.end();process.exit(0);});setTimeout(()=>process.exit(1),20000).unref();});
