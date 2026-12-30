# Pattes & Baffes

Un jeu de combat de plateforme en 3D, dans le navigateur. On choisit un animal parmi huit et un niveau parmi huit : l'Arène céleste, qui flotte au-dessus d'une mer de nuages, la Tour du château, où l'on grimpe de plaque en plaque jusqu'au sommet, le Volcan des champignons, avec sa lave, son échelle et ses champignons qui font rebondir, la Forêt géante, avec ses arbres immenses, ses ronces et ses deux champignons ascenseurs, la Planète de Noé, qui se casse en morceaux au milieu de l'espace, ou la Planète du Petit Prince, dont on fait le tour à pied. Plus tes dégâts (en %) montent, plus tu es éjecté loin. Tu perds une vie si tu sors de l'écran, et chacun a 3 vies. Pendant le combat, dix objets tombent du ciel : on les ramasse, on les jette ou on frappe avec. On joue à deux sur le même clavier ou contre l'ordinateur.

**Jouer en ligne :** https://jonas-de-cuisinez-pour-bebe.github.io/pattes-et-baffes/

GitHub Pages sert la branche `main` telle quelle : chaque push met le jeu en ligne à jour, en une minute ou deux.

Les choix faits en route et leurs raisons sont dans [DECISIONS.md](DECISIONS.md).

## Commandes

| | Joueur 1 | Joueur 2 |
|---|---|---|
| Bouger | Z Q S D (W A S D en QWERTY) | flèches |
| Sauter | Z (Haut) | ↑ |
| Frapper | Espace, F ou G | Maj droite, Alt/Option droite ou 0 du pavé numérique |
| Lancer (objets) | E | Entrée ou . du pavé numérique |

**Seul contre l'ordi**, J1 peut aussi jouer avec les flèches, Maj droite (ou le 0 du pavé) et Entrée, au choix ou en mélangeant avec ZQSD, Espace et E. À deux, ces touches restent au joueur 2.

Le jeu n'a qu'un bouton, Frappe. Le coup change selon la direction tenue et selon que tu es au sol ou en l'air :

- **Frappe seule au sol** : enchaînement de trois coups si tu tapes plusieurs fois.
- **Côté, Haut ou Bas + Frappe au sol** : coups forts. Garde Frappe enfoncée pour les charger, jusqu'à 1 s et +40 % de dégâts.
- **En l'air** : un coup neutre, un vers l'avant, un vers l'arrière, un vers le bas et un vers le haut. Le coup vers le bas enfonce l'adversaire.
- **Haut + Frappe en l'air** fait aussi remonter, une fois par saut. C'est ta remontée quand tu es éjecté.
- **Accroche au bord** : elle est automatique. Ensuite, vers l'arène pour remonter, Haut pour sauter, Frappe pour remonter en frappant, et l'autre côté ou Bas pour lâcher.
- **Bouclier** (Maj gauche ou C pour le joueur 1, la touche à gauche de Maj droite pour le joueur 2, LT ou RT à la manette, « Garde » sur écran tactile) : il arrête tous les coups mais s'use, et se refait quand on le baisse. S'il casse, on est sonné. Levé juste avant le coup, il ne s'use pas et l'attaquant reste figé un instant.
- **Esquive** : Bouclier avec Gauche ou Droite fait une roulade qu'on ne peut pas toucher. En l'air, Bouclier fait une feinte, une fois par saut.
- **Saut court** : relâche Haut tout de suite.
- **Garde Bas sur une plaque rouge** (Tour du château) : tu passes à travers et tu tombes sur ce qu'il y a dessous. Un appui bref ne fait pas tomber.

Dans les menus :

