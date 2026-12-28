#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{sha,repack}=require('./fixed-asar.cjs');
process.chdir(path.resolve(__dirname,'..'));const lock=require('../fixed-sources.lock.json');
function run(cmd,args){execFileSync(cmd,args,{stdio:'inherit'});}
async function main(){fs.mkdirSync('out/fixed',{recursive:true});fs.mkdirSync('cache',{recursive:true});
for(const [platform,s]of Object.entries(lock.sources)){
 if(!fs.existsSync(s.file)){
  let url=s.url;if(platform==='windows'){const {getDownloadUrl}=require('./fetch-msstore.js');url=await getDownloadUrl(s.updateID,s.revisionNumber,'Retail',s.digest);}
  if(!url)throw Error('Pinned source unavailable; restore cached '+s.file);
  run('curl',['-fL','--retry','3','-o',s.file+'.download',url]);
  if(sha(fs.readFileSync(s.file+'.download'))!==s.sha256)throw Error('Downloaded source hash mismatch: '+platform);
  fs.renameSync(s.file+'.download',s.file);
 }
 if(sha(fs.readFileSync(s.file))!==s.sha256)throw Error('Cached source hash mismatch: '+platform);
 run('python3',['scripts/fixed-package.py','extract-'+platform]);
 for(const archive of ['app','webview']){
 const original=(platform==='windows'?'cache/win-extract/app/resources/app.asar':'cache/linux-extract/data/usr/lib/chatgpt/resources/app.asar').replace(/app.asar$/,archive+'.asar');
 const fixed=`out/fixed/${platform}-${archive}.asar`,report=`out/fixed/${platform}${archive==="app"?"":"-webview"}-patches.json`;
 fs.writeFileSync(report,JSON.stringify(repack(original,fixed),null,2)+'\n');
 run(process.execPath,['scripts/verify-fixed.cjs',original,fixed,report]);
 }
 const artifactReport=execFileSync('python3',['scripts/fixed-package.py',platform],{encoding:'utf8'});
 fs.writeFileSync(`out/fixed/${platform}-artifact.json`,artifactReport);process.stdout.write(artifactReport);
}
run('python3',['scripts/verify-packages.py']);
const artifacts=fs.readdirSync('out/fixed').filter(n=>/\.(zip|deb)$/.test(n));fs.writeFileSync('out/fixed/SHA256SUMS',artifacts.map(n=>sha(fs.readFileSync('out/fixed/'+n))+'  '+n).join('\n')+'\n');
}
main().catch(e=>{console.error(e.message);process.exit(1);});
