exec(open('mock.py').read().split("if os.environ.get('ONLY')")[0])
cat_html=''.join(f'<div style="display:flex;gap:10px;margin-bottom:10px">{chk(o)}<div style="font-size:13px;line-height:1.35"><b>{l}</b><div style="color:#64748b;font-size:12px">{d}</div></div></div>' for l,d,o in cats)
champ=lambda l,v:f'<div class="field"><label>{l}</label><div class="inp">{v}</div></div>'
body=f"""<div class="page"><div class="head"><div><h1>Mon compte</h1><p class="lead">Profil, rôles, mot de passe et notifications.</p></div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start">
<div>
<div class="card" style="padding:16px 18px"><h2 style="font-size:16px">Profil</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">{champ('Prénom','Mohamed Reda')}{champ('Nom','RAHOU')}{champ('E-mail','mohamed-reda.rahou@exemple.fr')}{champ('Téléphone','03 22 00 00 00')}{champ('Département','Informatique')}{champ('Bureau','B204')}</div>
<div style="display:flex;justify-content:flex-end"><span class="btn">{ic('check',15,'#fff')}Enregistrer</span></div></div>
<div class="card" style="padding:16px 18px;margin-top:16px"><h2 style="font-size:16px">Rôles</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag" style="background:#e0f2fe;color:#0369a1">Enseignant tuteur</span><span class="tag" style="background:#ede9fe;color:#4f46e5">Référent de formation</span><span class="tag" style="background:#ffedd5;color:#c2410c">Responsable de stage</span></div></div>
<div class="card" style="padding:16px 18px;margin-top:16px"><h2 style="font-size:16px">Mot de passe</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">{champ('Nouveau mot de passe','<span style="color:#94a3b8">Au moins 8 caractères</span>')}{champ('Confirmation','<span style="color:#94a3b8">••••••••</span>')}</div><span class="btn o">Changer mon mot de passe</span></div>
<div class="card" style="padding:16px 18px;margin-top:16px;display:flex;gap:10px"><span class="btn o">{ic('moon',14)}Thème clair / sombre</span><span class="btn o" style="color:#dc2626;border-color:#fca5a5">Se déconnecter</span></div>
</div>
<div class="card" style="padding:16px 18px"><h2 style="font-size:16px">{ic('bell',17,'#4338ca')} Notifications sur cet appareil</h2><p class="help">Activées : vous recevez les notifications de la plate-forme sur cet appareil, même application fermée.</p>
<div style="font-size:13px;font-weight:700;margin:6px 0 8px">Recevoir en push :</div>{cat_html}
<p class="help">Les notifications non reçues en push restent visibles dans l’écran Notifications.</p>
<div style="display:flex;gap:10px"><span class="btn o">{ic('send',14)}Envoyer un test</span><span class="btn o">Désactiver</span></div></div>
</div></div>"""
SHOTS={'mon_compte_pc':(page(body,1088),'.page')}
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
