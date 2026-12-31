# Liseuse de factures

Application de bureau pour Windows et Mac qui transforme un dossier de PDF (factures, relevés bancaires) en un livre que l'on feuillette.

Le cahier des charges complet est dans le document « Cahier des charges — Liseuse de factures ».

## Ce que fait la version 0.1 (étape 1, liseuse de base)

- **Dossiers de départ** : on choisit un ou plusieurs dossiers (par exemple « Factures » dans iCloud Drive), et l'appli les mémorise.
- **Arborescence** dans le panneau de gauche, avec le nombre de PDF de chaque dossier. Le panneau se replie avec ☰ ou la touche B.
- **Fil d'Ariane** cliquable en haut (Factures › 2025 › Pro › EDF).
- **Livre continu** : tous les PDF du dossier s'enchaînent page après page.
  - Case « Sous-dossiers » : ce dossier seul, ou tout ce qu'il contient.
  - Tri par date du fichier ou par nom, dans un sens ou dans l'autre.
- **Feuilletage** : flèches du clavier, Espace, molette, glissement sur le pavé tactile, clic sur le bord de la page, avec une animation de page tournée (désactivable).
- **1, 2 ou 4 pages** à l'écran (touches 1, 2, 4).
- **Réglette** en bas : on glisse pour aller n'importe où, avec des repères orange au début de chaque document. Les boutons ⏮ ⏭ (touches [ et ]) sautent d'un document à l'autre.
- **Zoom** (+, −, Ctrl/Cmd + molette, pincement sur le pavé tactile, double-clic sur l'endroit à agrandir), **loupe** qui suit la souris (🔍, touche L), page entière ou pleine largeur (⤢), rotation d'une page mal scannée (R, à l'écran seulement).
- **Ouvrir le PDF** dans le lecteur habituel (⧉) ou **l'afficher dans l'Explorateur ou le Finder** (📁).
- **Impression** : 🖨 (touche P, ou Cmd/Ctrl+P) imprime la page affichée, telle qu'elle est tournée à l'écran ; en mode 2 ou 4 pages, c'est la page sélectionnée. La fenêtre d'impression du système permet de choisir l'imprimante ou d'enregistrer en PDF.
- **Choix des pages** d'un PDF de plusieurs pages : ▦ (touche S) montre toutes ses pages en vignettes ; on coche celles qu'on veut (ou on tape « 1-3, 5 »), puis on les imprime tout de suite ou on les met dans la liste.
- **Liste « À imprimer »** : ＋ (touche A) met la page de côté, même si elle vient d'un autre dossier ; on vérifie la liste (ordre, retrait, clic pour revoir une page), puis « Imprimer » envoie tout d'un coup. « 👁 Vérifier » fait feuilleter seulement ces pages dans la liseuse, dans l'ordre d'impression (on peut encore en retirer avec A), avant d'imprimer ou de revenir au dossier. La liste est gardée d'une séance à l'autre et peut se vider seule après l'impression.
- **Mémoire** : l'appli retrouve la dernière page lue de chaque dossier et le dernier dossier ouvert.
- **Mise à jour** : un PDF ajouté apparaît quand on revient dans l'appli.
- **Fichiers iCloud** non téléchargés sur le Mac : ils sont téléchargés à l'ouverture.
- Thème clair ou sombre, plein écran (F).

## Ce qu'ajoute la version 0.2 (étape 2, repères et collections)

- **Cœurs et collections** : ♡ (touche H) range la page dans la dernière collection utilisée et ouvre la liste des collections pour en cocher d'autres ou en créer une (« À payer », « Impôts », « Garanties »…). Dans le panneau de gauche, ⋯ renomme une collection, change sa couleur ou la supprime. Un clic sur une collection la feuillette comme un livre, quel que soit le dossier de chaque page ; son ordre se choisit en haut (ajout, date du document ou manuel avec ◀ ▶).
- **Retour à la source** : « ↩ Ouvrir dans son dossier » ouvre le dossier d'origine de la page affichée, à cette page.
- **Post-it** : 🟨 (touche J) met une page de côté sans la ranger. « Post-it » dans le panneau de gauche montre ces pages côte à côte (2 pages), dans l'ordre où on les a marquées ; « → ♥ » ou « → 📥 » transforme un post-it, « Tout décoller » vide la pile. Durée réglable (⚙) : jusqu'à la fermeture de l'appli sur tous les ordinateurs, ou 1 à 30 jours (7 par défaut), avec un rappel la veille de l'expiration.
- **Notes en marge** : 📝 (touche N) ouvre un volet à droite pour écrire une note sur la page. « 📍 Épingler » puis un clic sur la page pose une pastille numérotée à un endroit précis (à côté d'un montant, par exemple).
- **Bac « À traiter »** : 📥 (touche T) met la page dans le bac avec l'action attendue (répondre, payer, appeler, classer ou une action libre), une échéance facultative et un statut (à traiter, en cours, fait). Le bac est en tête du panneau de gauche ; les pages en retard passent en premier et le compteur devient rouge. Une page faite quitte le bac mais reste dans l'« Historique ».
- **Repères visibles** : en-tête de chaque page (cœurs de couleur, action à faire, note), post-it jaune sur la page, petits points de couleur sur la réglette.
- **Partage entre ordinateurs par iCloud Drive** : tout cela est enregistré dans le dossier « Liseuse de factures » d'iCloud Drive (trouvé tout seul sur Mac et sur Windows ; sinon ⚙ › « Dossier iCloud… »). Chaque ordinateur écrit son propre fichier (`appareils/<ordinateur>.json`) et lit ceux des autres : si le PC et le Mac modifient une collection en même temps, les deux changements sont gardés. Les pages sont désignées par leur chemin dans iCloud Drive, qui est le même sur le PC et sur le Mac. Une copie de secours est gardée chaque jour sur le disque de l'ordinateur (30 derniers jours).

- **Fichiers déplacés ou renommés** : si un PDF marqué change de place (par exemple « Factures » rangé dans « Comptabilité »), l'appli le retrouve au démarrage (même taille et même empreinte, ou même nom) et y rattache ses repères. Au moindre doute entre plusieurs fichiers, elle ne rattache rien ; l'ancien repère est gardé dans les données.
- **Choix d'un dossier** : un rappel explique que la fenêtre du système n'affiche que les dossiers, puis l'appli indique le nombre de PDF trouvés.

L'application **ne modifie, ne déplace et ne supprime aucun PDF** : les repères et les notes sont dans ses propres fichiers. Elle n'envoie rien ailleurs qu'iCloud.


Ce qui viendra ensuite : comparaison de dossiers différents (étape 3), recherche et OCR (étape 4), sauvegardes.

## Installer l'application

Les installateurs sont fabriqués automatiquement par GitHub (fichier `.github/workflows/build.yml`) :

- Windows : `Liseuse-de-factures_<version>_x64-setup.exe` ;
- Mac (puces Apple et Intel) : `Liseuse-de-factures_<version>_universal.dmg`.

L'application n'est pas signée par un certificat payant, donc le système prévient à la **première** ouverture :

- **Windows** : « Windows a protégé votre ordinateur » → *Informations complémentaires* → *Exécuter quand même*.
- **Mac** : ouvrir le `.dmg` et glisser l'application dans *Applications*. Au premier lancement, macOS refuse de l'ouvrir. Aller dans *Réglages Système › Confidentialité et sécurité*, puis cliquer sur *Ouvrir quand même* en bas de la page.

Ensuite, l'application s'ouvre normalement.

### Mises à jour automatiques (à partir de la 0.3.0)

L'application cherche une nouvelle version au démarrage puis toutes les 4 heures, la télécharge et l'installe seule. Sur Mac, elle sert au démarrage suivant ; sur Windows, elle s'installe quand on ferme la liseuse. « Redémarrer » permet de l'utiliser tout de suite. Chaque paquet est signé et vérifié avant l'installation.

Avant chaque changement de version, les repères sont copiés sur l'ordinateur, hors d'iCloud (dossier `avant-mise-a-jour`, 5 dernières copies). ⚙ Réglages › « Revenir à la version … » remet la version précédente ; la version quittée n'est plus installée toute seule.

### Publier une nouvelle version

1. Augmenter le numéro dans `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` et `package.json`.
2. Onglet *Actions* → *Installateurs* → *Run workflow*.
3. Quand les paquets Windows et Mac sont prêts tous les deux, la version est publiée et les applications installées se mettent à jour. Si l'un des deux échoue, relancer celui-là seul : rien n'est publié entre-temps.

Le secret `TAURI_SIGNING_PRIVATE_KEY` du dépôt signe les paquets. Sans la clé d'origine, il faudrait réinstaller l'application à la main une fois sur chaque ordinateur.

## Pour les développeurs

```bash
npm install
npm run sample        # crée un dossier « sample » de fausses factures
npm run dev           # interface dans le navigateur, sur le dossier « sample »
npm run test:ui       # vérification automatique de l'interface (serveur lancé)
npm run test:sync     # fusion des données partagées entre deux ordinateurs
npx tauri dev         # vraie application (Linux : paquets webkit2gtk-4.1 requis)
cd src-tauri && cargo test
```

- `src/` : interface (HTML, CSS, JavaScript, pdf.js pour l'affichage des PDF).
- `src-tauri/` : partie système en Rust (lecture des dossiers et des fichiers).
