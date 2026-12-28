import asyncio
from playwright.async_api import async_playwright
I={ # lucide-like icons (24 viewBox)
'shield':'<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/>',
'cap':'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
'list':'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
'gear':'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
'home':'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
'cal':'<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
'file':'<path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.5z"/><path d="M14 2.5v6h6M8 13h8M8 17h6"/>',
'users':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.1.7 3.5 2.8 3.5 5.7"/>',
'sliders':'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
'swap':'<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
'check':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-6"/>',
'contact':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c3 0 5.5 2 5.5 5.5"/>',
'upload':'<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
'layers':'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
'chart':'<path d="M4 4v16h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
'share':'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
'user':'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
'link':'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
'inbox':'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
'history':'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
'flag':'<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
'chev':'<path d="m6 9 6 6 6-6"/>',
'pause':'<path d="M9 5v14M15 5v14"/>','play':'<path d="m7 4 13 8-13 8z"/>','x':'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
'pen':'<path d="M4 20h4L19 9l-4-4L4 16z"/>','eye':'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
'plus':'<path d="M12 5v14M5 12h14"/>','trash':'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>','ban':'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
'clock':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','lock':'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
'ext':'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>','fwd':'<path d="m5 5 7 7-7 7M12 5l7 7-7 7"/>','copy':'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
'mail':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>','send':'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>','info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
'calsm':'<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18"/>',
}
def ic(n,sz=20,c='currentColor'): return f'<svg width="{sz}" height="{sz}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{I[n]}</svg>'
CSS='''*{box-sizing:border-box}body{margin:0;font-family:Inter,sans-serif;color:#0f172a;background:#f8fafc;-webkit-font-smoothing:antialiased}
.menu{width:272px;background:#fff;border-right:1px solid #e2e8f0;padding-bottom:6px}
.brand{display:flex;gap:12px;align-items:center;padding:16px 14px;border-bottom:1px solid #e2e8f0}
.logo{width:40px;height:40px;border-radius:10px;background:#4f46e5;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:15px}
.brand b{display:block;font-size:17px}.brand span{color:#64748b;font-size:12.5px}
.it{display:flex;align-items:center;gap:12px;padding:9px 12px;margin:2px 10px;border-radius:9px;font-size:14.5px;color:#1e293b}
.it.act{background:#eef2ff;color:#3730a3;font-weight:600}
.it.sub{padding-left:32px}.it svg{flex:none;color:#475569}.it.act svg{color:#4338ca}
.grp{display:flex;align-items:center;gap:10px;padding:12px 22px 6px;font-size:14.5px;font-weight:600;color:#334155}
.dot{width:8px;height:8px;border-radius:50%;background:#f97316}.grp .c{margin-left:auto;color:#64748b}
.new{margin-left:auto;font-size:10.5px;background:#dcfce7;color:#166534;padding:2px 7px;border-radius:99px;font-weight:600}
.foot{border-top:1px solid #e2e8f0;margin-top:8px;padding-top:6px}
.page{padding:26px 28px;width:1088px}
h1{font-size:25px;margin:0 0 6px}h2{font-size:18px;margin:0}.lead{color:#475569;margin:0 0 16px;font-size:14px;line-height:1.45;max-width:780px}
.head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
.btn{display:inline-flex;align-items:center;gap:7px;background:#4f46e5;color:#fff;border-radius:8px;padding:9px 15px;font-size:14px;font-weight:600;white-space:nowrap}
.btn.o{background:#fff;color:#334155;border:1px solid #cbd5e1}.btn.t{background:none;color:#4f46e5;padding:6px 8px}.btn.d{background:none;color:#dc2626;padding:6px 8px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:13.5px}th{background:#f1f5f9;color:#475569;text-align:left;font-weight:600;padding:10px 12px;font-size:13px}
td{padding:10px 12px;border-top:1px solid #e2e8f0;vertical-align:top}td small{color:#64748b;display:block;margin-top:2px}
.tag{display:inline-block;font-size:12px;font-weight:600;padding:3px 9px;border-radius:6px;white-space:nowrap}
.g{background:#dcfce7;color:#166534}.b{background:#dbeafe;color:#1e40af}.y{background:#fef3c7;color:#92400e}.r{background:#fee2e2;color:#991b1b}.s{background:#f1f5f9;color:#475569}.v{background:#ede9fe;color:#5b21b6}
.seg{display:inline-flex;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;margin-bottom:14px;background:#fff}.seg span{padding:8px 14px;font-size:13.5px;border-right:1px solid #cbd5e1;color:#334155}.seg span:last-child{border:0}.seg .on{background:#4f46e5;color:#fff;font-weight:600}
.help{color:#64748b;font-size:12.8px;line-height:1.45}.chips span{display:inline-block;background:#f1f5f9;border-radius:5px;padding:2px 6px;font-size:11.5px;margin:1px 2px 1px 0;color:#334155}
.acts{display:flex;gap:2px;color:#64748b}.acts span{width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:6px}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}.field label{font-size:13.5px;font-weight:600;color:#334155}
.inp{border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;font-size:14px;background:#fff;display:flex;justify-content:space-between;align-items:center;gap:6px;min-height:40px}
.inp .ph{color:#94a3b8}.row{display:flex;gap:12px}.row>*{flex:1}
.cb{display:flex;gap:10px;align-items:flex-start;padding:7px 0;font-size:13.5px}.box{width:18px;height:18px;border-radius:4px;border:1.5px solid #94a3b8;flex:none;margin-top:1px;display:flex;align-items:center;justify-content:center}
.box.on{background:#4f46e5;border-color:#4f46e5}.box.dis{background:#c7d2fe;border-color:#c7d2fe}
.msg{border-radius:9px;padding:11px 14px;font-size:13.5px;display:flex;gap:9px;align-items:flex-start;line-height:1.45}.msg.i{background:#e0f2fe;color:#075985}.msg.e{background:#fee2e2;color:#991b1b}.msg.w{background:#fef3c7;color:#92400e}
.steps{display:flex;justify-content:space-between;padding:6px 0 4px}.st{flex:1;text-align:center;font-size:11.5px;color:#64748b;position:relative}
.st i{display:flex;margin:0 auto 6px;width:28px;height:28px;border-radius:50%;border:1.5px solid #cbd5e1;align-items:center;justify-content:center;font-style:normal;font-weight:600;background:#fff;font-size:12.5px;position:relative;z-index:1}
.st.done i{background:#4f46e5;border-color:#4f46e5;color:#fff}.st.cur i{border:2px solid #4f46e5;color:#4f46e5}.st.cur{color:#1e293b;font-weight:600}
.st.ann i{background:#dc2626;border-color:#dc2626;color:#fff}.st.ann{color:#b91c1c;font-weight:600}
.st:not(:last-child):after{content:"";position:absolute;top:14px;left:50%;width:100%;height:1.5px;background:#e2e8f0}
.st.done:not(:last-child):after{background:#a5b4fc}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;font-size:13px;color:#475569;margin:12px 0}
.drawer{width:576px;background:#fff;border-left:1px solid #e2e8f0;box-shadow:-12px 0 30px rgba(15,23,42,.08);padding:22px 24px}
.dh{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}.dh b{font-size:19px}
.mono{font-family:ui-monospace,Menlo,monospace;font-size:13px;background:#f1f5f9;border-radius:6px;padding:9px 11px;flex:1;color:#1e293b;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
'''
def page(body,w): return f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body style="width:{w}px">{body}</body></html>'
def it(n,l,act=False,sub=True,extra=''): return f'<div class="it{" act" if act else ""}{" sub" if sub else ""}">{ic(n)}<span>{l}</span>{extra}</div>'
def grp(l,c='#f97316'): return f'<div class="grp"><span class="dot" style="background:{c}"></span>{l}<span class="c">{ic("chev",16)}</span></div>'
def menu(sub,items,foot=True):
    h=f'<div class="menu"><div class="brand"><div class="logo">TS</div><div><b>Tuteurs de stage</b><span>{sub}</span></div></div>'+it('home','Accueil',sub=False)+items
    if foot: h+='<div class="foot">'+it('user','Mon compte',sub=False)+'</div>'
    return h+'</div>'
SHOTS={}
SHOTS['menu_rs']=(page(menu('Responsable de stage',grp('Pilotage')+''.join(it(n,l) for n,l in [('cal','Campagnes de stage'),('file','Sujets de la campagne'),('users','Tuteurs positionnés'),('sliders','Affectation et calcul'),('swap','Demandes de modification'),('check','Validation finale'),('contact','Étudiants et enseignants'),('upload','Import des enseignants'),('layers','Référentiels'),('chart','Bilans et indicateurs')])+it('share','Gestion des délégations',act=True)),272),'.menu')
SHOTS['menu_tuteur']=(page(menu('Enseignant tuteur · Référent de formation',
  grp('Espace tuteur','#4f46e5')+it('flag','Mes campagnes et préférences')+it('check','Mes sujets affectés')+it('swap','Mes demandes')+
  grp('Espace référent','#4f46e5')+it('link','Lien d’inscription')+it('inbox','Demandes d’inscription')+it('users','Étudiants de ma formation')+it('history','Historique des décisions')+
  grp('Pilotage (délégation)','#0ea5e9')+''.join(it(n,l,act=(l=='Campagnes déléguées')) for n,l in [('cal','Campagnes déléguées'),('file','Sujets de la campagne'),('users','Tuteurs positionnés'),('sliders','Affectation et calcul'),('swap','Demandes de modification'),('check','Validation finale'),('chart','Bilans et indicateurs')])),272),'.menu')
def droits(*d): return '<div class="chips">'+''.join(f'<span>{x}</span>' for x in d)+'</div>'
acts=lambda *a: '<div class="acts">'+''.join(f'<span>{ic(x,17)}</span>' for x in a)+'</div>'
rows=[('Mme Claire Martin','Responsable de stage','Stage PFE 2026/2027 – MIAGE M2','02/02/2027 → 16/02/2027',droits('Consulter','Gérer la campagne','Demandes','Validation finale'),'<span class="tag g">Active</span>','4',acts('pen','pause','x','eye')),
('M. Karim Benali','Enseignant référent','Stage PFE 2026/2027 – MIAGE M2<br>Stage S2 2027 – MIAGE M1','01/03/2027 → 15/03/2027',droits('Consulter','Gérer les sujets','Affectation'),'<span class="tag b">À venir</span>','0',acts('pen','pause','x','eye')),
('Mme Sophie Leroy','Enseignant tuteur','Stage S2 2027 – MIAGE M1','10/01/2027 → 31/01/2027',droits('Consulter'),'<span class="tag y">Suspendue</span>','1',acts('pen','play','x','eye')),
('M. Paul Durand','Responsable de stage','Stage PFE 2025/2026 – MIAGE M2','05/05/2026 → 20/05/2026',droits('Consulter','Gérer la campagne','Affectation'),'<span class="tag s">Expirée</span>','12',acts('eye'))]
tb=''.join(f'<tr><td><b>{a}</b><small>{b}</small></td><td>{c}</td><td style="white-space:nowrap">{d}</td><td style="width:210px">{e}</td><td>{f}</td><td style="text-align:center">{g}</td><td>{h}</td></tr>' for a,b,c,d,e,f,g,h in rows)
SHOTS['delegations']=(page(f'''<div class="page"><div class="head"><div><h1>Gestion des délégations</h1><p class="lead">Confiez temporairement la gestion de vos campagnes à un autre responsable de stage, un enseignant référent ou un tuteur, par exemple pendant une absence. Toutes les actions du délégataire sont tracées.</p></div><span class="btn">{ic("plus",16)}Nouvelle délégation</span></div>
<div class="seg"><span>Actives (1)</span><span>À venir (1)</span><span>Suspendues (1)</span><span>Expirées / révoquées (1)</span><span class="on">Toutes (4)</span></div>
<div class="card" style="overflow:hidden"><table><tr><th>Délégataire</th><th>Campagnes</th><th>Période</th><th>Droits</th><th>État</th><th>Actions tracées</th><th></th></tr>{tb}</table></div>
<p class="help" style="margin-top:12px">Non délégables : création, suppression et annulation de campagne, création de délégations (pas de sous-délégation), référentiels et gestion des comptes. Le délégataire accède aux campagnes déléguées depuis son menu « Pilotage » pendant la période définie.</p></div>''',1088),'body')
cbs=[('Consulter',True,'Toujours accordé : campagne, sujets, tuteurs, affectations, demandes, bilans.',True),('Gérer la campagne',True,'Modifier les dates, changer de phase.',False),('Gérer les sujets',False,'Modifier les sujets déposés.',False),('Affectation',False,'Poids, calcul, ajustements manuels.',False),('Demandes',True,'Traiter les demandes de modification des tuteurs.',False),('Validation finale',True,'Prononcer la validation finale.',False)]
cbh=''.join(f'<div class="cb"><span class="box{" dis" if d else (" on" if o else "")}">{ic("check",12,"#fff") if o else ""}</span><div><b style="font-weight:600">{l}</b><div class="help">{t}</div></div></div>' for l,o,t,d in cbs)
SHOTS['delegation_form']=(page(f'''<div class="drawer"><div class="dh"><b>Nouvelle délégation</b><span style="color:#64748b">{ic("x",20)}</span></div>
<div class="field"><label>Délégataire *</label><div class="inp">Mme Claire Martin <span class="help">Responsable de stage</span>{ic("chev",16)}</div></div>
<div class="field"><label>Campagnes concernées *</label><div class="inp"><span><span class="tag s">Stage PFE 2026/2027 – MIAGE M2</span></span>{ic("chev",16)}</div></div>
<div class="row"><div class="field"><label>Du *</label><div class="inp">02/02/2027 {ic("calsm",16)}</div></div><div class="field"><label>Au (inclus) *</label><div class="inp">16/02/2027 {ic("calsm",16)}</div></div></div>
<div class="field"><label>Droits accordés</label>{cbh}<div><span class="btn t">Tous les droits</span><span class="btn t">Consultation seule</span></div></div>
<div class="field"><label>Motif / consignes</label><div class="inp" style="min-height:70px;align-items:flex-start">Congé du 2 au 16 février : traiter les demandes en attente et prononcer la validation finale.</div></div>
<p class="help">Le délégataire est notifié. Vous pouvez modifier, suspendre ou révoquer la délégation à tout moment.</p>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn o">Annuler</span><span class="btn">Enregistrer</span></div></div>''',576),'.drawer')
def steps(n,ann=None,date=''):
    L=['Initialisation','Soumission ouverte','Soumission clôturée','Affectation lancée','Validation des tuteurs ouverte','Validation des tuteurs clôturée','Validation finale']
    h='<div class="steps">'
    for k,l in enumerate(L):
        if ann is not None:
            if k<ann: h+=f'<div class="st done"><i>✓</i>{l}</div>'
            elif k==ann: h+=f'<div class="st ann"><i>✕</i>Annulée le {date}</div>'; break
        else:
            cls='done' if k<n else ('cur' if k==n else '')
            h+=f'<div class="st {cls}"><i>{"✓" if k<n else k+1}</i>{l}</div>'
    return h+'</div>'
