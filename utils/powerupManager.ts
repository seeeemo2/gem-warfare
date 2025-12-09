import { GemType, Tile, PowerUpType, ObstacleType } from '../types';
import { GRID_ROWS, GRID_COLS } from '../constants';

export enum PowerUpCombination {
  BOMB_BOMB = 'BOMB_BOMB',
  BOMB_LIGHTNING = 'BOMB_LIGHTNING',
  COLOR_BOMB_GEM = 'COLOR_BOMB_GEM',
  COLOR_BOMB_BOMB = 'COLOR_BOMB_BOMB',
  COLOR_BOMB_LIGHTNING = 'COLOR_BOMB_LIGHTNING',
  LIGHTNING_LIGHTNING = 'LIGHTNING_LIGHTNING',
}

export interface PowerUpCreationResult {
  tile: Tile;
  type: PowerUpType;
  position: { r: number; c: number };
}

export interface PowerUpCombinationResult {
  type: PowerUpCombination;
  affectedTiles: { r: number; c: number }[];
  chainReaction?: boolean;
}

export const createBomb = (position: { r: number; c: number }, board: Tile[][]): PowerUpCreationResult => {
  const tile = board[position.r][position.c];
  return {
    tile: { ...tile, type: GemType.BOMB, powerUp: PowerUpType.BOMB },
    type: PowerUpType.BOMB,
    position,
  };
};

export const createColorBomb = (position: { r: number; c: number }, board: Tile[][]): PowerUpCreationResult => {
  const tile = board[position.r][position.c];
  return {
    tile: { ...tile, type: GemType.BOMB, powerUp: PowerUpType.COLOR_DRAIN },
    type: PowerUpType.COLOR_DRAIN,
    position,
  };
};

export const createLightning = (position: { r: number; c: number }, board: Tile[][]): PowerUpCreationResult => {
  const tile = board[position.r][position.c];
  return {
    tile: { ...tile, type: GemType.BOMB, powerUp: PowerUpType.ELECTRIC },
    type: PowerUpType.ELECTRIC,
    position,
  };
};

export const getBombExplosionArea = (center: { r: number; c: number }, radius: number = 1): { r: number; c: number }[] => {
  const area: { r: number; c: number }[] = [];
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const r = center.r + dr;
      const c = center.c + dc;
      if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) {
        area.push({ r, c });
      }
    }
  }
  return area;
};

export const getLightningArea = (position: { r: number; c: number }, isHorizontal: boolean): { r: number; c: number }[] => {
  const area: { r: number; c: number }[] = [];
  if (isHorizontal) {
    for (let c = 0; c < GRID_COLS; c++) {
      area.push({ r: position.r, c });
    }
  } else {
    for (let r = 0; r < GRID_ROWS; r++) {
      area.push({ r, c: position.c });
    }
  }
  return area;
};

export const getColorBombTargets = (targetColor: GemType, board: Tile[][]): { r: number; c: number }[] => {
  const targets: { r: number; c: number }[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const tile = board[r][c];
      if (tile.type === targetColor || tile.powerUp === PowerUpType.COLOR_DRAIN) {
        targets.push({ r, c });
      }
    }
  }
  return targets;
};

export const detectPowerUpCombination = (tile1: Tile, tile2: Tile): PowerUpCombination | null => {
  if (!tile1.powerUp || !tile2.powerUp) return null;

  const type1 = tile1.powerUp;
  const type2 = tile2.powerUp;

  if (type1 === PowerUpType.BOMB && type2 === PowerUpType.BOMB) {
    return PowerUpCombination.BOMB_BOMB;
  }
  if ((type1 === PowerUpType.BOMB && type2 === PowerUpType.ELECTRIC) ||
      (type1 === PowerUpType.ELECTRIC && type2 === PowerUpType.BOMB)) {
    return PowerUpCombination.BOMB_LIGHTNING;
  }
  if (type1 === PowerUpType.ELECTRIC && type2 === PowerUpType.ELECTRIC) {
    return PowerUpCombination.LIGHTNING_LIGHTNING;
  }
  if ((type1 === PowerUpType.COLOR_DRAIN && type2 === PowerUpType.BOMB) ||
      (type1 === PowerUpType.BOMB && type2 === PowerUpType.COLOR_DRAIN)) {
    return PowerUpCombination.COLOR_BOMB_BOMB;
  }
  if ((type1 === PowerUpType.COLOR_DRAIN && type2 === PowerUpType.ELECTRIC) ||
      (type1 === PowerUpType.ELECTRIC && type2 === PowerUpType.COLOR_DRAIN)) {
    return PowerUpCombination.COLOR_BOMB_LIGHTNING;
  }

  return null;
};

