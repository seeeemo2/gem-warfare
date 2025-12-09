
import { GemType, Tile, ObstacleType, PowerUpType, GoalType } from '../types';
import { GRID_ROWS, GRID_COLS } from '../constants';
import { StageManager } from './stageManager';
import { shouldCreatePowerUp, analyzeMatchShape, createBomb, createColorBomb, createLightning, PowerUpCombination, detectPowerUpCombination, executePowerUpCombination, getBombExplosionArea, getLightningArea, getColorBombTargets } from './powerupManager';

// --- BOARD CREATION ---
// --- BOARD CREATION ---
export const createBoard = (levelId: number): Tile[][] => {
    const config = StageManager.getLevelConfig(levelId);
    let board: Tile[][] = [];
    let attempts = 0;

    // Retry generation if board is stuck (no moves)
    do {
        board = generateRawBoard(config);
        attempts++;
    } while (!hasPossibleMove(board) && attempts < 100);

    return board;
};

const generateRawBoard = (config: any): Tile[][] => {
    const board: Tile[][] = [];
    const colors = config.colors && config.colors.length > 0
        ? config.colors
        : [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE];

    // --- GUARANTEE LOGIC ---
    // Calculate required items from goals
    const requiredObstacles: ObstacleType[] = [];
    
    if (config.goals) {
        config.goals.forEach((g: any) => {
            if (g.type === GoalType.DESTROY && g.targetItem) {
                // Add required obstacles to a pool (Only BOX and ICE supported now)
                for (let i = 0; i < g.target; i++) {
                     if ([ObstacleType.BOX, ObstacleType.ICE].includes(g.targetItem)) {
                         requiredObstacles.push(g.targetItem);
                     }
                }
            }
        });
    }

    // Shuffle required obstacles to distribute them randomly
    for (let i = requiredObstacles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [requiredObstacles[i], requiredObstacles[j]] = [requiredObstacles[j], requiredObstacles[i]];
    }

    // Flatten valid positions to assign requirements
    const validPositions: {r: number, c: number}[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            // Simple layout check (Classic only for now or simple constraints)
            // Can add layout masks back if needed, but keeping it simple for "Clean Logic"
            validPositions.push({r, c});
        }
    }

    // Shuffle positions
    for (let i = validPositions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [validPositions[i], validPositions[j]] = [validPositions[j], validPositions[i]];
    }

    // Assign required items to positions
    const assignedMap = new Map<string, ObstacleType>();
    requiredObstacles.forEach((obs, idx) => {
        if (idx < validPositions.length) {
            const pos = validPositions[idx];
            assignedMap.set(`${pos.r}-${pos.c}`, obs);
        }
    });

    for (let r = 0; r < GRID_ROWS; r++) {
        const row: Tile[] = [];
        for (let c = 0; c < GRID_COLS; c++) {
            let type = GemType.EMPTY;
            let obstacle = ObstacleType.NONE;

            // CHECK ASSIGNMENT
            if (assignedMap.has(`${r}-${c}`)) {
                obstacle = assignedMap.get(`${r}-${c}`)!;
                
                if (obstacle === ObstacleType.BOX) {
                    type = GemType.EMPTY; // Box replaces gem
                } else if (obstacle === ObstacleType.ICE) {
                    type = colors[Math.floor(Math.random() * colors.length)]; // Ice overlays gem
                }
            } else {
                // STANDARD GENERATION FOR REMAINDER
                // Chance for random obstacles if level config allows (optional)
                const canHaveObstacle = config.allowedObstacles && 
                                      config.allowedObstacles.length > 0 && 
                                      config.obstacleDensity && 
                                      Math.random() < config.obstacleDensity;

                if (canHaveObstacle && config.allowedObstacles) {
                    obstacle = config.allowedObstacles[Math.floor(Math.random() * config.allowedObstacles.length)];
                    if (obstacle === ObstacleType.BOX) {
                        type = GemType.EMPTY;
                    } else if (obstacle === ObstacleType.ICE) {
                        type = colors[Math.floor(Math.random() * colors.length)];
                    } else {
                        // Fallback
                         type = colors[Math.floor(Math.random() * colors.length)];
                    }
                } else {
                    // Standard Gem Generation
                    let attempts = 0;
                    do {
                        type = colors[Math.floor(Math.random() * colors.length)];
                        attempts++;
                    } while (
                        attempts < 50 &&
                        (
                            (c >= 2 && row[c - 1].type === type && row[c - 2].type === type) ||
                            (r >= 2 && board[r - 1][c].type === type && board[r - 2][c].type === type)
                        )
                    );
                }
            }

            // Durability defaults
            // BOX needs 1 hit (or config based), ICE needs 1 hit.
            // User requested "needs 1 hit or match adjacent".
            // Let's stick to 1 HP for standard, can be more if we want "Hard Box".
            const baseDurability = (obstacle !== ObstacleType.NONE) ? 1 : 0;

            row.push({
                id: `${r}-${c}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                x: c,
                y: r,
                type: type || GemType.RED,
                obstacle,
                layerHP: obstacle !== ObstacleType.NONE ? 1 : 0,
                durability: baseDurability,
                isMatched: false,
                isFalling: false,
                isSwapping: false
            });
        }
        board.push(row);
    }
    return board;
}

// --- SOLVABILITY CHECK ---
export const hasPossibleMove = (board: Tile[][]): boolean => {
    const rows = board.length;
    const cols = board[0].length;

    // Helper to check if a swap results in a match
    const checkSwap = (r: number, c: number, dr: number, dc: number) => {
        if (r + dr >= rows || c + dc >= cols) return false;
        return isValidSwap(board, r, c, r + dr, c + dc);
    };

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            // BOX blocks movement/swapping
            if (board[r][c].obstacle === ObstacleType.BOX) continue;
            // ICE allows matching but usually blocks swapping? 
            // Standard Match-3: Frozen gems CANNOT be moved, but CAN be matched if others move to them.
            // isValidSwap checks if valid. 
            // If frozen gems are immovable, we should skip them as 'source' of swap, but 'target' might work?
            // Actually, usually you can't touch them. You have to move valid gems *around* them.
            // But checkSwap uses isValidSwap, which checks rules.
            
            // Check Right
            if (checkSwap(r, c, 0, 1)) return true;
            // Check Down
            if (checkSwap(r, c, 1, 0)) return true;
        }
    }
    return false;
};

// --- MATCHING LOGIC ---
export interface MatchResult {
    tiles: Tile[];
    createType?: PowerUpType;
    createAt?: { r: number, c: number };
    powerUpPosition?: { r: number, c: number };
}

const isMatchable = (t: Tile): boolean => {
    return t &&
        t.type !== GemType.EMPTY &&
        t.obstacle !== ObstacleType.BOX &&
        // ICE allows matching (Self-Match)
        !t.isFalling &&
        !t.isSwapping &&
        !t.isMatched;
};

// ... (findMatches implementation) ...

export const isValidSwap = (board: Tile[][], r1: number, c1: number, r2: number, c2: number): boolean => {
    // Boundary check
    if (r1 < 0 || r1 >= GRID_ROWS || c1 < 0 || c1 >= GRID_COLS) return false;
    if (r2 < 0 || r2 >= GRID_ROWS || c2 < 0 || c2 >= GRID_COLS) return false;

    const t1 = board[r1][c1];
    const t2 = board[r2][c2];

    // Obstacle check
    // BOX is stationary. ICE is frozen (immovable).
    if (t1.obstacle === ObstacleType.BOX || t1.obstacle === ObstacleType.ICE) return false;
    if (t2.obstacle === ObstacleType.BOX || t2.obstacle === ObstacleType.ICE) return false;

    // Always allow PowerUp swaps (if not blocked by above?)
    // Actually if a powerup is frozen, can you swap it? Usually no.
    // So the check above handles it.
    if (t1.powerUp || t2.powerUp) return true;

    // Simulate swap on a clean copy
    const tempBoard = board.map(row => row.map(t => ({
        ...t,
        isSwapping: false,
        isFalling: false,
        isMatched: false
    })));

    // Perform swap of TYPES only
    const tempType = tempBoard[r1][c1].type;
    tempBoard[r1][c1].type = tempBoard[r2][c2].type;
    tempBoard[r2][c2].type = tempType;

    // Check matches
    const matches = findMatches(tempBoard);
    return matches.length > 0;
};

// ... (findMatches remains same) ...


export const findMatches = (board: Tile[][]): MatchResult[] => {
    const rows = board.length;
    const cols = board[0].length;
    const matchedSet = new Set<string>();
    const tileMap = new Map<string, Tile>();

    const addMatch = (tiles: Tile[]) => {
        tiles.forEach(t => {
            matchedSet.add(t.id);
            tileMap.set(t.id, t);
        });
    };

    // 1. Horizontal Matches
    for (let r = 0; r < rows; r++) {
        let currentRun: Tile[] = [];
        for (let c = 0; c < cols; c++) {
            const tile = board[r][c];
            if (isMatchable(tile)) {
                if (currentRun.length === 0) {
                    currentRun.push(tile);
                } else if (currentRun[0].type === tile.type) {
                    currentRun.push(tile);
                } else {
                    if (currentRun.length >= 3) addMatch(currentRun);
                    currentRun = [tile];
                }
            } else {
                if (currentRun.length >= 3) addMatch(currentRun);
                currentRun = [];
            }
        }
        if (currentRun.length >= 3) addMatch(currentRun);
    }

    // 2. Vertical Matches
    for (let c = 0; c < cols; c++) {
        let currentRun: Tile[] = [];
        for (let r = 0; r < rows; r++) {
            const tile = board[r][c];
            if (isMatchable(tile)) {
                if (currentRun.length === 0) {
                    currentRun.push(tile);
                } else if (currentRun[0].type === tile.type) {
                    currentRun.push(tile);
                } else {
                    if (currentRun.length >= 3) addMatch(currentRun);
                    currentRun = [tile];
                }
            } else {
                if (currentRun.length >= 3) addMatch(currentRun);
                currentRun = [];
            }
        }
        if (currentRun.length >= 3) addMatch(currentRun);
    }

    // 3. Square Matches (2x2) - Generates Bomb
    const squareMatches = new Set<string>();
    for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
            const t1 = board[r][c];
            const t2 = board[r][c + 1];
            const t3 = board[r + 1][c];
            const t4 = board[r + 1][c + 1];

            if (isMatchable(t1) && isMatchable(t2) && isMatchable(t3) && isMatchable(t4)) {
                if (t1.type === t2.type && t1.type === t3.type && t1.type === t4.type) {
                    [t1, t2, t3, t4].forEach(t => {
                        matchedSet.add(t.id);
                        tileMap.set(t.id, t);
                        squareMatches.add(t.id);
                    });
                }
            }
        }
    }

    // 4. Cluster Analysis & PowerUp Determination
    const results: MatchResult[] = [];
    const visited = new Set<string>();

    matchedSet.forEach(id => {
        if (visited.has(id)) return;

        const cluster: Tile[] = [];
        const queue = [id];
        visited.add(id);
        const type = tileMap.get(id)!.type;

        while (queue.length > 0) {
            const currId = queue.shift()!;
            const curr = tileMap.get(currId)!;
            cluster.push(curr);

            // Check Neighbors
            const neighbors = [
                { r: curr.y - 1, c: curr.x }, { r: curr.y + 1, c: curr.x },
                { r: curr.y, c: curr.x - 1 }, { r: curr.y, c: curr.x + 1 }
            ];

            neighbors.forEach(n => {
                if (n.r >= 0 && n.r < rows && n.c >= 0 && n.c < cols) {
                    const nTile = board[n.r][n.c];
                    if (matchedSet.has(nTile.id) && !visited.has(nTile.id) && nTile.type === type) {
                        visited.add(nTile.id);
                        queue.push(nTile.id);
                    }
                }
            });
        }

        // Determine Shape & PowerUp
        let createType: PowerUpType | undefined;
        let maxH = 0, maxV = 0;
        const clusterSet = new Set(cluster.map(t => t.id));
        let isSquare = cluster.some(t => squareMatches.has(t.id));

        // Scan Horizontal Max
        for (let r = 0; r < rows; r++) {
            let run = 0;
            for (let c = 0; c < cols; c++) {
                if (clusterSet.has(board[r][c].id)) run++; else run = 0;
                maxH = Math.max(maxH, run);
            }
        }
        // Scan Vertical Max
        for (let c = 0; c < cols; c++) {
            let run = 0;
            for (let r = 0; r < rows; r++) {
                if (clusterSet.has(board[r][c].id)) run++; else run = 0;
                maxV = Math.max(maxV, run);
            }
        }

        // Determine power-up creation based on match analysis
        const matchShape = analyzeMatchShape(cluster);
        const powerUpType = shouldCreatePowerUp(cluster.length, matchShape);
        let center = cluster[Math.floor(cluster.length / 2)];
        let createAt: { r: number, c: number } | undefined;
        
        if (powerUpType) {
            createType = powerUpType;
            // Create power-up at the center or last moved tile position
            if (powerUpType === PowerUpType.BOMB && isSquare) {
                const sqTile = cluster.find(t => squareMatches.has(t.id));
                if (sqTile) center = sqTile;
            }
            createAt = { r: center.y, c: center.x };
        }

        results.push({
            tiles: cluster,
            createType,
            createAt
        });
    });

    return results;
};

// --- SWAP VALIDATION ---

// ... (isValidSwap implementation) ...

// --- HELPERS ---

export const applyObstacleDamage = (board: Tile[][], targets: { r: number; c: number; damage: number; source?: string }[]) => {
    const breakCounts: Partial<Record<ObstacleType, number>> = {};
    let hitsApplied = 0;

    targets.forEach(({ r, c, damage }) => {
        if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) return;
        const tile = board[r][c];
        if (tile.obstacle === ObstacleType.NONE || damage <= 0) return;

        hitsApplied++;
        const originalObstacle = tile.obstacle;
        tile.durability = (tile.durability ?? 1) - damage;

        if (tile.durability <= 0) {
            if (originalObstacle === ObstacleType.BOX) {
                tile.type = GemType.EMPTY; // Box destroyed, becomes empty
            }
            // ICE destroyed -> Gem remains (already exists under ice)
            
            tile.obstacle = ObstacleType.NONE;
            tile.layerHP = 0;
            breakCounts[originalObstacle] = (breakCounts[originalObstacle] || 0) + 1;
        } else {
            tile.layerHP = Math.max(1, tile.durability);
        }
    });

    return { breakCounts, hitsApplied };
};

export const handleDamageObstacles = (board: Tile[][], matchedTiles: Tile[]) => {
    // Map to store unique targets to prevent double-hitting the same tile in one match
    const targetsMap = new Map<string, { r: number; c: number; damage: number }>();

    matchedTiles.forEach(tile => {
        // 1. SELF DAMAGE (ICE)
        if (tile.obstacle === ObstacleType.ICE) {
            const key = `${tile.y}-${tile.x}`;
            if (!targetsMap.has(key)) {
                targetsMap.set(key, { r: tile.y, c: tile.x, damage: 1 });
            }
        }

        // 2. NEIGHBOR DAMAGE (BOX)
        const neighbors = [
            { r: tile.y - 1, c: tile.x },
            { r: tile.y + 1, c: tile.x },
            { r: tile.y, c: tile.x - 1 },
            { r: tile.y, c: tile.x + 1 }
        ];

        neighbors.forEach(n => {
            if (n.r >= 0 && n.r < GRID_ROWS && n.c >= 0 && n.c < GRID_COLS) {
                const neighborTile = board[n.r][n.c];
                
                if (neighborTile.obstacle === ObstacleType.BOX) {
                    const key = `${n.r}-${n.c}`;
                    if (!targetsMap.has(key)) {
                        targetsMap.set(key, { r: n.r, c: n.c, damage: 1 });
                    }
                }
            }
        });
    });

    const targets = Array.from(targetsMap.values());
    const { breakCounts } = applyObstacleDamage(board, targets);
    return { board, damagedCount: breakCounts };
};

export const getBoosterRange = (board: Tile[][], r: number, c: number, type: PowerUpType): Tile[] => {
    const tiles: Tile[] = [];

    if (type === PowerUpType.BOMB) {
        // 3x3 Area
        for (let i = r - 1; i <= r + 1; i++) {
            for (let j = c - 1; j <= c + 1; j++) {
                if (i >= 0 && i < GRID_ROWS && j >= 0 && j < GRID_COLS) {
                    // Everything is destructible by Bomb now (Box, Ice, Gem)
                     tiles.push(board[i][j]);
                }
            }
        }
    }
    else if (type === PowerUpType.ELECTRIC) {
        // Entire Row
        for (let j = 0; j < GRID_COLS; j++) {
            tiles.push(board[r][j]);
        }
        // Entire Column
        for (let i = 0; i < GRID_ROWS; i++) {
            tiles.push(board[i][c]);
        }
    }
    else if (type === PowerUpType.COLOR_DRAIN) {
        const targetType = board[r][c].type;
        // Collect all gems of matching color (and other Color Drains)
        if (targetType && targetType !== GemType.EMPTY) {
            for (let i = 0; i < GRID_ROWS; i++) {
                for (let j = 0; j < GRID_COLS; j++) {
                    if ((board[i][j].type === targetType || board[i][j].powerUp === PowerUpType.COLOR_DRAIN)) {
                        tiles.push(board[i][j]);
                    }
                }
            }
        }
    }
    return tiles;
}

export const activatePowerUp = (board: Tile[][], r: number, c: number, type: PowerUpType): { affectedTiles: { r: number; c: number }[]; chainReaction: boolean } => {
    const affectedTiles: { r: number; c: number }[] = [];
    
    switch (type) {
        case PowerUpType.BOMB:
            affectedTiles.push(...getBombExplosionArea({ r, c }, 1));
            break;
        case PowerUpType.ELECTRIC:
            affectedTiles.push(...getLightningArea({ r, c }, true));
            affectedTiles.push(...getLightningArea({ r, c }, false));
            break;
        case PowerUpType.COLOR_DRAIN:
            const targetColor = board[r][c].type;
            if (targetColor !== GemType.EMPTY) {
                affectedTiles.push(...getColorBombTargets(targetColor, board));
            }
            break;
    }
    
    return {
        affectedTiles: Array.from(new Set(affectedTiles.map(t => `${t.r}-${t.c}`)))
            .map(key => ({ r: parseInt(key.split('-')[0]), c: parseInt(key.split('-')[1]) })),
        chainReaction: true
    };
};

export const checkPowerUpCombinations = (board: Tile[][]): { combinations: Array<{ type: PowerUpCombination; pos1: { r: number; c: number }; pos2: { r: number; c: number } }> } => {
    const combinations: Array<{ type: PowerUpCombination; pos1: { r: number; c: number }; pos2: { r: number; c: number } }> = [];
    const powerUpTiles: { r: number; c: number; tile: Tile }[] = [];
    
    // Find all power-up tiles
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            const tile = board[r][c];
            if (tile.powerUp && tile.type !== GemType.EMPTY) {
                powerUpTiles.push({ r, c, tile });
            }
        }
    }
    
    // Check combinations between adjacent power-ups
    for (let i = 0; i < powerUpTiles.length; i++) {
        for (let j = i + 1; j < powerUpTiles.length; j++) {
            const p1 = powerUpTiles[i];
            const p2 = powerUpTiles[j];
            
            // Check if tiles are adjacent
            const isAdjacent = (Math.abs(p1.r - p2.r) === 1 && p1.c === p2.c) ||
                              (Math.abs(p1.c - p2.c) === 1 && p1.r === p2.r);
            
            if (isAdjacent) {
                const combination = detectPowerUpCombination(p1.tile, p2.tile);
                if (combination) {
                    combinations.push({
                        type: combination,
                        pos1: { r: p1.r, c: p1.c },
                        pos2: { r: p2.r, c: p2.c }
                    });
                }
            }
        }
    }
    
    return { combinations };
};

// --- SHUFFLE LOGIC ---
export const shuffleBoard = (board: Tile[][]): Tile[][] => {
    // Deep copy the board to avoid mutating the original
    const newBoard = board.map(row => row.map(tile => ({ ...tile })));
    
    const movableCells: { r: number; c: number }[] = [];
    // We collect the "content" of the tile that should be shuffled.
    // This includes the Gem Type, PowerUp status, and any "Attached" layers like Ice (layerHP).
    // Box (ObstacleType.BOX) is considered a fixed blocker and does not move.
    const contents: { 
        type: GemType; 
        powerUp?: PowerUpType; 
        obstacle: ObstacleType;
        layerHP: number;
        durability: number;
    }[] = [];

    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            const tile = newBoard[r][c];
            
            // If it's a structural blocker (BOX), we skip it (it stays in place)
            // Note: If you want other obstacles to be movable, add them to the check here.
            if (tile.obstacle === ObstacleType.BOX) continue;

            movableCells.push({ r, c });
            contents.push({ 
                type: tile.type, 
                powerUp: tile.powerUp,
                obstacle: tile.obstacle, // Ice moves with the gem
                layerHP: tile.layerHP,
                durability: tile.durability
            });
        }
    }

    // Fisher-Yates Shuffle
    for (let i = contents.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [contents[i], contents[j]] = [contents[j], contents[i]];
    }

    // Redistribute shuffled contents
    movableCells.forEach((pos, idx) => {
        const content = contents[idx];
        const tile = newBoard[pos.r][pos.c];
        
        tile.type = content.type;
        tile.powerUp = content.powerUp;
        tile.obstacle = content.obstacle;
        tile.layerHP = content.layerHP;
        tile.durability = content.durability;
        
        // Reset state flags
        tile.isMatched = false;
        tile.isFalling = false;
        tile.isSwapping = false;
    });

    return newBoard;
};

export const spawnBombRandomTile = (board: Tile[][]): { r: number; c: number } | null => {
    const validTiles: { r: number; c: number }[] = [];
    
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            const tile = board[r][c];
            if (tile.type !== GemType.EMPTY && 
                tile.obstacle === ObstacleType.NONE && 
                !tile.powerUp &&
                !tile.isMatched &&
                !tile.isFalling &&
                !tile.isSwapping) {
                validTiles.push({ r, c });
            }
        }
    }
    
    if (validTiles.length === 0) return null;
    
    const randomTile = validTiles[Math.floor(Math.random() * validTiles.length)];
    board[randomTile.r][randomTile.c].powerUp = PowerUpType.BOMB;
    
    return randomTile;
}