crow=[('Stage PFE 2026/2027 – MIAGE M2','MIAGE M2, E-MIAGE M2 · PFE 2026/2027','<span class="tag g">Soumission ouverte</span>','42 <small style="display:inline">(+3 brouillons)</small>','14','—',True),
('Stage S2 2027 – MIAGE M1','MIAGE M1 · S2 2027','<span class="tag s">Initialisation</span>','0','5','—',False),
('Stage Mi-saison E-MIAGE M2','E-MIAGE M2 · S1 2027','<span class="tag r">Annulée</span>','7','3','—',False),
('Stage PFE 2025/2026 – MIAGE M2','MIAGE M2 · PFE 2025/2026','<span class="tag v">Validation finale</span>','39','13','100 %',False)]
ctb=''.join(f'<tr style="{"background:#eef2ff" if s else ""}"><td><b>{a}</b>{"<div style=margin-top:4px><span class=\'tag b\'>Délégation de M. Durand</span></div>" if a.startswith("Stage S2") else ""}</td><td class="help">{b}</td><td>{c}</td><td>{d}</td><td>{e}</td><td>{f}</td></tr>' for a,b,c,d,e,f,s in crow)
SHOTS['campagnes']=(page(f'''<div class="page"><div class="head"><div><h1>Campagnes de stage</h1><p class="lead">Vos campagnes, leur statut et leur cycle de vie. Vous n'accédez jamais aux campagnes d'un autre responsable.</p></div><span class="btn">{ic("plus",16)}Nouvelle campagne</span></div>
<div class="card" style="overflow:hidden;margin-bottom:16px"><table><tr><th>Campagne</th><th>Niveau · période</th><th>Statut</th><th>Sujets</th><th>Tuteurs validés</th><th>Taux d'affectation</th></tr>{ctb}</table></div>
<div class="card" style="padding:18px 20px"><div class="head" style="align-items:center;margin-bottom:12px"><h2>Stage PFE 2026/2027 – MIAGE M2</h2><div><span class="btn t">{ic("pen",15)}Modifier</span><span class="btn d">{ic("ban",15)}Annuler la campagne</span></div></div>
{steps(1)}
<div class="help" style="margin-bottom:6px">Formations et niveaux : <b>MIAGE M2</b> (principal), <b>E-MIAGE M2</b></div><div class="grid"><div>Soumission : <b>05/01/2027 → 31/01/2027</b> <span class="help">(clôture prévisionnelle)</span></div><div>Lancement de l'affectation : <b>—</b></div><div>Validation des tuteurs : <b>08/02/2027 → 19/02/2027</b></div><div>Validation finale : <b>—</b></div></div>
<p class="help" style="display:flex;gap:6px;align-items:center">{ic("clock",15)} Clôture automatique de la soumission à la fin du 31/01/2027 (date prévisionnelle, modifiable). Prolonger la date rouvre la soumission tant que le calcul n'est pas lancé.</p>
<span class="btn">{ic("fwd",15)}Clôturer la soumission maintenant</span></div>
<div class="card" style="padding:18px 20px;margin-top:16px"><div class="head" style="align-items:center;margin-bottom:12px"><h2>Stage Mi-saison E-MIAGE M2</h2></div>
{steps(0,ann=2,date="20/12/2026")}
<div class="msg e" style="margin-top:10px">{ic("ban",17)}<span>Campagne annulée le 20/12/2026 18:42 (à l’étape « Soumission des sujets de stage ouverte »). Motif : regroupement avec la campagne PFE.</span></div></div></div>''',1088),'body')
SHOTS['lien_inscription']=(page(f'''<div class="page" style="width:900px"><h1>Lien d'inscription des étudiants</h1><p class="lead">Communiquez ce lien à vos étudiants (e-mail, Moodle, ENT). Leurs demandes arriveront dans « Demandes d'inscription ».</p>
<div class="card" style="padding:16px 18px">''' + ''.join(f'<div style="display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;margin-bottom:8px"><div><b style="font-size:14px">{l}</b><div class="mono" style="background:none;padding:2px 0;color:#475569">https://tuteurs-stage.univ.fr/inscription?formation={c}</div></div><div class="acts" style="color:#4f46e5"><span>{ic("copy",17)}</span><span>{ic("mail",17)}</span><span>{ic("ext",17)}</span></div></div>' for l,c in [('Master MIAGE (présence)','M-MIAGE'),('E-MIAGE (formation à distance)','E-MIAGE')]) + f'''<p class="help" style="margin-bottom:0"><span style="vertical-align:-2px">{ic("copy",14)}</span> copie le lien · <span style="vertical-align:-2px">{ic("mail",14)}</span> copie un message prêt à envoyer aux étudiants · le lien d'une formation ouvre le formulaire avec cette formation déjà choisie.</p></div></div>''',900),'body')
SHOTS['parametres_email']=(page(f'''<div class="page" style="width:1000px"><h1>Paramètres</h1><p class="lead">Envoi des e-mails de la plate-forme : serveur SMTP de l’établissement et modèles des messages.</p>
<div class="row" style="align-items:flex-start;gap:16px"><div class="card" style="padding:18px 20px"><h2 style="margin-bottom:14px">Serveur d'envoi des e-mails (SMTP) <span class="tag g" style="margin-left:6px">Actif</span></h2>
<div class="field"><label>Modèle</label><div class="inp">SMTP de la faculté {ic("chev",16)}</div></div>
<div class="row"><div class="field" style="flex:2"><label>Hôte *</label><div class="inp">smtp.u-picardie.fr</div></div><div class="field"><label>Port *</label><div class="inp">587</div></div></div>
<div class="row"><div class="field"><label>Sécurité</label><div class="inp">STARTTLS {ic("chev",16)}</div></div><div class="field"><label>Identifiant</label><div class="inp">tuteurs-stage</div></div></div>
<div class="field"><label>Mot de passe / clé SMTP</label><div class="inp"><span class="ph">•••••••• (enregistré chiffré, jamais réaffiché)</span></div></div>
<div class="row"><div class="field" style="flex:1.4"><label>Adresse d'expédition *</label><div class="inp">tuteurs-stage@u-picardie.fr</div></div><div class="field"><label>Nom d'expéditeur</label><div class="inp">Tuteurs de stage – UPJV</div></div></div>
<div class="field"><label>Envoyer un e-mail de test à</label><div style="display:flex;gap:10px"><div class="inp" style="flex:1">admin@u-picardie.fr</div><span class="btn o">{ic("send",15)}Tester</span></div></div>
<p class="help">Dernier test : 23/12/2026 18:10 – envoi réussi.</p><div style="display:flex;justify-content:flex-end"><span class="btn">Enregistrer</span></div></div>
<div class="card" style="padding:18px 20px"><h2 style="margin-bottom:14px">Modèles d'e-mails</h2>
<div class="field"><label>Modèle</label><div class="inp">Invitation (création du compte) {ic("chev",16)}</div></div>
<div class="field"><label>Objet *</label><div class="inp">Votre accès à la plate-forme des tuteurs de stage</div></div>
<div class="field"><label>Titre *</label><div class="inp">Bienvenue {{{{prenom}}}}</div></div>
<div class="field"><label>Texte *</label><div class="inp" style="min-height:96px;align-items:flex-start;line-height:1.5">Votre inscription pour la formation {{{{formation}}}} est acceptée. Cliquez sur le bouton pour définir votre mot de passe.</div></div>
<div class="field"><label>Libellé du bouton *</label><div class="inp">Définir mon mot de passe</div></div>
<p class="help">Variables : {{{{prenom}}}}, {{{{formation}}}}, {{{{lien}}}}, {{{{motif}}}}</p><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="btn t">Revenir au modèle par défaut</span><span class="btn o">Aperçu</span><span class="btn">Enregistrer</span></div></div></div></div>''',1000),'body')

# ---------- formulaire de campagne (multi-niveaux)
SHOTS['campagne_form']=(page(f'''<div class="drawer" style="width:640px"><div class="dh"><b>Nouvelle campagne</b><span style="color:#64748b">{ic("x",20)}</span></div>
<div class="field"><label>Titre *</label><div class="inp">Stage PFE 2026/2027 – Masters M2</div></div>
<div class="field"><label>Formations et niveaux * <span class="help" style="font-weight:400">(un ou plusieurs)</span></label>
<div class="inp" style="flex-wrap:wrap;justify-content:flex-start"><span class="tag b">Master MIAGE – MIAGE M2 ✕</span><span class="tag b">E-MIAGE – E-MIAGE M2 ✕</span><span class="tag b">Master Informatique – M2 ✕</span><span style="margin-left:auto">{ic("chev",16)}</span></div>
<div class="card" style="margin-top:4px;padding:6px 0;box-shadow:0 6px 18px rgba(15,23,42,.08)">''' + ''.join(f'<div class="cb" style="padding:6px 12px"><span class="box{" on" if o else ""}">{ic("check",12,"#fff") if o else ""}</span><span>{l}</span></div>' for l,o in [('E-MIAGE – E-MIAGE M1',False),('E-MIAGE – E-MIAGE M2',True),('Master MIAGE – MIAGE M1',False),('Master MIAGE – MIAGE M2',True),('Master Informatique – M2',True)]) + f'''</div>
<p class="help" style="margin:4px 0 0">Le premier couple choisi est le niveau principal. Les étudiants de toutes ces formations voient la campagne ; non modifiable une fois la soumission ouverte.</p></div>
<div class="field"><label>Période académique *</label><div class="inp">PFE 2026/2027 {ic("chev",16)}</div></div>
<div class="row"><div class="field"><label>Ouverture de la soumission *</label><div class="inp">05/01/2027 {ic("calsm",16)}</div></div><div class="field"><label>Clôture de la soumission * <span class="help">(prévisionnelle)</span></label><div class="inp">31/01/2027 {ic("calsm",16)}</div></div></div>
<div class="row"><div class="field"><label>Ouverture validation tuteurs</label><div class="inp">08/02/2027 {ic("calsm",16)}</div></div><div class="field"><label>Clôture validation tuteurs <span class="help">(prévisionnelle)</span></label><div class="inp">19/02/2027 {ic("calsm",16)}</div></div></div>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn o">Annuler</span><span class="btn">Créer la campagne</span></div></div>''',640),'.drawer')

# ---------- positionnement du tuteur
def seg(opts, on=None, dis=()):
    return '<div class="seg" style="margin:0">'+''.join(f'<span class="{"on" if o==on else ""}" style="{"opacity:.35" if o in dis else ""};padding:6px 11px">{o}</span>' for o in opts)+'</div>'
def val(lib, n, on=None, dis=(), grise=False, rang=None):
    st='opacity:.45' if grise else ''
    r=f'<div class="inp" style="min-height:34px;padding:5px 9px;width:96px;font-size:13px">{rang or "Rang"} {ic("chev",14)}</div>' if rang is not None else ''
    return f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e2e8f0;{st}"><span style="flex:1">{lib} <span class="help">· {n}</span></span>{seg(["—","Souhaité","Uniquement","Exclu"],on,dis)}{r}</div>'
