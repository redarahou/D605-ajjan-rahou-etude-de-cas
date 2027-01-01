// Markdown -> PDF avec page de garde, sommaire paginé et schémas SVG intégrés.
// node topdf2.js <md> <pdf> <meta.json>
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {marked}=require('/opt/npm-tools/node_modules/marked');const {chromium}=require('/opt/npm-tools/node_modules/playwright');
const [src,out,metaF]=process.argv.slice(2);const meta=JSON.parse(fs.readFileSync(metaF,'utf8'));
const SCH='/home/claude/d605-ajjan-rahou-etude-de-cas/docs/guides/schemas/';
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const plain=h=>h.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
let md=fs.readFileSync(src,'utf8');const dir=path.dirname(path.resolve(src));
md=md.replace('{{COMMUN}}',()=>fs.existsSync(dir+'/_commun.md')?fs.readFileSync(dir+'/_commun.md','utf8'):'');
let body=marked.parse(md);
body=body.replace(/<img[^>]*src="([^"]+\.(?:jpg|png))"[^>]*alt="([^"]*)"[^>]*>|<img[^>]*alt="([^"]*)"[^>]*src="([^"]+\.(?:jpg|png))"[^>]*>/g,(m,s1,a1,a2,s2)=>{const f=path.resolve(dir,s1||s2),alt=a1||a2;const d=fs.readFileSync(f).toString('base64');const typ=f.endsWith('.png')?'png':'jpeg';const cls=/menu_(admin|rs|tuteur|etudiant|visiteur)\./.test(f)?'fig etroit':(/menu_mobile/.test(f)?'fig mobile':'fig');return `<figure class="${cls}"><img src="data:image/${typ};base64,${d}"><figcaption>${alt}</figcaption></figure>`;});
body=body.replace(/<img[^>]*src="[^"]*?([\w-]+)\.svg"[^>]*>/g,(m,n)=>'<div class="schema">'+fs.readFileSync(SCH+n+'.svg','utf8')+'</div>');
const heads=[];let k=0;
body=body.replace(/<h([123])>([\s\S]*?)<\/h\1>/g,(m,l,t)=>{const id='s'+(++k);heads.push({l:+l,t:plain(t),id});return `<h${l} id="${id}"${l==1?' class="partie"':''}>${t}</h${l}>`;});
const css=`body{font-family:"DejaVu Sans",Arial,sans-serif;font-size:10.5pt;line-height:1.45;color:#1f2937}
h2{color:#1e3a8a;font-size:15pt;border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin-top:22px;break-after:avoid}
h3{color:#1d4ed8;font-size:12pt;break-after:avoid}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt;break-inside:avoid}
th{background:#1e3a8a;color:#fff;text-align:left}th,td{border:1px solid #cbd5e1;padding:4px 6px;vertical-align:top}
tr:nth-child(even) td{background:#f1f5f9}
code{font-family:"DejaVu Sans Mono",monospace;font-size:8.8pt;background:#eef2ff;padding:1px 3px;border-radius:3px}
pre{background:#0f172a;color:#e2e8f0;padding:8px 10px;border-radius:5px;white-space:pre-wrap;word-break:break-all}
pre code{background:none;color:inherit;padding:0}
figure.fig{break-inside:avoid;margin:10px 0 14px;text-align:center}figure.fig img{max-width:100%;max-height:150mm;border:1px solid #cbd5e1;border-radius:4px}figure.etroit img{max-width:45%}figure.mobile img{max-width:55%}figcaption{font-size:8.8pt;color:#475569;font-style:italic;margin-top:4px}
h1.partie{break-before:page;color:#fff;background:#1e3a8a;padding:10px 14px;border-radius:6px;font-size:18pt}
.toc .e1{font-weight:bold;margin-top:12px;color:#1e3a8a;text-transform:uppercase;font-size:10pt}
div.schema{break-inside:avoid;margin:10px 0}div.schema svg{width:100%;height:auto}
blockquote{border-left:4px solid #f59e0b;background:#fffbeb;margin:8px 0;padding:6px 10px}
.toc h1{color:#1e3a8a;font-size:20pt;border-bottom:3px solid #2563eb;padding-bottom:6px;margin-top:0}
.toc a{color:inherit;text-decoration:none;display:flex;align-items:baseline}
.toc .e2{font-weight:bold;margin-top:7px}.toc .e3{padding-left:18px;font-size:9.8pt;color:#334155;margin-top:2px}
.toc .t{flex:none}.toc .d{flex:1;border-bottom:1px dotted #94a3b8;margin:0 5px;transform:translateY(-3px)}.toc .p{flex:none}
.toc{break-after:page}`;
const footer=`<div style="font-size:8px;width:100%;text-align:center;color:#64748b">${esc(meta.titre)} — version ${meta.version} — page <span class="pageNumber"></span> / <span class="totalPages"></span></div>`;
const page=pages=>`<!doctype html><html lang="fr"><meta charset="utf-8"><style>${css}</style><body>
<div class="toc"><h1>Sommaire</h1>${heads.map((h,i)=>`<div class="e${h.l}"><a href="#${h.id}"><span class="t">${esc(h.t)}</span><span class="d"></span><span class="p">${pages?pages[i]:'00'}</span></a></div>`).join('')}</div>
<span style="color:#fff;font-size:1px">ZZDEBUTZZ</span>${body}</body></html>`;
const coverHtml=`<!doctype html><html lang="fr"><meta charset="utf-8"><style>
body{margin:0;font-family:"DejaVu Sans",Arial,sans-serif;color:#0f172a}
.c{height:297mm;box-sizing:border-box;display:flex;flex-direction:column;padding:0}
.bandeau{background:linear-gradient(135deg,#1e3a8a,#4f46e5);color:#fff;padding:38mm 22mm 20mm}
.proj{font-size:12pt;letter-spacing:2px;text-transform:uppercase;opacity:.85}
h1{font-size:30pt;margin:10mm 0 4mm;line-height:1.15}.st{font-size:14pt;opacity:.95}
.corps{flex:1;padding:16mm 22mm}
table{border-collapse:collapse;font-size:11.5pt;width:100%}td{padding:7px 0;border-bottom:1px solid #e2e8f0;vertical-align:top}td.l{width:45mm;color:#64748b}
.pied{padding:10mm 22mm;font-size:9pt;color:#64748b;border-top:4px solid #4f46e5}
</style><body><div class="c"><div class="bandeau"><div class="proj">Plate-forme d'attribution des tuteurs de stage</div>
<h1>${esc(meta.titre)}</h1><div class="st">${esc(meta.soustitre)}</div></div>
<div class="corps"><table>
<tr><td class="l">Projet</td><td>D605 — Étude de cas AJJAN / RAHOU</td></tr>
<tr><td class="l">Éditeurs</td><td>Mohamed Reda RAHOU<br>Issam AJJAN</td></tr>
<tr><td class="l">Version du guide</td><td><b>${meta.version}</b></td></tr>
<tr><td class="l">Date</td><td>${meta.date}</td></tr>
<tr><td class="l">Livrable</td><td>${esc(meta.livrable)}</td></tr>
<tr><td class="l">Application</td><td>version ${esc(meta.appli)}</td></tr>
<tr><td class="l">Guide associé</td><td>${esc(meta.associe)}</td></tr>
</table></div>
<div class="pied">${esc(meta.pied||"Document destiné à l'installation de la plate-forme sur un serveur Windows (Apache Tomcat, service Windows, base Supabase).")}</div></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const opts={format:'A4',printBackground:true,margin:{top:'18mm',bottom:'18mm',left:'16mm',right:'16mm'},displayHeaderFooter:true,headerTemplate:'<div></div>',footerTemplate:footer};
const tmp='/tmp/_contenu.pdf';
await p.setContent(page(null));await p.pdf({...opts,path:tmp});
const n=+execFileSync('pdfinfo',[tmp]).toString().match(/Pages:\s+(\d+)/)[1];
const txt=[];for(let i=1;i<=n;i++)txt.push(execFileSync('pdftotext',['-f',''+i,'-l',''+i,'-layout',tmp,'-']).toString().replace(/\s+/g,' '));
let start=txt.findIndex(t=>t.includes('ZZDEBUTZZ'));const norm=s=>s.replace(/\s+/g,' ').trim();
let cur=start;const pages=heads.map(h=>{const key=norm(h.t).slice(0,45);for(let i=cur;i<n;i++){if(txt[i].includes(key)){cur=i;return i+1;}}return cur+1;});
await p.setContent(page(pages));await p.pdf({...opts,path:tmp});
await p.setContent(coverHtml);await p.pdf({path:'/tmp/_garde.pdf',format:'A4',printBackground:true,margin:{top:'0',bottom:'0',left:'0',right:'0'}});
await b.close();execFileSync('qpdf',['--empty','--pages','/tmp/_garde.pdf','1',tmp,'--',out]);
console.log(out,heads.length,'titres');})();
