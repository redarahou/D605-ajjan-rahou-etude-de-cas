W,H=1530,1075
o=[]
A=o.append
A(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Liberation Sans, Arial, sans-serif">')
A('<defs><marker id="ar" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M0,0 L12,5 L0,10 z" fill="#222"/></marker><marker id="arg" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M0,0 L12,5 L0,10 z" fill="#2E7D32"/></marker><marker id="arr" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M0,0 L12,5 L0,10 z" fill="#B42318"/></marker><marker id="arb" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M0,0 L12,5 L0,10 z" fill="#1d6fb8"/></marker></defs>')
A(f'<rect width="{W}" height="{H}" fill="#fafafa"/>')
A(f'<text x="{W/2}" y="40" text-anchor="middle" font-size="27" font-weight="bold" fill="#15306b">Diagramme d’état UML – Cycle de vie d’une campagne de stage</text>')
def wrap(t,n):
    w=t.split();l=[];c=''
    for x in w:
        if len(c)+len(x)+1>n: l.append(c);c=x
        else: c=(c+' '+x).strip()
    return l+[c]
X0,X1=560,880
st=[('Initialisation','0','#e4e8ee','#5b6b80',70,64),
('Soumission des sujets de stage ouverte','1','#dcf2dc','#4e9a51',178,80),
('Soumission des sujets de stage clôturée','2','#fbf0c7','#c3a23a',302,80),
('Affectation automatique lancée','3','#d6e8fb','#4b7fbf',426,80),
('Validation des tuteurs ouverte','4','#ebe0fb','#7d55b8',550,64),
('Validation des tuteurs clôturée','5','#f8dcdc','#b85a5a',658,64),
('Validation finale','6','#dcf2dc','#4e9a51',778,64)]
y=70
for i in range(len(st)):
    t=list(st[i]); t[5]=64 if len(wrap(t[0],26))==1 else 86; t[4]=y; y+=t[5]+48; st[i]=tuple(t)

notes=['Création et paramétrage de la campagne par le responsable de stage.',
'Les étudiants soumettent leurs sujets ; les tuteurs se positionnent sans voir les sujets.',
'Les sujets sont figés. Aucune nouvelle soumission ni modification.',
'Le système calcule une proposition d’affectation des sujets aux tuteurs.',
'Les tuteurs consultent les affectations et peuvent demander des modifications.',
'Plus de demandes ; sans retour d’un tuteur, l’affectation automatique fait foi.',
'Affectations définitives, consultables par les étudiants.']
trans=['Ouvrir la soumission','Clôturer (action ou échéance)','Lancer l’affectation automatique','Ouvrir la validation des tuteurs','Clôturer (action ou échéance)','Validation finale']
def box(x0,x1,y,h,title,num,f,b):
    A(f'<rect x="{x0}" y="{y}" width="{x1-x0}" height="{h}" rx="10" fill="{f}" stroke="{b}" stroke-width="2.5"/>')
    ls=wrap(title,26); cy=y+h/2-(len(ls))*12+14
    for i,l in enumerate(ls): A(f'<text x="{(x0+x1)/2}" y="{cy+i*24}" text-anchor="middle" font-size="20" font-weight="bold" fill="#1d1d3a">{l}</text>')
    A(f'<text x="{(x0+x1)/2}" y="{cy+len(ls)*24-2}" text-anchor="middle" font-size="17" fill="#1d1d3a">({num})</text>')
for k,(t,n,f,b,y,h) in enumerate(st):
    box(X0,X1,y,h,t,n,f,b)
    ls=wrap(notes[k],46)
    A(f'<rect x="1045" y="{y+h/2-12*len(ls)-8}" width="455" height="{24*len(ls)+16}" rx="8" fill="{f}" opacity="0.75"/>')
    for i,l in enumerate(ls): A(f'<text x="1060" y="{y+h/2-12*len(ls)+10+i*24}" font-size="16" fill="#333">{l}</text>')
    if k<6:
        y2=st[k+1][4]; A(f'<line x1="{(X0+X1)/2}" y1="{y+h}" x2="{(X0+X1)/2}" y2="{y2-2}" stroke="#222" stroke-width="2" marker-end="url(#ar)"/>')
        A(f'<text x="{(X0+X1)/2+12}" y="{(y+h+y2)/2+5}" font-size="15" font-weight="bold" fill="#222">{trans[k]}</text>')

def boucle(a,b,lab,x=990,db=0):
    ya=st[a][4]+st[a][5]/2; yb=st[b][4]+st[b][5]/2+db
    A(f'<path d="M{X1+2} {ya} L{x} {ya} L{x} {yb} L{X1+4} {yb}" fill="none" stroke="#1d6fb8" stroke-width="2" stroke-dasharray="8 6" marker-end="url(#arb)"/>')
    A(f'<text x="{x+13}" y="{(ya+yb)/2}" font-size="14" fill="#1d6fb8" transform="rotate(90 {x+13} {(ya+yb)/2})" text-anchor="middle">{lab}</text>')
boucle(2,1,'Prolonger l’échéance')
boucle(5,4,'Prolonger',x=968,db=24)
# début
A(f'<circle cx="455" cy="102" r="13" fill="#111"/><text x="420" y="108" text-anchor="end" font-size="19" font-weight="bold">Début</text>')
A(f'<line x1="470" y1="102" x2="{X0-2}" y2="102" stroke="#222" stroke-width="2" marker-end="url(#ar)"/>')
# fin
ye=st[6][4]+st[6][5]
A(f'<line x1="720" y1="{ye}" x2="720" y2="{ye+36}" stroke="#222" stroke-width="2" marker-end="url(#ar)"/><circle cx="720" cy="{ye+56}" r="17" fill="none" stroke="#111" stroke-width="3"/><circle cx="720" cy="{ye+56}" r="10" fill="#111"/><text x="720" y="{ye+98}" text-anchor="middle" font-size="18" font-weight="bold">Fin</text>')
# recalcul (droite)
y3=st[3][4]+st[3][5]/2; y4=st[4][4]+st[4][5]/2
A(f'<path d="M{X1+2} {y4-14} L975 {y4-14} L975 {y3} L{X1+4} {y3}" fill="none" stroke="#222" stroke-width="2" stroke-dasharray="8 6" marker-end="url(#ar)"/>')
A(f'<path d="M905 540 L905 540" />')
A(f'<text x="988" y="{(y3+y4)/2}" font-size="14" fill="#222" transform="rotate(90 988 {(y3+y4)/2})" text-anchor="middle">Recalculer</text>')
# suppression depuis Initialisation : vers le haut-gauche
A(f'<path d="M{X0} 82 L500 82" fill="none"/>')
A(f'<line x1="{X0}" y1="122" x2="300" y2="190" stroke="#B42318" stroke-width="2" stroke-dasharray="8 6" marker-end="url(#arr)"/>')
A('<text x="300" y="150" font-size="15" font-weight="bold" fill="#B42318" text-anchor="middle" transform="rotate(-15 410 150)">Supprimer</text>')
A('<circle cx="285" cy="205" r="17" fill="none" stroke="#B42318" stroke-width="3"/><line x1="273" y1="193" x2="297" y2="217" stroke="#B42318" stroke-width="3"/><line x1="297" y1="193" x2="273" y2="217" stroke="#B42318" stroke-width="3"/>')
for i,l in enumerate(['Suppression définitive','(avant l’ouverture de la soumission)']): A(f'<text x="285" y="{245+i*20}" text-anchor="middle" font-size="15" fill="#B42318">{l}</text>')
# bracket annulation états 1..5
yb0,yb1=st[1][4],st[5][4]+st[5][5]
A(f'<path d="M{X0-8} {yb0} L470 {yb0} L470 {yb1} L{X0-8} {yb1}" fill="none" stroke="#B42318" stroke-width="2.5" stroke-dasharray="8 6"/>')
for y in [st[k][4]+st[k][5]/2 for k in (1,2,3,4,5)]: A(f'<line x1="470" y1="{y}" x2="{X0-8}" y2="{y}" stroke="#B42318" stroke-width="1.5" stroke-dasharray="4 5"/>')
ya=(yb0+yb1)/2
A(f'<line x1="470" y1="{ya}" x2="352" y2="{ya}" stroke="#B42318" stroke-width="2.5" marker-end="url(#arr)"/>')
for i,l in enumerate(['Annuler','(motif obligatoire)']): A(f'<text x="411" y="{ya-30+i*18}" text-anchor="middle" font-size="14" font-weight="bold" fill="#B42318">{l}</text>')
box(60,350,ya-40,80,'Annulée','7','#fde2e0','#B42318')
for i,l in enumerate(['Date et motif d’annulation enregistrés.','Plus de soumission, de positionnement','ni d’action : consultation seule.','Depuis les états 1 à 5 (pas 0 ni 6).']):
    A(f'<text x="205" y="{ya+70+i*21}" text-anchor="middle" font-size="15" fill="#7a1a12">{l}</text>')
A(f'<line x1="205" y1="{ya+160}" x2="205" y2="{ya+196}" stroke="#B42318" stroke-width="2" marker-end="url(#arr)"/><circle cx="205" cy="{ya+216}" r="17" fill="none" stroke="#111" stroke-width="3"/><circle cx="205" cy="{ya+216}" r="10" fill="#111"/>')
# légende
A('<rect x="40" y="860" width="380" height="190" rx="8" fill="#fff" stroke="#999"/><text x="60" y="868" font-size="18" font-weight="bold">Légende :</text>')
lg=[('#222','','Transition principale'),('#222','8 6','Recalcul (retour possible)'),('#1d6fb8','8 6','Réouverture par prolongation'),('#B42318','8 6','Suppression / annulation (responsable)')]
for i,(c,d,t) in enumerate(lg):
    y=916+i*30; A(f'<line x1="60" y1="{y}" x2="125" y2="{y}" stroke="{c}" stroke-width="2.5" stroke-dasharray="{d}" marker-end="url(#{ {'#222':'ar','#1d6fb8':'arb'}.get(c,'arr') })"/><text x="140" y="{y+5}" font-size="15">{t}</text>')
A('<text x="60" y="1040" font-size="13" fill="#555">Clôtures : action du responsable ou échéance dépassée</text>')
A('</svg>')
open('cycle.svg','w').write('\n'.join(o))