ALL=("Souhaité","Uniquement","Exclu")
SHOTS['positionnement']=(page(f'''<div class="page" style="width:1000px"><h1>Mes campagnes et préférences</h1><p class="lead">Positionnez-vous sur les campagnes ouvertes : capacité, disponibilité et préférences pour chaque critère.</p>
<div class="card" style="padding:16px 18px;margin-bottom:12px"><div class="head" style="align-items:center"><div><h2>Stage PFE 2026/2027 – E-MIAGE M2</h2><p class="help" style="margin:4px 0 0">Brouillon : non pris en compte tant qu'il n'est pas validé.</p></div><span class="btn t">{ic("pen",15)}Capacité et disponibilité</span></div>
<div style="display:flex;gap:28px;margin-top:10px;font-size:13px;color:#475569"><div>Capacité <b style="display:block;font-size:17px;color:#0f172a">3 sujet(s)</b></div><div>Disponibilité <b style="display:block;font-size:17px;color:#0f172a">01/02/27 → 31/08/27</b></div><div>Critères traités <b style="display:block;font-size:17px;color:#0f172a">6 / 8</b></div></div>
<div style="height:6px;background:#e2e8f0;border-radius:4px;margin-top:10px"><div style="width:75%;height:6px;background:#4f46e5;border-radius:4px"></div></div></div>
<div class="card" style="padding:14px 18px;margin-bottom:12px"><div class="head" style="align-items:center"><div><h2 style="font-size:16px">Type de stage</h2><p class="help" style="margin:2px 0 0">Poids 15</p></div><label class="cb"><span class="box"></span>Indifférent</label></div>
{val("Projet de fin d’études","10 sujet(s)","Uniquement")}{val("Alternance","1 sujet(s)",None,ALL)}{val("Stage professionnel","2 sujet(s)",None,ALL)}
<p class="help" style="margin:8px 0 0">Une seule valeur « Uniquement » par critère : les autres valeurs sont grisées.</p></div>
<div class="card" style="padding:14px 18px;margin-bottom:12px"><div class="head" style="align-items:center"><div><h2 style="font-size:16px">Niveau de formation</h2><p class="help" style="margin:2px 0 0">Poids 5</p></div><label class="cb"><span class="box"></span>Indifférent</label></div>
<p class="help" style="margin:0 0 4px">{ic("info",14)} Critère fixé par la campagne : sa valeur est présélectionnée, les autres valeurs sont hors campagne.</p>
{val("E-MIAGE M2","13 sujet(s)","Souhaité")}{val("E-MIAGE M1","hors campagne",None,ALL,True)}{val("MIAGE M2","hors campagne",None,ALL,True)}{val("MIAGE M1","hors campagne",None,ALL,True)}
<div style="display:flex;justify-content:flex-end;margin-top:8px"><span class="btn" style="padding:6px 12px;font-size:13px">Enregistrer ce critère</span></div></div>
<div class="card" style="padding:14px 18px;margin-bottom:12px"><div class="head" style="align-items:center"><div><h2 style="font-size:16px">Domaine et sous-domaine du sujet</h2><p class="help" style="margin:2px 0 0">Poids 35 · 3 choix max</p></div><label class="cb"><span class="box"></span>Indifférent</label></div>
<p class="help" style="margin:0 0 4px">{ic("info",14)} Rang des valeurs « Souhaité » : 1er choix = 100 % du poids du critère, 2e = 70 %, 3e = 40 %, souhaité sans rang = 30 %. Le rang ne compare que les valeurs de ce critère ; « Uniquement » compte comme un 1er choix.</p>
{val("Développement informatique › Web","3 sujet(s)","Souhaité",rang="1er choix")}{val("Développement informatique › Backend","1 sujet(s)","Souhaité",rang="2e choix")}{val("Intelligence artificielle › Data Science","1 sujet(s)","Exclu",rang="")}</div>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn o">{ic("upload",15)}Enregistrer tout</span><span class="btn" style="opacity:.5">{ic("check",15,"#fff")}Valider mon positionnement</span></div>
<p class="help" style="text-align:right">Enregistrez les critères modifiés (« Enregistrer tout » ou critère par critère) avant de valider.</p></div>''',1000),'body')

# ---------- ajout exceptionnel d'un sujet
SHOTS['ajout_exceptionnel']=(page(f'''<div class="drawer" style="width:640px"><div class="dh"><b>Ajouter un sujet (force majeure)</b><span style="color:#64748b">{ic("x",20)}</span></div>
<div class="msg i" style="margin-bottom:14px">{ic("info",17)}<span>Validation finale prononcée : choisissez le tuteur ; l’affectation sera validée immédiatement, sans rouvrir la campagne.</span></div>
<div class="field"><label>Stagiaire(s) * <span class="help" style="font-weight:400">(un seul, ou deux pour un binôme)</span></label><div class="inp" style="justify-content:flex-start"><span class="tag b">Youssef El Amrani (26100013) ✕</span><span style="margin-left:auto">{ic("chev",16)}</span></div></div>
<div class="field"><label>Motif de l'ajout exceptionnel *</label><div class="inp" style="min-height:60px;align-items:flex-start">Hospitalisation pendant toute la période de soumission (certificat médical transmis au secrétariat).</div></div>
<div class="field"><label>Tuteur *</label><div class="inp">Claire Martin – 3/4 {ic("chev",16)}</div></div>
<h3 style="margin:6px 0 10px;font-size:15px">Sujet</h3>
<div class="field"><label>Titre *</label><div class="inp">Plateforme web de réservation touristique</div></div>
<div class="row"><div class="field"><label>Type de stage *</label><div class="inp">Projet de fin d’études {ic("chev",16)}</div></div><div class="field"><label>Secteur *</label><div class="inp">Tourisme, hôtellerie… {ic("chev",16)}</div></div></div>
<div class="row"><div class="field"><label>Lieu – ville *</label><div class="inp">Tétouan</div></div><div class="field"><label>Pays *</label><div class="inp">MA</div></div></div>
<p class="help">Le sujet est figé d'emblée, sans confirmation des stagiaires ; il est marqué « Ajout exceptionnel » et les stagiaires sont notifiés.</p>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn o">Annuler</span><span class="btn">Enregistrer</span></div></div>''',640),'.drawer')


# ---------- préférences d'un tuteur (consultation par le responsable)
def tg(t,txt): 
    cls={'S':'g','I':'b','N':'r','X':'s','W':'y'}[t]; return f'<span class="tag {cls}" style="margin:2px 4px 2px 0">{txt}</span>'
crit=[('Domaine et sous-domaine du sujet',35,[tg('S','Souhaité : Développement informatique › Web (1er choix)'),tg('S','Souhaité : Développement informatique › Backend (2e choix)')]),
('Secteur d’activité',20,[tg('S','Souhaité : Entreprise de services du numérique (ESN) (1er choix)'),tg('S','Souhaité : Édition de logiciels et SaaS (2e choix)')]),
('Type de stage',15,[tg('X','Indifférent')]),('Lieu du stage',15,[tg('S','Souhaité : 80 (1er choix)'),tg('S','Souhaité : 60 (2e choix)')]),
('Niveau de formation',5,[tg('X','Indifférent')]),('Formation (spécialité)',5,[tg('X','Indifférent')]),('Durée du stage',0,[tg('I','Uniquement : entre 4 et 6')]),('Entreprise d’accueil',0,[tg('N','Exclu : nexaconseil')])]
body=''.join(f'<div style="padding:10px 0;border-bottom:1px solid #e2e8f0"><div style="display:flex;justify-content:space-between"><b>{n}</b><span class="help">Poids {p}</span></div><div style="margin-top:6px">{"".join(v)}</div></div>' for n,p,v in crit)
SHOTS['preferences_tuteur']=(page(f'''<div class="drawer" style="width:640px"><div class="dh"><b>Préférences de Claire Martin</b><span style="color:#64748b">{ic("x",20)}</span></div>
<p class="help" style="margin-top:0">Consultation seule. Capacité 4 sujet(s) · disponibilité 01/02/2027 → 31/08/2027 · validé le 23/12/2026 20:36</p>{body}</div>''',640),'.drawer')

# ---------- menus colorés (une couleur par espace, comme l'application)
CSS+=""".cm{width:272px;background:linear-gradient(180deg,#f3f3fe 0%,#fff 38%);border-right:1px solid #e2e8f0;padding-bottom:6px}
.cm .logo{background:linear-gradient(135deg,#6366f1,#8b5cf6 55%,#0ea5e9);box-shadow:0 4px 12px rgba(99,102,241,.35)}
.cm .acc{display:flex;align-items:center;gap:12px;padding:10px 12px;margin:10px 10px 4px;border-radius:9px;font-size:14.5px;font-weight:600;background:#e6e7fd;color:#3730a3}.cm .acc svg{color:#6366f1}
.pan{margin:6px 10px 6px 10px;border-left:3px solid var(--g);border-radius:0 10px 10px 0}
.pan .ph{display:flex;align-items:center;gap:10px;padding:10px 12px;font-size:14.5px;font-weight:600;border-radius:0 10px 10px 0;background:color-mix(in srgb,var(--g) 9%,transparent);color:color-mix(in srgb,var(--g) 78%,#0f172a)}
.pan .ph svg{color:var(--g)}.pan .ph .c{margin-left:auto}
.pan .mi{display:flex;align-items:center;gap:12px;padding:8px 12px 8px 22px;margin:2px 0 2px 4px;border-radius:8px;font-size:14px;color:#1e293b}
.pan .mi svg{flex:none;color:color-mix(in srgb,var(--g) 80%,#64748b)}
.pan .mi.act{background:color-mix(in srgb,var(--g) 16%,transparent);font-weight:600;color:color-mix(in srgb,var(--g) 85%,#0f172a)}.pan .mi.act svg{color:var(--g)}
.cm .foot{border-top:1px solid #e2e8f0;margin-top:8px;padding:10px 22px;display:flex;gap:10px;align-items:center;font-size:14.5px}
"""
def pan(l,icn,col,items,act=None):
    return f'<div class="pan" style="--g:{col}"><div class="ph">{ic(icn)}<span>{l}</span><span class="c">{ic("chev",16)}</span></div>'+''.join(f'<div class="mi{" act" if l2==act else ""}">{ic(n)}<span>{l2}</span></div>' for n,l2 in items)+'</div>'
def cmenu(sub,body):
    return f'<div class="cm"><div class="brand"><div class="logo">TS</div><div><b>Tuteurs de stage</b><span>{sub}</span></div></div><div class="acc">{ic("home")}<span>Accueil</span></div>{body}<div class="foot">{ic("user")}<span>Mon compte</span></div></div>'
PIL=[('cal','Campagnes de stage'),('file','Sujets de la campagne'),('users','Tuteurs positionnés'),('sliders','Affectation et calcul'),('swap','Demandes de modification'),('check','Validation finale'),('contact','Étudiants et enseignants'),('upload','Import des enseignants'),('layers','Référentiels'),('chart','Bilans et indicateurs'),('share','Gestion des délégations')]
SHOTS['menu_rs']=(page(cmenu('Responsable de stage',pan('Pilotage','compass' if 'compass' in I else 'sliders','#16a34a',PIL,'Gestion des délégations')),272),'.cm')
SHOTS['menu_tuteur']=(page(cmenu('Enseignant tuteur · Référent',
  pan('Espace tuteur','users','#2563eb',[('flag','Mes campagnes et préférences'),('check','Mes sujets affectés'),('swap','Mes demandes')])+
  pan('Espace référent','contact','#7c3aed',[('link','Lien d’inscription'),('inbox','Demandes d’inscription'),('users','Étudiants de ma formation'),('history','Historique des décisions')])+
  pan('Pilotage (délégation)','share','#0284c7',[(n,l) for n,l in PIL[:6]]+[('chart','Bilans et indicateurs')],'Sujets de la campagne')),272),'.cm')
SHOTS['menu_admin']=(page(cmenu('Administrateur',pan('Administration','shield','#475569',[('shield','Utilisateurs et rôles'),('upload','Import des enseignants'),('cap','Formations et référents'),('list','Journal d’audit'),('gear','Paramètres')],'Utilisateurs et rôles')),272),'.cm')
SHOTS['menu_etudiant']=(page(cmenu('Étudiant',pan('Mon stage','file','#0d9488',[('cal','Ma campagne de stage'),('file','Mon sujet de stage'),('list','Suivi de mon dossier'),('user','Mon tuteur'),('inbox','Aide et contacts')],'Mon sujet de stage')),272),'.cm')
SHOTS['menu_visiteur']=(page(cmenu('Visiteur (non inscrit)',pan('Accès public','link','#6366f1',[('file','Demander une inscription'),('user','Se connecter')],'Demander une inscription')),272),'.cm')

