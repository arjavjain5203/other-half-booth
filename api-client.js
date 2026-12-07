import {API_BASE} from './config.js';
export async function invitationRequest(path,options={}){
  if(!API_BASE)throw new Error('Short-link sharing is not configured yet.');
  try{
    const response=await fetch(API_BASE+path,{...options,credentials:'omit',signal:AbortSignal.timeout(90000)});
    let body;try{body=await response.json();}catch{throw new Error('The photo booth is starting up. Please try again in a moment.');}
    if(!response.ok)throw new Error(body.error||'Could not open the invitation. Please try again.');return body;
  }catch(error){if(error.name==='TimeoutError'||error.name==='AbortError')throw new Error('The photo booth took too long to wake up. Please try again.');if(error instanceof TypeError)throw new Error('Could not reach the photo booth. Check your connection and try again.');throw error;}
}