- Entrée valide.
- Échap revient en arrière, et met en pause pendant le combat.
- **De deux à quatre joueurs** : à l'écran de choix, chaque humain déplace une main (stick, croix, clavier, souris ou doigt) et pose son jeton sur un combattant. Les jetons des ordis sont déjà posés ; n'importe quelle main peut les déplacer. Sous chaque combattant : Humain ou Ordi, et pour un ordi son niveau, 1, 2 ou 3. « Ajouter un joueur » et la croix changent le nombre de joueurs. Une manette branchée rejoint la partie en appuyant sur un bouton ; sans manette, deux humains au plus se partagent le clavier. Retour reprend son jeton.
- **Qui joue avec quoi** : deux humains au plus sur le clavier, et une manette par joueur de plus. Un appui sur une manette sans joueur la fait entrer dans la partie. « Donner la manette », sous un joueur humain, la lui attribue ; avec plusieurs manettes, « Autre manette » passe à la suivante. Le choix est gardé.
- **Équipes** : à trois ou quatre, « Équipes : Oui », en haut de l'écran de choix, fait jouer les rouges contre les bleus. Le bouton de couleur sous chaque combattant le change d'équipe. On ne se blesse pas entre alliés, et le combat finit quand une équipe entière est sortie. Deux humains avec des ordis sont mis ensemble d'office.
- Sinon, chacun pour soi : le dernier debout gagne. Le même animal pris plusieurs fois change de couleur à chaque fois.
- **Aventure** : seul ou à deux, à choisir dès l'accueil (« Baston » ou « Aventure »). Dix étapes, dans tous les mondes sauf la planète du Petit Prince, dont quatre boss géants. Chaque boss a son pouvoir : boule de feu (Braisemort), cadeaux piégés (Père Noël), soucoupe à rayon (Zorglax), canons et onde tranchante (Barbe-Salée). Il brille quand il prépare son coup : le frapper à ce moment-là l'annule et le sonne. Feu, cadeaux et onde se renvoient d'un coup bien placé. À leur dernière vie, tous sauf Braisemort entrent en rage. Cinq vies pour toute l'aventure : elles ne reviennent pas d'une étape à l'autre, les pourcentages si. À zéro, un continue en rend cinq ; il y en a deux, et la fois d'après c'est game over. L'aventure part toujours du premier monde et se fait d'une traite : on ne choisit pas l'étape, et quitter oblige à tout reprendre. Une à trois étoiles selon les vies perdues dans l'étape. « Jouer à deux », à l'écran de choix, ou un appui sur une manette libre : le deuxième joueur fait équipe avec le premier, contre des adversaires plus coriaces. Tant que l'un des deux est debout, rien n'est perdu, et celui qui était tombé revient avec une vie à l'étape suivante ; les étoiles comptent les vies de celui qui s'en sort le mieux.
- **Trophées** : finir l'aventure donne une statue du combattant, en or sans continue, en argent avec un, en bronze avec deux. La collection s'ouvre depuis l'accueil.
- **Cinématiques** : au game over, la chute sous l'orage et les cinq cœurs qui éclatent ; à la fin de l'aventure, le dernier coup au ralenti puis la fête dans le stade. Frappe, Entrée ou « Passer » les raccourcit.
- Une fois tous les combattants prêts, Frappe ouvre le choix du niveau : six photos et « Aléatoire », avec les flèches puis Frappe, ou d'un clic. En aléatoire, chaque revanche change de niveau.
- « Objets : Oui / Non » est sur le même écran (Tab au clavier). Ils sont activés par défaut.
- À la fin du combat : Revanche, Autre niveau ou Autres combattants.
- M coupe tous les sons. Le bouton en forme de note, à côté du haut-parleur, coupe la musique seule.

