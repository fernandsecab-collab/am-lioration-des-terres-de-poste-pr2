# SECAB Couplage Expert Premium V29

Dépôt GitHub complet à importer à la racine du dépôt.

## Builds automatiques

- **Windows Electron Build** : produit l'installateur et la version portable Windows.
- **Android APK Build** : produit `app-debug.apk` pour l'application terrain.
- **Web Build Check** : contrôle la compilation de l'interface.

Les workflows démarrent automatiquement après un commit sur `main` et peuvent aussi être lancés manuellement depuis l'onglet **Actions**.

## Fonctions intégrées

- calcul EDF B13-23 : `Rc = (RM + RNi - RMN) / 2`, puis `c = Rc / RM` ;
- choix exclusif terres interconnectées / séparées ;
- photos obligatoires par mesure, caméra ou galerie ;
- historique local des affaires et UUID ;
- import/export `.secabpkg`, `.secabday`, CSV global ;
- photos originales jointes au PDF Portfolio ;
- rapports premium avec filigrane SECAB à 15 % ;
- solutions B13-23 classées par travaux, efficacité et faisabilité ;
- schémas issus du mémento B13-23 ;
- GPS et récupération automatique du cadastre IGN ;
- simulation d'implantation et détection des parcelles traversées ;
- analyse foncière « convention à vérifier » ;
- application Android et logiciel bureau Windows depuis la même base.

## Import GitHub

Ne pas envoyer `node_modules`, `dist`, `release` ou le dossier Android généré. Ils sont créés automatiquement par GitHub Actions.

## Builds GitHub V29.3

Le dépôt génère les deux applications depuis la même base React :

- **Windows Electron** : onglet `Actions` → `Windows Electron Build` → artefact `SECAB-Couplage-Expert-Premium-Windows`.
- **Android terrain** : onglet `Actions` → `Android APK Build` → artefact `SECAB-Couplage-Expert-Terrain-Android` contenant `app-debug.apk`, directement installable sur un téléphone Android pour les essais internes.

La V29.3 corrige aussi la lisibilité du bloc « Installation existante conservée » sur l'interface sombre.

## V30.3 — Correctif GitHub

- Le ZIP est aplati : `package.json` et `package-lock.json` sont directement à la racine.
- Les workflows n'utilisent plus le cache npm.
- Si le lockfile est présent : `npm ci`; sinon : repli automatique sur `npm install`.
- Les scripts d'installation sont ignorés pendant l'installation afin d'éviter les blocages Electron/Capacitor.
- Les outils locaux sont vérifiés avant le build.
