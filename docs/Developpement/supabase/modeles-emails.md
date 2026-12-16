# Modèles d'e-mails Supabase Auth (français)

À coller dans Supabase → **Authentication → Email Templates**.
Le lien pointe directement vers la page « Définir mon mot de passe » de l'application avec un `token_hash`,
vérifié par l'application : il ne dépend pas des réglages *Site URL / Redirect URLs*.

> Adresse utilisée : preview `develop`. Pour la production, remplacer
> `https://d605tuteurstage-git-develop-rahou.vercel.app` par l'URL de production.

## Invite user

**Subject** : `Votre accès à la plate-forme Tuteurs de stage`

```html
<h2>Bienvenue sur la plate-forme Tuteurs de stage</h2>
<p>Un compte a été créé pour vous avec l'adresse {{ .Email }}.</p>
<p>Pour l'activer, choisissez votre mot de passe :</p>
<p><a href="https://d605tuteurstage-git-develop-rahou.vercel.app/definir-mot-de-passe?token_hash={{ .TokenHash }}&type=invite">Définir mon mot de passe</a></p>
<p>Ce lien n'est valable qu'une fois. S'il a expiré, demandez un nouveau lien à l'administrateur ou au référent de votre formation.</p>
```

## Reset password

**Subject** : `Définir votre mot de passe — Tuteurs de stage`

```html
<h2>Définir votre mot de passe</h2>
<p>Une demande de définition du mot de passe a été faite pour le compte {{ .Email }}.</p>
<p><a href="https://d605tuteurstage-git-develop-rahou.vercel.app/definir-mot-de-passe?token_hash={{ .TokenHash }}&type=recovery">Choisir mon mot de passe</a></p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
```
