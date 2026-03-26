/* =============================================
   TANK 1990 — BATTLE CITY
   Complete browser game engine
   ============================================= */
'use strict';

// ─── CONSTANTS ───────────────────────────────
const CELL = 32, COLS = 13, ROWS = 13;
const FIELD_W = COLS * CELL, FIELD_H = ROWS * CELL;
const HUD_W = 128, CANVAS_W = FIELD_W + HUD_W, CANVAS_H = FIELD_H;
const DIR = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const TILE = { EMPTY: 0, BRICK: 1, STEEL: 2, WATER: 3, GRASS: 4, BASE: 5, BASE_DEAD: 6 };
const STATE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAME_OVER: 3, WIN: 4, LEVEL_SELECT: 5 };
const ETYPE = { BASIC: 0, FAST: 1, ARMORED: 2 };
const PTYPE = { SHIELD: 0, RAPID: 1, FREEZE: 2 };

const TANK_SPEED = 90, FAST_SPEED = 140, BULLET_SPEED = 200;
const PLAYER_SPAWN = { col: 4, row: 12 };
const ENEMY_SPAWNS = [{ col: 0, row: 0 }, { col: 6, row: 0 }, { col: 12, row: 0 }];
const MAX_ACTIVE_ENEMIES = 4, SPAWN_DELAY = 2.5;
const POWERUP_CHANCE = 0.25;

// ─── LEVEL DATA (13×13, 0‑4) ────────────────
// Base + surrounding bricks added at runtime
const LEVELS = [
    { // Level 1
        map: [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,0,1,0,1,0,1,0,1,0,1,0],
            [0,1,0,1,0,1,0,1,0,1,0,1,0],
            [0,1,0,1,0,1,2,1,0,1,0,1,0],
            [0,1,0,1,0,0,0,0,0,1,0,1,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
            [1,0,1,0,0,0,0,0,0,0,1,0,1],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
            [0,1,0,1,0,0,0,0,0,1,0,1,0],
            [0,1,0,1,0,1,2,1,0,1,0,1,0],
            [0,1,0,1,0,1,0,1,0,1,0,1,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
        ],
        waves: [0,0,0,0,0,0,0,0,0,0, 0,0,1,1,1,1, 2,2,2,2],
    },
    { // Level 2
        map: [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,1,0,0,2,0,2,0,0,1,1,0],
            [0,1,1,0,0,0,0,0,0,0,1,1,0],
            [0,0,0,0,1,1,0,1,1,0,0,0,0],
            [0,0,1,0,0,0,0,0,0,0,1,0,0],
            [3,3,0,0,1,0,1,0,1,0,0,3,3],
            [3,3,0,0,0,0,0,0,0,0,0,3,3],
            [3,3,0,0,1,0,1,0,1,0,0,3,3],
            [0,0,1,0,0,0,0,0,0,0,1,0,0],
            [0,0,0,0,1,1,0,1,1,0,0,0,0],
            [0,1,1,0,0,0,4,0,0,0,1,1,0],
            [0,1,0,0,0,1,0,1,0,0,0,1,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
        ],
        waves: [0,0,0,0,0,0, 1,1,1,1,1,1,1,1, 2,2,2,2,2,2],
    },
    { // Level 3
        map: [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [2,0,1,0,2,1,0,1,2,0,1,0,2],
            [0,0,1,0,0,1,0,1,0,0,1,0,0],
            [1,1,1,0,0,0,0,0,0,0,1,1,1],
            [0,0,0,0,2,0,1,0,2,0,0,0,0],
            [1,0,0,2,1,0,0,0,1,2,0,0,1],
            [0,0,4,0,0,0,2,0,0,0,4,0,0],
            [1,0,0,2,1,0,0,0,1,2,0,0,1],
            [0,0,0,0,2,0,1,0,2,0,0,0,0],
            [1,1,1,0,0,0,0,0,0,0,1,1,1],
            [0,0,1,0,0,1,0,1,0,0,1,0,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
            [0,0,0,0,0,1,0,1,0,0,0,0,0],
        ],
        waves: [0,0,0,0, 1,1,1,1,1,1, 2,2,2,2,2,2,2,2,2,2],
    },
];

// ─── SOUND MANAGER (Web Audio API synth) ─────
class SoundManager {
    constructor() { this.enabled = true; this.ctx = null; }
    init() { if (!this.ctx) try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {} }
    toggle() { this.enabled = !this.enabled; }
    play(name) {
        if (!this.enabled || !this.ctx) return;
        try { this['_' + name](); } catch(e) {}
    }
    _osc(freq, dur, type='square', vol=0.12) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(); o.stop(this.ctx.currentTime + dur);
    }
    _shoot() { this._osc(880, 0.06); }
    _hit() { this._osc(220, 0.1); }
    _explode() {
        const sr = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, sr * 0.25, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const s = this.ctx.createBufferSource(); s.buffer = buf;
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.18, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
        s.connect(g); g.connect(this.ctx.destination); s.start();
    }
    _powerup() { [523,659,784].forEach((f,i) => setTimeout(() => this._osc(f, 0.09, 'square', 0.1), i * 70)); }
    _gameover() {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(440, this.ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.6);
        g.gain.setValueAtTime(0.14, this.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6);
        o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.6);
    }
    _win() { [523,659,784,1047].forEach((f,i) => setTimeout(() => this._osc(f, 0.12, 'square', 0.1), i * 100)); }
}