# ---------- écran Affectation et calcul, avec la légende de la méthode de calcul
poids=[('Type de stage',15),('Domaine et sous-domaine du sujet',35),('Secteur d’activité de l’entreprise',20),('Lieu du stage',15),('Niveau de formation',5),('Formation (spécialité)',5),('Durée du stage',0),('Entreprise d’accueil',0)]
rows=''.join(f'<tr><td>{n}</td><td style="width:140px"><div class="inp" style="min-height:32px;padding:5px 10px;width:90px">{p}</div></td></tr>' for n,p in poids)
kpi=lambda l,v:f'<div class="card" style="padding:12px 14px;margin-bottom:10px"><div class="help">{l}</div><div style="font-size:24px;font-weight:700;margin-top:4px">{v}</div></div>'
aff=[('Plateforme de paiement mobile','Sophie Laurent','1er choix','92,5'),('Refonte du SI RH','Karim Benali','2e choix','71,0'),('Data lake logistique','Claire Dumont','1er choix','77,0')]
arows=''.join(f'<tr><td><b>{a}</b></td><td><div class="inp" style="min-height:32px;padding:5px 10px;width:170px">{b}{ic("chev",14)}</div></td><td>{c}</td><td>{d}</td><td>Automatique</td><td><span class="tag s">Proposée</span></td></tr>' for a,b,c,d in aff)
co=''.join(f'<span style="display:inline-block;background:#f1f5f9;border-radius:6px;padding:2px 8px;font-size:12px;margin:2px 4px 2px 0">{x} <b>{y}</b></span>' for x,y in [('1er choix','100 %'),('2e choix','70 %'),('3e choix','40 %'),('Souhaité sans rang','30 %'),('Uniquement','100 %'),('Domaine parent','× 85 %')])
leg=f"""<div class="card" style="padding:14px 18px;margin-top:14px"><div style="display:flex;gap:7px;align-items:center;font-weight:600;font-size:14.5px;color:#0f172a">{ic('info',17)} Méthode de calcul <span style="margin-left:auto;color:#64748b">{ic('chev',15)}</span></div>
<ol style="margin:8px 0 0;padding-left:18px;font-size:12.8px;color:#64748b;line-height:1.5">
<li style="margin-bottom:6px"><b style="color:#0f172a">Filtrage</b> : un couple sujet / tuteur est écarté si le sujet a une valeur <i>Exclue</i> par le tuteur, s'il n'a pas la valeur <i>Uniquement</i> du tuteur, ou si le stage sort de sa disponibilité. Seuls les positionnements validés comptent.</li>
<li style="margin-bottom:6px"><b style="color:#0f172a">Score</b> = Σ (poids du critère × coefficient du meilleur choix satisfait) :<div style="margin:5px 0">{co}</div>Le rang ne compare que les valeurs d'un même critère ; l'importance entre critères vient des poids ci-dessus (0 = simple filtre).</li>
<li><b style="color:#0f172a">Affectation optimale</b> (flot à coût minimal) : d'abord le maximum de sujets affectés, puis le meilleur score total, puis l'équilibre de charge entre tuteurs, sans dépasser la capacité déclarée (dépassement possible seulement en ajustement manuel, avec motif).</li></ol></div>"""
SHOTS['affectation']=(page(f"""<style>.aff td{{vertical-align:middle}}</style><div class="page aff"><div class="head"><div><h1>Affectation et calcul</h1><p class="lead">Stage PFE 2026/2027 - MIAGE M2</p></div><span class="tag v" style="font-size:13px;padding:6px 10px">Affectation automatique lancée</span></div>
<div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1"><div class="card" style="padding:16px 18px"><h2 style="font-size:16px">Poids des critères pour cette campagne</h2><p class="help">Initialisés avec les poids par défaut du catalogue. Un poids à 0 garde le critère comme simple filtre (uniquement / exclu).</p>
<div class="card" style="overflow:hidden"><table><tr><th>Critère</th><th>Poids</th></tr>{rows}</table></div><p class="help" style="margin-bottom:0">Total : <b>95</b> · règles fixes : capacité (jamais dépassée sans dérogation), disponibilité.</p></div>{leg}</div>
<div class="card" style="width:270px;padding:16px 18px"><h2 style="font-size:16px;margin-bottom:12px">Dernier calcul</h2>{kpi('Sujets affectés','42 / 42')}{kpi('1ers choix','64 %')}{kpi('Choix 1 à 3','88 %')}{kpi('Dépassements','0')}<p class="help" style="margin:0">Exécuté le 05/11/2026 à 09:12 · 3 tuteurs en brouillon ignorés.</p></div></div>
<div class="card" style="overflow:hidden;margin-top:16px"><table><tr><th>Sujet</th><th>Tuteur proposé</th><th>Rang satisfait</th><th>Score</th><th>Origine</th><th>Statut</th></tr>{arows}</table></div></div>""",1088),'.page')
# ---------- passage de niveau
CSS+=""".modal{width:560px;background:#fff;border-radius:14px;box-shadow:0 20px 50px rgba(15,23,42,.18);padding:20px 22px;border:1px solid #e2e8f0}
.ck{width:18px;height:18px;border-radius:4px;border:1.5px solid #94a3b8;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle}.ck.on{background:#4f46e5;border-color:#4f46e5}
"""
def ck(on): return f'<span class="ck{" on" if on else ""}">{ic("check",12,"#fff") if on else ""}</span>'
SHOTS['niveau_etudiant']=(page(f"""<div class="page" style="width:1000px"><h1>Ma campagne de stage</h1><p class="lead">Calendrier de la campagne de votre niveau de formation et état de votre sujet.</p>
<div class="card" style="padding:16px 18px;margin-bottom:14px"><div class="head" style="align-items:center"><div><h2>Mon niveau d'études</h2><p class="help" style="margin:4px 0 0">E-MIAGE – <b>E-MIAGE M1</b> · vous voyez les campagnes de stage de ce niveau.</p></div></div>
<div class="msg i" style="margin-top:12px">{ic("info",17)}<span>Demande en attente : passage en <b>E-MIAGE – E-MIAGE M2</b> (envoyée le 02/09/2027). Votre niveau reste inchangé jusqu'à la décision du référent de la formation.</span></div>
<span class="btn t" style="margin-top:6px;color:#475569">Annuler ma demande</span></div>
<div style="display:flex;justify-content:center;padding:6px 0 4px"><div class="modal"><div class="dh" style="margin-bottom:10px"><b style="font-size:17px">Demander un changement de niveau</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">Par exemple à la rentrée, pour passer de M1 à M2. Le référent de la formation choisie vérifie vos résultats puis valide ou refuse la demande.</p>
<div class="field"><label>Formation</label><div class="inp">E-MIAGE {ic("chev",16)}</div></div>
<div class="field"><label>Niveau demandé</label><div class="inp">E-MIAGE M2 {ic("chev",16)}</div></div>
<div class="field"><label>Commentaire (facultatif)</label><div class="inp" style="min-height:52px;align-items:flex-start">M1 validé en juin 2027</div></div>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn t" style="color:#475569">Annuler</span><span class="btn">{ic("send",15,"#fff")}Envoyer la demande</span></div></div></div></div>""",1000),'.page')

dem=[(True,'Inès Bernard','ines.bernard@etud.example.org · 26100021','Changement de niveau','E-MIAGE – E-MIAGE M1 →','E-MIAGE – E-MIAGE M2','02/09/2027 10:14',True),
(True,'Hugo Petit','hugo.petit@etud.example.org · 26100022','Changement de niveau','E-MIAGE – E-MIAGE M1 →','E-MIAGE – E-MIAGE M2','02/09/2027 11:02',False),
(False,'Lina Morel','lina.morel@etud.example.org · 26100023','Changement de niveau','Master MIAGE – MIAGE M1 →','E-MIAGE – E-MIAGE M2','03/09/2027 09:40',False),
(False,'Nathan Roux','nathan.roux@example.org · 26100030','Inscription','','E-MIAGE – E-MIAGE M1','03/09/2027 16:25',False)]
drows=''.join(f'<tr style="{"background:#eef2ff" if act else ""}"><td>{ck(c)}</td><td><b>{n}</b><small>{m}</small></td><td><span class="tag {"b" if t.startswith("Ch") else "s"}">{t}</span></td><td>{f"<small style=margin:0>{o}</small>" if o else ""}{v}</td><td>{dt}</td></tr>' for c,n,m,t,o,v,dt,act in dem)
SHOTS['demandes_niveau']=(page(f"""<style>.dn td{{vertical-align:middle}}</style><div class="page dn"><h1>Demandes d'inscription</h1><p class="lead">Demandes d'inscription et de changement de niveau des étudiants pour les formations dont vous êtes référent (E-MIAGE).</p>
<div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1"><div style="display:flex;gap:12px;align-items:center;margin-bottom:10px"><span class="btn" style="padding:7px 12px;font-size:13px">{ic("check",15,"#fff")}Accepter la sélection (2)</span><span class="help">Cochez les demandes à valider en une fois ; chaque demande est contrôlée individuellement.</span></div>
<div class="card" style="overflow:hidden"><table><tr><th style="width:38px">{ck(False)}</th><th>Étudiant</th><th>Demande</th><th>Niveau demandé</th><th>Reçue le</th></tr>{drows}</table></div></div>
<div class="card" style="width:330px;padding:16px 18px"><h2 style="font-size:17px">Inès Bernard</h2><p class="help">ines.bernard@etud.example.org · 26100021</p>
<div style="margin:6px 0"><span class="tag b">E-MIAGE</span> <span class="tag s">E-MIAGE M2</span></div>
<p class="help" style="color:#334155">Niveau actuel : <b>E-MIAGE – E-MIAGE M1</b> → demandé : <b>E-MIAGE – E-MIAGE M2</b></p>
<p class="help">Commentaire de l'étudiant : « M1 validé en juin 2027 »</p>
<div class="msg i" style="font-size:12.5px">{ic("info",16)}<span>Vérifiez les résultats de l'étudiant avant d'accepter. À l'acceptation, son niveau courant change : il voit les campagnes de ce niveau ; ses sujets passés restent inchangés.</span></div>
<div class="field" style="margin-top:12px"><label>Motif du refus</label><div class="inp" style="min-height:56px"><span class="ph">Ex. : numéro étudiant introuvable</span></div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn o" style="color:#dc2626;border-color:#fca5a5">Refuser</span><span class="btn">{ic("check",15,"#fff")}Accepter</span></div></div></div></div>""",1088),'.page')

etu=[(True,'Inès Bernard','26100021','E-MIAGE','E-MIAGE M1','E-MIAGE M1','Aucun sujet'),(True,'Hugo Petit','26100022','E-MIAGE','E-MIAGE M1','E-MIAGE M1','Aucun sujet'),
(False,'Sarah Lopez','26100024','E-MIAGE','E-MIAGE M1','E-MIAGE M1','Aucun sujet'),(True,'Malik Benali','26100025','E-MIAGE','E-MIAGE M1','—','Aucun sujet')]
erows=''.join(f'<tr><td>{ck(c)}</td><td><b>{n}</b></td><td>{num}</td><td>{f}</td><td>{nv}</td><td>{dn}</td><td><small style="margin:0">{sj}</small></td><td><span class="tag g">Actif</span></td></tr>' for c,n,num,f,nv,dn,sj in etu)
SHOTS['changement_groupe']=(page(f"""<style>.cg td{{vertical-align:middle}}</style><div class="page cg"><h1>Étudiants de ma formation</h1><p class="lead">Les comptes sont conservés d'une année sur l'autre : un étudiant ne refait pas de demande d'inscription.</p>
<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px"><div class="inp" style="width:280px"><span class="ph">Nom, e-mail ou numéro</span></div><span class="btn" style="padding:7px 12px;font-size:13px">Changer le niveau (3)</span><span class="help">Cochez les étudiants concernés après vérification de leurs résultats.</span></div>
<div class="card" style="overflow:hidden"><table><tr><th style="width:38px">{ck(False)}</th><th>Étudiant</th><th>N° étudiant</th><th>Formation</th><th>Niveau actuel</th><th>Dernier niveau connu</th><th>Sujet en cours</th><th>Compte</th></tr>{erows}</table></div>
<div style="display:flex;justify-content:center;margin-top:16px"><div class="modal" style="width:600px"><div class="dh" style="margin-bottom:10px"><b style="font-size:17px">Changement de niveau groupé</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">3 étudiant(s) sélectionné(s). Choisissez le niveau cible ; changez la formation pour les étudiants qui basculent dans une autre formation.</p>
<div class="row"><div class="field"><label>Formation cible</label><div class="inp">Master MIAGE {ic("chev",16)}</div></div><div class="field"><label>Niveau cible</label><div class="inp">MIAGE M2 {ic("chev",16)}</div></div></div>
<div class="field"><label>Commentaire (facultatif)</label><div class="inp" style="min-height:48px;align-items:flex-start">Jury de juin 2027 : poursuite en Master MIAGE</div></div>
<div class="msg w">{ic("info",17)}<span>Vous n'êtes pas référent de cette formation : une demande sera transmise à son référent, qui la validera. Le niveau des étudiants ne change qu'à sa validation.</span></div>
<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px"><span class="btn t" style="color:#475569">Annuler</span><span class="btn">{ic("check",15,"#fff")}Appliquer</span></div></div></div></div>""",1088),'.page')

