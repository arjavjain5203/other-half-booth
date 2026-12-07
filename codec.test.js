import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encodeInvite,decodeInvite,validateInvite} from './codec.js';
const image='data:image/jpeg;base64,/9j/AAAA';
const invitation={v:1,left:Array(4).fill(image),caption:'you & me ♡',color:'#f6d8dc',date:'2026-12-07'};
test('invitation survives URL encoding and decoding, including Unicode',async()=>{const token=await encodeInvite(invitation);assert.match(token,/^[zj][A-Za-z0-9_-]+$/);assert.deepEqual(await decodeInvite(token),invitation);});
test('completed strip preserves both halves',async()=>{const completed={...invitation,right:Array(4).fill(image)};assert.deepEqual(await decodeInvite(await encodeInvite(completed)),completed);});
test('truncated links and arbitrary content produce clear errors',async()=>{await assert.rejects(decodeInvite('zbroken'));assert.throws(()=>validateInvite({...invitation,left:['javascript:alert(1)']}));assert.throws(()=>validateInvite({...invitation,right:[]}));});
test('unknown colors and oversized captions are normalized',()=>{const result=validateInvite({...invitation,color:'url(evil)',caption:'x'.repeat(100)});assert.equal(result.color,'#fffaf2');assert.equal(result.caption.length,42);});