// ─── INPUT MANAGER ───────────────────────────
class InputManager {
    constructor() {
        this.keys = {}; this.justP = {};
        this.touchDir = { up:false, down:false, left:false, right:false }; this.touchFire = false;
        window.addEventListener('keydown', e => { if (!this.keys[e.code]) this.justP[e.code] = true; this.keys[e.code] = true;
            if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyP'].includes(e.code)) e.preventDefault(); });
        window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    }
    clearFrame() { this.justP = {}; }
    down(c) { return !!this.keys[c]; }
    pressed(c) { return !!this.justP[c]; }
    get up() { return this.down('ArrowUp') || this.down('KeyW') || this.touchDir.up; }
    get dn() { return this.down('ArrowDown') || this.down('KeyS') || this.touchDir.down; }
    get lt() { return this.down('ArrowLeft') || this.down('KeyA') || this.touchDir.left; }
    get rt() { return this.down('ArrowRight') || this.down('KeyD') || this.touchDir.right; }
    get fire() { return this.down('Space') || this.touchFire; }
    get enter() { return this.pressed('Enter') || this.pressed('NumpadEnter'); }
    get esc() { return this.pressed('Escape') || this.pressed('KeyP'); }
}

// ─── EXPLOSION ───────────────────────────────
class Explosion {
    constructor(x, y, big = false) {
        this.x = x; this.y = y; this.timer = 0;
        this.dur = big ? 0.5 : 0.3; this.done = false; this.big = big;
        this.parts = [];
        const n = big ? 16 : 8;
        for (let i = 0; i < n; i++) this.parts.push({
            x: 0, y: 0, vx: (Math.random()-0.5)*240, vy: (Math.random()-0.5)*240,
            sz: Math.random()*5+2, c: ['#FF4400','#FFAA00','#FFD800','#FFF'][Math.random()*4|0] });
    }
    update(dt) {
        this.timer += dt; if (this.timer >= this.dur) { this.done = true; return; }
        for (const p of this.parts) { p.x += p.vx*dt; p.y += p.vy*dt; p.vx *= 0.94; p.vy *= 0.94; }
    }
    render(ctx) {
        const a = 1 - this.timer / this.dur; ctx.globalAlpha = a;
        const r = (this.big ? 28 : 18) * (0.3 + this.timer/this.dur*0.7);
        ctx.fillStyle = '#FF8800';
        ctx.beginPath(); ctx.arc(this.x, this.y, r, 0, Math.PI*2); ctx.fill();
        for (const p of this.parts) { ctx.fillStyle = p.c; ctx.fillRect(this.x+p.x-p.sz/2, this.y+p.y-p.sz/2, p.sz, p.sz); }
        ctx.globalAlpha = 1;
    }
}

// ─── BULLET ──────────────────────────────────
class Bullet {
    constructor(x, y, dir, owner, speed = BULLET_SPEED) {
        this.x = x; this.y = y; this.dir = dir; this.speed = speed;
        this.owner = owner; this.alive = true; this.sz = 4;
    }
    update(dt) { this.x += DX[this.dir]*this.speed*dt; this.y += DY[this.dir]*this.speed*dt; }
    bounds() { return { x: this.x-this.sz/2, y: this.y-this.sz/2, w: this.sz, h: this.sz }; }
    render(ctx) { ctx.fillStyle = '#FFF'; ctx.fillRect(this.x-this.sz/2, this.y-this.sz/2, this.sz, this.sz); }
}

// ─── POWER-UP ────────────────────────────────
class PowerUp {
    constructor(x, y, type) { this.x = x; this.y = y; this.type = type; this.timer = 0; this.alive = true; }
    update(dt) { this.timer += dt; if (this.timer > 15) this.alive = false; }
    bounds() { return { x: this.x, y: this.y, w: CELL, h: CELL }; }
    render(ctx) {
        if (Math.floor(this.timer * 5) % 2) return; // flash
        const cols = ['#44AAFF','#FF4444','#88DDFF'], lbl = ['S','R','F'];
        ctx.fillStyle = '#000'; ctx.fillRect(this.x, this.y, CELL, CELL);
        ctx.fillStyle = cols[this.type]; ctx.fillRect(this.x+2, this.y+2, CELL-4, CELL-4);
        ctx.fillStyle = '#FFF'; ctx.font = '14px "Press Start 2P"';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(lbl[this.type], this.x+CELL/2, this.y+CELL/2);
    }
}

// ─── TANK BASE CLASS ─────────────────────────
class Tank {
    constructor(col, row, dir) {
        this.x = col * CELL; this.y = row * CELL; this.dir = dir;
        this.speed = TANK_SPEED; this.hp = 1; this.alive = true;
        this.cooldown = 0; this.fireCd = 0.5;
        this.shieldTimer = 0; this.frozen = false; this.freezeTimer = 0;
        this.spawnTimer = 1.2; this.spawning = true;
        this.animFrame = 0; this.animTimer = 0;
    }
    cx() { return this.x + CELL/2; }
    cy() { return this.y + CELL/2; }
    bounds() { return { x: this.x, y: this.y, w: CELL, h: CELL }; }
    canShoot() { return this.cooldown <= 0 && !this.spawning; }
    shoot() { if (!this.canShoot()) return null; this.cooldown = this.fireCd;
        const bx = this.cx() + DX[this.dir]*CELL/2, by = this.cy() + DY[this.dir]*CELL/2;
        return new Bullet(bx, by, this.dir, this); }
    takeDamage() {
        if (this.shieldTimer > 0) return false;
        this.hp--; if (this.hp <= 0) { this.alive = false; return true; } return false;
    }
    updateBase(dt) {
        if (this.spawning) { this.spawnTimer -= dt; if (this.spawnTimer <= 0) this.spawning = false; }
        if (this.cooldown > 0) this.cooldown -= dt;
        if (this.shieldTimer > 0) this.shieldTimer -= dt;
        if (this.freezeTimer > 0) { this.freezeTimer -= dt; if (this.freezeTimer <= 0) this.frozen = false; }
        this.animTimer += dt; if (this.animTimer > 0.1) { this.animTimer = 0; this.animFrame = (this.animFrame+1)%2; }
    }
    renderTank(ctx, bodyCol, trackCol) {
        if (this.spawning && Math.floor(this.spawnTimer*8)%2) return; // blink
        ctx.save(); ctx.translate(this.x+CELL/2, this.y+CELL/2);
        ctx.rotate(this.dir * Math.PI/2); ctx.translate(-CELL/2, -CELL/2);
        const f = this.animFrame;
        // Tracks
        ctx.fillStyle = trackCol;
        ctx.fillRect(1, 4, 7, 24); ctx.fillRect(24, 4, 7, 24);
        ctx.fillStyle = '#000';
        for (let i = 0; i < 5; i++) { const yo = 4+i*5+f*2;
            ctx.fillRect(1, yo, 7, 2); ctx.fillRect(24, yo, 7, 2); }
        // Body
        ctx.fillStyle = bodyCol; ctx.fillRect(8, 6, 16, 22);
        // Turret
        ctx.fillRect(12, 0, 8, 16); ctx.fillRect(10, 12, 12, 12);
        ctx.restore();
        // Shield glow
        if (this.shieldTimer > 0) {
            ctx.strokeStyle = `rgba(68,170,255,${0.5+Math.sin(Date.now()/100)*0.3})`;
            ctx.lineWidth = 2; ctx.strokeRect(this.x-1, this.y-1, CELL+2, CELL+2); ctx.lineWidth = 1;
        }
    }
}

// ─── PLAYER TANK ─────────────────────────────
class PlayerTank extends Tank {
    constructor(col, row) { super(col, row, DIR.UP); this.fireCd = 0.35; }
    update(dt, input, map, allTanks) {
        this.updateBase(dt);
        if (this.spawning || !this.alive) return;
        let moved = false, nd = this.dir;
        if (input.up) { nd = DIR.UP; moved = true; }
        else if (input.dn) { nd = DIR.DOWN; moved = true; }
        else if (input.lt) { nd = DIR.LEFT; moved = true; }
        else if (input.rt) { nd = DIR.RIGHT; moved = true; }
        if (nd !== this.dir) { this.dir = nd; this.snapPerp(); }
        if (moved) this.tryMove(dt, map, allTanks);
    }
    snapPerp() {
        if (this.dir === DIR.UP || this.dir === DIR.DOWN)
            this.x = Math.round(this.x / (CELL/2)) * (CELL/2);
        else this.y = Math.round(this.y / (CELL/2)) * (CELL/2);
    }
    tryMove(dt, map, tanks) {
        const s = this.speed * dt;
        let nx = this.x + DX[this.dir]*s, ny = this.y + DY[this.dir]*s;
        nx = Math.max(0, Math.min(FIELD_W-CELL, nx)); ny = Math.max(0, Math.min(FIELD_H-CELL, ny));
        if (!map.collides(nx, ny, CELL) && !this.tankCollide(nx, ny, tanks))
            { this.x = nx; this.y = ny; }
    }
    tankCollide(nx, ny, tanks) {
        const b = { x: nx, y: ny, w: CELL, h: CELL };
        for (const t of tanks) { if (t === this || !t.alive) continue;
            if (aabb(b, t.bounds())) return true; }
        return false;
    }
    render(ctx) { this.renderTank(ctx, '#FFD800', '#8C6800'); }
}

// ─── ENEMY TANK ──────────────────────────────
class EnemyTank extends Tank {
    constructor(col, row, etype) {
        super(col, row, DIR.DOWN);
        this.etype = etype;
        if (etype === ETYPE.FAST) { this.speed = FAST_SPEED; this.hp = 1; }
        else if (etype === ETYPE.ARMORED) { this.speed = TANK_SPEED * 0.75; this.hp = 3; }
        this.dirTimer = Math.random() * 2 + 1; this.shootTimer = Math.random() * 1.5 + 0.5;
        this.scoreVal = [100, 200, 300][etype];
    }
    update(dt, map, player, allTanks) {
        this.updateBase(dt);
        if (this.spawning || !this.alive || this.frozen) return;
        this.shootTimer -= dt; this.dirTimer -= dt;
        if (this.dirTimer <= 0) this.pickDir(map, player);
        this.tryMove(dt, map, allTanks);
    }
    pickDir(map, player) {
        this.dirTimer = Math.random() * 2 + 1;
        const r = Math.random();
        if (r < 0.35 && player && player.alive) {
            // Aim toward player
            const dx = player.cx() - this.cx(), dy = player.cy() - this.cy();
            this.dir = Math.abs(dx) > Math.abs(dy) ? (dx>0?DIR.RIGHT:DIR.LEFT) : (dy>0?DIR.DOWN:DIR.UP);
        } else if (r < 0.6) {
            // Aim toward base (col 6, row 12)
            const dx = 6*CELL+CELL/2 - this.cx(), dy = 12*CELL+CELL/2 - this.cy();
            this.dir = Math.abs(dx) > Math.abs(dy) ? (dx>0?DIR.RIGHT:DIR.LEFT) : (dy>0?DIR.DOWN:DIR.UP);
        } else {
            this.dir = Math.random()*4|0;
        }
    }
    tryMove(dt, map, tanks) {
        const s = this.speed * dt;
        let nx = this.x + DX[this.dir]*s, ny = this.y + DY[this.dir]*s;
        nx = Math.max(0, Math.min(FIELD_W-CELL, nx)); ny = Math.max(0, Math.min(FIELD_H-CELL, ny));
        if (!map.collides(nx, ny, CELL) && !this.tankCollide(nx, ny, tanks)) {
            this.x = nx; this.y = ny;
        } else { this.dirTimer = 0; } // pick new direction
    }
    tankCollide(nx, ny, tanks) {
        const b = { x: nx, y: ny, w: CELL, h: CELL };
        for (const t of tanks) { if (t === this || !t.alive) continue;
            if (aabb(b, t.bounds())) return true; }
        return false;
    }
    wantsToShoot() {
        if (this.shootTimer <= 0 && this.canShoot()) { this.shootTimer = Math.random()*1.5+0.5; return true; }
        return false;
    }
    render(ctx) {
        const cols = [['#AEAEAE','#636363'],['#FC7460','#B53121'],['#00E800','#00A800']];
        const [body, track] = cols[this.etype];
        this.renderTank(ctx, body, track);
        // Armor pips for armored
        if (this.etype === ETYPE.ARMORED && this.hp > 1 && !this.spawning) {
            ctx.fillStyle = '#FFF';
            for (let i = 0; i < this.hp-1; i++) ctx.fillRect(this.x+12+i*4, this.y+CELL-3, 3, 2);
        }
    }
}

// ─── GAME MAP ────────────────────────────────
class GameMap {
    constructor(levelIdx) {
        const src = LEVELS[levelIdx].map;
        this.grid = src.map(r => [...r]);
        // Add base + surrounding bricks
        this.grid[12][6] = TILE.BASE;
        if (this.grid[11][5] === TILE.EMPTY) this.grid[11][5] = TILE.BRICK;
        if (this.grid[11][6] === TILE.EMPTY) this.grid[11][6] = TILE.BRICK;
        if (this.grid[11][7] === TILE.EMPTY) this.grid[11][7] = TILE.BRICK;
        if (this.grid[12][5] === TILE.EMPTY) this.grid[12][5] = TILE.BRICK;
        if (this.grid[12][7] === TILE.EMPTY) this.grid[12][7] = TILE.BRICK;
    }
    tileAt(col, row) { if (col<0||col>=COLS||row<0||row>=ROWS) return TILE.STEEL; return this.grid[row][col]; }
    isSolid(col, row) { const t = this.tileAt(col,row); return t===TILE.BRICK||t===TILE.STEEL||t===TILE.WATER||t===TILE.BASE||t===TILE.BASE_DEAD; }
    isWall(col, row) { const t = this.tileAt(col,row); return t===TILE.BRICK||t===TILE.STEEL||t===TILE.BASE||t===TILE.BASE_DEAD; }
    collides(px, py, sz) {
        const c1 = Math.floor(px/CELL), r1 = Math.floor(py/CELL);
        const c2 = Math.floor((px+sz-1)/CELL), r2 = Math.floor((py+sz-1)/CELL);
        for (let r=r1;r<=r2;r++) for (let c=c1;c<=c2;c++) if (this.isSolid(c,r)) return true;
        return false;
    }
    hitBullet(bx, by) {
        const c = Math.floor(bx/CELL), r = Math.floor(by/CELL);
        if (c<0||c>=COLS||r<0||r>=ROWS) return 'edge';
        const t = this.grid[r][c];
        if (t === TILE.BRICK) { this.grid[r][c] = TILE.EMPTY; return 'brick'; }
        if (t === TILE.STEEL) return 'steel';
        if (t === TILE.BASE) { this.grid[r][c] = TILE.BASE_DEAD; return 'base'; }
        return null;
    }
    render(ctx) {
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            const t = this.grid[r][c], x = c*CELL, y = r*CELL;
            switch(t) {
                case TILE.BRICK:
                    ctx.fillStyle = '#B53121'; ctx.fillRect(x,y,CELL,CELL);
                    ctx.fillStyle = '#8C2018';
                    for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
                        const ox = j*8, oy = i*8;
                        ctx.fillRect(x+ox+7,y+oy,1,8); ctx.fillRect(x+ox,y+oy+((i%2)*4),8,1); }
                    break;
                case TILE.STEEL:
                    ctx.fillStyle = '#AEAEAE'; ctx.fillRect(x,y,CELL,CELL);
                    ctx.fillStyle = '#DEDEDE'; ctx.fillRect(x+2,y+2,12,12); ctx.fillRect(x+18,y+18,12,12);
                    ctx.fillStyle = '#636363'; ctx.fillRect(x+16,y,1,CELL); ctx.fillRect(x,y+16,CELL,1);
                    break;
                case TILE.WATER:
                    ctx.fillStyle = '#2038EC'; ctx.fillRect(x,y,CELL,CELL);
                    ctx.fillStyle = '#3068F0';
                    const wo = (Date.now()/300|0)%8;
                    for (let i=0;i<4;i++) ctx.fillRect(x+((i*8+wo)%CELL),y+i*8,6,2);
                    break;
                case TILE.BASE:
                    ctx.fillStyle = '#FFD800'; ctx.fillRect(x+4,y+4,24,24);
                    ctx.fillStyle = '#000';
                    // Simple eagle shape
                    ctx.fillRect(x+10,y+6,12,4); ctx.fillRect(x+14,y+10,4,12);
                    ctx.fillRect(x+8,y+12,6,4); ctx.fillRect(x+18,y+12,6,4);
                    break;
                case TILE.BASE_DEAD:
                    ctx.fillStyle = '#636363'; ctx.fillRect(x+4,y+4,24,24);
                    ctx.fillStyle = '#333'; ctx.fillRect(x+10,y+8,12,16);
                    break;
            }
        }
    }
    renderGrass(ctx) {
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            if (this.grid[r][c] !== TILE.GRASS) continue;
            const x=c*CELL, y=r*CELL;
            ctx.fillStyle = '#00A800';
            for (let i=0;i<8;i++) for (let j=0;j<8;j++)
                if ((i+j)%2===0) ctx.fillRect(x+j*4,y+i*4,4,4);
            ctx.fillStyle = '#005800';
            for (let i=0;i<8;i++) for (let j=0;j<8;j++)
                if ((i+j)%2===1) ctx.fillRect(x+j*4,y+i*4,4,4);
        }
    }
}

