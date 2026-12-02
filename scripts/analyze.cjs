// Size breakdown of a CSS file by top-level selector family
const postcss=require('postcss');const fs=require('fs');
const root=postcss.parse(fs.readFileSync(process.argv[2],'utf8'));
const by={};
root.walkRules(r=>{ if(r.parent.type==='rule')return; const s=r.selector; let k;
 const m=s.match(/\.kern-([a-z]+)/); if(m) k='.kern-'+m[1]; else k=s.replace(/^\.kern /,'').slice(0,40);
 by[k]=(by[k]||0)+r.toString().length;});
Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,+process.argv[3]||25).forEach(([k,v])=>console.log(String(v).padStart(7),k));
