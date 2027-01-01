// Makes docs/ (the folder GitHub Pages serves): the page in dist/ plus what phones and computers need to install it and run it offline.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const here=__dirname,out=path.join(here,'docs');fs.rmSync(out,{recursive:true,force:true});
fs.cpSync(path.join(here,'dist'),out,{recursive:true});fs.cpSync(path.join(here,'app-icons'),path.join(out,'icons'),{recursive:true});
const page=path.join(out,'index.html');let html=fs.readFileSync(page,'utf8');
// The browser itself blocks this page from sending anything to any other site.
html=html.replace('<link rel="stylesheet"',`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="NYS Retire"><meta name="theme-color" content="#183d47">
<link rel="stylesheet"`);
fs.writeFileSync(page,html);
fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify({name:'NYS Teacher Retirement Planner',short_name:'NYS Retire',description:'Unofficial pension and retirement estimates for NYSTRS members.',id:'./',start_url:'./',scope:'./',display:'standalone',background_color:'#ffffff',theme_color:'#183d47',icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png'},{src:'icons/icon-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},null,1));
const list=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(path.join(dir,e.name)):[path.relative(out,path.join(dir,e.name)).split(path.sep).join('/')]);
fs.writeFileSync(path.join(out,'.nojekyll'),''); // GitHub Pages then serves the files as they are.
const files=list(out).filter(f=>!/LICENSE|^\.nojekyll/.test(f)).sort(),hash=crypto.createHash('sha256');files.forEach(f=>hash.update(f).update(fs.readFileSync(path.join(out,f))));
// Online, the newest version is used. Offline, the saved copy is.
fs.writeFileSync(path.join(out,'sw.js'),`const CACHE='nys-planner-${hash.digest('hex').slice(0,12)}',FILES=${JSON.stringify(['./',...files])};
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('nys-planner-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>r.ok?r:Promise.reject()).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?caches.match('./'):Response.error())));});
`);
console.log('docs/ is ready: '+files.length+' files');