# ---------- 24/12 : sujets sans tuteur, traitement des contestations
def rad(on): return f'<span style="width:18px;height:18px;border-radius:50%;border:{"6px solid #4f46e5" if on else "1.5px solid #94a3b8"};display:inline-block;flex:none;margin-top:2px"></span>'
mes=[('Application mobile de suivi de chantiers','BTP Services','Lina Morel','1er choix','Proposée'),('Plateforme de paiement mobile','Fintech Lab','Hugo Petit','2e choix','Proposée')]
mrows=''.join(f'<tr><td><b>{a}</b><small>{b}</small></td><td>{c}</td><td>{d}</td><td><span class="tag s">{e}</span></td><td style="text-align:right"><span class="btn o" style="padding:5px 10px;font-size:12.5px">Contester</span></td></tr>' for a,b,c,d,e in mes)
lib=[('Stage PFE Chez Microsoft','73DB7F6A · Microsoft France','Stage de fin d’études · Informatique › Data · Issy-les-Moulineaux (92130) · 02/03/2027 → 28/08/2027',False,1),
     ('Refonte du portail client','A41C09D2 · Assurances du Nord','Alternance · Informatique › Web · Lille (59000) · 07/09/2026 → 31/08/2027',True,0)]
lrows=''.join(f'<div style="display:flex;gap:14px;align-items:center;padding:11px 0;border-top:1px solid #e2e8f0"><div style="flex:1"><b>{t}</b> <span class="help">· {c}</span><div class="help" style="margin-top:3px">{d}</div></div>'+(f'<span class="tag b">Proposition envoyée</span>' if env else f'<span class="btn o" style="padding:6px 11px;font-size:12.5px">{ic("user",14)} Proposer d’encadrer</span><span class="help">{n} proposition(s) en cours</span>')+'</div>' for t,c,d,env,n in lib)
SHOTS['mes_sujets_affectes']=(page(f"""<style>.ms td{{vertical-align:middle}}</style><div class="page ms"><h1>Mes sujets affectés</h1><p class="lead">Sujets proposés par l’algorithme pour la campagne STAGE PFE 2026/2027 - Multi formations.</p>
<div class="msg i">{ic("info",17)}<span><b>Validation des tuteurs ouverte</b> jusqu’au <b>dimanche 27 décembre 2026</b>. Contestez une affectation avant cette date si besoin ; sans retour de votre part, la proposition fait foi.</span></div>
<div class="msg w" style="margin-top:8px">{ic("info",17)}<span>Avant l’ouverture, le bandeau rappelle : « La validation des tuteurs n’est pas encore ouverte. Ouverture prévue le vendredi 25 décembre 2026, clôture prévue le dimanche 27 décembre 2026. »</span></div>
<div class="card" style="overflow:hidden;margin-top:14px"><table><tr><th>Sujet</th><th>Stagiaire</th><th>Rang satisfait</th><th>Statut</th><th></th></tr>{mrows}</table></div>
<div class="card" style="padding:14px 18px;margin-top:14px"><h2 style="font-size:16px">{ic("inbox",17)} Sujets sans tuteur (2)</h2><p class="help" style="margin:4px 0 6px">Ces sujets n’ont pas trouvé de tuteur au calcul. Vous pouvez proposer d’en encadrer un (motif obligatoire) ; le responsable de stage arbitre si plusieurs tuteurs se proposent.</p>{lrows}</div>
<p class="help" style="margin-top:10px">{ic("info",14)} L’écran se met à jour automatiquement (temps réel et vérification toutes les 20 s).</p></div>""",1088),'.page')

def opt(on,titre,detail,delta,dep=''):
    return f'<div class="card" style="display:flex;gap:10px;padding:10px 12px;margin-bottom:8px;{"border-color:#4f46e5" if on else ""}">{rad(on)}<div><b style="font-size:13.5px">{titre}</b><div class="help" style="margin:3px 0 0">{detail}</div><div class="help" style="margin:2px 0 0">Impact sur le score : <b style="color:{"#dc2626" if delta.startswith("-") else "#16a34a"}">{delta}</b>{dep}</div></div></div>'
grid=[('24/12/26 10:41','Mohamed Reda RAHOU','Application mobile de suivi de chantiers','Retrait','En attente',True),('24/12/26 10:12','Issam AJJAM','Stage PFE Chez Microsoft','Encadrer un sujet sans tuteur','Acceptée',False)]
grows=''.join(f'<tr><td class="help">{a}</td><td>{b}</td><td><b>{c}</b></td><td>{d}</td><td><span class="tag {"s" if p else "g"}">{e}</span></td><td>'+(f'<span class="btn" style="padding:5px 10px;font-size:12.5px">Traiter</span>' if p else '<span class="btn t" style="padding:5px 8px;font-size:12.5px;color:#475569">Voir</span>')+'</td></tr>' for a,b,c,d,e,p in grid)
SHOTS['traitement_contestation']=(page(f"""<style>.tc td{{vertical-align:middle}}</style><div class="page tc" style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1"><h1>Demandes de modification</h1><p class="lead">Contestations et propositions des tuteurs : cliquez sur « Traiter », comparez les solutions simulées puis acceptez ou refusez.</p>
<div class="card" style="overflow:hidden"><table><tr><th>Date</th><th>Tuteur</th><th>Sujet</th><th>Demande</th><th>Statut</th><th></th></tr>{grows}</table></div></div>
<div class="card" style="width:440px;padding:16px 18px"><div class="dh"><b style="font-size:17px">Traiter la demande</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p style="margin:8px 0 2px;font-size:13.5px"><b>Mohamed Reda RAHOU</b> — Retrait sur « Application mobile de suivi de chantiers »</p><p class="help" style="margin-top:2px">Indisponible au second semestre.</p>
<h2 style="font-size:14.5px;margin:10px 0 2px">Solutions recommandées</h2><p class="help" style="margin:0 0 6px">Meilleur score et moins de dépassements de capacité.</p>
{opt(True,'Issam AJJAM reprend le sujet (1/2)','Application mobile… → Issam AJJAM (score 61,5)','-12,0')}
<h2 style="font-size:14.5px;margin:10px 0 2px">Autres tuteurs positionnés (4)</h2><p class="help" style="margin:0 0 6px">Le tuteur choisi reprend le sujet contesté ; hors préférences ou au-delà de sa capacité si besoin (dérogation tracée).</p>
{opt(False,'Claire MARTIN reprend « Application mobile… » (4/4, capacité dépassée)','Application mobile… → Claire MARTIN (score 40,0) · Dérogation','-33,5',' · 1 dépassement de capacité')}
{opt(False,'Julien LEROY reprend « Application mobile… » (3/3, capacité dépassée) – hors de ses préférences','Application mobile… → Julien LEROY (score 0) · Dérogation','-73,5',' · 1 dépassement de capacité')}
<h2 style="font-size:14.5px;margin:10px 0 2px">Laisser le sujet sans tuteur</h2>
{opt(False,'Laisser « Application mobile… » sans tuteur','Les tuteurs positionnés sont prévenus et peuvent se proposer ; vous arbitrez ensuite leurs propositions.','-73,5')}
<div class="field" style="margin-top:8px"><label>Commentaire (envoyé au tuteur)</label><div class="inp" style="min-height:44px"></div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn o" style="color:#dc2626;border-color:#fca5a5">Refuser</span><span class="btn">{ic("check",15,"#fff")}Accepter la solution</span></div></div></div>""",1180),'.page')

SHOTS['prolongation_validation']=(page(f"""<div class="page" style="width:900px"><h1>Campagnes de stage</h1><p class="lead">STAGE PFE 2026/2027 - Multi formations · <span class="tag s">5 – Validation des tuteurs clôturée</span></p>
<div class="card" style="padding:14px 18px"><p class="help" style="margin-top:0">{ic("info",14)} Tant que la validation finale n’est pas exécutée, vous pouvez rouvrir la validation des tuteurs.</p>
<div style="display:flex;gap:10px"><span class="btn">Validation finale {ic("chev",15,"#fff")}</span><span class="btn o">Rouvrir la validation (prolongation)</span></div></div>
<div style="display:flex;justify-content:center;margin-top:16px"><div class="modal"><div class="dh" style="margin-bottom:10px"><b style="font-size:17px">Rouvrir la validation des tuteurs</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">Tant que la validation finale n’est pas exécutée, vous pouvez prolonger la validation : la campagne repasse en « Validation des tuteurs ouverte », les tuteurs affectés sont notifiés et peuvent de nouveau contester ou proposer d’encadrer un sujet sans tuteur.</p>
<div class="field"><label>Nouvelle date de clôture *</label><div class="inp">03/01/2027 {ic("cal",16)}</div></div><p class="help">Clôture automatique à la fin de ce jour, ou manuelle avant.</p>
<div style="display:flex;justify-content:flex-end;gap:10px"><span class="btn t" style="color:#475569">Annuler</span><span class="btn">Rouvrir la validation</span></div></div></div></div>""",900),'.page')

# ---------- 24/12 soir : filtres, entreprise, retrait de tuteur, mobile
I['building']='<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h3a1 1 0 0 1 1 1v11M3 21h18M8 7h4M8 11h4M8 15h4"/>'
I['phone']='<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'
I['pin']='<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'
I['minus']='<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 11h6"/>'
I['menu']='<path d="M3 6h18M3 12h18M3 18h18"/>'
I['bell']='<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'
def sel(t,w=None): return f'<div class="inp" style="min-height:36px;padding:6px 10px;{f"width:{w}px;" if w else ""}display:flex;justify-content:space-between;align-items:center"><span>{t}</span>{ic("chev",14)}</div>'
def pag(t): return f'<div style="display:flex;justify-content:center;align-items:center;gap:14px;padding:10px;font-size:12.5px;color:#475569;border-top:1px solid #e2e8f0">{t}<span>‹ <b style="background:#eef2ff;color:#4338ca;padding:2px 8px;border-radius:6px">1</b> 2 ›</span>{sel("10",58)}</div>'

pers=[('LEFEBVRE Adam','26200001','Licence pro – CDAWM','Application web de gestion des réservations','Nadia BENSALEM'),('MOREAU Chloé','26200002','Licence pro – CDAWM','Application web de gestion des réservations','Nadia BENSALEM'),('BOUAZZA Rayan','26200003','Licence pro – CDAWM','Refonte du site vitrine et du back-office','Julien LEROY'),('CHERIF Yanis','26200009','Licence pro – CDAWM','Audit de sécurité du réseau interne','Karim HADDAD')]
prows=''.join(f'<tr><td><b>{a}</b><small>{a.split()[1].lower()}.{a.split()[0].lower()}@etud.example.org</small></td><td>{b}</td><td class="help">{c}</td><td>{d}<small>Stage PFE License 2026/2027</small></td><td>{e}</td><td><span class="tag g">Actif</span></td></tr>' for a,b,c,d,e in pers)
SHOTS['personnes_filtres']=(page(f"""<style>.pf td{{vertical-align:middle}}</style><div class="page pf"><h1>Étudiants et enseignants</h1><p class="lead">Consultez et corrigez les données des étudiants et des enseignants.</p>
<div style="display:flex;gap:18px;border-bottom:1px solid #e2e8f0;margin-bottom:12px;font-size:14px"><b style="border-bottom:2px solid #4f46e5;padding:8px 2px;color:#4338ca">Étudiants (12 / 32)</b><span style="padding:8px 2px;color:#64748b">Enseignants (14)</span></div>
<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">{sel("2026-2027",150)}{sel("Licence pro INSSET",190)}{sel("Tous les niveaux",150)}{sel("Tous les référents",160)}{sel("Tous les tuteurs",150)}<div class="inp" style="min-height:36px;width:200px"><span class="ph">Nom, e-mail ou numéro</span></div><span class="btn t">Effacer les filtres</span></div>
<div class="card" style="overflow:hidden"><table><tr><th>Nom</th><th>N° étudiant</th><th>Formation · niveau actuel</th><th>Sujet de la période</th><th>Tuteur</th><th>État</th></tr>{prows}</table>{pag("1–10 sur 12")}</div></div>""",1088),'.page')

SHOTS['fiche_entreprise']=(page(f"""<div class="page" style="width:640px;align-items:center"><div class="modal" style="width:600px"><div class="dh" style="margin-bottom:6px"><b style="font-size:17px">Entreprise · Kalio Software</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">Sujet A795D425 · « Mise en place d’une chaîne CI/CD pour une application SaaS »</p>
<div style="border-top:1px solid #e2e8f0;padding:10px 0"><div class="help" style="margin:0 0 4px;font-weight:600">{ic("building",15)} Entreprise d’accueil</div><b>Kalio Software</b><div>18 rue Nationale</div><div>59000 Lille (FR)</div><div style="display:flex;gap:18px;margin-top:4px;color:#4338ca">{ic("mail",14)} contact@entreprise7.example.org <span>{ic("phone",14)} +33300000007</span></div></div>
<div style="border-top:1px solid #e2e8f0;padding:10px 0"><div class="help" style="margin:0 0 4px;font-weight:600">{ic("user",15)} Référent dans l’entreprise</div><b>Référent entreprise 7</b><div style="display:flex;gap:18px;margin-top:4px;color:#4338ca">{ic("mail",14)} referent7@entreprise.example.org <span>{ic("phone",14)} +33600000007</span></div></div>
<div style="border-top:1px solid #e2e8f0;padding:10px 0"><div class="help" style="margin:0 0 4px;font-weight:600">{ic("pin",15)} Lieu du stage</div><div>18 rue Nationale</div><div>59000 Lille (FR)</div><div class="help" style="margin:2px 0 0">Du 12/04/2027 au 18/06/2027</div></div>
<div style="display:flex;justify-content:flex-end"><span class="btn o">Fermer</span></div></div></div>""",640),'.page')

