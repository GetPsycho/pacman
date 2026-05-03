# PAC-MAN JS

Pac-Man arcade (1980) recréé en JavaScript vanilla + Canvas 2D. Aucune dépendance, aucun build tool — ouvrir `index.html` dans un navigateur suffit.

---

## Lancer le jeu

```
pacman/
└── index.html   ← ouvrir directement dans le navigateur
```

Ou via un serveur local :
```bash
npx serve .
# puis http://localhost:3000
```

---

## Contrôles

| Action | Clavier | Mobile |
|---|---|---|
| Déplacer Pac-Man | Flèches / WASD | Swipe |
| Pause | P ou Échap | — |
| Démarrer / Rejouer | Entrée ou Espace | Tap |

---

## Règles du jeu

### Objectif
Manger tous les dots (petits points) du labyrinthe pour passer au niveau suivant. Éviter les fantômes.

### Dots & Energizers
- **Dot** (petit point) → 10 pts
- **Energizer** (gros point, 4 coins du labyrinthe) → 50 pts + les fantômes deviennent vulnérables pendant ~6 secondes

### Fantômes
Quatre fantômes aux comportements distincts :

| Fantôme | Couleur | Comportement en mode Chase |
|---|---|---|
| **Blinky** | Rouge | Cible directement Pac-Man |
| **Pinky** | Rose | Vise 4 cases devant Pac-Man |
| **Inky** | Cyan | Calcule une cible à partir de Blinky + Pac-Man |
| **Clyde** | Orange | Poursuit si loin, fuit si proche (< 8 cases) |

Les fantômes alternent entre deux modes globaux :
- **Scatter** — chacun rejoint son coin du labyrinthe
- **Chase** — IA active, ils traquent Pac-Man

### Fantômes effrayés
Après un energizer, tous les fantômes passent en bleu et peuvent être mangés :
- 1er fantôme mangé → 200 pts
- 2e → 400 pts · 3e → 800 pts · 4e → 1 600 pts

Le fantôme mangé revient à la maison sous forme d'yeux, puis ressort.

### Fruits bonus
Un fruit apparaît deux fois par niveau, juste sous la maison des fantômes :

| Niveau | Fruit | Points |
|---|---|---|
| 1 | Cerise | 100 |
| 2 | Fraise | 300 |
| 3-4 | Orange | 500 |
| 5-6 | Pomme | 700 |
| 7-8 | Melon | 1 000 |
| 9-10 | Galaxian | 2 000 |
| 11-12 | Cloche | 3 000 |
| 13+ | Clé | 5 000 |

Il disparaît après ~9,5 secondes si non mangé.

### Vies & Game Over
- Départ avec **3 vies**. Une vie bonus à **10 000 pts**.
- Toucher un fantôme non effrayé = perdre une vie (les dots mangés sont conservés).
- Plus de vies → Game Over.

---

## Architecture

```
js/
├── maze.js      Données du labyrinthe (28×29 tuiles), constantes, classe Maze
├── pacman.js    Classe PacMan — mouvement grid-locked, animation, mort
├── ghost.js     Classe Ghost — IA scatter/chase/frightened/eaten/house
├── renderer.js  Dessin Canvas (labyrinthe, sprites, HUD, écrans)
├── audio.js     Web Audio API — approximation du chip Namco WSG
└── game.js      Boucle de jeu, machine d'états, coordination
```

### Quelques détails techniques
- **Labyrinthe** : grille 28 × 29, TILE = 8 px, affiché à l'échelle ×3 (224 × 232 px natif).
- **Murs** : rendu par contours (outline style) avec arcs de cercle aux angles pour reproduire l'esthétique arcade.
- **Mouvement** : grid-locked — Pac-Man et les fantômes s'alignent sur les centres de tuiles, ce qui permet une pré-commande de direction.
- **Sons** : synthèse Web Audio API inspirée du chip WSG Namco (3 canaux, formes d'onde customisées via `PeriodicWave`).

---

## Crédits

Inspiré du jeu original **Pac-Man** (Namco, 1980).  
Développé avec Claude Code.
