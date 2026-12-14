# Pilotage réseau – tableau de bord hebdomadaire

Outil web autonome (un seul fichier HTML, sans serveur ni installation) qui synthétise chaque semaine quatre rapports Excel d'un réseau de concessionnaires poids lourds, pour un directeur réseau :

- **Ventes vs objectifs** : potentiel facturé (facturé + orderboard) rapporté à l'objectif, par concession et par groupe.
- **Programme partenaires (DPP)** : points KPI, classe de bonus et bonus de fin d'année des concessionnaires ; repérage des concessions qui ont les volumes mais pas la classe.
- **Service Partners** : points, classe, précondition et ce qui la bloque.
- **Workforce** : techniciens et vendeurs par groupe, comparés à la fin de l'année précédente.
- **Visites prioritaires** : score réglable (ventes, écart à la classe, baisse des effectifs) et fiche visite par concession.
- **Bonus par société** : techniciens × montant de la classe pour chaque site, regroupés par société.
- **Historique** semaine par semaine, avec flèches d'évolution.

> Toutes les données présentes dans ce dépôt sont **fictives** (générées par `tools/gen_demo.py`). Les captures d'écran de l'outil réel sont floutées.

## Captures

### Synthèse
![Synthèse de la semaine](screenshots/01-synthese.png)

### Résumé par concession
![Résumé par concession](screenshots/02-resume-concessions.png)

### Bonus de fin d'année par société
![Bonus par société](screenshots/03-bonus-societes.png)

### Ventes vs objectifs
![Ventes vs objectifs](screenshots/04-ventes-objectifs.png)

### DPP Dealers
![Points DPP des concessionnaires](screenshots/05-dpp-dealers.png)

### Service Partners
![Service Partners](screenshots/06-service-partners.png)

### Workforce
![Effectifs techniciens et vendeurs](screenshots/07-workforce.png)

### Visites prioritaires
![Qui visiter en priorité](screenshots/08-visites.png)

### Historique
![Historique semaine par semaine](screenshots/09-historique.png)

## Utilisation

1. Ouvrir `index.html` dans Chrome ou Edge (double-clic).
2. Glisser les 4 exports Excel de la semaine dans le bandeau : chaque fichier est reconnu automatiquement par ses onglets.
3. La semaine s'enregistre dans l'historique du navigateur (`localStorage`).
4. **Exporter le rapport (page web)** : génère une page HTML en lecture seule à envoyer par mail.
5. **Exporter l'historique (Excel)** : sauvegarde réimportable sur un autre poste.

Les fichiers sont lus localement dans le navigateur : rien n'est envoyé sur internet.

## Structure

```
index.html              outil final (généré, autonome)
build.py                assemble index.html à partir de src/
src/template.html       interface, calculs, exports
src/parser.js           lecture des 4 rapports Excel (détection par noms d'onglets et d'en-têtes)
src/demo-data.json      données de démonstration fictives
src/vendor/             SheetJS (lecture/écriture Excel)
tools/gen_demo.py       générateur des données fictives
screenshots/            captures floutées
```

Après une modification de `src/` :

```bash
python build.py
```

## Adapter à son réseau

- Dans `src/template.html`, la constante `NET` fait la correspondance entre les noms du rapport d'activité, les codes de site du DPP et les groupes du WorkForce.
- Les montants de bonus par technicien (classes A, B, C) sont modifiables dans l'interface ; les valeurs par défaut du dépôt sont des exemples.

## Technologies

HTML, CSS et JavaScript sans framework. Lecture et écriture des fichiers Excel avec [SheetJS Community Edition](https://sheetjs.com) (licence Apache 2.0), embarquée dans le fichier.