// ─── AABB HELPER ─────────────────────────────
function aabb(a, b) {
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}

// ─── GAME ────────────────────────────────────
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CANVAS_W; this.canvas.height = CANVAS_H;
        this.input = new InputManager();
        this.sound = new SoundManager();
        this.state = STATE.MENU;
        this.menuIdx = 0; this.levelIdx = 0; this.selLevel = 0;
        this.score = 0; this.lives = 3;
        this.highScore = parseInt(localStorage.getItem('tank1990_hi') || '0');
        this.player = null; this.enemies = []; this.bullets = [];
        this.explosions = []; this.powerups = []; this.map = null;
        this.spawnQueue = []; this.spawnTimer = 0; this.spawnPointIdx = 0;
        this.gameOverTimer = 0;
        this.lastTime = 0; this.menuAnim = 0;
        this.setupTouch(); this.setupSoundBtn();
        this.canvas.addEventListener('click', e => this.handleClick(e));
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }
    // ── Touch controls ──
    setupTouch() {
        const setDir = (id, val) => {
            const el = document.getElementById(id);
            if (!el) return;
            const on = () => { this.input.touchDir[val] = true; };
            const off = () => { this.input.touchDir[val] = false; };
            el.addEventListener('touchstart', e => { e.preventDefault(); on(); });
            el.addEventListener('touchend', e => { e.preventDefault(); off(); });
            el.addEventListener('mousedown', on); el.addEventListener('mouseup', off);
            el.addEventListener('mouseleave', off);
        };
        setDir('btn-up','up'); setDir('btn-down','down');
        setDir('btn-left','left'); setDir('btn-right','right');
        const fire = document.getElementById('btn-fire');
        if (fire) {
            fire.addEventListener('touchstart', e => { e.preventDefault(); this.input.touchFire = true; });
            fire.addEventListener('touchend', e => { e.preventDefault(); this.input.touchFire = false; });
            fire.addEventListener('mousedown', () => { this.input.touchFire = true; });
            fire.addEventListener('mouseup', () => { this.input.touchFire = false; });
            fire.addEventListener('mouseleave', () => { this.input.touchFire = false; });
        }
    }
    setupSoundBtn() {
        const btn = document.getElementById('sound-toggle');
        if (btn) btn.addEventListener('click', () => { this.sound.toggle(); btn.textContent = this.sound.enabled ? '🔊' : '🔇'; });
    }
    // ── Click on canvas (menu) ──
    handleClick(e) {
        this.sound.init();
        const rect = this.canvas.getBoundingClientRect();
        const sx = CANVAS_W / rect.width, sy = CANVAS_H / rect.height;
        const mx = (e.clientX - rect.left) * sx, my = (e.clientY - rect.top) * sy;
        if (this.state === STATE.MENU) {
            if (my > 240 && my < 272) { this.menuIdx = 0; this.startGame(); }
            else if (my > 280 && my < 312) { this.menuIdx = 1; this.state = STATE.LEVEL_SELECT; }
        } else if (this.state === STATE.LEVEL_SELECT) {
            if (my > 160 && my < 340) {
                const idx = Math.floor((my - 160) / 50);
                if (idx >= 0 && idx < LEVELS.length) { this.levelIdx = idx; this.startGame(); }
            }
        } else if (this.state === STATE.GAME_OVER || this.state === STATE.WIN) {
            this.state = STATE.MENU;
        }
    }
    // ── Main loop ──
    loop(time) {
        const dt = Math.min((time - this.lastTime) / 1000, 0.05);
        this.lastTime = time; this.menuAnim += dt;
        this.update(dt);
        this.render();
        this.input.clearFrame();
        requestAnimationFrame(this.loop);
    }
    // ── Update by state ──
    update(dt) {
        switch (this.state) {
            case STATE.MENU: this.updateMenu(); break;
            case STATE.LEVEL_SELECT: this.updateLevelSelect(); break;
            case STATE.PLAYING: this.updateGame(dt); break;
            case STATE.PAUSED: if (this.input.esc) this.state = STATE.PLAYING; break;
            case STATE.GAME_OVER:
            case STATE.WIN:
                if (this.input.enter || this.input.pressed('Space')) {
                    if (this.state === STATE.WIN && this.levelIdx < LEVELS.length - 1) {
                        this.levelIdx++; this.startGame();
                    } else { this.state = STATE.MENU; }
                } break;
        }
    }
    updateMenu() {
        if (this.input.pressed('ArrowUp') || this.input.pressed('KeyW')) this.menuIdx = 0;
        if (this.input.pressed('ArrowDown') || this.input.pressed('KeyS')) this.menuIdx = 1;
        if (this.input.enter || this.input.pressed('Space')) {
            this.sound.init();
            if (this.menuIdx === 0) this.startGame();
            else this.state = STATE.LEVEL_SELECT;
        }
    }
    updateLevelSelect() {
        if (this.input.pressed('ArrowUp') || this.input.pressed('KeyW')) this.selLevel = Math.max(0, this.selLevel-1);
        if (this.input.pressed('ArrowDown') || this.input.pressed('KeyS')) this.selLevel = Math.min(LEVELS.length-1, this.selLevel+1);
        if (this.input.enter || this.input.pressed('Space')) { this.levelIdx = this.selLevel; this.startGame(); }
        if (this.input.esc) this.state = STATE.MENU;
    }
    // ── Start / restart level ──
    startGame() {
        this.sound.init();
        this.state = STATE.PLAYING;
        this.map = new GameMap(this.levelIdx);
        this.player = new PlayerTank(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
        this.enemies = []; this.bullets = []; this.explosions = []; this.powerups = [];
        this.spawnQueue = [...LEVELS[this.levelIdx].waves];
        // Shuffle spawn queue slightly
        for (let i = this.spawnQueue.length-1; i > 0; i--) {
            const j = Math.random()*(i+1)|0; [this.spawnQueue[i],this.spawnQueue[j]] = [this.spawnQueue[j],this.spawnQueue[i]]; }
        this.spawnTimer = 1; this.spawnPointIdx = 0;
        this.gameOverTimer = 0;
    }
    // ── Game logic ──
    updateGame(dt) {
        if (this.input.esc) { this.state = STATE.PAUSED; return; }
        // Player
        const allTanks = [this.player, ...this.enemies];
        this.player.update(dt, this.input, this.map, allTanks);
        // Player shoot
        if (this.input.fire && this.player.alive && !this.player.spawning) {
            const b = this.player.shoot();
            if (b) { this.bullets.push(b); this.sound.play('shoot'); }
        }
        // Enemies
        for (const e of this.enemies) {
            e.update(dt, this.map, this.player, allTanks);
            if (e.wantsToShoot() && e.alive && !e.spawning) {
                const b = e.shoot(); if (b) { this.bullets.push(b); this.sound.play('shoot'); }
            }
        }
        // Spawn enemies
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.spawnQueue.length > 0 && this.enemies.filter(e=>e.alive).length < MAX_ACTIVE_ENEMIES) {
            const sp = ENEMY_SPAWNS[this.spawnPointIdx % ENEMY_SPAWNS.length];
            this.spawnPointIdx++;
            // Check spawn point clear
            const sb = { x: sp.col*CELL, y: sp.row*CELL, w: CELL, h: CELL };
            let blocked = false;
            for (const t of allTanks) if (t.alive && aabb(sb, t.bounds())) { blocked = true; break; }
            if (!blocked) {
                const etype = this.spawnQueue.shift();
                this.enemies.push(new EnemyTank(sp.col, sp.row, etype));
            }
            this.spawnTimer = SPAWN_DELAY;
        }
        // Bullets
        for (const b of this.bullets) {
            b.update(dt);
            // Out of bounds
            if (b.x < 0 || b.x > FIELD_W || b.y < 0 || b.y > FIELD_H) { b.alive = false; continue; }
            // Map collision
            const hit = this.map.hitBullet(b.x, b.y);
            if (hit === 'base') {
                b.alive = false;
                this.explosions.push(new Explosion(b.x, b.y, true));
                this.sound.play('explode');
                this.triggerGameOver();
                continue;
            }
            if (hit === 'brick') { b.alive = false; this.explosions.push(new Explosion(b.x, b.y)); this.sound.play('hit'); continue; }
            if (hit === 'steel' || hit === 'edge') { b.alive = false; this.explosions.push(new Explosion(b.x, b.y)); this.sound.play('hit'); continue; }
            // Tank collision
            const bb = b.bounds();
            if (b.owner !== this.player && this.player.alive && !this.player.spawning && aabb(bb, this.player.bounds())) {
                b.alive = false;
                if (this.player.takeDamage()) {
                    this.explosions.push(new Explosion(this.player.cx(), this.player.cy(), true));
                    this.sound.play('explode');
                    this.lives--;
                    if (this.lives > 0) { this.respawnPlayer(); }
                    else { this.triggerGameOver(); }
                }
                continue;
            }
            if (b.owner === this.player) {
                for (const e of this.enemies) {
                    if (!e.alive || e.spawning) continue;
                    if (aabb(bb, e.bounds())) {
                        b.alive = false;
                        if (e.takeDamage()) {
                            this.explosions.push(new Explosion(e.cx(), e.cy(), true));
                            this.sound.play('explode');
                            this.score += e.scoreVal;
                            if (this.score > this.highScore) { this.highScore = this.score; localStorage.setItem('tank1990_hi', this.highScore); }
                            // Power-up drop
                            if (Math.random() < POWERUP_CHANCE) this.spawnPowerUp();
                        } else { this.sound.play('hit'); }
                        break;
                    }
                }
            }
            // Bullet vs bullet
            for (const b2 of this.bullets) {
                if (b2 === b || !b2.alive) continue;
                if (aabb(b.bounds(), b2.bounds())) { b.alive = false; b2.alive = false; }
            }
        }
        // PowerUps
        for (const p of this.powerups) {
            p.update(dt);
            if (this.player.alive && aabb(this.player.bounds(), p.bounds())) {
                p.alive = false; this.sound.play('powerup');
                switch (p.type) {
                    case PTYPE.SHIELD: this.player.shieldTimer = 10; break;
                    case PTYPE.RAPID: this.player.fireCd = 0.12; setTimeout(() => { if (this.player) this.player.fireCd = 0.35; }, 10000); break;
                    case PTYPE.FREEZE: for (const e of this.enemies) { e.frozen = true; e.freezeTimer = 5; } break;
                }
            }
        }
        // Cleanup
        this.bullets = this.bullets.filter(b => b.alive);
        this.enemies = this.enemies.filter(e => e.alive);
        this.powerups = this.powerups.filter(p => p.alive);
        this.explosions.forEach(e => e.update(dt));
        this.explosions = this.explosions.filter(e => !e.done);
        // Win check
        if (this.enemies.length === 0 && this.spawnQueue.length === 0 && this.state === STATE.PLAYING) {
            this.state = STATE.WIN; this.sound.play('win');
        }
    }
    respawnPlayer() {
        this.player = new PlayerTank(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
        this.player.shieldTimer = 3;
    }
    triggerGameOver() {
        this.state = STATE.GAME_OVER; this.sound.play('gameover');
    }
    spawnPowerUp() {
        // Find random empty cell
        for (let tries = 0; tries < 20; tries++) {
            const c = Math.random()*COLS|0, r = Math.random()*ROWS|0;
            if (this.map.tileAt(c,r) === TILE.EMPTY) {
                this.powerups.push(new PowerUp(c*CELL, r*CELL, Math.random()*3|0));
                return;
            }
        }
    }
    // ── Render ──
    render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        switch (this.state) {
            case STATE.MENU: this.renderMenu(ctx); break;
            case STATE.LEVEL_SELECT: this.renderLevelSelect(ctx); break;
            case STATE.PLAYING:
            case STATE.PAUSED:
                this.renderField(ctx);
                if (this.state === STATE.PAUSED) this.renderPause(ctx);
                break;
            case STATE.GAME_OVER: this.renderField(ctx); this.renderGameOver(ctx); break;
            case STATE.WIN: this.renderField(ctx); this.renderWin(ctx); break;
        }
    }
    renderField(ctx) {
        // Field background
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, FIELD_W, FIELD_H);
        this.map.render(ctx);
        // PowerUps
        for (const p of this.powerups) p.render(ctx);
        // Tanks
        if (this.player.alive) this.player.render(ctx);
        for (const e of this.enemies) if (e.alive) e.render(ctx);
        // Bullets
        for (const b of this.bullets) b.render(ctx);
        // Grass on top
        this.map.renderGrass(ctx);
        // Explosions
        for (const e of this.explosions) e.render(ctx);
        // HUD panel
        this.renderHUD(ctx);
    }
    renderHUD(ctx) {
        const x0 = FIELD_W + 8;
        ctx.fillStyle = '#1A1A1A'; ctx.fillRect(FIELD_W, 0, HUD_W, CANVAS_H);
        ctx.fillStyle = '#444'; ctx.fillRect(FIELD_W, 0, 2, CANVAS_H);
        ctx.font = '8px "Press Start 2P"'; ctx.fillStyle = '#AAA'; ctx.textAlign = 'left';
        // Enemies remaining
        ctx.fillText('DUSHMAN', x0, 18);
        const rem = this.enemies.filter(e=>e.alive).length + this.spawnQueue.length;
        for (let i = 0; i < rem; i++) {
            const ex = x0 + (i%4)*14, ey = 26 + (i/4|0)*14;
            ctx.fillStyle = '#FC7460'; ctx.fillRect(ex, ey, 10, 10);
        }
        // Lives
        const ly = 230;
        ctx.fillStyle = '#AAA'; ctx.fillText('JON', x0, ly);
        ctx.fillStyle = '#FFD800';
        for (let i = 0; i < this.lives; i++) ctx.fillRect(x0 + i * 18, ly + 6, 14, 14);
        // Level
        ctx.fillStyle = '#AAA'; ctx.fillText('BOSQ ' + (this.levelIdx+1), x0, 290);
        // Score
        ctx.fillText('BALL', x0, 320); ctx.fillStyle = '#FFF'; ctx.fillText('' + this.score, x0, 336);
        // High score
        ctx.fillStyle = '#AAA'; ctx.fillText('REKORD', x0, 365); ctx.fillStyle = '#FFD800'; ctx.fillText('' + this.highScore, x0, 381);
    }
    // ── Menu Screens ──
    renderMenu(ctx) {
        ctx.fillStyle = '#000'; ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        // Title
        ctx.fillStyle = '#FFD800'; ctx.font = '22px "Press Start 2P"';
        ctx.fillText('TANK 1990', CANVAS_W/2, 100);
        ctx.fillStyle = '#AAA'; ctx.font = '11px "Press Start 2P"';
        ctx.fillText('JANG SHAHRI', CANVAS_W/2, 135);
        // Menyu elementlari
        const items = ["O'YINNI BOSHLASH", 'BOSQICH TANLASH'];
        for (let i = 0; i < items.length; i++) {
            const y = 250 + i * 40;
            ctx.fillStyle = this.menuIdx === i ? '#FFD800' : '#888';
            ctx.font = '11px "Press Start 2P"';
            ctx.fillText(items[i], CANVAS_W/2, y);
            if (this.menuIdx === i) {
                // Animated cursor tank
                const tx = CANVAS_W/2 - 110, ty = y - 10;
                ctx.fillStyle = '#FFD800'; ctx.fillRect(tx, ty, 14, 18);
                ctx.fillRect(tx+5, ty-6, 4, 8);
            }
        }
        // Footer
        ctx.fillStyle = '#555'; ctx.font = '8px "Press Start 2P"';
        ctx.fillText('WASD/STRELKALAR + PROBEL', CANVAS_W/2, 380);
        ctx.fillText('REKORD: ' + this.highScore, CANVAS_W/2, 400);
    }
    renderLevelSelect(ctx) {
        ctx.fillStyle = '#000'; ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD800'; ctx.font = '14px "Press Start 2P"';
        ctx.fillText('BOSQICH TANLANG', CANVAS_W/2, 80);
        for (let i = 0; i < LEVELS.length; i++) {
            const y = 180 + i * 50;
            ctx.fillStyle = this.selLevel === i ? '#FFD800' : '#888';
            ctx.font = '13px "Press Start 2P"';
            ctx.fillText('BOSQICH ' + (i+1), CANVAS_W/2, y);
            if (this.selLevel === i) {
                ctx.fillStyle = '#FFD800';
                ctx.fillRect(CANVAS_W/2 - 90, y-8, 12, 16);
            }
        }
        ctx.fillStyle = '#555'; ctx.font = '8px "Press Start 2P"';
        ctx.fillText('ESC - ORQAGA', CANVAS_W/2, 390);
    }
    renderPause(ctx) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0,0,FIELD_W,FIELD_H);
        if (Math.floor(this.menuAnim*2)%2) {
            ctx.fillStyle = '#FFF'; ctx.font = '18px "Press Start 2P"'; ctx.textAlign = 'center';
            ctx.fillText('PAUZA', FIELD_W/2, FIELD_H/2);
        }
    }
    renderGameOver(ctx) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0,0,FIELD_W,FIELD_H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FF4444'; ctx.font = '16px "Press Start 2P"';
        ctx.fillText("O'YIN TUGADI", FIELD_W/2, FIELD_H/2 - 30);
        ctx.fillStyle = '#FFF'; ctx.font = '10px "Press Start 2P"';
        ctx.fillText('BALL: ' + this.score, FIELD_W/2, FIELD_H/2 + 20);
        ctx.fillStyle = '#AAA'; ctx.font = '8px "Press Start 2P"';
        ctx.fillText('ENTER BOSING', FIELD_W/2, FIELD_H/2 + 60);
    }
    renderWin(ctx) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0,0,FIELD_W,FIELD_H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD800'; ctx.font = '14px "Press Start 2P"';
        ctx.fillText('BOSQICH TUGATILDI!', FIELD_W/2, FIELD_H/2 - 30);
        ctx.fillStyle = '#FFF'; ctx.font = '10px "Press Start 2P"';
        ctx.fillText('BALL: ' + this.score, FIELD_W/2, FIELD_H/2 + 20);
        ctx.fillStyle = '#AAA'; ctx.font = '8px "Press Start 2P"';
        const msg = this.levelIdx < LEVELS.length - 1 ? 'KEYINGI BOSQICH' : 'MENYUGA QAYTISH';
        ctx.fillText(msg, FIELD_W/2, FIELD_H/2 + 60);
    }
}

// ─── INIT ────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => { new Game(); });