tut=[('Nadia BENSALEM','Informatique','3','Validé','3 / 3',False),('Thomas GIRAUD','Informatique','3','Retiré par le responsable','0 / 3',True),('Claire MARTIN','Informatique','2','Validé','2 / 2',False),('Julien LEROY','Informatique','2','Validé','2 / 2',False)]
trows=''.join(f'<tr><td><b>{a}</b></td><td>{b}</td><td>{c}</td><td>'+(f'<span class="tag" style="background:#fee2e2;color:#b91c1c">{d}</span><small>24/12/26 · Arrêt maladie jusqu’à fin mars</small>' if r else f'<span class="tag g">{d}</span>')+f'</td><td>{e}</td><td style="text-align:right;color:#64748b">{ic("eye",16)} '+(ic("history",16) if r else f'<span style="color:#dc2626">{ic("minus",16)}</span>')+'</td></tr>' for a,b,c,d,e,r in tut)
SHOTS['retrait_tuteur']=(page(f"""<style>.rt td{{vertical-align:middle}}</style><div class="page rt"><h1>Tuteurs positionnés</h1><p class="lead">Seuls les positionnements validés sont pris en compte par l’algorithme d’affectation.</p>
<div style="display:flex;gap:16px;align-items:flex-start"><div class="card" style="overflow:hidden;flex:1"><table><tr><th>Tuteur</th><th>Département</th><th>Capacité</th><th>Positionnement</th><th>Charge</th><th></th></tr>{trows}</table></div>
<div class="modal" style="width:430px"><div class="dh" style="margin-bottom:8px"><b style="font-size:16px">Retirer Thomas GIRAUD de la campagne</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">En cas d’absence : le tuteur est exclu du calcul et des propositions ; ses demandes en attente sont refusées ; il est prévenu. Réintégration possible avant la validation finale.</p>
<div class="field"><label>Motif *</label><div class="inp" style="min-height:44px">Arrêt maladie jusqu’à fin mars</div></div>
<div class="field"><label>Ses 3 sujet(s) affecté(s)</label><div style="display:flex;gap:8px;align-items:center;font-size:13.5px">{rad(True)} Les confier en une fois à un autre tuteur</div><div style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin-top:6px">{rad(False)} Les laisser sans tuteur (les tuteurs pourront se proposer)</div></div>
<div class="field"><label>Remplaçant *</label>{sel("Karim HADDAD · 2 / 2 sujet(s)")}</div>
<div class="field"><label>Motif de dérogation * <span class="help">(capacité du remplaçant dépassée)</span></label><div class="inp" style="min-height:40px">Accord du tuteur pour 3 sujets supplémentaires</div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn t" style="color:#475569">Annuler</span><span class="btn" style="background:#dc2626">Retirer de la campagne</span></div></div></div></div>""",1180),'.page')

# Trois écrans de téléphone
def tel(titre, corps):
    return f"""<div style="width:390px;border:10px solid #0f172a;border-radius:42px;background:#f8fafc;overflow:hidden;box-shadow:0 14px 34px rgba(15,23,42,.25)">
<div style="height:30px;display:flex;justify-content:space-between;align-items:center;padding:0 22px;font-size:12px;font-weight:600"><span>21:11</span><span>● ● ●</span></div>
<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:#fff;border-bottom:1px solid #e2e8f0">{ic("menu",20)}<b style="flex:1">{titre}</b>{ic("bell",19)}<span style="width:30px;height:30px;border-radius:50%;background:#e2e8f0;display:inline-flex;align-items:center;justify-content:center;font-size:12px">RL</span></div>
<div style="padding:12px 10px;height:690px;overflow:hidden">{corps}</div></div>"""
etapes=['Initialisation','Soumission ouverte','Soumission clôturée','Affectation lancée','Validation des tuteurs ouverte','Validation des tuteurs clôturée','Validation finale']
st=''.join(f'<div style="display:flex;gap:12px;align-items:center;padding:5px 0;position:relative"><span style="width:28px;height:28px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:600;{"background:#4f46e5;color:#fff" if i==6 else "background:#fff;border:1px solid #cbd5e1;color:#475569"};z-index:1">{i+1}</span><span style="font-size:13.5px;{"font-weight:700;color:#3730a3" if i==6 else ""}">{e}</span></div>' for i,e in enumerate(etapes))
ecran1=f"""<div style="display:flex;flex-direction:column;gap:8px">{sel("2026-2027 (3)")}{sel("En cours et terminées")}<a style="font-size:12.5px;color:#4338ca;text-decoration:underline">Afficher les campagnes annulées (1)</a>
<div class="card" style="padding:12px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:15px">Stage PFE License 2026/2027</b><span class="tag b">Validation finale</span></div><div class="help" style="margin:2px 0 6px">Licence pro – CDAWM · 2026-2027</div>
<div style="position:relative;padding-left:0"><div style="position:absolute;left:13px;top:18px;bottom:18px;border-left:2px solid #e2e8f0"></div>{st}</div>
<div class="help" style="margin:8px 0 0">Dépôt des sujets : <b>du 23/12 au 24/12/2026</b></div><p style="margin:8px 0;font-size:13.5px">Mon sujet : <b>Application web de gestion des réservations</b> <span class="tag g">Validé</span></p>
<div style="display:flex;gap:8px"><span class="btn" style="flex:1;justify-content:center">Voir mon tuteur</span><span class="btn o" style="flex:1;justify-content:center">Suivi</span></div></div></div>"""
cartes=''.join(f'<div class="card" style="padding:9px 12px;margin-bottom:8px;font-size:13px">'+''.join(f'<div style="display:flex;gap:8px;padding:3px 0"><span style="flex:0 0 38%;font-size:11.5px;font-weight:600;color:#64748b">{k}</span><span>{v}</span></div>' for k,v in d)+'</div>' for d in [
  [('Étudiant','<b>Inès BERNARD</b>'),('Demande','<span class="tag b">Changement de niveau</span>'),('Niveau demandé','E-MIAGE M1 → E-MIAGE M2'),('Reçue le','02/09/2027 10:14')],
  [('Étudiant','<b>Hugo PETIT</b>'),('Demande','<span class="tag b">Changement de niveau</span>'),('Niveau demandé','E-MIAGE M1 → E-MIAGE M2'),('Reçue le','02/09/2027 11:02')],
  [('Étudiant','<b>Nathan ROUX</b>'),('Demande','<span class="tag s">Inscription</span>'),('Niveau demandé','E-MIAGE M1'),('Reçue le','03/09/2027 16:25')]])
ecran2=f"""<h2 style="font-size:19px;margin:2px 0 8px">Demandes d’inscription</h2><div style="display:flex;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;font-size:12.5px;margin-bottom:8px"><span style="flex:1;text-align:center;padding:7px;background:#4f46e5;color:#fff">Toutes</span><span style="flex:1;text-align:center;padding:7px">Inscriptions</span><span style="flex:1.6;text-align:center;padding:7px">Changements</span></div>
<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px">{sel("Toutes mes formations")}{sel("Toutes les périodes")}</div><span class="btn" style="width:100%;justify-content:center;margin-bottom:10px">Accepter la sélection (0)</span>{cartes}"""
ecran3=f"""<h2 style="font-size:19px;margin:2px 0 8px">Mes sujets affectés</h2><div class="msg i" style="font-size:12.5px">{ic("info",15)}<span><b>Validation des tuteurs ouverte</b> jusqu’au dimanche 27 décembre 2026.</span></div>
<div class="card" style="padding:12px;margin-top:10px"><b>Mise en place d’une chaîne CI/CD</b><div class="help" style="margin:2px 0 6px">Kalio Software · 1er choix</div><div style="font-size:12.5px;color:#334155">Alternance · Systèmes et réseaux › Cloud et DevOps<br>Lille (59000) · 12/04 → 18/06/2027<br>Stagiaire : Emma ROUSSEL</div>
<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px"><span class="btn o" style="justify-content:center">{ic("building",15)} Coordonnées de l’entreprise</span><span class="btn o" style="justify-content:center;color:#b45309;border-color:#fcd34d">Contester</span></div></div>
<div class="card" style="padding:12px;margin-top:10px"><b>{ic("inbox",15)} Sujets sans tuteur (1)</b><div style="margin-top:8px;font-size:13px"><b>Stage PFE Chez Microsoft</b><div class="help" style="margin:2px 0 8px">Issy-les-Moulineaux · 02/03 → 28/08/2027</div><span class="btn o" style="width:100%;justify-content:center">Proposer d’encadrer</span></div></div>"""
SHOTS['mobile_exemples']=(page(f"""<div class="tel3" style="display:flex;flex-direction:row;gap:34px;align-items:flex-start;justify-content:center;width:1340px;padding:24px">{tel("Ma campagne",ecran1)}{tel("Demandes",ecran2)}{tel("Mes sujets affectés",ecran3)}</div>""",1340),'.tel3')

import os
SHOTS['echange_sujet']=(page(f"""<div class="page" style="display:flex;gap:18px;align-items:flex-start;width:1120px">
<div style="width:470px"><h1 style="font-size:19px">① Tuteur : contester avec un autre sujet</h1><p class="lead">Mes sujets affectés › Contester l’affectation</p>
<div class="modal" style="width:auto"><div class="dh" style="margin-bottom:8px"><b style="font-size:17px">Contester l’affectation</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p class="help" style="margin-top:0">« Application mobile de suivi de chantiers »</p>
<div style="display:flex;gap:8px;align-items:center;margin:8px 0">{rad(False)}<span>Je demande à être retiré de ce sujet</span></div>
<div style="display:flex;gap:8px;align-items:center;margin:8px 0">{rad(True)}<span>Je préférerais un autre sujet</span></div>
<div class="field"><label>Sujet souhaité *</label><div class="inp">Plateforme de télémédecine — Julien LEROY {ic("chev",15)}</div></div>
<div class="field"><label>Motif *</label><div class="inp" style="min-height:62px">Je connais bien le domaine de la santé et l’entreprise ; le sujet chantiers correspond mieux au profil de J. LEROY.</div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn o">Annuler</span><span class="btn">Envoyer la demande</span></div></div></div>
<div style="flex:1"><h1 style="font-size:19px">② Responsable de stage : traiter la demande</h1><p class="lead">Demandes de modification › Traiter</p>
<div class="card" style="padding:16px 18px"><div class="dh"><b style="font-size:17px">Traiter la demande</b><span style="color:#64748b">{ic("x",18)}</span></div>
<p style="margin:8px 0 2px;font-size:13.5px"><b>Mohamed Reda RAHOU</b> — Préférence pour « Plateforme de télémédecine » au lieu de « Application mobile de suivi de chantiers »</p><p class="help" style="margin-top:2px">Je connais bien le domaine de la santé et l’entreprise…</p>
<h2 style="font-size:14.5px;margin:10px 0 2px">Solutions recommandées</h2><p class="help" style="margin:0 0 6px">Meilleur score et moins de dépassements de capacité.</p>
{opt(True,'Échange : Mohamed Reda RAHOU prend « Plateforme de télémédecine », Julien LEROY prend « Application mobile de suivi de chantiers »','Plateforme de télémédecine → M. R. RAHOU (score 78,0) · Application mobile… → J. LEROY (score 64,5) · charges inchangées','+9,5')}
{opt(False,'Mohamed Reda RAHOU prend « Plateforme de télémédecine » ; « Application mobile… » → Issam AJJAM','Réaffectation en chaîne · Issam AJJAM 2/2','+4,0')}
<h2 style="font-size:14.5px;margin:10px 0 2px">Autres tuteurs positionnés (3)</h2>
{opt(False,'Claire MARTIN reprend « Application mobile… » (4/4, capacité dépassée)','Dérogation tracée','-21,0',' · 1 dépassement de capacité')}
<div class="field" style="margin-top:8px"><label>Commentaire (envoyé aux deux tuteurs)</label><div class="inp" style="min-height:40px">Échange accepté, merci à tous les deux.</div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn o" style="color:#dc2626;border-color:#fca5a5">Refuser</span><span class="btn">{ic("check",15,"#fff")}Accepter la solution</span></div></div>
<p class="help" style="margin-top:8px">{ic("info",14)} À l’acceptation, les deux affectations passent à « Remplacée » et deux nouvelles affectations (origine « demande ») sont créées ; les deux tuteurs sont notifiés.</p></div></div>""",1120),'.page')

