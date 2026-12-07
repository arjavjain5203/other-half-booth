// Shared payload validation, plus compatibility with legacy URL-fragment invitations.
export function validateInvite(value) {
  if (!value || value.v !== 1 || !Array.isArray(value.left) || value.left.length !== 4) throw new Error('This invitation is incomplete. Ask your person for a new link.');
  const valid = photos => Array.isArray(photos) && photos.length === 4 && photos.every(p => typeof p === 'string' && p.length < 90000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p));
  if (!valid(value.left) || (value.right && !valid(value.right))) throw new Error('These photos could not be read. Ask your person for a new invitation.');
  return {v:1, left:value.left, ...(value.right ? {right:value.right} : {}), caption:typeof value.caption === 'string' ? value.caption.slice(0,42) : '', color:['#fffaf2','#f6d8dc','#dce5d7','#dce4f4'].includes(value.color) ? value.color : '#fffaf2', date:typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date) ? value.date : new Date().toISOString().slice(0,10)};
}
export async function encodeInvite(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(validateInvite(value)));
  const data = typeof CompressionStream !== 'undefined' ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()) : bytes;
  let binary = ''; for (const byte of data) binary += String.fromCharCode(byte);
  return (typeof CompressionStream !== 'undefined' ? 'z' : 'j') + btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export async function decodeInvite(encoded) {
  if (!encoded || encoded.length > 500000 || !/^[zj][A-Za-z0-9_-]+$/.test(encoded)) throw new Error('This invitation link is invalid or was cut short. Try the invitation file instead.');
  try {
    const binary = atob(encoded.slice(1).replaceAll('-','+').replaceAll('_','/'));
    let bytes = Uint8Array.from(binary,c => c.charCodeAt(0));
    if (encoded[0] === 'z') {
      if (typeof DecompressionStream === 'undefined') throw new Error('Please open this invitation in a recent version of Chrome, Safari, or Firefox.');
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
      const chunks = []; let size = 0;
      while (true) { const {done,value} = await reader.read(); if(done)break; size += value.length; if(size > 800000){await reader.cancel();throw new Error('Invitation too large.');} chunks.push(value); }
      bytes = new Uint8Array(size); let offset = 0; for(const chunk of chunks){bytes.set(chunk,offset); offset += chunk.length;}
    }
    return validateInvite(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (error) { if(error.message.startsWith('Please open')) throw error; throw new Error('This invitation could not be opened. The link may have been cut short. Ask for the invitation file.'); }
}