export const executePowerUpCombination = (
  combination: PowerUpCombination,
  position1: { r: number; c: number },
  position2: { r: number; c: number },
  board: Tile[][]
): PowerUpCombinationResult => {
  const affectedTiles: { r: number; c: number }[] = [];

  switch (combination) {
    case PowerUpCombination.BOMB_BOMB:
      const center1 = { r: Math.floor((position1.r + position2.r) / 2), c: Math.floor((position1.c + position2.c) / 2) };
      affectedTiles.push(...getBombExplosionArea(center1, 2));
      break;

    case PowerUpCombination.BOMB_LIGHTNING:
      affectedTiles.push(...getBombExplosionArea(position1, 1));
      affectedTiles.push(...getBombExplosionArea(position2, 1));
      affectedTiles.push(...getLightningArea(position1, true));
      affectedTiles.push(...getLightningArea(position1, false));
      affectedTiles.push(...getLightningArea(position2, true));
      affectedTiles.push(...getLightningArea(position2, false));
      break;

    case PowerUpCombination.LIGHTNING_LIGHTNING:
      affectedTiles.push(...getLightningArea(position1, true));
      affectedTiles.push(...getLightningArea(position1, false));
      affectedTiles.push(...getLightningArea(position2, true));
      affectedTiles.push(...getLightningArea(position2, false));
      for (let offset = -1; offset <= 1; offset++) {
        if (position1.r + offset >= 0 && position1.r + offset < GRID_ROWS) {
          affectedTiles.push(...getLightningArea({ r: position1.r + offset, c: position1.c }, true));
        }
        if (position1.c + offset >= 0 && position1.c + offset < GRID_COLS) {
          affectedTiles.push(...getLightningArea({ r: position1.r, c: position1.c + offset }, false));
        }
      }
      break;

    case PowerUpCombination.COLOR_BOMB_BOMB:
      affectedTiles.push(...getBombExplosionArea(position1, 3));
      break;

    case PowerUpCombination.COLOR_BOMB_LIGHTNING:
      const colors = [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE];
      const randomColors = colors.sort(() => Math.random() - 0.5).slice(0, 3);
      randomColors.forEach(color => {
        affectedTiles.push(...getColorBombTargets(color, board));
      });
      break;

    default:
      break;
  }

  return {
    type: combination,
    affectedTiles: Array.from(new Set(affectedTiles.map(t => `${t.r}-${t.c}`)))
      .map(key => ({ r: parseInt(key.split('-')[0]), c: parseInt(key.split('-')[1]) })),
    chainReaction: true,
  };
};

export const shouldCreatePowerUp = (matchLength: number, matchShape: 'line' | 'square' | 'lshape' | 'tshape'): PowerUpType | null => {
  if (matchLength === 4) {
    return matchShape === 'line' ? PowerUpType.ELECTRIC : PowerUpType.BOMB;
  }
  if (matchLength === 5) {
    return matchShape === 'line' ? PowerUpType.COLOR_DRAIN : PowerUpType.BOMB;
  }
  return null;
};

export const analyzeMatchShape = (tiles: Tile[]): 'line' | 'square' | 'lshape' | 'tshape' => {
  if (tiles.length < 3) return 'line';

  const rows = new Set(tiles.map(t => t.y));
  const cols = new Set(tiles.map(t => t.x));

  if (rows.size === 1 || cols.size === 1) {
    return 'line';
  }

  if (rows.size === 2 && cols.size === 2) {
    return 'square';
  }

  if (rows.size === 2 || cols.size === 2) {
    const rowCounts = new Map<number, number>();
    const colCounts = new Map<number, number>();
    
    tiles.forEach(t => {
      rowCounts.set(t.y, (rowCounts.get(t.y) || 0) + 1);
      colCounts.set(t.x, (colCounts.get(t.x) || 0) + 1);
    });

    const hasThreeInLine = Array.from(rowCounts.values()).some(count => count === 3) ||
                          Array.from(colCounts.values()).some(count => count === 3);
    
    return hasThreeInLine ? 'tshape' : 'lshape';
  }

  return 'line';
};
