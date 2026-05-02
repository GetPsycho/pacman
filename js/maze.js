// Maze tile types
const T = {
  WALL: 0,
  DOT: 1,
  ENERGIZER: 2,
  EMPTY: 3,
  GHOST_HOUSE: 4,
  GHOST_DOOR: 5,
  TUNNEL: 6,
};

// 28x31 tilemap — faithful to the 1980 Namco arcade layout
// prettier-ignore
const MAZE_DATA = [
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,1,1,1,1,1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1,1,1,1,1,0],
  [0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0],
  [0,2,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0,0,2,0],
  [0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0],
  [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
  [0,1,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,1,0],
  [0,1,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,1,0],
  [0,1,1,1,1,1,1,0,0,1,1,1,1,0,0,1,1,1,1,0,0,1,1,1,1,1,1,0],
  [0,0,0,0,0,0,1,0,0,0,0,0,3,0,0,3,0,0,0,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,3,3,3,3,3,3,3,3,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,5,5,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,4,4,4,4,4,4,0,3,0,0,1,0,0,0,0,0,0],
  [6,6,6,6,6,6,1,3,3,3,0,4,4,4,4,4,4,0,3,3,3,1,6,6,6,6,6,6],
  [0,0,0,0,0,0,1,0,0,3,0,4,4,4,4,4,4,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,3,3,3,3,3,3,3,3,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,1,0,0,3,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0],
  [0,1,1,1,1,1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1,1,1,1,1,0],
  [0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0],
  [0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0],
  [0,2,1,1,0,0,1,1,1,1,1,1,1,1,3,1,1,1,1,1,1,1,0,0,1,1,2,0],
  [0,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,1,0,0,0],
  [0,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,1,0,0,0],
  [0,1,1,1,1,1,1,0,0,1,1,1,1,0,0,1,1,1,1,0,0,1,1,1,1,1,1,0],
  [0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0],
  [0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0],
  [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
];

const COLS = 28;
const ROWS = 31;
const TILE = 8; // pixels per tile

// Ghost house center (pixel coords)
const GHOST_HOME_X = 14 * TILE;
const GHOST_HOME_Y = 14.5 * TILE;

// Pac-Man start — col 14, row 24 is the EMPTY spawn tile in the lower corridor
const PACMAN_START = { col: 14, row: 24 };

// Ghost starts
// blinky: on the door tile (row 11) — exits upward via _chooseDir on first move
// pinky/inky/clyde: inside the house, bobbing in HOUSE mode
const GHOST_STARTS = {
  blinky: { col: 14, row: 11 },
  pinky:  { col: 14, row: 13 },
  inky:   { col: 12, row: 13 },
  clyde:  { col: 16, row: 13 },
};

// Scatter target tiles (col, row)
const SCATTER_TARGETS = {
  blinky: { col: 25, row: 0  },
  pinky:  { col: 2,  row: 0  },
  inky:   { col: 27, row: 30 },
  clyde:  { col: 0,  row: 30 },
};

// Scatter/Chase mode schedule for level 1: [scatter_sec, chase_sec]
const MODE_SCHEDULE = [
  [7, 20],
  [7, 20],
  [5, 20],
  [5, Infinity],
];

// Energizer positions
const ENERGIZER_TILES = [
  { col: 1,  row: 3  },
  { col: 26, row: 3  },
  { col: 1,  row: 23 },
  { col: 26, row: 23 },
];

class Maze {
  constructor() {
    this.tiles = MAZE_DATA.map(row => [...row]);
    this.totalDots = 0;
    this.dotsEaten = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (this.tiles[r][c] === T.DOT || this.tiles[r][c] === T.ENERGIZER)
          this.totalDots++;
  }

  reset() {
    this.tiles = MAZE_DATA.map(row => [...row]);
    this.dotsEaten = 0;
  }

  get(col, row) {
    if (row < 0 || row >= ROWS) return T.WALL;
    const c = ((col % COLS) + COLS) % COLS; // wrap tunnel
    return this.tiles[row][c];
  }

  eat(col, row) {
    const c = ((col % COLS) + COLS) % COLS;
    const t = this.tiles[row][c];
    if (t === T.DOT || t === T.ENERGIZER) {
      this.tiles[row][c] = T.EMPTY;
      this.dotsEaten++;
      return t;
    }
    return null;
  }

  // forGhost = true  → ghost in HOUSE / LEAVING / EATEN mode (can use ghost house tiles)
  // forGhost = false → Pac-Man or ghost in SCATTER / CHASE / FRIGHTENED
  isWalkable(col, row, forGhost = false) {
    const t = this.get(col, row);
    if (t === T.WALL) return false;
    if (!forGhost && (t === T.GHOST_DOOR || t === T.GHOST_HOUSE)) return false;
    return true;
  }

  tileCenter(col, row) {
    return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
  }

  colRow(x, y) {
    return { col: Math.floor(x / TILE), row: Math.floor(y / TILE) };
  }
}

// ── Fruit bonus ──────────────────────────────────────────────────────────────

// Fruit type is determined by level (same fruit for 2 consecutive levels from level 3+)
const FRUIT_DATA = [
  { name: 'cherry',     points:  100, color: '#FF0000', maxLevel:  1 },
  { name: 'strawberry', points:  300, color: '#FF69B4', maxLevel:  2 },
  { name: 'orange',     points:  500, color: '#FFA500', maxLevel:  4 },
  { name: 'apple',      points:  700, color: '#ADFF2F', maxLevel:  6 },
  { name: 'melon',      points: 1000, color: '#00C800', maxLevel:  8 },
  { name: 'galaxian',   points: 2000, color: '#2121DE', maxLevel: 10 },
  { name: 'bell',       points: 3000, color: '#FFD700', maxLevel: 12 },
  { name: 'key',        points: 5000, color: '#C0C0C0', maxLevel: Infinity },
];

const FRUIT_SPAWN_DOTS = [70, 170]; // dot thresholds that trigger a fruit appearance
const FRUIT_DURATION   = 9.5;       // seconds the fruit stays before vanishing
// Spawn tile: center of the maze, just below the ghost house
// Row 18 is the first accessible horizontal corridor below the ghost house
const FRUIT_TILE = { col: 13, row: 18 };
