const SECTORS = [
  { name: 'Sector 1: Outpost', cols: 13, rows: 17, enemies: [2, 3], vision: 170, speed: 78 },
  { name: 'Sector 2: Armory', cols: 15, rows: 19, enemies: [3, 4], vision: 185, speed: 86 },
  { name: 'Sector 3: Labs', cols: 15, rows: 21, enemies: [4, 5], vision: 200, speed: 94 },
  { name: 'Sector 4: Citadel', cols: 17, rows: 23, enemies: [5, 7], vision: 215, speed: 102 },
  { name: 'Sector 5: Core', cols: 17, rows: 25, enemies: [6, 8], vision: 230, speed: 112 }
];

class LevelGenerator {
  static mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  static getLevelData(levelNum) {
    const clamped = Math.max(1, Math.min(50, levelNum));
    const sectorIdx = Math.floor((clamped - 1) / 10);
    const sector = SECTORS[sectorIdx];
    const subIdx = (clamped - 1) % 10;

    for (let attempt = 0; attempt < 30; attempt++) {
      const rng = this.mulberry32(clamped * 7919 + attempt * 131);
      const cols = sector.cols;
      const rows = sector.rows;
      // 0 = floor, 1 = wall, 2 = crate
      const grid = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) =>
          r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? 1 : 0
        )
      );

      const playerSpawn = { c: Math.floor(cols / 2), r: rows - 2 };

      // Add symmetrical tactical walls & cover crates
      const blockCount = Math.floor((cols * rows) * (0.14 + (subIdx % 4) * 0.015));
      for (let i = 0; i < blockCount; i++) {
        const c = 1 + Math.floor(rng() * (cols - 2));
        const r = 1 + Math.floor(rng() * (rows - 2));
        if (Math.abs(c - playerSpawn.c) <= 1 && Math.abs(r - playerSpawn.r) <= 1) continue;
        grid[r][c] = rng() < 0.55 ? 1 : 2;
      }

      // Compute reachable floor cells from playerSpawn via BFS
      const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
      const queue = [playerSpawn];
      visited[playerSpawn.r][playerSpawn.c] = true;
      const reachable = [];

      while (queue.length > 0) {
        const cur = queue.shift();
        reachable.push(cur);
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dc, dr] of dirs) {
          const nc = cur.c + dc;
          const nr = cur.r + dr;
          if (nc > 0 && nc < cols - 1 && nr > 0 && nr < rows - 1 && !visited[nr][nc] && grid[nr][nc] === 0) {
            visited[nr][nc] = true;
            queue.push({ c: nc, r: nr });
          }
        }
      }

      // Remove isolated pockets so every open space is connected
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if (grid[r][c] === 0 && !visited[r][c]) {
            grid[r][c] = 1;
          }
        }
      }

      const enemyTargetCount = Math.min(
        sector.enemies[1],
        sector.enemies[0] + Math.floor(subIdx / 4)
      );

      const candidates = reachable.filter(
        (cell) => Math.hypot(cell.c - playerSpawn.c, cell.r - playerSpawn.r) >= 4
      );

      if (candidates.length < enemyTargetCount + 3) continue;

      // Pick well-spaced enemy spawns & patrol routes
      const enemies = [];
      for (let e = 0; e < enemyTargetCount; e++) {
        let chosen = null;
        for (let tries = 0; tries < 25; tries++) {
          const pick = candidates[Math.floor(rng() * candidates.length)];
          if (!enemies.some((other) => Math.hypot(other.c - pick.c, other.r - pick.r) < 3)) {
            chosen = pick;
            break;
          }
        }
        if (!chosen) chosen = candidates[Math.floor(rng() * candidates.length)];

        // Build 2-4 waypoint patrol path among nearby reachable cells
        const waypoints = [{ c: chosen.c, r: chosen.r }];
        const wpCount = 2 + Math.floor(rng() * 3);
        let anchor = chosen;
        for (let w = 1; w < wpCount; w++) {
          const near = reachable.filter((cell) => {
            const d = Math.hypot(cell.c - anchor.c, cell.r - anchor.r);
            return d >= 2 && d <= 5 && Math.hypot(cell.c - playerSpawn.c, cell.r - playerSpawn.r) >= 3;
          });
          if (near.length > 0) {
            anchor = near[Math.floor(rng() * near.length)];
            waypoints.push({ c: anchor.c, r: anchor.r });
          }
        }

        enemies.push({
          c: chosen.c,
          r: chosen.r,
          waypoints,
          visionRange: sector.vision + (subIdx % 3) * 8,
          visionAngle: Phaser.Math.DegToRad(58 + (sectorIdx * 3)),
          speed: sector.speed + (subIdx % 4) * 3,
          isElite: sectorIdx >= 2 && e === 0
        });
      }

      return {
        levelNum: clamped,
        sectorName: sector.name,
        cols,
        rows,
        tileSize: 48,
        grid,
        playerSpawn,
        enemies,
        rewardCoins: 35 + clamped * 5
      };
    }

    throw new Error('Failed to generate level ' + levelNum);
  }
}

class Pathfinder {
  static findPath(grid, startCell, endCell) {
    const rows = grid.length;
    const cols = grid[0].length;
    if (
      endCell.c < 0 || endCell.c >= cols ||
      endCell.r < 0 || endCell.r >= rows ||
      grid[endCell.r][endCell.c] !== 0
    ) {
      return [];
    }

    const key = (c, r) => `${c},${r}`;
    const open = [{ c: startCell.c, r: startCell.r, g: 0, f: 0 }];
    const cameFrom = new Map();
    const gScore = new Map([[key(startCell.c, startCell.r), 0]]);

    while (open.length > 0) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      if (current.c === endCell.c && current.r === endCell.r) {
        const path = [];
        let currKey = key(current.c, current.r);
        let currNode = current;
        while (cameFrom.has(currKey)) {
          path.unshift({ c: currNode.c, r: currNode.r });
          currNode = cameFrom.get(currKey);
          currKey = key(currNode.c, currNode.r);
        }
        return path;
      }

      const neighbors = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1]
      ];

      for (const [dc, dr] of neighbors) {
        const nc = current.c + dc;
        const nr = current.r + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (grid[nr][nc] !== 0) continue;
        // Prevent corner clipping on diagonals
        if (dc !== 0 && dr !== 0) {
          if (grid[current.r][nc] !== 0 || grid[nr][current.c] !== 0) continue;
        }

        const stepCost = dc !== 0 && dr !== 0 ? 1.414 : 1;
        const tentativeG = gScore.get(key(current.c, current.r)) + stepCost;
        const nKey = key(nc, nr);

        if (!gScore.has(nKey) || tentativeG < gScore.get(nKey)) {
          cameFrom.set(nKey, current);
          gScore.set(nKey, tentativeG);
          const h = Math.hypot(nc - endCell.c, nr - endCell.r);
          open.push({ c: nc, r: nr, g: tentativeG, f: tentativeG + h });
        }
      }
    }

    return [];
  }
}

window.LevelGenerator = LevelGenerator;
window.Pathfinder = Pathfinder;
