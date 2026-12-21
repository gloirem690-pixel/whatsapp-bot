# whatsapp-bot

Bot WhatsApp modulaire, connecte par **code d'appairage** (pas de QR code),
avec session persistee dans **MongoDB Atlas**, pret a deployer sur **Render**
(plan gratuit).

## Stack technique

| Composant | Choix |
|---|---|
| Runtime | Node.js 20 LTS (>= 20.19.0), modules ESM |
| Bibliotheque WhatsApp | [`@whiskeysockets/baileys`](https://www.npmjs.com/package/@whiskeysockets/baileys) (officielle, version `^7.2.3`) |
| Stockage de session | MongoDB Atlas (adaptateur maison dans `session.js`, voir plus bas) |
| Driver MongoDB | `mongodb` (driver officiel) |
| Logs | `pino` |
| Config | `dotenv` |
| Hebergement | Render, plan gratuit |
| Maintien en eveil | Cloudflare Worker (a configurer **apres** validation du bot sur Render, hors perimetre de ce depot) |

`@whiskeysockets/baileys` ne fournit pas de `useMongoAuthState` : `session.js`
implemente l'interface `AuthenticationState` (`{ creds, keys }`) attendue par
Baileys, en suivant exactement le meme contrat que `useMultiFileAuthState`
officiel, mais avec MongoDB comme backend au lieu de fichiers locaux (qui ne
survivraient pas a une mise en veille / un redeploiement Render).

## Variables d'environnement

| Cle | Obligatoire | Defaut | Description |
|---|---|---|---|
| `PHONE_NUMBER` | oui | — | Numero WhatsApp, format international **sans** `+` (ex: `243812345678`) |
| `MONGO_URI` | oui | — | Chaine de connexion MongoDB Atlas |
| `MONGO_DB` | non | `bot` | Nom de la base |
| `SESSION_NAME` | non | `main` | Identifiant de session (permet plusieurs sessions dans la meme collection) |
| `PORT` | non | `3000` | Assigne automatiquement par Render |
| `WATCHDOG_MS` | non | `60000` | Delai max pour qu'une session deja enregistree se reconnecte |
| `PAIRING_WATCHDOG_MS` | non | `300000` | Delai max en attente de saisie du pairing code |
| `RESTART_DELAY_MS` | non | `3000` | Pause avant de relancer la connexion |
| `RETRY_DELAY_MS` | non | `5000` | Pause avant une nouvelle tentative si la reconnexion echoue |
| `LOG_LEVEL` | non | `info` | Niveau de log pino (`trace`, `debug`, `info`, `warn`, `error`) |

Aucune de ces valeurs n'est codee en dur dans le code source.

## Installation locale (PowerShell)

```powershell
cd whatsapp-bot
npm install
```

Cree un fichier `.env` a la racine (jamais commite, voir `.gitignore`) :

```
PHONE_NUMBER=243812345678
MONGO_URI=mongodb+srv://utilisateur:motdepasse@cluster.mongodb.net/
MONGO_DB=bot
SESSION_NAME=main
```

Puis lance le bot :

```powershell
npm start
```

Au premier lancement (aucune session enregistree dans MongoDB), le terminal
affiche un code d'appairage :

```
>>> Code d'appairage WhatsApp pour 243812345678 : XXXX-XXXX
```

Sur ton telephone : **WhatsApp > Parametres > Appareils connectes > Associer
un appareil > Associer avec un numero de telephone**, puis saisis ce code.
Les lancements suivants reutilisent la session stockee dans MongoDB, sans
redemander de code.

## Ajouter une commande

1. Cree un fichier dans `commands/`, par exemple `commands/echo.js`.
2. Exporte par defaut un objet `{ name, description, execute }` :

```js
export default {
	name: 'echo',
	description: 'Repete le texte envoye',
	async execute({ sock, msg, jid, text }) {
		await sock.sendMessage(jid, { text: text || '(rien a repeter)' }, { quoted: msg })
	}
}
```

3. Redemarre le bot (`npm start`, ou redeploie sur Render). `handler.js`
   scanne `commands/` au demarrage : aucune autre modification n'est
   necessaire, la commande apparait automatiquement dans `.menu`.

Chaque commande recoit `{ sock, msg, args, text, commands, jid }` et les
erreurs qu'elle leve sont capturees : elles ne font planter ni le bot, ni les
autres commandes.

## Deploiement sur Render

1. Pousse ce depot sur GitHub (prive ou public).
2. Sur [dashboard.render.com](https://dashboard.render.com), **New > Web
   Service**, connecte le depot.
3. Render detecte `package.json` ; renseigne :
   - Build Command : `npm install`
   - Start Command : `npm start`
4. Plan : **Free**.
5. Dans **Environment**, ajoute `PHONE_NUMBER` et `MONGO_URI` (et les
   variables optionnelles si besoin). **Ne jamais** les mettre dans le code
   ou committer un `.env`.
6. Deploie. Dans les logs Render, recupere le code d'appairage et associe le
   bot a ton compte WhatsApp comme en local.
7. Verifie que le service repond bien sur son URL publique (le serveur HTTP
   renvoie `OK`) : c'est ce qui permet a Render de considerer le service en
   bonne sante.

Le plan gratuit de Render met le service en veille apres 15 minutes
d'inactivite HTTP. C'est normal et attendu a ce stade : le maintien en eveil
(ping regulier de l'URL) sera gere **separement**, par un Cloudflare Worker,
une fois que ce bot est valide et stable sur Render.

## Comportement du redemarrage automatique

Le bot ne quitte jamais le processus Node (`process.exit()`) sur un incident
lie a WhatsApp : seul le socket Baileys est ferme puis recree en interne, le
serveur HTTP (exige par Render) reste actif en continu.

- **Watchdog** : si la connexion n'aboutit pas a temps apres une tentative
  (`WATCHDOG_MS` pour une session deja enregistree, `PAIRING_WATCHDOG_MS` en
  attente de pairing code), le bot redemarre sa connexion.
- **Deconnexion WhatsApp** (`connection === 'close'`) :
  - `loggedOut` → **pas** de redemarrage automatique : intervention manuelle
    requise (la session MongoDB est conservee mais invalide).
  - `restartRequired` → redemarrage immediat.
  - tout autre code → redemarrage.
- **`uncaughtException` / `unhandledRejection`** : declenchent aussi un
  redemarrage (filet de securite).
- Un verrou (`restarting`) empeche deux redemarrages simultanes.
- **La session MongoDB n'est jamais effacee automatiquement**, quel que soit
  le cas de redemarrage.

## Choix techniques

Quelques decisions prises pour completer les details non precises dans la
demande initiale :

- **Versions des dependances** : les numeros exacts ont ete verifies sur le
  registre npm au moment de la redaction (`@whiskeysockets/baileys@7.2.3`,
  `mongodb@7.10.1`, `dotenv@18.0.10`, `pino@10.4.0`) plutot que recopies d'un
  gabarit qui pouvait deja etre perime.
- **Dependance `mongodb` ajoutee** : necessaire pour parler a MongoDB Atlas
  (le pilote officiel n'est pas inclus dans Baileys).
- **`malvin-btns` non installe** : aucune commande n'envoie de boutons
  interactifs pour l'instant (seulement du texte) ; a ajouter le jour ou
  c'est reellement utilise, pour eviter une dependance morte.
- **`printQRInTerminal` non utilise** : cette option a ete retiree de
  Baileys (toujours presente dans le type mais marquee `@deprecated`/
  supprimee) ; le pairing code est demande des que l'evenement `qr` apparait
  dans `connection.update`, exactement comme le fait l'exemple officiel du
  depot Baileys.
- **Pairing code dans les logs** : affiche en clair une seule fois sur
  `console.log` (necessaire pour pouvoir l'utiliser), mais jamais en entier
  dans le logger structure `pino` (version masquee uniquement), au cas ou
  ces logs seraient un jour centralises/exportes.
- **`syncFullHistory: false`** : economise de la memoire sur le plan gratuit
  de Render (RAM limitee) ; n'affecte pas les commandes du bot.
- **`makeCacheableSignalKeyStore`** : ajoute un cache en memoire devant les
  lectures MongoDB des cles Signal (recommande par Baileys), pour limiter la
  latence reseau sur chaque operation de chiffrement.
- **Arret `SIGTERM`** ajoute en plus de la demande initiale : ferme proprement
  Mongo et le socket si Render envoie un signal d'arret (redeploiement),
  sans attendre un crash.
