const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),acorn=require('acorn');
function load(p){const b=fs.readFileSync(p),json=b.subarray(16,16+b.readUInt32LE(12));const header=JSON.parse(json),base=8+b.readUInt32LE(4),files=new Map();function visit(items,p=''){for(const[n,e]of Object.entries(items)){if(e.files)visit(e.files,p+n+'/');else files.set(p+n,e);}}visit(header.files);return{b,base,files};}
const original=load(process.argv[2]),fixed=load(process.argv[3]),report=JSON.parse(fs.readFileSync(process.argv[4]));const changed=new Set(report.changes.map(e=>e.path));let verified=0;
assert.deepEqual([...original.files.keys()],[...fixed.files.keys()]);
for(const [p,e]of original.files){const f=fixed.files.get(p);if(e.unpacked||e.link){assert.deepEqual(f,e);continue;}const before=original.b.subarray(original.base+Number(e.offset),original.base+Number(e.offset)+e.size),after=fixed.b.subarray(fixed.base+Number(f.offset),fixed.base+Number(f.offset)+f.size);if(!changed.has(p))assert.deepEqual(after,before,p);else{assert.notDeepEqual(after,before,p);acorn.parse(after.toString(),{ecmaVersion:'latest',sourceType:'module',allowReturnOutsideFunction:true});}if(f.integrity)assert.equal(crypto.createHash('sha256').update(after).digest('hex'),f.integrity.hash,p);verified++;}
console.log(JSON.stringify({verifiedPackedFiles:verified,modifiedFiles:changed.size,counts:report.counts}));
// Evaluate the actual transformed login gates for both accepted and rejected providers.
const {patch}=require('./fixed-patches.cjs');
for(const [module,expr]of [['ipV4','value==="amazonBedrock"'],['PAzX','value!=="amazonBedrock"']]){const src=`const modules={${module}(){return ${expr}}}`;const out=patch(src).source;const result=Function('value',out+`;return modules.${module}()`)('apiKey');assert.equal(result,module==='ipV4');assert.equal(Function('value',out+`;return modules.${module}()` )('unknown'),module!=='ipV4');}
assert.match(patch('const x={shouldIncludeUpdater:(e,t)=>someUnknownFunction(e,t)}').source,/=>false/);
console.log('Provider gates and updater behavior passed');