I.update({
 'bell':'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
 'brief':'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
 'compass':'<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
 'idcard':'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
 'verified':'<path d="M9 12l2 2 4-4"/><path d="M12 2l2.4 2.1 3.1-.4.9 3 2.7 1.6-1.1 2.9 1.1 2.9-2.7 1.6-.9 3-3.1-.4L12 22l-2.4-2.1-3.1.4-.9-3L2.9 15.7 4 12.8 2.9 9.9l2.7-1.6.9-3 3.1.4z"/>',
 'db':'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
 'book':'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M8 7h8M8 11h6"/>',
 'back':'<path d="m15 18-6-6 6-6"/>',
 'search':'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
 'cap2':'<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
})
def tuile(icn,lib,col,badge=''):
    b=f'<span style="position:absolute;top:6px;right:8px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#dc2626;color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">{badge}</span>' if badge else ''
    return f'<div style="position:relative;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:12px 6px 10px;display:flex;flex-direction:column;align-items:center;gap:7px;box-shadow:0 2px 6px rgba(15,23,42,.06);min-height:96px">{b}<span style="width:44px;height:44px;border-radius:50%;background:{col}1a;display:inline-flex;align-items:center;justify-content:center">{ic(icn,23,col)}</span><span style="font-size:11.8px;font-weight:600;text-align:center;line-height:1.2;color:#1e293b">{lib}</span></div>'
def section(titre,icn,col,tuiles):
    return f'<div style="display:flex;align-items:center;gap:7px;margin:12px 2px 7px;font-size:13px;font-weight:700;color:{col}">{ic(icn,16,col)}{titre}<span style="flex:1;height:2px;background:{col}33;border-radius:2px;margin-left:4px"></span></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">{"".join(tuile(*t,col) if len(t)==2 else tuile(t[0],t[1],col,t[2]) for t in tuiles)}</div>'
def barre(actif=0,notif='4'):
    it=[('home','Accueil'),('bell','Notifications'),('user','Mon compte')]
    out=''
    for k,(icn,lib) in enumerate(it):
        c='#fbbf24' if k==actif else '#e2e8f0'
        bd=f'<span style="position:absolute;top:-4px;right:-10px;background:#dc2626;color:#fff;border-radius:9px;font-size:10px;padding:0 5px;font-weight:700">{notif}</span>' if icn=='bell' else ''
        out+=f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;color:{c};font-size:11.5px;font-weight:{700 if k==actif else 500}"><span style="position:relative">{ic(icn,22,c)}{bd}</span>{lib}</div>'
    return f'<div style="position:absolute;left:0;right:0;bottom:0;height:68px;background:#1e1b4b;display:flex;align-items:center;padding:0 6px 6px;border-radius:0 0 30px 30px">{out}</div>'
def telm(entete,corps,actif=0):
    return f"""<div style="width:390px;height:844px;border:10px solid #0f172a;border-radius:44px;background:#f1f5f9;overflow:hidden;position:relative;box-shadow:0 14px 34px rgba(15,23,42,.25)">
<div style="height:30px;display:flex;justify-content:space-between;align-items:center;padding:0 24px;font-size:12px;font-weight:600;background:#1e1b4b;color:#fff"><span>13:30</span><span>● ● ●</span></div>
{entete}<div style="padding:4px 12px 80px;height:700px;overflow:hidden">{corps}</div>{barre(actif)}</div>"""
hero=f"""<div style="background:linear-gradient(135deg,#1e1b4b,#4338ca 60%,#6366f1);color:#fff;padding:14px 16px 18px;border-radius:0 0 22px 22px">
<div style="display:flex;align-items:center;gap:10px"><span style="width:38px;height:38px;border-radius:11px;background:#fff2;display:inline-flex;align-items:center;justify-content:center">{ic('cap2',22,'#fbbf24')}</span><div style="flex:1"><b style="font-size:16px">Tuteurs de stage</b><div style="font-size:11.5px;opacity:.8">Espace tuteur · Espace référent · Pilotage</div></div><span style="width:34px;height:34px;border-radius:50%;background:#fbbf24;color:#1e1b4b;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:13px">MR</span></div>
<div style="margin-top:14px;font-size:18px;font-weight:700">Bonjour Mohamed Reda</div>
<div style="margin-top:8px;background:#fff;color:#0f172a;border-radius:12px;padding:9px 12px;display:flex;gap:10px;align-items:center;font-size:12.5px">{ic('cal',18,'#4338ca')}<span style="flex:1"><b>Stage PFE License 2026/2027</b><br><span style="color:#64748b">Validation des tuteurs · jusqu’au 27/12</span></span><span style="transform:rotate(-90deg);display:inline-flex">{ic('chev',16,'#94a3b8')}</span></div></div>"""
acc=section('Espace tuteur','users','#2563eb',[('flag','Campagnes et préférences'),('check','Sujets affectés','2'),('swap','Mes demandes')])+section('Espace référent','idcard','#7c3aed',[('link','Lien d’inscription'),('inbox','Demandes','3'),('users','Étudiants'),('history','Historique')])+section('Pilotage','compass','#16a34a',[('cal','Campagnes'),('file','Sujets'),('users','Tuteurs positionnés'),('sliders','Affectation et calcul'),('swap','Demandes de modif.','1'),('verified','Validation finale'),('contact','Étudiants et enseignants'),('chart','Bilans'),('share','Délégations')])
e1=telm(hero,acc)
hero2=f"""<div style="background:linear-gradient(135deg,#134e4a,#0d9488);color:#fff;padding:14px 16px 18px;border-radius:0 0 22px 22px"><div style="display:flex;align-items:center;gap:10px"><span style="width:38px;height:38px;border-radius:11px;background:#fff2;display:inline-flex;align-items:center;justify-content:center">{ic('cap2',22,'#fbbf24')}</span><div style="flex:1"><b style="font-size:16px">Tuteurs de stage</b><div style="font-size:11.5px;opacity:.8">Mon stage</div></div><span style="width:34px;height:34px;border-radius:50%;background:#fbbf24;color:#134e4a;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:13px">LF</span></div><div style="margin-top:14px;font-size:18px;font-weight:700">Bonjour Léa</div><div style="font-size:12.5px;opacity:.85">Master MIAGE · M2 IDD</div>
<div style="margin-top:8px;background:#fff;color:#0f172a;border-radius:12px;padding:9px 12px;display:flex;gap:10px;align-items:center;font-size:12.5px">{ic('cal',18,'#4338ca')}<span style="flex:1"><b>Stage M2 MIAGE 2026/2027</b><br><span style="color:#64748b">Validation des tuteurs · jusqu’au 27/12</span>
<span style="display:flex;gap:3px;margin:6px 0 3px">{''.join(f'<span style="flex:1;height:5px;border-radius:3px;background:{"#0d9488" if k<5 else "#e2e8f0"}"></span>' for k in range(7))}</span><span style="color:#64748b">Mon sujet : Affecté</span></span><span style="transform:rotate(-90deg);display:inline-flex">{ic('chev',16,'#94a3b8')}</span></div></div>"""
etu=section('Mon stage','brief','#0d9488',[('cal','Ma campagne'),('pen','Mon sujet'),('list','Suivi du dossier'),('user','Mon tuteur'),('info','Aide et contacts')])+f"""<div class="card" style="padding:10px 12px;margin-top:14px;display:flex;gap:10px;align-items:center;font-size:12.5px">{ic('bell',18,'#4338ca')}<span style="flex:1"><b>Votre sujet a été affecté à un tuteur</b><br><span style="color:#64748b">24/12 18:40</span></span></div>"""
e2=telm(hero2,etu)
hd3=f"""<div style="background:#16a34a;color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px"><span style="width:36px;height:36px;border-radius:50%;background:#ffffff29;display:inline-flex;align-items:center;justify-content:center">{ic('back',20,'#fff')}</span><div style="flex:1"><div style="font-size:11px;opacity:.85">Pilotage</div><b style="font-size:16px">Tuteurs positionnés</b></div></div>"""
lig=''.join(f'<div class="card" style="padding:10px 12px;margin-bottom:8px;display:flex;gap:10px;align-items:center"><span style="width:36px;height:36px;border-radius:50%;background:#16a34a1a;color:#15803d;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:12.5px">{n[0]}{n.split()[1][0]}</span><div style="flex:1;font-size:13px"><b>{n}</b><div class="help" style="margin:1px 0 0">{c} sujet(s) · {e}</div></div><span style="transform:rotate(-90deg);display:inline-flex">{ic("chev",16,"#94a3b8")}</span></div>' for n,c,e in [('Nadia BENSALEM','2 / 3','Validé'),('Thomas GIRAUD','3 / 3','Validé'),('Claire MARTIN','1 / 2','Validé'),('Julien LEROY','2 / 2','Validé'),('Karim HADDAD','0 / 2','Retiré'),('Mohamed Reda RAHOU','2 / 3','Validé')])
c3=f"""<div style="margin:10px 0 8px">{sel("Stage PFE License 2026/2027")}</div><div style="display:flex;gap:6px;margin-bottom:10px;overflow:hidden">{''.join(f'<span style="padding:5px 11px;border-radius:14px;font-size:12px;white-space:nowrap;{"background:#16a34a;color:#fff" if k==0 else "background:#fff;border:1px solid #cbd5e1"}">{t}</span>' for k,t in enumerate(['Tous (6)','Validés (5)','Retirés (1)']))}</div>{lig}"""
e3=telm(hd3,c3)
SHOTS['menu_mobile']=(page(f"""<div class="tel3" style="display:flex;gap:34px;align-items:flex-start;justify-content:center;width:1340px;padding:24px">{e1}{e2}{e3}</div>""",1340),'.tel3')

def ent(col,esp,titre,droite=''):
    return f"""<div style="background:{col};color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px"><span style="width:36px;height:36px;border-radius:50%;background:#ffffff29;display:inline-flex;align-items:center;justify-content:center">{ic('back',20,'#fff')}</span><div style="flex:1;min-width:0"><div style="font-size:11px;opacity:.85">{esp}</div><b style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">{titre}</b></div>{droite}</div>"""
def ligc(t,s1,tag,cls,sel=False):
    return f'<div class="card" style="padding:10px 12px;margin-bottom:8px;{"border:2px solid #16a34a;" if sel else ""}font-size:12.5px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b style="font-size:13px">{t}</b><span class="tag {cls}">{tag}</span></div><div class="help" style="margin:3px 0 0">{s1}</div></div>'