**Manettes** : jusqu'à quatre, dans l'ordre des joueurs humains tant qu'on n'a pas choisi. Le navigateur ne montre une manette qu'après un premier appui sur l'un de ses boutons, jeu ouvert. Par défaut : stick pour bouger, Y (le bouton du haut) pour sauter, A, B, X ou RB pour frapper, LB pour lancer, LT ou RT pour le bouclier, croix pour narguer (vers le bas, la danse de l'aura ; ailleurs, le 67), Start pour la pause. Dans les menus, la croix navigue. Une manette sans stick garde la croix pour bouger et nargue avec Select. Sur une manette PlayStation ou Switch, ce sont les boutons aux mêmes places. Les 8BitDo reliées en Bluetooth, qui rangent leurs boutons autrement, sont reconnues et réglées d'office.

**Régler la manette** : l'icône de manette sur l'écran de sélection ouvre un écran où chaque action s'allume quand on appuie sur son bouton. « Vibrations » y coupe ou remet les secousses sur les gros coups (si la manette et le navigateur savent le faire).
- « Changer » donne un autre bouton à une action, « + » lui en ajoute un. Un bouton ne sert qu'à une action : il quitte celle qu'il avait.
- « Tout régler » demande les boutons l'un après l'autre : Sauter, Frapper, Lancer, Bouclier, Narguer, Pause. « Régler la croix » fait de même pour les quatre directions.
- « Par défaut » revient au réglage d'origine.
- Le stick gauche fait toujours bouger. La croix aussi, si « Narguer » est donné à un autre bouton.
- Le réglage est gardé dans le navigateur, pour chaque modèle de manette.
- Sur cet écran, les boutons de la manette ne font que s'allumer : on le pilote à la souris, au doigt ou au clavier (flèches, Entrée, Échap). À la manette seule, garde Start pour tout régler et garde B pour revenir.

**Écran tactile** : un joystick à gauche, Saut, Frappe et Garde à droite. Un bouton Lancer apparaît quand tu tiens un objet ou qu'un objet lancé arrive sur toi. Sur téléphone, tu joues contre l'ordi.

## Crée ton perso

Case « Toi ? » de la sélection. On peut en garder 24. Un selfie, une photo choisie, collée ou déposée, et un bonhomme en 3D arrive avec tes traits. Tout se retouche ensuite à la main : visage, cheveux, look, style de combat (Équilibré, Rapide, Costaud). L'onglet Look a aussi des chapeaux (pirate, bandana, cow-boy, haut-de-forme, sorcier, couronne, viking, Père Noël, toque, casquette Ramoloss), un bandeau sur l'œil, des crochets et une épée : pour la frime, ils ne changent pas les coups. Les persos sont gardés dans le navigateur. Le crayon sur la carte sert à retoucher ou supprimer.

La lecture de la photo ne marche que dans la page claude.ai, avec le compte de qui joue. Partout ailleurs (GitHub Pages, en local, hors ligne), les boutons de photo sont cachés et on crée son perso à la main.

## Les objets

Un objet tombe du ciel toutes les 8 à 12 s, sur une surface tirée au hasard (les plus larges plus souvent). Il y en a 3 au plus en même temps. Un objet que personne ne ramasse disparaît au bout de 15 s, en clignotant pendant les 2 dernières secondes. Les dix sortes tombent chacune une fois avant de revenir.

- **Ramasser** : Lancer, ou Frappe seule ou de côté, au sol à côté de l'objet. Haut ou Bas + Frappe frappent quand même. On ne tient qu'un objet à la fois.
- **Lancer** : Lancer seul jette devant toi. Avec une direction, tu jettes vers le haut, vers l'arrière (tu te retournes) ou vers le bas. Vers le bas au sol, tu poses l'objet à tes pieds : une bombe ou une peau de banane devient un piège, et une ruche se casse.
- **Attraper au vol** : appuie sur Lancer au moment où un objet lancé arrive sur toi, les mains vides.
- **Un coup peut te faire lâcher ton objet** : c'est rare sur un petit coup, plus fréquent sur un gros, et de plus en plus quand tu es blessé. Il tombe à côté de toi, et n'importe qui peut le ramasser. Si tu es éjecté, tu le perds.
- **En l'air, Haut + Frappe reste le coup pour remonter**, même avec un objet en main.

Cinq objets **se lancent** : Frappe ou Lancer les jette.

| Objet | Effet |
|---|---|
| Bombe | Explose au premier contact, avec un combattant ou le décor, et souffle tout ce qui est autour, toi compris. Posée au sol, elle explose au bout de 2 s. |
| Tarte à la crème | Part tout droit. Peu de dégâts et presque pas de recul, mais elle sonne un instant et laisse de la crème sur la figure. |
| Peau de banane | Lancée, elle se pose là où elle tombe. Celui qui marche dessus glisse et tombe, toi compris. Elle reste 10 s. |
| Ruche | Se casse au contact. Un essaim poursuit le combattant le plus proche pendant 4 s et le pique, mais jamais celui qui l'a lancée. |
| Boomerang | Ralentit, fait demi-tour et touche à l'aller comme au retour. Il revient dans ta main si tu as les mains libres. |

Cinq objets **se gardent** : Frappe frappe avec, au sol et en l'air ; Lancer les jette exprès.

| Objet | Effet |
|---|---|
| Batte | Lente et puissante. Chargée à fond sur le coup de côté, c'est le coup de circuit : il part 15 % plus loin, avec un éclair doré. |
| Poêle | Étourdit celui qu'elle touche. Elle renvoie aussi les objets lancés qui passent dans son coup. |
| Baguette | Coups rapides et longue portée. Elle raccourcit à chaque coup et s'émiette au 10e. |
| Poisson | Une rafale de quatre petites gifles, puis une grande qui envoie. |
| Parapluie | Frappe comme une arme moyenne. En l'air, garde Haut pour l'ouvrir et descendre en planant. |

Une arme lancée exprès touche une fois, puis retombe sans danger et se ramasse.

## Les niveaux

- **Arène céleste** : une grande plateforme de pierre, sans rien dessus, avec un bord à attraper de chaque côté. C'est le niveau de départ.
- **Tour du château**, d'après ton schéma. Il y a deux supports de pierre en bas : J1 part à gauche, J2 à droite, au pied de la tour. Sept plaques rouges montent en zigzag vers le sommet d'une tour bleue, avec le vide en dessous. On monte en sautant de plaque en plaque. On traverse une plaque en sautant par en dessous, et on redescend en gardant Bas. Le sommet, à créneaux, est la place forte : c'est là qu'il faut le plus de pourcentage pour être éjecté.
- **Planète du Petit Prince**, d'après le dessin et les règles de Maxence. Une planète ronde : on marche dessus, sur les côtés et en dessous.
  - La gravité est plus faible et tire vers le centre de la planète. Gauche et Droite suivent l'écran, même la tête en bas ; tant qu'on garde la touche, on continue le tour.
  - **Météorites** : un cercle rouge montre où elles vont tomber. Elles blessent en vol, et brûlent encore un peu une fois tombées.
  - **Trou au nuage violet**, près du Petit Prince : il empoisonne.
  - **Trois cratères de lave** : ils brûlent les fesses.
  - **Baobabs** : ils poussent, rougissent, explosent et disparaissent (5 s en tout).
- **Montagne du dahu**, d'après un dessin. Deux montagnes à trois paliers, sur un sol orange.
  - **Dahu** : avec ses deux pattes plus courtes, il ne sait que tourner autour des montagnes (un tour en 3,4 s). Il monte la première jusqu'au sommet, saute sur la seconde, la redescend, et revient par derrière. Une cloche sonne avant qu'il passe devant. Sur son passage, un coup de corne dans les fesses (8 %). On saute par-dessus ; les bouts des sentiers et du sol sont à l'abri.
  - **Avalanche** : toutes les 25 s environ, une montagne après l'autre. Ça gronde 2 s au sommet, puis la neige dévale le versant extérieur et emporte vers le vide (7 %). L'autre versant est à l'abri, et on peut encore revenir.
  - **Marmottes** : quatre trous au sol. Elles sifflent quand le dahu arrive et sortent toutes avant une avalanche. Marcher dessus fait trébucher (2 %) ; une baffe les envoie valser.
  - **Douze nuages** : chacun fait rebondir une fois, disparaît, puis revient au bout de 3,7 s.
  - **Plante carnivore** : elle vise qui s'approche (une demi-seconde), puis mord là où il était. La toucher empoisonne pendant 10 secondes (3 %, puis 1 % par seconde).
- **Circuit de Maxence**, d'après son dessin et ses règles. Une longue route sans aucun trou, et au-dessus un pont en deux morceaux. On perd seulement en sortant du décor, après la ligne à damier et les drapeaux.
  - **Formule 1** : une toutes les 10 secondes, la rouge sur le pont, la verte sur la route, puis les deux à la fois. Des flèches clignotent 2 s avant du côté où elle arrive. Touché : 9 % et un grand vol plané. On peut sauter par-dessus.
  - **Pompe à essence**, sous le pont : elle tremble, puis crache partout. Une goutte brûle ; par terre, elle reste en feu une seconde et demie. Le pont protège.
  - **Pont** : on le traverse en sautant, de n'importe où ; Bas pour redescendre.
  - Le tableau R / V compte les passages, et les animaux des tribunes, en maillot rouge ou vert, fêtent leur couleur.
- **Piscine aux bulles**, d'après un dessin et ses règles : le bassin est coupé en deux comme un aquarium.
  - **Plongeoirs** : sauter sur le bout jaune fait rebondir ; debout dessus, on ne bouge pas.
  - **Petit bateau** : il va et vient, et emporte qui est dessus.
  - **Plongeur** : sauter sur sa tête envoie sur la plaque au-dessus.
  - **Bulles bleues** : on y entre par n'importe quelle bulle et elles emmènent à l'autre bout. Saut fait éclater la bulle.
  - **Bulles d'acide**, en vert : pareil, avec environ 12 % de dégâts.
  - **Nager** : Bas pour plonger, Haut ou Saut pour remonter, Saut à la surface pour sortir. On se retourne en nageant, comme au sol. Cinq bulles au-dessus de la tête montrent l'air qui reste ; au bout de 10 secondes sous l'eau, on se noie (une vie). À la surface ou dehors, on reprend son souffle en 2 secondes.
  - **Passage sous le bassin**, au sec : Bas sur la grille à droite pour descendre, l'échelle pour remonter.
- **Pont des étoiles**, d'après un dessin et ses règles : une belle nuit au clair de lune, sur un long pont sans aucun trou. On perd seulement en sortant du décor.
  - **Téléporteurs**, au sol rouge et au dôme doré : se tenir au milieu de l'un emmène dans l'autre, dans les deux sens. On ne peut pas être frappé pendant le voyage. Pour repartir, il faut d'abord s'écarter du milieu.
  - **Six nuages** : ils se balancent et portent qui est dessus. Ils se dissolvent 0,9 s après qu'on s'y est posé et reviennent 3,5 s plus tard.
  - **Étoiles** : elles scintillent. Les toucher les fait briller et tinter, sans aucun effet sur le combat.
- **Plage aux trois mondes**, d'après trois dessins. On change de scène toutes les 30 secondes.
  - **Plateforme** : elle sort à 22 secondes, avec un compte à rebours avant le départ. Elle s'élève lentement : on peut encore sauter dessus du sol pendant une bonne seconde. La marée monte derrière elle et noie qui reste en bas (une vie).
  - **Vol** : six nuages bien blancs, sur les côtés et sous la plateforme, servent de marches pour remonter. Plus bas, le vide : qui tombe perd une vie, sauf tout à la fin, quand le nouveau monde arrive. On ne s'y noie pas pendant les sept premières secondes.
  - **Scène 1, la grande plage** : l'eau est à gauche, on s'y enfonce et on se noie si on y reste. Le toit du marchand de glaces fait rebondir. Trois plateformes dans le palmier.
  - **Scène 2, la petite île** : très peu de place, un feu de camp qui brûle les fesses, un petit palmier à cinq plateformes.
  - **Scène 3, la mer au poisson** : du sable aux deux bouts, de l'eau au milieu où l'on tient un moment. Toutes les 10 secondes environ, des bulles, puis le gros poisson saute. Sa gueule emporte au fond (une vie).
  - Après la scène 3, on revient à la première.
- **Jungle de Maxence**, d'après le dessin et les règles de Maxence.
  - **Grande fleur**, en haut de l'arbre de gauche : elle fait rebondir très haut, sans jamais coûter une vie.
  - **Clôture électrique** : on reste figé, secoué (7 %), puis on est renvoyé en l'air.
  - **Lianes** : sauter dessus suffit pour s'accrocher. Gauche et Droite balancent, Haut et Bas font grimper et descendre, Saut avec une direction fait lâcher, Frappe lâche et frappe.
  - **Sables mouvants**, à côté de l'échelle : immobile, on est avalé en 3,5 secondes (une vie). On en sort en marchant ou en sautant.
  - **Singe** : deux noix de coco toutes les 3 secondes, 5 % chacune.
  - **Hérisson**, au bout du pont : il pique les fesses (5 %).
- **Mars de Maxence**, d'après le dessin et les règles de Maxence.
  - **Gravité** : on saute plus haut et on tombe lentement. En gardant Saut, on vole environ 3 secondes, puis on perd de l'altitude peu à peu.
  - **Martien** : ses quatre épées piquent les fesses de qui s'approche trop (5 %). On passe par la plaque au-dessus de lui.
  - **Fusée** : elle décolle environ toutes les 35 secondes, après un compte à rebours de 3 secondes. Elle emporte qui est dessus ou juste à côté. Il faut sauter avant le vide, sinon c'est une vie.
  - **Cratères** : ils font rebondir, le grand beaucoup plus haut.
  - **Soleil** : en haut à gauche, il brûle les fesses (6 %) et repousse.
- **Noël de Noé**, d'après le dessin et les règles de Noé. On marche sur les cadeaux.
  - **Deux lutins farceurs**, tout petits : ils font des croche-pieds (2 %), chipent l'objet qu'on tient et lancent des boules de neige à qui est perché. Le bouclier les fait rater. Une baffe les envoie valser et ouvre un des deux cadeaux bleus : un objet en sort, même avec Objets : Non.
  - **Lutin** : toutes les 30 secondes, il fait exploser un des deux cadeaux noirs, après un compte à rebours 3, 2, 1. Un nouveau cadeau noir arrive ensuite.
- **Planète de Noé**, d'après le dessin et les règles de Noé. Une planète bleue dont neuf bouts sur dix peuvent tomber.
  - Les boules marron foncent dessus : le bout touché craque pendant une seconde, tombe avec celui qui est resté, puis repousse au bout de 8 s.
  - L'extraterrestre violet : qui marche dessus ne peut plus bouger pendant 10 s, et l'autre peut frapper. Un gros coup qui éjecte libère.
  - Les cinq points rouges brûlent les fesses.
  - L'étoile filante fait trois tours, puis tombe dans le vide. On peut monter dessus.
- **Forêt géante**, d'après ton dessin. Trois arbres immenses, des branches où l'on marche et deux échelles.
  - **Ronces** : tomber dedans pique les fesses (5 %) et fait bondir.
  - **Champignon rouge** : il propulse 10 m plus haut.
  - **Champignon violet** : 16 m, mais il empoisonne : un nuage suit le personnage 3 secondes et lui coûte 8 % en tout.
- **Volcan des champignons**, d'après ton dessin. Un volcan ouvert en coupe, de la lave au fond et tout autour.
  - **Lave** : elle brûle les fesses (6 %) et te fait sauter vers le haut. Dans le cratère, elle monte et descend sans rythme fixe : parfois doucement, parfois d'un coup, parfois en hésitant, et jusqu'à recouvrir les deux plaques.
  - **Geyser** : toutes les 30 secondes environ (entre 15 et 55 s), la lave se retire, le volcan fume et gronde 2 à 3 s, puis il déborde et crache une colonne de lave. Qui reste au sommet est brûlé (10 %) et projeté. Les îlots sont à l'abri.
  - **Échelle** : à côté, Haut pour monter ; dessus, Bas pour descendre. Frapper ou recevoir un coup fait lâcher. On peut aussi la quitter avec Gauche ou Droite.
  - **Champignons** : un sur chaque îlot du haut. Quand l'un grossit, l'autre rapetisse. Plus il est gros, plus il fait décoller haut.
  - **Plafond** : seul un coup reçu peut t'éjecter par le haut, jamais un saut ni un champignon.

Le niveau se choisit après les combattants, sur son propre écran. Ses photos sont dans `js/miniatures.js` ; quand un décor change, les refaire avec `node outils/miniatures.mjs`, puis http://localhost:8780/outils/miniatures.html?envoi=1. Pendant le compte à rebours, la caméra montre tout le niveau, puis elle suit le combat.

## Lancer en local

Aucune installation : ce sont des modules JavaScript servis tels quels. Depuis le dossier du jeu :

```bash
python3 -m http.server 8780
```

Puis ouvre http://localhost:8780. Dans l'app Claude, l'aperçu s'appelle `pattes-et-baffes` dans `.claude/launch.json`.

## Fichier unique (pour publier ou jouer hors ligne)

```bash
node outils/build.mjs
```

Le script écrit `dist/pattes-et-baffes.html` (~18 Mo, musiques et Three.js compris). Ce fichier s'ouvre d'un double-clic, sans serveur, et c'est lui qui est publié en artifact. Le script utilise esbuild : la copie locale si elle existe, sinon celle du projet voisin `mega-battles`. Sinon, lance `npm i -D esbuild` dans ce dossier.

## Banc d'essai du moteur

```bash
node outils/test-sim.mjs 8 3
node outils/test-sim.mjs 3 3 tour
```

Le premier nombre est le nombre de graines, le deuxième le niveau de l'ordi (1 à 3), le troisième le niveau de jeu (`arene` par défaut, `tour`, `volcan`, `foret`, `planete`, `prince`, `noel` ou `mars`).

- **Sur l'arène**, le banc vérifie trois règles de base : éjection à fort pourcentage, pas d'éjection à 0 %, accroche au bord. Il teste aussi 80 situations de remontée.
- **Sur la tour**, il vérifie sept règles : départ, plaques traversables dans les deux sens, pied de la tour, sommet. Il fait aussi faire à l'ordi 24 trajets d'un bout à l'autre du niveau et teste 72 retours après une éjection.

Ensuite, il fait jouer l'ordi contre lui-même sur les 64 duels. Il donne la durée des combats, le pourcentage d'éjection, les chutes sans coup et le taux de victoire de chaque animal. Ce banc se joue sans objets, et il doit donner exactement les mêmes chiffres qu'avant l'ajout des objets.

Les objets ont leur propre banc :

```bash
node outils/test-objets.mjs 3
node outils/test-objets.mjs --vite
```

Il vérifie 25 règles des objets : apparition, ramassage, lancers dans les quatre directions, attraper au vol, explosion, pièges, essaim, boomerang, poêle, baguette, poisson, parapluie, objet perdu à l'éjection. Ensuite, il fait jouer l'ordi difficile avec objets sur les deux niveaux et compte ce qui se passe par combat. `--vite` ne fait que les vérifications.

`node outils/test-aventure.mjs` contrôle les étapes, les boss et la difficulté de l'aventure, seul et à deux (`16 duo` : à deux seulement).

`node outils/test-boss.mjs` contrôle les pouvoirs des boss : départ, coup cassé, renvoi, rage.

`node outils/test-equipes.mjs` contrôle les combats en équipes.

`node outils/test-bouclier.mjs` contrôle le bouclier, l'esquive et l'usage qu'en fait l'ordi ; `node outils/test-vibrations.mjs` contrôle les vibrations.

`node outils/test-valise.mjs` contrôle le code qui transporte les persos.

Les persos créés ont le leur, `node outils/test-perso.mjs 6` : traits invalides écartés, puis taux de victoire des trois styles contre les 8 animaux. Contrôle visuel : outils/planche-perso.html?p=coiffure.

`node outils/test-prince.mjs` contrôle la gravité ronde, le tour complet, les commandes la tête en bas, les météorites, le nuage violet, la lave et les baobabs, puis fait jouer l'ordi.

`node outils/test-plage.mjs` contrôle les trois scènes, la noyade, la plateforme, la marée, le feu et le poisson, puis fait jouer l'ordi.

`node outils/test-ciels.mjs` dessine tous les niveaux et les trois voyages de la plage dans un Chrome invisible.

`node outils/test-jungle.mjs` contrôle la fleur, la clôture, les lianes, les sables, le singe et le hérisson, puis fait jouer l'ordi.

`node outils/test-montagne.mjs` contrôle la ronde du dahu, le coup de corne, les nuages et la plante, puis fait jouer l'ordi.

`node outils/test-circuit.mjs` contrôle le pont, les bords, les Formule 1, la pompe et la marge pour sauter, puis fait jouer l'ordi.

`node outils/test-foule.mjs` contrôle les réactions de la foule (`js/foule.js`) : gros coup, éjection, et le nom scandé de celui qui mène largement. `node outils/test-registre.mjs` contrôle que les persos gardés dans le compte claude.ai ne se perdent pas (`js/registre.js`, `js/nuage.js`).

`node outils/test-narguer.mjs` contrôle la touche pour narguer, au clavier et à la manette, pour chaque animal dans chaque niveau.

`node outils/test-piscine.mjs` contrôle les rebonds, le bateau, les bulles, la nage, la noyade et le passage pour chaque animal, puis fait jouer l'ordi.

`node outils/test-nuit.mjs` contrôle les téléporteurs, les nuages et la montée jusqu'aux étoiles pour chaque animal, puis fait jouer l'ordi.

`node outils/test-mars.mjs` contrôle le vol, les cratères, le Martien, le soleil et la fusée, puis fait jouer l'ordi. `outils/scene.html?n=mars` permet de regarder un niveau sans jouer.

`node outils/test-noel.mjs` contrôle les lutins farceurs, les cadeaux bleus et noirs, le grand lutin, puis fait jouer l'ordi.

`node outils/test-planete.mjs` contrôle les bouts qui tombent, les boules, l'extraterrestre, les points rouges et l'étoile, puis fait jouer l'ordi sur la planète.

`node outils/test-quatre.mjs [graines]` contrôle les combats à trois et quatre dans tous les niveaux. `node outils/test-places.mjs` contrôle les places, le clavier partagé et les manettes.

`node outils/test-foret.mjs` contrôle les échelles, les ronces, les deux champignons et le plafond, puis fait jouer l'ordi en forêt.

`node outils/test-volcan.mjs` contrôle l'échelle, la lave, les champignons et le plafond, puis fait jouer l'ordi au volcan.

Pour regarder deux ordis s'affronter sans fin, ouvre http://localhost:8780/outils/spectateur.html. Paramètres : `?niveau=tour&j1=renard&j2=ours&ordi=3&vitesse=1`, et `&objets=1` pour jouer avec les objets. Les animaux sont renard, ours, lapin, grenouille, chat, elephant, cochon et lion. Cette page sert au développement et ne fait pas partie du jeu publié.

## Organisation du code

| Fichier | Rôle |
|---|---|
| `index.html` | Page, styles, écrans en HTML |
| `js/partie.js` | La partie d'aventure (vies, continues), les trophées et la réunion de deux sauvegardes. Sans rendu. |
| `js/trophee3d.js` | Les statues en or, argent et bronze, et leurs photos. |
| `js/nuage.js` | La sauvegarde de l'aventure dans le compte claude.ai (capacités `db` et `user`). |
| `js/sim.js` | Simulation à pas fixe de 60 images/s : physique, coups, pourcentages, éjections, vies. Sans rendu, elle tourne aussi dans Node. |
| `js/moves.js` | Tables des coups (fenêtres actives, dégâts, angles, recul) adaptées à chaque animal |
| `js/roster.js` | Les 8 animaux : stats, couleurs, coups propres |
| `js/stages.js` | Les niveaux : blocs pleins, plaques, bords à attraper, zones d'éjection, cadrage de la caméra |
| `js/items.js` | Les objets : apparition, vol, lancers, pièges, explosion, essaim, boomerang. Sans rendu, comme la simulation. |
| `js/geom.js` | Petits calculs de géométrie partagés par la simulation et les objets |
| `js/ai.js` | L'ordinateur, en 3 niveaux. Sur la tour, il calcule ses trajets de plaque en plaque. Avec les objets, il les ramasse, les lance et évite les pièges. |
| `js/models.js`, `js/sculpt.js`, `js/sculpt/` | Les huit animaux sculptés, leurs couleurs et leurs animations, y compris l'objet tenu en main |
| `js/badass.js` | La carrure de bagarreur des animaux (remodelage au chargement) et le poing fermé |
| `js/perso.js`, `js/mii.js` | Les persos créés : traits et styles de combat, puis le modèle 3D |
| `js/valise.js` | « Mes persos » : le code à copier pour les retrouver dans un autre navigateur |
| `js/creer.js`, `js/photo.js` | Écran de création, et lecture de la photo par Claude |
| `js/itemviews.js` | Modèles 3D des dix objets et de l'essaim, posés, tenus ou en vol |
| `js/render.js` | Scène Three.js : ciels, décors des niveaux, caméra, effets, portraits |
| `js/cine/` | Les cinématiques : `film.js` (déroulé, caméra), `chute.js` (game over), `fete.js` (victoire), `effets.js` (particules, ciels, foule, lettres), `post.js` (chaîne d'image). Banc : `outils/cinema.html?film=chute` ou `?film=fete`, puis `va(8)` ou `joue(0)` dans la console |
| `bruits/`, `outils/cinematiques.py` | Pluie, foudre, foule, feux d'artifice, et la fabrication des deux musiques de film |
| `js/space.js` | Règles de la Planète de Noé : surfaces qui bougent, boules, extraterrestre, étoile. Sans rendu. |
| `js/ronde.js` | Règles de la Planète du Petit Prince : monde rond, météorites, baobabs. Sans rendu. |
| `js/prince.js` | Décor de la Planète du Petit Prince |
| `js/cadeaux.js` | Règles du Noël de Noé : lutins farceurs, grand lutin, cadeaux. Sans rendu. |
| `js/noel.js` | Décor du Noël de Noé |
| `js/boss.js` | Pouvoirs des boss. Sans rendu. |
| `js/bossvues.js` | Rendu de ces pouvoirs et de la rage |
| `js/parures.js` | Costumes et armes des boss |
| `js/montagne.js` | Règles de la montagne : ronde du dahu, nuages, plante carnivore, avalanche, marmottes. Sans rendu. |
| `js/montagnedecor.js` | Décor de la montagne : pics, dahu, nuages, plante, marmottes, neige, chalet |
| `js/circuit.js` | Règles du circuit : passages des Formule 1, pompe, flaques. Sans rendu. |
| `js/circuitdecor.js` | Décor du circuit : Formule 1, pompe, tableau, tribune, routes |
| `js/piscine.js` | Règles de la piscine : nage, souffle, bulles, bateau. Sans rendu. |
| `js/piscinedecor.js` | Décor de la piscine : bassin, eau, bateau, plongeur, bulles |
| `js/nuit.js` | Règles du pont des étoiles : téléporteurs, nuages, étoiles. Sans rendu. |
| `js/nuitdecor.js` | Décor du pont des étoiles : pont, téléporteurs, nuages, ciel, lune, bêtes de la nuit |
| `js/mars.js` | Règles de Mars : vol, cratères, Martien, fusée, soleil. Sans rendu. |
| `js/marsdecor.js` | Décor de Mars |
| `js/jungle.js` | Règles de la jungle : lianes, clôture, sables mouvants, singe, hérisson. Sans rendu. |
| `js/jungledecor.js` | Décor de la jungle |
| `js/plage.js` | Règles de la plage : scènes, plateforme, noyade, marée, poisson |
| `js/plagedecor.js` | Décors des trois scènes de la plage, mer, poisson, plateforme |
| `js/espace.js` | Décor de la Planète de Noé |
| `js/foret.js` | Décor de la forêt : arbres, feuillages, ronces, feuilles au vent |
| `js/volcan.js` | Décor du volcan : roche en coupe, lave animée, échelle, champignons à visage |
| `js/details.js` | Détails du décor (îles, montgolfières, public, guirlande, lierre…), tout fondu ou en instances |
| `js/audio.js` | Bruitages synthétisés, réglages du son |
| `js/accueil.js` | L'écran d'accueil : entrée, braises, choix du mode, griffures du départ (mouvements en CSS dans `index.html`) |
| `js/images.js`, `accueil/` | Les dessins de l'accueil, collés dans la page par `outils/build.mjs` |
| `js/musique.js` | Joue le morceau du monde en boucle (`outils/musiques.html` pour écouter et mesurer) |
| `js/pistes.js`, `js/boucles.js`, `musiques/` | Les morceaux, et où leur boucle commence. `outils/boucle.py` (et `boucle-gagne.py` pour la célébration) fait d'un mp3 une boucle sans coupure, au bon volume |
| `js/places.js` | Les quatre places : humain, ordi ou personne |
| `js/input.js` | Clavier, manettes, tactile |
| `js/pads.js` | Manettes : profils (boutons par défaut, noms selon la marque), croix vue comme un axe, réglages perso, capture d'un bouton |
| `js/ui.js`, `js/main.js` | Interface et boucle de jeu |
| `vendor/` | Three.js r170 (licence MIT) |
| `outils/` | Fabrication du fichier unique, banc d'essai, spectateur |
