# Sécurité : pièges à ne pas reproduire

Relevés lors de l'audit du 27 octobre 2026. Le détail des corrections, classées par criticité, est dans `plans/securite-production.md` ; retirer une ligne d'ici quand le point est corrigé partout.

## Règles

- **Aléa côté serveur = `node:crypto`.** Une graine de partie, un code de salle, un jeton : `randomBytes` / `randomInt` / `randomUUID`, jamais `Math.random()`. Son état se retrouve à partir des valeurs qu'il a produites (codes de salle affichés), donc la graine d'une partie en ligne deviendrait prévisible et tous ses calculs avec. `randomSeed()` de game-core (`rng.ts`) repose sur `Math.random` : il convient au solo, jamais au serveur.
- **Un secret d'exemple ne doit jamais démarrer en production.** Better Auth ne refuse que son propre secret par défaut, pas `remplace-moi-…` de `.env.example`. Les secrets actuels sont vérifiés au démarrage (`assertProductionSecrets` dans `apps/web/src/lib/env.ts`, `gameTokenSecretError` dans `apps/game-server/src/env.ts`) : tout nouveau secret doit y être ajouté.
- **Pas de droit accordé sur une adresse e-mail non vérifiée.** Les e-mails ne sont pas vérifiés à l'inscription : n'importe qui peut prendre une adresse qui n'a pas encore de compte (ou plus de compte). Les administrateurs sont donc désignés par id (`ADMIN_USER_IDS`) ; faire de même pour tout rôle ou accès futur.
- **Toute ressource créable par un inconnu a une limite.** Jeton invité, salle, connexion WebSocket, partie solo, retour : chacun doit être borné par compte ou par IP, sinon une boucle remplit la mémoire du serveur de jeu ou la base. Exemples à suivre : `createFeedback`, `MAX_PENDING_REQUESTS`, `GUILD_MAX_PENDING_INVITES`, `rateLimited` (`apps/web/src/lib/rateLimit.ts`, compteur en base, partagé entre instances et redémarrages), `limits.ts` du serveur de jeu (connexions par IP, matchmaking par IP, plafonds de salles et de présence). Toute nouvelle salle Colyseus appelle `checkMatchmake` dans son `onAuth` statique.
- **Le client ne donne pas de temps.** En ligne et au calcul du jour, le serveur chronomètre ; en solo, `timeMs` vient du navigateur et n'est acceptable que parce que le solo ne compte pas pour l'Elo. Ne jamais faire entrer une donnée du solo dans un classement.
- **Succès** : `UserStats.wins` compte les victoires contre des invités ; les succès de victoires n'utilisent que les parties classées (`GameFacts.won`). Tout exploit de vitesse et toute source d'un titre `epic` ou `legendary` porte `online: true` (vérifié par `achievements.test.ts`).
- **Pas de droit dans `additionalFields`** : ces champs de Better Auth sont modifiables par le client via `updateUser`. Une donnée que le joueur ne doit pas fixer seul (comme `User.titleId`) reste hors de cette liste, derrière une route qui vérifie le droit.
- **Calcul du jour** : un essai d'invité ne se recommence pas dans le même navigateur, mais rien n'empêche un second navigateur de voir les calculs, puis de jouer vite et de s'inscrire (`GUEST_STARTS_PER_HOUR` freine seulement). Un second compte a le même effet. Risque accepté : c'est le prix du jeu sans compte, et les calculs du jour s'échangent de toute façon entre joueurs.
- **Anti-bot du calcul du jour** : `checkDailyBot` ne bannit que l'impossible (bonne réponse sous `DAILY_BAN_MS` = 400 ms, temps mesuré par le serveur) ; un bot qui attend une demi-seconde passe et n'est que signalé (`BotReport`, `/admin/bans`). Les e-mails n'étant pas vérifiés, un banni recrée un compte : le ban est un frein. Les lobbys n'ont pas encore de détection (un invité y serait seulement exclu de la salle). Tout nouvel accès en ligne réservé aux comptes doit lire `getBan`.
- **Chemins internes** : une regex qui accepte `/` puis n'importe quoi accepte aussi `//hote` (adresse d'un autre site). Toujours `^\/(?!\/)`, comme `?from=` de `/feedback`.
- **Messages Colyseus** : un type sans gestionnaire n'est ni limité ni ignoré en silence. Garder un `onMessage("*", () => {})` dans chaque salle (`GameRoom`, `PresenceRoom`).
- **Momie (donjons)** : l'énoncé part au navigateur puis n'est plus renvoyé après `visibleMs` ; un client modifié peut le garder affiché. Risque accepté : coopération sans classement. Ne pas reprendre ce mécanisme pour un mode classé.
- **Variable d'environnement documentée = variable lue.** Ne jamais décrire une protection qu'aucun code n'applique (c'était le cas de `WEB_ORIGIN` jusqu'au 28 octobre 2026).
- **Adresse IP derrière un proxy** : `x-real-ip` puis le premier élément de `x-forwarded-for`. Sur Scalingo, vérifier après le premier déploiement que les journaux montrent des IP différentes (sinon tous les joueurs partagent un compteur).
- **Service worker** : il ne met en cache que la page hors ligne et des fichiers publics et immuables (`/_next/static`, `/icons`). Ne jamais y ajouter une page, une réponse d'API ou quoi que ce soit qui dépende du compte : sur un appareil partagé, le joueur suivant la verrait, et une réponse gardée contredirait « le serveur décide ».
- **CSP** : `script-src` garde `'unsafe-inline'` (script de thème, amorçage de Next) ; ne pas ajouter d'autre script en ligne ni d'origine externe sans mettre à jour `next.config.ts`.

## Avant une mise en production

1. Variables de `README.md` (« Mettre en ligne ») posées sur l'application Scalingo, dont `DIRECT_URL` à côté de `DATABASE_URL` (et `WEB_ORIGIN` si le serveur de jeu tourne dans une application séparée).
2. Secrets générés (`openssl rand -base64 32`), différents pour `BETTER_AUTH_SECRET` et `GAME_TOKEN_SECRET`, identiques entre le site et le serveur de jeu pour `GAME_TOKEN_SECRET`.
3. Serveur de jeu lancé par son script `start` (qui fixe `NODE_ENV=production`, sans quoi la vérification du secret ne porte que sur sa présence).
4. `ADMIN_USER_IDS` : ids de comptes créés sur le site en ligne, jamais d'e-mails.
5. `AUTH_RATE_LIMIT_DISABLED` absent.
6. `pnpm audit --prod` : les alertes actuelles viennent d'outils de build et de test, à revoir à chaque mise à jour.
