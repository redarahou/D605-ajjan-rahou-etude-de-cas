C={1:('#eef4fb','#5b7fae','#1b3f6b','Partie 1 · Comptes, inscription et formations',['Formation','NiveauFormation','Etudiant','ReferentFormation','DemandeInscription','Role','UtilisateurRole','Utilisateur','Enseignant']),
2:('#f5eff6','#8e6aa3','#3f2552','Partie 2 · Préférences tuteurs et référentiels',['CriterePreference','DomaineSujet','SecteurActivite','TypeStage','JeuPreferencesTuteur','PreferenceTuteur']),
3:('#fdf9ec','#c9a83c','#5a4600','Partie 3 · Campagnes, sujets et affectation',['PeriodeAcademique','CampagneStage','RegleAffectation','SujetStage','SujetEtudiant','ExecutionAffectation','Affectation','DemandeModification']),
4:('#eaf6ee','#3d9a5d','#1d5a33','Partie 4 · Délégation du responsable de stage (v6)',['Delegation','DelegationCampagne']),
5:('#f7f7f7','#888888','#333333','Traçabilité et paramétrage (transverse)',['JournalAudit','Notification','ConfigurationSmtp','ModeleEmail'])}
E=[('PeriodeAcademique','CampagneStage'),('NiveauFormation','CampagneStage'),('Utilisateur','CampagneStage'),('CampagneStage','JeuPreferencesTuteur'),('Enseignant','JeuPreferencesTuteur'),
('JeuPreferencesTuteur','PreferenceTuteur'),('CriterePreference','PreferenceTuteur'),('CriterePreference','RegleAffectation'),('CampagneStage','RegleAffectation'),('CampagneStage','SujetStage'),
('DomaineSujet','SujetStage'),('SecteurActivite','SujetStage'),('TypeStage','SujetStage'),('SujetStage','SujetEtudiant'),('Etudiant','SujetEtudiant'),('SujetStage','Affectation'),
('ExecutionAffectation','Affectation'),('CampagneStage','ExecutionAffectation'),('Enseignant','Affectation'),('Affectation','DemandeModification'),('SujetStage','DemandeModification'),('Enseignant','DemandeModification'),
('Formation','NiveauFormation'),('Formation','ReferentFormation'),('Formation','Etudiant'),('NiveauFormation','Etudiant'),('NiveauFormation','DemandeInscription'),('Enseignant','ReferentFormation'),
('Enseignant','DemandeInscription'),('Utilisateur','DemandeInscription'),('Role','UtilisateurRole'),('Utilisateur','UtilisateurRole'),('Utilisateur','Etudiant'),('Utilisateur','Enseignant'),
('Utilisateur','Notification'),('Utilisateur','JournalAudit')]
N=[('Utilisateur','Delegation',''),('Utilisateur','Delegation',''),('Delegation','DelegationCampagne',''),('CampagneStage','DelegationCampagne',''),('Delegation','JournalAudit','')]
o=['digraph G { rankdir=LR; compound=true; newrank=true; nodesep=0.35; ranksep=0.9; bgcolor=white; pad=0.3;',
 'node [shape=box style="rounded,filled" fillcolor=white fontname="DejaVu Sans" fontsize=13 margin="0.18,0.1"]; edge [color="#6b6b6b" arrowsize=0.8 dir=both arrowtail=tee arrowhead=crow fontname="DejaVu Sans" fontsize=11];']
for k,(bg,bd,fc,lab,nodes) in C.items():
    pen='penwidth=2.2' if k==4 else ''
    o.append(f'subgraph cluster_{k} {{ label="{lab}"; fontname="DejaVu Sans"; fontsize=15; fontcolor="{fc}"; style="rounded,filled"; fillcolor="{bg}"; color="{bd}"; {pen}')
    for n in nodes: o.append(f'  {n} [color="{bd}" fontcolor="{fc}" {"penwidth=2" if k==4 else ""}];')
    o.append('}')
for a,b in E: o.append(f'{a} -> {b};')
for a,b,l in N: o.append(f'{a} -> {b} [color="#2f8a50" penwidth=1.8 fontcolor="#2f8a50" {f"label=\" {l} \"" if l else ""}];')
o.append('ConfigurationSmtp -> ModeleEmail [style=invis];')
o.append('}')
open('vg.dot','w').write('\n'.join(o))
