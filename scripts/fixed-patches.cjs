const acorn=require('acorn');
function walk(n,fn,parents=[]){if(!n||typeof n!=='object')return;if(n.type)fn(n,parents);for(const [k,v] of Object.entries(n)){if(k==='start'||k==='end')continue;for(const c of Array.isArray(v)?v:[v])if(c&&typeof c==='object')walk(c,fn,[...parents,n]);}}
function patch(source,file){const edits=[],counts={i18n:0,locale:0,fast:0,updater:0};
const tree=acorn.parse(source,{ecmaVersion:'latest',sourceType:'module',allowReturnOutsideFunction:true});
walk(tree,(n,parents)=>{
 if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&n.callee.property.name==='get'&&n.arguments[0]?.value==='enable_i18n'){edits.push([n.start,n.end,'true']);counts.i18n++;}
 if(n.type==='Property'&&n.key.name==='localeOverride'&&n.value.type==='Identifier'&&parents.at(-1)?.type==='ObjectPattern'&&parents.at(-1).properties.some(p=>p.key?.name==='initialMessages')&&source.includes('enable_i18n')){edits.push([n.value.end,n.value.end,'="zh-CN"']);counts.locale++;}
 if(n.type==='Property'&&['shouldIncludeUpdater','shouldIncludeSparkle','shouldIncludeWindowsUpdater','shouldIncludeWindowsMsixUpdater','shouldIncludeLinuxPackageUpdater'].includes(n.key.name)&&n.value.type==='ArrowFunctionExpression'){edits.push([n.value.body.start,n.value.body.end,'false']);counts.updater++;}
 if(n.type==='BinaryExpression'&&['===','!=='].includes(n.operator)){
  const lit=n.left.value==='amazonBedrock'?n.left:n.right.value==='amazonBedrock'?n.right:null;
  const gate=source.slice(parents.at(-1).start,parents.at(-1).end);
  if(lit && ['"chatgpt"===e||"personalAccessToken"===e||"amazonBedrock"===e',
             '"chatgpt"!==n&&"personalAccessToken"!==n&&"amazonBedrock"!==n',
             't?.type==="chatgpt"||t?.type==="amazonBedrock"',
             'n.account?.type==="chatgpt"||n.account?.type==="amazonBedrock"'].includes(gate)){
   const other=lit===n.left?n.right:n.left;
   const value=source.slice(other.start,other.end);
   const join=n.operator==='==='?'||':'&&';
   edits.push([n.start,n.end,`(${source.slice(n.start,n.end)}${join}${value}${n.operator}"apiKey"${join}${value}${n.operator}"apikey")`]);
   counts.fast++;
  }

 }
});
edits.sort((a,b)=>b[0]-a[0]);for(const [start,end,value]of edits)source=source.slice(0,start)+value+source.slice(end);
if(edits.length)acorn.parse(source,{ecmaVersion:'latest',sourceType:'module',allowReturnOutsideFunction:true});return {source,counts};}
module.exports={patch};
