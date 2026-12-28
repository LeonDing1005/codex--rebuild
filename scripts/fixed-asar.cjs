const fs=require('node:fs'),crypto=require('node:crypto');const {patch}=require('./fixed-patches.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function repack(input,output){const b=fs.readFileSync(input),oldHeader=b.subarray(16,16+b.readUInt32LE(12)),header=JSON.parse(oldHeader),base=8+b.readUInt32LE(4),chunks=[],changes=[],total={i18n:0,locale:0,fast:0,updater:0};let offset=0;
function visit(files,prefix=''){for(const [name,entry]of Object.entries(files)){const path=prefix+name;if(entry.files){visit(entry.files,path+'/');continue;}if(entry.unpacked||entry.link)continue;let data=b.subarray(base+Number(entry.offset),base+Number(entry.offset)+entry.size);
if(path.endsWith('.js')&&(path.startsWith('webview/')||path.startsWith('.vite/'))){const src=data.toString();if(src.includes('enable_i18n')||src.includes('shouldIncludeUpdater')||src.includes('serviceTier')&&src.includes('amazonBedrock')){const result=patch(src,path);for(const k in total)total[k]+=result.counts[k];if(result.source!==src){data=Buffer.from(result.source);changes.push({path,...result.counts});}}}
entry.offset=String(offset);entry.size=data.length;offset+=data.length;chunks.push(data);
if(entry.integrity){const size=entry.integrity.blockSize;entry.integrity.hash=sha(data);entry.integrity.blocks=[];for(let i=0;i<data.length;i+=size)entry.integrity.blocks.push(sha(data.subarray(i,i+size)));}
}}
visit(header.files);for(const key of input.endsWith('webview.asar')?['i18n','locale','fast']:['updater'])if(!total[key])throw Error('Patch target missing: '+key);
const json=Buffer.from(JSON.stringify(header)),payload=(json.length+4+3)&~3,h=Buffer.alloc(payload+4),size=Buffer.alloc(8);h.writeUInt32LE(payload,0);h.writeUInt32LE(json.length,4);json.copy(h,8);size.writeUInt32LE(4,0);size.writeUInt32LE(h.length,4);fs.writeFileSync(output,Buffer.concat([size,h,...chunks]));return{oldHeaderHash:sha(oldHeader),newHeaderHash:sha(json),counts:total,changes};}
module.exports={repack,sha};if(require.main===module)console.log(JSON.stringify(repack(process.argv[2],process.argv[3]),null,2));