l1=f"""<p class="help" style="margin:10px 0 8px">{ic('info',14)} Touchez une campagne pour ouvrir son détail et ses actions.</p><div style="margin-bottom:8px">{sel("2026-2027")}</div>"""+ligc('Stage PFE License 2026/2027','Licence pro CDAWM · 11 sujets · 6 tuteurs validés','Validation tuteurs','b',True)+ligc('Stage M2 MIAGE 2026/2027','MIAGE M2 IDD · 14 sujets · 8 tuteurs validés','Affectation calculée','b')+ligc('Stage M1 MIAGE 2026/2027','MIAGE M1 · 9 sujets','Soumission ouverte','g')+ligc('Stage BUT 2026/2027','BUT Informatique · 0 sujet','Initialisée','')
p1=telm(ent('#16a34a','Pilotage','Campagnes de stage'),l1)
etp=''.join(f'<div style="display:flex;gap:10px;align-items:center;margin:0 0 7px"><span style="width:22px;height:22px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;{"background:#16a34a;color:#fff" if k<4 else ("background:#fff;border:2px solid #16a34a;color:#15803d" if k==4 else "background:#e2e8f0;color:#64748b")}">{k+1}</span><span style="font-size:12.5px;{"font-weight:700" if k==4 else ""}">{t}</span></div>' for k,t in enumerate(['Initialisée','Soumission ouverte','Soumission clôturée','Affectation calculée','Validation des tuteurs ouverte','Validation des tuteurs clôturée','Validée']))
d1=f"""<div style="margin-top:10px" class="help">Licence pro CDAWM · 2026-2027 · 11 sujet(s) · 6 tuteur(s) validé(s)</div>
<div style="display:flex;gap:4px;margin:6px 0 10px"><span class="btn o" style="padding:5px 9px;font-size:12px">{ic('pen',13)}Modifier</span><span class="btn o" style="padding:5px 9px;font-size:12px;color:#dc2626;border-color:#fca5a5">{ic('x',13,'#dc2626')}Annuler la campagne</span></div>
<div class="card" style="padding:12px">{etp}</div>
<div class="card" style="padding:10px 12px;font-size:12.5px;line-height:1.6;margin-top:8px">Soumission : <b>01/12 → 15/12/2026</b><br>Lancement de l’affectation : <b>16/12/2026 10:12</b><br>Validation des tuteurs : <b>18/12 → 27/12/2026</b></div>
<p class="help">{ic('info',14)} Clôture automatique de la validation à la fin du 27/12/2026.</p>
<span class="btn" style="display:flex;justify-content:center;margin-top:6px">Clôturer la validation des tuteurs <span style="transform:rotate(-90deg);display:inline-flex">{ic('chev',14,'#fff')}</span></span>"""
p2=telm(ent('#16a34a','Campagnes de stage','Stage PFE License 2026/2027','<span class="tag b" style="background:#fff;color:#1d4ed8">Validation</span>'),d1)
d3=f"""<div style="margin-top:10px" class="help">Code MIAGE · 2 niveau(x) · 1 référent(s) actif(s)</div>
<div class="card" style="padding:10px 12px;margin-top:8px"><b style="font-size:13.5px">Lien d’inscription des étudiants</b><div class="inp" style="margin-top:6px;font-size:11.5px">…/inscription?formation=MIAGE</div><div style="display:flex;gap:6px;margin-top:6px"><span class="btn o" style="padding:4px 9px;font-size:12px">{ic('link',13)}Copier</span></div></div>
<div class="card" style="padding:10px 12px;margin-top:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13.5px">Niveaux</b><span class="btn o" style="padding:4px 9px;font-size:12px">+ Ajouter</span></div>
{''.join(f'<div style="display:flex;align-items:center;gap:8px;border-top:1px solid #e2e8f0;padding:7px 0;font-size:12.5px;margin-top:6px"><span class="help" style="margin:0;width:46px">{c}</span><span style="flex:1">{l}</span>{ic("pen",15,"#64748b")}{ic("trash",15,"#dc2626")}</div>' for c,l in [('M1','MIAGE M1'),('M2','MIAGE M2 IDD')])}</div>
<div class="card" style="padding:10px 12px;margin-top:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13.5px">Enseignants référents</b><span class="btn o" style="padding:4px 9px;font-size:12px">+ Nommer</span></div>
<div style="border-top:1px solid #e2e8f0;padding:8px 0 0;margin-top:6px;font-size:12.5px"><div style="display:flex;justify-content:space-between"><b>Issam AJJAN</b><span class="tag g">Actif</span></div><div class="help" style="margin:2px 0">Depuis le 01/09/2026</div><span style="color:#dc2626;font-weight:600">Mettre fin</span></div></div>"""
p3=telm(ent('#475569','Formations et référents','MIAGE',ic('pen',19,'#fff')),d3).replace(barre(0),'')
p2=p2.replace(barre(0),'')
SHOTS['detail_mobile']=(page(f"""<div class="tel3" style="display:flex;gap:34px;align-items:flex-start;justify-content:center;width:1340px;padding:24px">{p1}{p2}{p3}</div>""",1340),'.tel3')

I.update({'moon':'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>'})
dmd=f"""<div style="margin-top:10px" class="help">camille.durand@etud.example.org · 26100021</div>
<div style="display:flex;gap:6px;margin:6px 0"><span class="tag">MIAGE</span><span class="tag">M2 IDD</span></div>
<div style="margin:10px 0;padding:10px 12px;border-radius:10px;background:#f1f5f9;font-size:13.5px;line-height:1.55"><div><b style="color:#2563eb">Niveau actuel :</b> MIAGE – M1</div><div style="color:#94a3b8;font-size:12px;margin:2px 0 2px 6px">↓</div><div><b style="color:#16a34a">Niveau demandé :</b> MIAGE – M2 IDD</div></div>
<p class="help" style="margin:4px 0">Commentaire de l’étudiant : « M1 validé en juin, inscrit en M2 à la rentrée. »</p>
<div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;border-radius:8px;padding:8px 10px;font-size:12px;margin:8px 0">{ic('info',14,'#1e40af')} Vérifiez les résultats de l’étudiant avant d’accepter. À l’acceptation, son niveau courant change ; ses sujets passés restent inchangés.</div>
<div class="field"><label>Motif du refus</label><div class="inp" style="min-height:52px;color:#94a3b8">Ex. : numéro étudiant introuvable</div></div>
<div style="display:flex;gap:8px;justify-content:flex-end"><span class="btn o" style="color:#dc2626;border-color:#fca5a5">Refuser</span><span class="btn">{ic('check',15,'#fff')}Accepter</span></div>"""
q1=telm(ent('#7c3aed','Changement de niveau','Camille DURAND'),dmd).replace(barre(0),'')
crit=lambda lib,vals: f"""<div class="card" style="padding:10px 12px;margin-top:8px"><div style="display:flex;justify-content:space-between"><b style="font-size:13.5px">{lib}</b><span style="font-size:12px;color:#64748b">☐ Indifférent</span></div>"""+''.join(f'<div style="display:flex;align-items:center;gap:6px;margin-top:7px;font-size:12.5px"><span style="flex:1">{v}</span>'+''.join(f'<span style="padding:3px 7px;border:1px solid #cbd5e1;font-size:11px;{"background:#2563eb;color:#fff;border-color:#2563eb" if k==a else "background:#fff"};{"border-radius:6px 0 0 6px" if k==0 else ("border-radius:0 6px 6px 0" if k==2 else "")}">{t}</span>' for k,t in enumerate(['Souhaité','Uniquement','Exclu']))+'</div>' for v,a in vals)+'</div>'
pref=f"""<p class="small" style="margin:10px 0 6px">Brouillon : non pris en compte tant qu’il n’est pas validé.</p>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px"><div class="card" style="padding:7px 8px;font-size:11px">Capacité<br><b style="font-size:13px">3 sujets</b></div><div class="card" style="padding:7px 8px;font-size:11px">Disponibilité<br><b style="font-size:12px">01/01 → 30/06</b></div><div class="card" style="padding:7px 8px;font-size:11px">Critères<br><b style="font-size:13px">4 / 9</b></div></div>
<div style="height:6px;border-radius:3px;background:#e2e8f0;margin:8px 0"><div style="width:44%;height:6px;border-radius:3px;background:#2563eb"></div></div>"""+crit('Domaine',[('Développement web',0),('Data / IA',0),('Réseaux',2)])+crit('Lieu du stage',[('Amiens (80)',0),('Paris (75)',-1)])+"""<div style="display:flex;gap:8px;margin-top:10px"><span class="btn o" style="flex:1;justify-content:center">Enregistrer tout</span><span class="btn" style="flex:1;justify-content:center;opacity:.55">Valider</span></div>"""
q2=telm(ent('#2563eb','Mes préférences','Stage PFE License 2026/2027'),pref).replace(barre(0),'')
cpte=f"""<div class="card" style="padding:12px;margin-top:10px"><b style="font-size:14px">{ic('bell',16,'#4338ca')} Notifications sur cet appareil</b><p class="help">Activées : vous recevez les notifications de la plate-forme sur cet appareil, même application fermée.</p><div style="display:flex;gap:8px"><span class="btn o" style="padding:5px 10px;font-size:12px">{ic('send',13)}Envoyer un test</span><span style="font-size:12.5px;color:#64748b;padding:5px 6px">Désactiver</span></div></div>
<div class="card" style="padding:12px;margin-top:10px"><b style="font-size:14px">Profil</b><div class="field" style="margin-top:6px"><label>Prénom</label><div class="inp">Mohamed Reda</div></div><div class="field"><label>Nom</label><div class="inp">RAHOU</div></div></div>
<div class="card" style="padding:12px;margin-top:10px;display:flex;flex-direction:column;gap:8px"><span class="btn o" style="justify-content:center">{ic('moon',14)}Thème clair / sombre</span><span class="btn o" style="justify-content:center;color:#dc2626;border-color:#fca5a5">Se déconnecter</span></div>"""
q3=telm(ent('#4338ca','Mon compte','Mon compte'),cpte).replace(barre(0),barre(2))
ban=f"""<div style="position:absolute;top:44px;left:10px;right:10px;background:rgba(248,250,252,.97);backdrop-filter:blur(6px);border-radius:18px;padding:10px 12px;box-shadow:0 8px 24px rgba(15,23,42,.28);display:flex;gap:10px;z-index:5"><span style="width:36px;height:36px;border-radius:9px;background:#4338ca;display:inline-flex;align-items:center;justify-content:center;flex:none">{ic('cap2',20,'#fbbf24')}</span><div style="font-size:12.5px;flex:1"><div style="display:flex;justify-content:space-between"><b>Tuteurs de stage</b><span style="color:#64748b">maintenant</span></div><b>Demande de changement de niveau</b><div style="color:#334155">Camille DURAND demande MIAGE – M2 IDD.</div></div></div>"""
q3=q3.replace('<div style="height:30px;', ban+'<div style="height:30px;',1)
SHOTS['mobile_push']=(page(f"""<div class="tel3" style="display:flex;gap:34px;align-items:flex-start;justify-content:center;width:1340px;padding:24px">{q1}{q2}{q3}</div>""",1340),'.tel3')

def chk(on): return f'<span style="width:18px;height:18px;border-radius:5px;flex:none;display:inline-flex;align-items:center;justify-content:center;margin-top:1px;{"background:#4338ca" if on else "border:2px solid #cbd5e1;background:#fff"}">{ic("check",13,"#fff") if on else ""}</span>'
cats=[('Étapes des campagnes','Ouverture et clôture des phases, résultats, annulation, changement de dates.',True),('Sujets et affectations','Statut de vos sujets, binôme, tuteur attribué ou modifié, capacité dépassée.',True),('Demandes','Demandes d’inscription, de changement de niveau et de modification, et leurs réponses.',True),('Rappels et récapitulatifs','Rappels d’échéance, récapitulatif quotidien, demandes en attente.',False),('Délégations','Délégations reçues, modifiées, retirées ou arrivant à échéance.',True)]
pp=f"""<div class="card" style="padding:12px;margin-top:10px"><b style="font-size:14px">{ic('bell',16,'#4338ca')} Notifications sur cet appareil</b><p class="help">Activées : vous recevez les notifications de la plate-forme sur cet appareil, même application fermée.</p>
<div style="font-size:12.5px;font-weight:700;margin:4px 0 6px">Recevoir en push :</div>"""+''.join(f'<div style="display:flex;gap:9px;margin-bottom:8px">{chk(o)}<div style="font-size:12.5px;line-height:1.3"><b>{l}</b><div style="color:#64748b;font-size:11.5px">{d}</div></div></div>' for l,d,o in cats)+f"""<p class="help" style="margin:2px 0 8px">Les notifications non reçues en push restent visibles dans l’écran Notifications.</p>
<div style="display:flex;gap:8px"><span class="btn o" style="padding:5px 10px;font-size:12px">{ic('send',13)}Envoyer un test</span><span style="font-size:12.5px;color:#64748b;padding:5px 6px">Désactiver</span></div></div>"""
w1=telm(ent('#4338ca','Mon compte','Mon compte'),pp).replace(barre(0),barre(2,'3'))
nots=[('Récapitulatif du jour','« Stage PFE License 2026/2027 » : 3 sujet(s) soumis depuis hier · 1 demande(s) de modification en attente.','08:10',True),('Demande de modification en attente','« Stage M2 MIAGE 2026/2027 » : 1 demande(s) de modification attend(ent) une réponse depuis plus de 48 h.','08:10',True),('Nouvelle demande d’inscription','Inès TESTPUSH demande une inscription en E-MIAGE M1.','01:46',True),('Campagne : Validation des tuteurs ouverte','La campagne « Stage PFE License 2026/2027 » passe à l’étape « Validation des tuteurs ouverte ».','hier',False),('Capacité dépassée par dérogation','Le sujet « Application mobile de suivi de chantiers » vous est confié au-delà de votre capacité (motif : absence de C. MARTIN).','hier',False)]
nl=''.join(f'<div class="card" style="padding:9px 11px;margin-bottom:8px;display:flex;gap:9px;{"border-left:4px solid #4338ca;background:#eef2ff" if nl else ""}"><span style="width:30px;height:30px;border-radius:50%;background:#4338ca1a;flex:none;display:inline-flex;align-items:center;justify-content:center">{ic("bell",15,"#4338ca")}</span><div style="font-size:12px;line-height:1.35"><b style="font-size:12.5px">{t}</b><div style="color:#334155">{m}</div><div style="color:#94a3b8;font-size:11px;margin-top:2px">{h}</div></div></div>' for t,m,h,nl in nots)
w2=telm(ent('#4338ca','Notifications','Notifications'),f'<p class="help" style="margin:10px 0 8px">3 non lue(s).</p>'+nl).replace(barre(0),barre(1,'3'))
SHOTS['push_preferences']=(page(f"""<div class="tel3" style="display:flex;gap:34px;align-items:flex-start;justify-content:center;width:900px;padding:24px">{w1}{w2}</div>""",900),'.tel3')

if os.environ.get('ONLY'):
    keep=os.environ['ONLY'].split(','); SHOTS={k:v for k,v in SHOTS.items() if k in keep}

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(device_scale_factor=2,viewport={'width':1200,'height':800})
        for k,(h,sel) in SHOTS.items():
            open(f'{k}.html','w').write(h); await pg.set_content(h); await pg.wait_for_timeout(200)
            await pg.locator(sel).first.screenshot(path=f'{k}.png')
        await b.close()
asyncio.run(main())
print('ok')
