o=[];A=o.append
W,H=1500,960
A(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="Liberation Sans, Arial, sans-serif"><rect width="{W}" height="{H}" fill="#fff"/>')
def table(x,y,w,name,cols,ctx=False,color='#0B769F'):
    h=40+26*len(cols)
    dash='stroke-dasharray="7 5"' if ctx else ''
    fill='#f2f2f2' if ctx else '#fff'
    hc='#9aa3ad' if ctx else color
    A(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{hc}" stroke-width="2" {dash}/>')
    A(f'<rect x="{x}" y="{y}" width="{w}" height="36" rx="6" fill="{hc}"/><rect x="{x}" y="{y+26}" width="{w}" height="10" fill="{hc}"/>')
    A(f'<text x="{x+w/2}" y="{y+24}" text-anchor="middle" font-size="18" font-weight="bold" fill="#fff">{name}</text>')
    for i,(c,k) in enumerate(cols):
        st='font-weight="bold"' if k=='PK' else ('font-style="italic"' if k=='FK' else '')
        A(f'<text x="{x+12}" y="{y+60+i*26}" font-size="15" {st} fill="#222">{c}</text>')
        if k: A(f'<text x="{x+w-12}" y="{y+60+i*26}" text-anchor="end" font-size="13" fill="#666">{k}</text>')
    return h
table(560,30,380,'Delegation',[('IdDelegation','PK'),('IdDelegant','FK'),('IdDelegataire','FK'),('DateDebut, DateFin',''),('Droits (liste)',''),('Statut','ACTIVE | SUSPENDUE | REVOQUEE'),('Motif ?',''),('DateCreation, DateModification',''),('DateRevocation ?','')])
table(560,370,380,'DelegationCampagne',[('IdDelegation','PK, FK'),('IdCampagne','PK, FK')])
table(60,60,300,'Utilisateur',[('IdUtilisateur','PK'),('Nom, Prénom, Email','')],ctx=True)
table(1120,370,330,'CampagneStage',[('IdCampagne','PK'),('IdResponsable','FK'),('IdNiveauFormation (principal)','FK'),('Statut (0 à 7)',''),('DateAnnulation ?',''),('MotifAnnulation ?',''),('StatutAvantAnnulation ?','')])
table(40,370,330,'JournalAudit',[('IdJournal','PK'),('IdUtilisateur','FK'),('IdCampagne ?','FK'),('IdDelegation ?','FK'),('CodeAction, AnciennesValeurs, NouvellesValeurs','')])
table(1120,60,330,'ConfigurationSmtp',[('IdConfiguration = 1','PK'),('Hote, Port, Securite',''),('Utilisateur, MotDePasseChiffre',''),('ExpediteurEmail, EstActif','')],color='#7d55b8')
table(1120,232,330,'ModeleEmail',[('Code','PK'),('Sujet, Titre, Corps, LibelleBouton','')],color='#7d55b8')
def line(p,lab=None,lx=0,ly=0):
    A(f'<path d="{p}" fill="none" stroke="#333" stroke-width="2"/>')
    if lab: A(f'<text x="{lx}" y="{ly}" font-size="14" fill="#333">{lab}</text>')
# crow's foot helper: draw small fork at end point (x,y) dir
def crow(x,y,d):
    dx={'l':-1,'r':1,'u':0,'d':0}[d]; dy={'u':-1,'d':1,'l':0,'r':0}[d]
    bx,by=x-14*dx,y-14*dy
    for o_ in (-8,0,8):
        A(f'<line x1="{bx}" y1="{by}" x2="{x+o_*abs(dy)}" y2="{y+o_*abs(dx)}" stroke="#333" stroke-width="2"/>')
def one(x,y,d):
    dx={'l':-1,'r':1,'u':0,'d':0}[d]; dy={'u':-1,'d':1,'l':0,'r':0}[d]
    bx,by=x-10*dx,y-10*dy
    A(f'<line x1="{bx-8*abs(dy)}" y1="{by-8*abs(dx)}" x2="{bx+8*abs(dy)}" y2="{by+8*abs(dx)}" stroke="#333" stroke-width="2"/>')
# Utilisateur -> Delegation (délégant, délégataire)
line('M360 110 L560 110'); one(360,110,'l'); crow(560,110,'r'); A('<text x="380" y="100" font-size="14">délégant</text>')
line('M360 140 L560 140'); one(360,140,'l'); crow(560,140,'r'); A('<text x="380" y="160" font-size="14">délégataire</text>')
# Delegation -> DelegationCampagne
line('M750 314 L750 370'); one(750,314,'u'); crow(750,370,'d')
# CampagneStage -> DelegationCampagne
line('M1120 430 L940 430'); one(1120,430,'r'); crow(940,430,'l')
# Delegation -> JournalAudit
line('M560 280 L460 280 L460 470 L370 470'); one(560,280,'r'); crow(370,470,'l'); A('<text x="376" y="462" font-size="14">0..n actions tracées</text>')
A('<text x="1120" y="345" font-size="14" fill="#7d55b8">Tables de paramétrage (administrateur)</text>')
table(700,690,330,'CampagneNiveau',[('IdCampagne','PK, FK'),('IdNiveauFormation','PK, FK')],color='#c9a83c')
table(1120,690,330,'SujetStage',[('IdSujet','PK'),('IdCampagne','FK'),('IdNiveauFormation ?','FK'),('Origine (1 étudiant, 2 responsable)',''),('EstAjoutExceptionnel, MotifAjout ?','')],color='#c9a83c')
table(260,690,330,'NiveauFormation',[('IdNiveauFormation','PK'),('IdFormation','FK')],ctx=True)
# CampagneStage -> CampagneNiveau
line('M1180 592 L1180 640 L865 640 L865 690'); one(1180,592,'u'); crow(865,690,'d')
# CampagneStage -> SujetStage
line('M1380 592 L1380 690'); one(1380,592,'u'); crow(1380,690,'d')
# NiveauFormation -> CampagneNiveau
line('M590 750 L700 750'); one(590,750,'l'); crow(700,750,'r')
# NiveauFormation -> SujetStage
line('M425 782 L425 895 L1285 895 L1285 862'); one(425,782,'u'); crow(1285,862,'u')
A('<text x="60" y="940" font-size="14" fill="#666">Tables grisées : contexte. ? : colonne facultative. En jaune : campagnes multi-niveaux et ajouts exceptionnels.</text>')
A('</svg>')
open('er.svg','w').write('\n'.join(o))
