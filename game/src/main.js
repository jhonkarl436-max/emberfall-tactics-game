/**
 * Emberfall Tactics - Main Game Module (PART 1)
 * Data, State, Rendering, HUD, Audio, and Animation Loop.
 */

// --- RNG & SEED ---
function getUrlParam(name, defaultVal) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || defaultVal;
}

const seedStr = getUrlParam('seed', '1337');
let seedNum = parseInt(seedStr, 10) || 1337;
function mulberry32(a) {
    return function() {
        let t = a += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
const rng = mulberry32(seedNum);

// --- CONSTANTS & BOARD CONFIG ---
const COLS = 12;
const ROWS = 9;
const TILE_SIZE = 62;
const BOARD_ORIGIN_X = 268;
const BOARD_ORIGIN_Y = 92;

// Terrain Types:
// '.' = Plains (mov:1, def:0)
// 'F' = Forest (mov:2, def:2)
// 'M' = Mountain (impassable)
// 'W' = Water (impassable)
// 'S' = Ember Shrine (mov:1, def:1, objective)
// 'R' = Road (mov:1, def:0)
const TERRAIN_MAP = [
    "MMMMM.MMMMMM",
    "M..R..R..R.M",
    "F..F..R..F..F",
    "..W..R.R..W..",
    "S.W..R.R..W.S",
    "..W..R.R..W..",
    "F..F..R..F..F",
    "M..R..R..R.M",
    "MMMMMMMMMMMM"
];

const MISSIONS = [
    { name: 'Ember Ridge', objective: 'Secure Ember Shrine', terrain: TERRAIN_MAP, enemies: null },
    { name: 'Ashen Ford', objective: 'Cross the ford, rout the Captain', terrain: [
        "MMMMMWMMMMMM",
        "M....W.....M",
        "F....W.....F",
        ".....R......",
        "S....W.....S",
        ".....W......",
        "F....W.....F",
        "M....W.....M",
        "MMMMMWMMMMMM"
    ], enemies: [
        { id: 'e1', name: 'Scout', cls: 'Skirmisher', team: 1, x: 3, y: 1, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e2', name: 'Scout', cls: 'Skirmisher', team: 1, x: 8, y: 1, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e3', name: 'Brute', cls: 'Brute', team: 1, x: 4, y: 2, hp: 35, maxHp: 35, atk: 10, def: 3, move: 3, range: 1, speed: 4, ability: { name: 'Cleave', desc: 'Sweep', cd: 0, maxCd: 2 }, color: '#dc2626', alive: true, moved: false, acted: false },
        { id: 'e4', name: 'Brute', cls: 'Brute', team: 1, x: 7, y: 2, hp: 35, maxHp: 35, atk: 10, def: 3, move: 3, range: 1, speed: 4, ability: { name: 'Cleave', desc: 'Sweep', cd: 0, maxCd: 2 }, color: '#dc2626', alive: true, moved: false, acted: false },
        { id: 'e5', name: 'Guard', cls: 'Brute', team: 1, x: 5, y: 1, hp: 35, maxHp: 35, atk: 10, def: 3, move: 3, range: 1, speed: 4, ability: { name: 'Cleave', desc: 'Sweep', cd: 0, maxCd: 2 }, color: '#dc2626', alive: true, moved: false, acted: false },
        { id: 'e6', name: 'Captain Vane', cls: 'Captain', team: 1, x: 6, y: 1, hp: 30, maxHp: 30, atk: 10, def: 3, move: 4, range: 1, speed: 7, ability: { name: 'Command Strike', desc: 'Powerful blow', cd: 0, maxCd: 2 }, color: '#b91c1c', alive: true, moved: false, acted: false }
    ] },
    { name: 'Wraith at the Shrine', objective: 'Destroy the Ember Wraith', terrain: [
        "MMMMMSMMMMMM",
        "M....S.....M",
        "F....S.....F",
        "............",
        "S....S.....S",
        "............",
        "F....S.....F",
        "M....S.....M",
        "MMMMMSMMMMMM"
    ], enemies: [
        { id: 'e1', name: 'Acolyte', cls: 'Dark Acolyte', team: 1, x: 4, y: 1, hp: 20, maxHp: 20, atk: 9, def: 1, move: 3, range: 2, speed: 7, ability: { name: 'Dark Bolt', desc: 'Shadow missile', cd: 0, maxCd: 2 }, color: '#7c3aed', alive: true, moved: false, acted: false },
        { id: 'e2', name: 'Acolyte', cls: 'Dark Acolyte', team: 1, x: 7, y: 1, hp: 20, maxHp: 20, atk: 9, def: 1, move: 3, range: 2, speed: 7, ability: { name: 'Dark Bolt', desc: 'Shadow missile', cd: 0, maxCd: 2 }, color: '#7c3aed', alive: true, moved: false, acted: false },
        { id: 'e3', name: 'Goblin', cls: 'Skirmisher', team: 1, x: 3, y: 2, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e4', name: 'Goblin', cls: 'Skirmisher', team: 1, x: 8, y: 2, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e5', name: 'Ember Wraith', cls: 'Boss', team: 1, x: 5, y: 1, hp: 46, maxHp: 46, atk: 12, def: 2, move: 4, range: 2, speed: 8, ability: { name: 'Hellfire Nova', desc: 'Devastating burst', cd: 0, maxCd: 3 }, color: '#b91c1c', alive: true, moved: false, acted: false }
    ] }
];

// --- GAME STATE ---
const state = {
    round: 1,
    mission: 0,
    phase: 'title', // 'title' | 'player' | 'enemy' | 'over'
    selectedId: null,
    highlights: {
        move: [],
        attack: [],
        ability: []
    },
    log: [
        { text: 'Battle commenced. Defend the ember shrine!' },
        { text: 'Valen advances to the front line.' },
        { text: 'Lyra and Ignis take tactical positions.' },
        { text: 'Enemy forces approach from the shadow peak.' }
    ],
    particles: [],
    floaters: [],
    night: false,
    soundOn: true,
    shotMode: getUrlParam('shot', ''),
    units: []
};

// --- SOUND SYSTEM (WebAudio) ---
let audioCtx = null;
function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
            audioCtx = new AudioContext();
        }
    }
}

function sfx(type) {
    if (!state.soundOn) return;
    initAudio();
    if (!audioCtx) return;
    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        if (type === 'click') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'move') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(330, now + 0.15);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
        } else if (type === 'attack') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (type === 'ability') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(900, now + 0.3);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'win') {
            osc.type = 'sine';
            const notes = [440, 554, 659, 880];
            notes.forEach((freq, i) => {
                const t = now + i * 0.12;
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                o.connect(g);
                g.connect(audioCtx.destination);
                o.frequency.setValueAtTime(freq, t);
                g.gain.setValueAtTime(0.2, t);
                g.gain.linearRampToValueAtTime(0.01, t + 0.2);
                o.start(t);
                o.stop(t + 0.2);
            });
        }
    } catch (e) {
        // Audio error suppression
    }
}

// --- UTILITY FUNCTIONS ---
function inBounds(x, y) {
    return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

function terrainAt(x, y) {
    if (!inBounds(x, y)) return 'M';
    return MISSIONS[state.mission].terrain[y][x];
}

function unitAt(x, y) {
    return state.units.find(u => u.x === x && u.y === y && u.alive);
}

function logMsg(text) {
    state.log.unshift({ text, time: Date.now() });
    if (state.log.length > 50) state.log.pop();
    updateHud();
}

function addFloater(x, y, text, color = '#ffcc00') {
    const screenX = BOARD_ORIGIN_X + x * TILE_SIZE + TILE_SIZE / 2;
    const screenY = BOARD_ORIGIN_Y + y * TILE_SIZE + TILE_SIZE / 2;
    state.floaters.push({
        x: screenX,
        y: screenY,
        text,
        color,
        life: 1.0,
        vy: -1.2
    });
}

function burstParticles(x, y, count = 12, color = '#ff6622') {
    const screenX = BOARD_ORIGIN_X + x * TILE_SIZE + TILE_SIZE / 2;
    const screenY = BOARD_ORIGIN_Y + y * TILE_SIZE + TILE_SIZE / 2;
    for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const speed = 1 + rng() * 3;
        state.particles.push({
            x: screenX,
            y: screenY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color,
            size: 2 + rng() * 4,
            life: 1.0,
            decay: 0.02 + rng() * 0.03
        });
    }
}

// --- BATTLE SETUP ---
function setupBattle(missionIndex = state.mission) {
    state.mission = missionIndex;
    const m = MISSIONS[state.mission];
    let heroes = state.units ? state.units.filter(u => u.team === 0) : [];
    if (heroes.length === 0) {
        heroes = [
            // Player Heroes (Team 0)
            { id: 'p1', name: 'Valen', cls: 'Knight', team: 0, x: 5, y: 7, hp: 32, maxHp: 32, atk: 9, def: 4, move: 4, range: 1, speed: 7, ability: { name: 'Shield Bash', desc: 'Stunning strike dealing 14 dmg', cd: 0, maxCd: 2 }, color: '#3b82f6', alive: true, moved: false, acted: false },
            { id: 'p2', name: 'Lyra', cls: 'Archer', team: 0, x: 4, y: 8, hp: 22, maxHp: 22, atk: 8, def: 1, move: 4, range: 3, speed: 9, ability: { name: 'Volley', desc: 'Precise ranged sniper shot', cd: 0, maxCd: 2 }, color: '#10b981', alive: true, moved: false, acted: false },
            { id: 'p3', name: 'Ignis', cls: 'Mage', team: 0, x: 6, y: 8, hp: 18, maxHp: 18, atk: 11, def: 0, move: 3, range: 2, speed: 6, ability: { name: 'Fireball', desc: 'Area explosion dealing 12 fire dmg', cd: 0, maxCd: 3 }, color: '#8b5cf6', alive: true, moved: false, acted: false },
            { id: 'p4', name: 'Elena', cls: 'Cleric', team: 0, x: 3, y: 7, hp: 24, maxHp: 24, atk: 6, def: 2, move: 4, range: 1, speed: 8, ability: { name: 'Divine Heal', desc: 'Restore 12 HP to ally', cd: 0, maxCd: 2 }, color: '#ec4899', alive: true, moved: false, acted: false },
            { id: 'p5', name: 'Kael', cls: 'Rogue', team: 0, x: 7, y: 7, hp: 20, maxHp: 20, atk: 10, def: 1, move: 6, range: 1, speed: 10, ability: { name: 'Shadowstep', desc: 'Teleport behind target for crit', cd: 0, maxCd: 3 }, color: '#f59e0b', alive: true, moved: false, acted: false }
        ];
    }
    heroes.forEach(h => {
        h.moved = false;
        h.acted = false;
        h.alive = true;
        if (state.campaignBonus) {
            h.maxHp += 4;
        }
        h.hp = h.maxHp;
    });
    state.campaignBonus = false;

    const defaultEnemies = [
        { id: 'e1', name: 'Orc Brute', cls: 'Brute', team: 1, x: 5, y: 1, hp: 35, maxHp: 35, atk: 10, def: 3, move: 3, range: 1, speed: 4, ability: { name: 'Cleave', desc: 'Sweep adjacent foes', cd: 0, maxCd: 2 }, color: '#dc2626', alive: true, moved: false, acted: false },
        { id: 'e2', name: 'Orc Brute', cls: 'Brute', team: 1, x: 6, y: 1, hp: 35, maxHp: 35, atk: 10, def: 3, move: 3, range: 1, speed: 4, ability: { name: 'Cleave', desc: 'Sweep adjacent foes', cd: 0, maxCd: 2 }, color: '#dc2626', alive: true, moved: false, acted: false },
        { id: 'e3', name: 'Goblin', cls: 'Skirmisher', team: 1, x: 3, y: 2, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack & retreat', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e4', name: 'Goblin', cls: 'Skirmisher', team: 1, x: 8, y: 2, hp: 16, maxHp: 16, atk: 7, def: 1, move: 5, range: 1, speed: 11, ability: { name: 'Quick Stab', desc: 'Swift attack & retreat', cd: 0, maxCd: 1 }, color: '#d97706', alive: true, moved: false, acted: false },
        { id: 'e5', name: 'Acolyte', cls: 'Dark Acolyte', team: 1, x: 4, y: 0, hp: 20, maxHp: 20, atk: 9, def: 1, move: 3, range: 2, speed: 7, ability: { name: 'Dark Bolt', desc: 'Shadow missile', cd: 0, maxCd: 2 }, color: '#7c3aed', alive: true, moved: false, acted: false },
        { id: 'e6', name: 'Ember Wraith', cls: 'Boss', team: 1, x: 5, y: 0, hp: 65, maxHp: 65, atk: 14, def: 5, move: 4, range: 2, speed: 8, ability: { name: 'Hellfire Nova', desc: 'Devastating burst around self', cd: 0, maxCd: 3 }, color: '#b91c1c', alive: true, moved: false, acted: false }
    ];

    const enemiesSrc = m.enemies ? m.enemies : defaultEnemies;
    const enemies = JSON.parse(JSON.stringify(enemiesSrc));

    state.units = [...heroes, ...enemies];
    state.round = 1;
    state.phase = 'player';
    state.selectedId = 'p1';
    state.night = false;
    logMsg(`Battle initialized (${m.name}). Round 1 begins.`);
}

// --- SHOT MODES ---
function applyShotMode() {
    const mode = state.shotMode;
    const titleScreen = document.getElementById('titleScreen');
    const rosterPanel = document.getElementById('rosterPanel');

    if (mode === 'cover') {
        state.phase = 'title';
        if (titleScreen) titleScreen.classList.remove('hidden');
        if (rosterPanel) rosterPanel.classList.add('hidden');
        state.log = [
            { text: 'Battle commenced. Defend the ember shrine!' },
            { text: 'Shadow legion approaches from the northern ridge.' },
            { text: 'Warband stands ready.' }
        ];
    } else if (mode === 'play') {
        state.phase = 'player';
        state.round = 3;
        if (titleScreen) titleScreen.classList.add('hidden');
        if (rosterPanel) rosterPanel.classList.add('hidden');

        const valen = state.units.find(u => u.id === 'p1');
        const lyra = state.units.find(u => u.id === 'p2');
        const ignis = state.units.find(u => u.id === 'p3');
        const elena = state.units.find(u => u.id === 'p4');
        const kael = state.units.find(u => u.id === 'p5');

        if (valen) { valen.x = 4; valen.y = 2; valen.hp = 26; }
        if (lyra)  { lyra.x = 5; lyra.y = 5; lyra.hp = 18; }
        if (ignis) { ignis.x = 6; ignis.y = 5; ignis.hp = 14; }
        if (elena) { elena.x = 3; elena.y = 6; elena.hp = 20; }
        if (kael)  { kael.x = 7; kael.y = 6; kael.hp = 16; }

        const e1 = state.units.find(u => u.id === 'e1');
        const e2 = state.units.find(u => u.id === 'e2');
        const e3 = state.units.find(u => u.id === 'e3');
        const e4 = state.units.find(u => u.id === 'e4');
        const e5 = state.units.find(u => u.id === 'e5');
        const e6 = state.units.find(u => u.id === 'e6');

        if (e1) { e1.x = 5; e1.y = 3; e1.hp = 24; }
        if (e2) { e2.x = 6; e2.y = 3; e2.hp = 28; }
        if (e3) { e3.x = 4; e3.y = 3; e3.hp = 12; }
        if (e4) { e4.x = 7; e4.y = 3; e4.hp = 14; }
        if (e5) { e5.x = 5; e5.y = 2; e5.hp = 16; }
        if (e6) { e6.x = 6; e6.y = 2; e6.hp = 48; }

        state.selectedId = 'p2'; // Lyra (Archer)
        if (lyra) {
            state.highlights.move = computeMoveTiles(lyra);
            state.highlights.attack = computeAttackTiles(lyra);
        }

        state.log = [
            { text: 'Round 3: Mid-battle clash at the ridge!' },
            { text: 'Lyra takes aim at advancing enemy warband.' },
            { text: 'Heroes hold the line against Orc Brutes and Goblins.' },
            { text: 'Objective: Defeat all enemy forces.' }
        ];
    } else if (mode === 'roster') {
        state.mission = 1;
        state.phase = 'player';
        if (titleScreen) titleScreen.classList.add('hidden');
        if (rosterPanel) rosterPanel.classList.remove('hidden');
        state.log = [
            { text: 'Warband roster reviewed.' },
            { text: 'All 5 elite heroes ready for battle.' }
        ];
        fillRosterGrid();
    } else if (mode === 'boss') {
        state.mission = 2;
        setupBattle(2);
        state.night = true;
        state.phase = 'player';
        if (titleScreen) titleScreen.classList.add('hidden');
        if (rosterPanel) rosterPanel.classList.add('hidden');
        const ignis = state.units.find(u => u.id === 'p3');
        if (ignis) {
            ignis.x = 5;
            ignis.y = 2;
        }
        const boss = state.units.find(u => u.cls === 'Boss' || u.name.includes('Wraith') || u.id === 'e5' || u.id === 'e6');
        if (boss) {
            boss.x = 5;
            boss.y = 1;
            boss.hp = 20;
            boss.maxHp = 46;
            boss.enraged = true;
            boss.atk += 3;
            boss.move += 1;
        }
        const e1 = state.units.find(u => u.id === 'e1');
        if (e1) {
            e1.x = 2;
            e1.y = 5;
        }
        // Wound heroes
        state.units.forEach(u => {
            if (u.team === 0) u.hp = Math.floor(u.maxHp * 0.55);
        });
        selectUnit('p3');
        state.log = [
            { text: 'Round 6: Final showdown at the Ember Shrine!' },
            { text: 'The Ember Wraith ENRAGES! ATK up!' },
            { text: 'Ignis channels Fireball against the enraged Ember Wraith.' },
            { text: 'Heroes are battle-wounded but hold the line.' },
            { text: 'Ember Wraith corruption spreading!' }
        ];
    } else {
        if (titleScreen) titleScreen.classList.remove('hidden');
        if (rosterPanel) rosterPanel.classList.add('hidden');
        state.log = [
            { text: 'Battle commenced. Defend the ember shrine!' }
        ];
    }
}

// --- ROSTER GRID POPULATION ---
function fillRosterGrid() {
    const grid = document.getElementById('rosterGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const missionTexts = MISSIONS.map((m, idx) => {
        let prefix = '';
        if (idx < state.mission) prefix = '✓ ';
        else if (idx === state.mission) prefix = '▶ ';
        return `${prefix}${idx + 1} ${m.name}`;
    });
    const campaignStr = `CAMPAIGN — ${missionTexts.join(' · ')}`;

    const strip = document.createElement('div');
    strip.style.cssText = 'background: rgba(30, 41, 59, 0.95); border: 1px solid #3b82f6; border-radius: 6px; padding: 12px; margin-bottom: 12px; color: #f8fafc; font-size: 15px; font-weight: bold; text-align: center; box-shadow: 0 4px 6px rgba(0,0,0,0.3);';
    strip.textContent = campaignStr;
    grid.appendChild(strip);

    const heroes = state.units.filter(u => u.team === 0);
    heroes.forEach(h => {
        const card = document.createElement('div');
        card.className = 'roster-card';
        card.style.cssText = 'background: rgba(30,30,45,0.85); border: 1px solid #4a5568; border-radius: 8px; padding: 12px; color: #e2e8f0; display: flex; flex-direction: column; gap: 6px; box-shadow: 0 4px 6px rgba(0,0,0,0.3);';
        card.innerHTML = `
            <div style="font-weight: bold; font-size: 16px; color: ${h.color}; display: flex; justify-content: space-between;">
                <span>${h.name}</span>
                <span style="font-size: 12px; background: #2d3748; padding: 2px 6px; border-radius: 4px;">${h.cls}</span>
            </div>
            <div style="font-size: 13px; color: #a0aec0;">HP: ${h.hp}/${h.maxHp} | ATK: ${h.atk} | DEF: ${h.def}</div>
            <div style="font-size: 13px; color: #a0aec0;">Move: ${h.move} | Range: ${h.range} | Spd: ${h.speed}</div>
            <div style="font-size: 12px; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px; border-left: 3px solid ${h.color};">
                <strong>${h.ability.name}:</strong> ${h.ability.desc}
            </div>
        `;
        grid.appendChild(card);
    });
}

// --- HUD UPDATING ---
function updateHud() {
    // Round & Phase
    const statRound = document.getElementById('statRound');
    if (statRound) statRound.textContent = state.round;

    const statPhase = document.getElementById('statPhase');
    if (statPhase) {
        statPhase.textContent = state.phase.toUpperCase();
        statPhase.style.color = state.phase === 'player' ? '#60a5fa' : (state.phase === 'enemy' ? '#f87171' : '#fbbf24');
    }

    const statObjective = document.getElementById('statObjective');
    if (statObjective && MISSIONS && MISSIONS[state.mission]) {
        const m = MISSIONS[state.mission];
        let objText = m.objective;
        if (state.mission === 0) {
            const shrine = unitAt(5, 0);
            if (shrine && shrine.team === 1) objText = 'Wraith holds Shrine';
        }
        statObjective.textContent = `Mission ${state.mission+1}/3 · ${m.name} — ${objText}`;
    }

    // Turn Order Chips
    const turnOrderEl = document.getElementById('turnOrder');
    if (turnOrderEl) {
        turnOrderEl.innerHTML = '';
        const sortedUnits = [...state.units].filter(u => u.alive).sort((a, b) => b.speed - a.speed);
        sortedUnits.slice(0, 8).forEach(u => {
            const chip = document.createElement('div');
            chip.style.cssText = `
                padding: 4px 10px;
                border-radius: 12px;
                font-size: 12px;
                font-weight: bold;
                background: ${u.team === 0 ? 'rgba(59, 130, 246, 0.2)' : 'rgba(220, 38, 38, 0.2)'};
                border: 1px solid ${u.color};
                color: ${u.color};
                opacity: ${u.acted ? 0.4 : 1.0};
                display: flex;
                align-items: center;
                gap: 4px;
            `;
            chip.innerHTML = `<span>${u.name}</span>`;
            turnOrderEl.appendChild(chip);
        });
    }

    // Selected Unit Inspector
    const selected = state.units.find(u => u.id === state.selectedId);
    const unitNameEl = document.getElementById('unitName');
    const unitClassEl = document.getElementById('unitClass');
    const unitHpFillEl = document.getElementById('unitHpFill');
    const unitStatsEl = document.getElementById('unitStats');
    const unitAbilityEl = document.getElementById('unitAbility');

    if (selected) {
        if (unitNameEl) unitNameEl.textContent = selected.name;
        if (unitClassEl) unitClassEl.textContent = `${selected.cls} (${selected.team === 0 ? 'Hero' : 'Enemy'})`;
        if (unitHpFillEl) {
            const pct = Math.max(0, Math.min(100, (selected.hp / selected.maxHp) * 100));
            unitHpFillEl.style.width = `${pct}%`;
            unitHpFillEl.style.background = selected.team === 0 ? '#3b82f6' : '#dc2626';
        }
        if (unitStatsEl) {
            unitStatsEl.textContent = `HP: ${selected.hp}/${selected.maxHp} | ATK: ${selected.atk} | DEF: ${selected.def} | MOV: ${selected.move} | RNG: ${selected.range}`;
        }
        if (unitAbilityEl) {
            unitAbilityEl.textContent = `${selected.ability.name}: ${selected.ability.desc} (CD: ${selected.ability.cd})`;
        }
    } else {
        if (unitNameEl) unitNameEl.textContent = 'No Unit Selected';
        if (unitClassEl) unitClassEl.textContent = '—';
        if (unitHpFillEl) unitHpFillEl.style.width = '0%';
        if (unitStatsEl) unitStatsEl.textContent = '—';
        if (unitAbilityEl) unitAbilityEl.textContent = '—';
    }

    // Log List
    const logListEl = document.getElementById('logList');
    if (logListEl) {
        logListEl.innerHTML = '';
        state.log.slice(0, 15).forEach(entry => {
            const li = document.createElement('div');
            li.style.cssText = 'padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 12px; color: #cbd5e1;';
            li.textContent = entry.text;
            logListEl.appendChild(li);
        });
    }
}

// --- RENDERING SUBSYSTEM ---
function render() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // 1. Clear & Background Gradient (Day / Night)
    const night = state.night;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (night) {
        bgGrad.addColorStop(0, '#090d16');
        bgGrad.addColorStop(1, '#1a102f');
    } else {
        bgGrad.addColorStop(0, '#1e293b');
        bgGrad.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Draw Board Terrain
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const rx = BOARD_ORIGIN_X + x * TILE_SIZE;
            const ry = BOARD_ORIGIN_Y + y * TILE_SIZE;
            drawTerrainTile(ctx, x, y, rx, ry, night);
        }
    }

    // 3. Draw Highlights
    drawHighlights(ctx);

    // 4. Draw Units
    state.units.forEach(u => {
        if (!u.alive) return;
        drawUnit(ctx, u);
    });

    // 5. Draw Selection Reticle
    drawSelection(ctx);

    // 5.5 Draw Damage Forecast Panel
    drawDamageForecast(ctx);

    // 6. Draw Particles & Embers
    drawParticles(ctx);

    // 7. Draw Floating Text
    drawFloaters(ctx);

    // 8. Vignette & Atmosphere
    drawVignette(ctx, canvas.width, canvas.height);
}

function drawTerrainTile(ctx, gx, gy, rx, ry, night) {
    const terrain = terrainAt(gx, gy);

    // Base Tile Fill
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, TILE_SIZE, TILE_SIZE);

    let tileColor1, tileColor2;
    const isAlt = (gx + gy) % 2 === 0;

    if (terrain === '.') {
        tileColor1 = isAlt ? '#72a856' : '#649a4a'; // Warm green-tan checker
        tileColor2 = isAlt ? '#5c8f42' : '#508039';
    } else if (terrain === 'F') {
        tileColor1 = night ? '#1e4d3a' : '#236e4f'; // Deep forest green
        tileColor2 = night ? '#14382c' : '#195238';
    } else if (terrain === 'M') {
        tileColor1 = night ? '#4b5563' : '#64748b'; // Mountain slate
        tileColor2 = night ? '#374151' : '#475569';
    } else if (terrain === 'W') {
        tileColor1 = night ? '#0284c7' : '#06b6d4'; // Bright teal water
        tileColor2 = night ? '#0369a1' : '#0891b2';
    } else if (terrain === 'S') {
        tileColor1 = night ? '#7c3aed' : '#9333ea'; // Shrine glowing amber/purple
        tileColor2 = night ? '#5b21b6' : '#7e22ce';
    } else if (terrain === 'R') {
        tileColor1 = night ? '#52525b' : '#d4b278'; // Sandy road
        tileColor2 = night ? '#3f3f46' : '#c29b59';
    }

    const grad = ctx.createLinearGradient(rx, ry, rx + TILE_SIZE, ry + TILE_SIZE);
    grad.addColorStop(0, tileColor1);
    grad.addColorStop(1, tileColor2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Lighter Grid Border
    ctx.strokeStyle = night ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Specific Terrain Details
    if (terrain === 'F') {
        // Draw Tree Symbol
        ctx.fillStyle = night ? '#0d4a34' : '#11613d';
        ctx.beginPath();
        ctx.moveTo(rx + TILE_SIZE / 2, ry + 10);
        ctx.lineTo(rx + TILE_SIZE - 10, ry + TILE_SIZE - 10);
        ctx.lineTo(rx + 10, ry + TILE_SIZE - 10);
        ctx.closePath();
        ctx.fill();
    } else if (terrain === 'M') {
        // Draw Mountain Peak
        ctx.fillStyle = night ? '#475569' : '#64748b';
        ctx.beginPath();
        ctx.moveTo(rx + TILE_SIZE / 2, ry + 6);
        ctx.lineTo(rx + TILE_SIZE - 6, ry + TILE_SIZE - 4);
        ctx.lineTo(rx + 6, ry + TILE_SIZE - 4);
        ctx.closePath();
        ctx.fill();
        // Snow Cap
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(rx + TILE_SIZE / 2, ry + 6);
        ctx.lineTo(rx + TILE_SIZE / 2 + 12, ry + 22);
        ctx.lineTo(rx + TILE_SIZE / 2 - 12, ry + 22);
        ctx.closePath();
        ctx.fill();
    } else if (terrain === 'S') {
        // Draw Shrine Rune Glow
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.005);
        ctx.fillStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.4})`;
        ctx.beginPath();
        ctx.arc(rx + TILE_SIZE / 2, ry + TILE_SIZE / 2, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(rx + TILE_SIZE / 2, ry + TILE_SIZE / 2, 8, 0, Math.PI * 2);
        ctx.fill();
    } else if (terrain === 'W') {
        // Water Shimmer Wave
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 2.5;
        const waveOffset = Math.sin(Date.now() * 0.003 + rx) * 3;
        ctx.beginPath();
        ctx.moveTo(rx + 10, ry + TILE_SIZE / 2 + waveOffset);
        ctx.quadraticCurveTo(rx + TILE_SIZE / 2, ry + TILE_SIZE / 2 - 8 + waveOffset, rx + TILE_SIZE - 10, ry + TILE_SIZE / 2 + waveOffset);
        ctx.stroke();
    }

    ctx.restore();
}

function drawHighlights(ctx) {
    // Move Highlights (Vivid Blue with white border)
    state.highlights.move.forEach(pos => {
        const rx = BOARD_ORIGIN_X + pos.x * TILE_SIZE;
        const ry = BOARD_ORIGIN_Y + pos.y * TILE_SIZE;
        ctx.fillStyle = 'rgba(59, 130, 246, 0.45)';
        ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    });

    // Attack Highlights (Vivid Red with white border)
    state.highlights.attack.forEach(pos => {
        const rx = BOARD_ORIGIN_X + pos.x * TILE_SIZE;
        const ry = BOARD_ORIGIN_Y + pos.y * TILE_SIZE;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
        ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    });
}

function drawUnit(ctx, u) {
    const rx = BOARD_ORIGIN_X + u.x * TILE_SIZE;
    const ry = BOARD_ORIGIN_Y + u.y * TILE_SIZE;
    const cx = rx + TILE_SIZE / 2;
    const cy = ry + TILE_SIZE / 2;

    ctx.save();

    // 1. Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Team Ring (Thicker team ring with subtle dark outline)
    const isHero = u.team === 0;
    const teamRingColor = isHero ? (u.cls === 'Archer' ? '#10b981' : '#22d3ee') : '#ef4444';
    const teamFillColor = isHero ? (u.cls === 'Archer' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(34, 211, 238, 0.25)') : 'rgba(239, 68, 68, 0.25)';

    ctx.fillStyle = teamFillColor;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 23, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark outline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Colored ring stroke
    ctx.strokeStyle = teamRingColor;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (u.enraged) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy + 8, 25, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Acted Dimming
    if (u.acted) {
        ctx.globalAlpha = 0.45;
    }

    const skinTone = '#ffe0bd';
    const isBoss = u.name.includes('Wraith') || (u.maxHp || u.hp) >= 40 || u.cls === 'Boss';
    const isOrc = u.cls === 'Brute' || u.cls === 'Orc' || u.name.includes('Orc') || u.name.includes('Brute');
    const isGoblin = u.cls === 'Skirmisher' || u.cls === 'Goblin' || u.name.includes('Goblin') || u.name.includes('Skirmisher');
    const isAcolyte = u.cls === 'Dark Acolyte' || u.cls === 'Acolyte' || u.name.includes('Acolyte');

    if (isBoss) {
        ctx.translate(cx, cy);
        ctx.scale(1.15, 1.15);
        ctx.translate(-cx, -cy);
    }

    if (isBoss) {
        // Boss: Ember Wraith (bigger, flame aura, wings, horns, glowing eyes)
        const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
        aura.addColorStop(0, 'rgba(239, 68, 68, 0.6)');
        aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.fill();

        // Wings
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - 22, cy - 14);
        ctx.lineTo(cx - 16, cy + 8);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 22, cy - 14);
        ctx.lineTo(cx + 16, cy + 8);
        ctx.fill();

        // Cloak/Body
        ctx.fillStyle = u.color;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy + 12);
        ctx.lineTo(cx + 14, cy + 12);
        ctx.lineTo(cx + 10, cy - 6);
        ctx.lineTo(cx - 10, cy - 6);
        ctx.closePath();
        ctx.fill();

        // Head (Wraith head)
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 12, 0, Math.PI * 2);
        ctx.fill();

        // Horns
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 14);
        ctx.lineTo(cx - 14, cy - 24);
        ctx.lineTo(cx - 2, cy - 16);
        ctx.moveTo(cx + 6, cy - 14);
        ctx.lineTo(cx + 14, cy - 24);
        ctx.lineTo(cx + 2, cy - 16);
        ctx.fill();

        // Glowing Eyes
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 8, 2.5, 0, Math.PI * 2);
        ctx.arc(cx + 4, cy - 8, 2.5, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Standard Chibi Figure: Cloak/Body Trapezoid + Head + Class Gear
        // Cloak / Body Trapezoid in unit color
        ctx.fillStyle = u.color;
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy + 10);
        ctx.lineTo(cx + 12, cy + 10);
        ctx.lineTo(cx + 8, cy - 2);
        ctx.lineTo(cx - 8, cy - 2);
        ctx.closePath();
        ctx.fill();

        // Head with skin tone
        ctx.fillStyle = skinTone;
        ctx.beginPath();
        ctx.arc(cx, cy - 8, 10, 0, Math.PI * 2);
        ctx.fill();

        // Class Gear & Details
        if (u.cls === 'Knight') {
            // Knight helmet + sword + shield
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(cx, cy - 9, 10, Math.PI, Math.PI * 2);
            ctx.fillRect(cx - 10, cy - 9, 20, 4);
            ctx.fill();
            // Sword (right)
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx + 10, cy + 4);
            ctx.lineTo(cx + 18, cy - 8);
            ctx.stroke();
            // Shield (left)
            ctx.fillStyle = '#3b82f6';
            ctx.beginPath();
            ctx.roundRect(cx - 16, cy - 4, 7, 10, 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        } else if (u.cls === 'Archer') {
            // Archer hood + bow
            ctx.fillStyle = '#059669';
            ctx.beginPath();
            ctx.arc(cx, cy - 8, 10.5, Math.PI * 0.8, Math.PI * 2.2);
            ctx.fill();
            // Bow (left)
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx - 4, cy, 14, -Math.PI / 2, Math.PI / 2);
            ctx.stroke();
        } else if (u.cls === 'Mage') {
            // Mage pointed hat + staff glowing orb
            ctx.fillStyle = '#7c3aed';
            ctx.beginPath();
            ctx.moveTo(cx, cy - 24);
            ctx.lineTo(cx - 10, cy - 10);
            ctx.lineTo(cx + 10, cy - 10);
            ctx.closePath();
            ctx.fill();
            // Staff (right)
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx + 12, cy + 12);
            ctx.lineTo(cx + 12, cy - 8);
            ctx.stroke();
            // Glowing orb
            const orbGlow = ctx.createRadialGradient(cx + 12, cy - 10, 1, cx + 12, cy - 10, 8);
            orbGlow.addColorStop(0, '#f43f5e');
            orbGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
            ctx.fillStyle = orbGlow;
            ctx.beginPath();
            ctx.arc(cx + 12, cy - 10, 7, 0, Math.PI * 2);
            ctx.fill();
        } else if (u.cls === 'Cleric') {
            // Cleric halo + mace
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy - 21, 8, 3, 0, 0, Math.PI * 2);
            ctx.stroke();
            // Mace (right)
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx + 10, cy + 6);
            ctx.lineTo(cx + 14, cy - 4);
            ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(cx + 14, cy - 6, 3.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (u.cls === 'Rogue') {
            // Rogue hood + twin daggers
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(cx, cy - 8, 10.5, Math.PI * 0.7, Math.PI * 2.3);
            ctx.fill();
            // Twin daggers
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - 10, cy + 4);
            ctx.lineTo(cx - 16, cy - 2);
            ctx.moveTo(cx + 10, cy + 4);
            ctx.lineTo(cx + 16, cy - 2);
            ctx.stroke();
        } else if (isOrc) {
            // Orc tusks + axe
            ctx.fillStyle = '#f8fafc'; // tusks
            ctx.beginPath();
            ctx.moveTo(cx - 3, cy - 2);
            ctx.lineTo(cx - 5, cy - 7);
            ctx.moveTo(cx + 3, cy - 2);
            ctx.lineTo(cx + 5, cy - 7);
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#f8fafc';
            ctx.stroke();
            // Axe (right)
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx + 12, cy + 8);
            ctx.lineTo(cx + 18, cy - 10);
            ctx.stroke();
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(cx + 18, cy - 8, 5, 0, Math.PI * 2);
            ctx.fill();
        } else if (isGoblin) {
            // Goblin big ears + dagger
            ctx.fillStyle = u.color;
            ctx.beginPath();
            ctx.moveTo(cx - 10, cy - 10);
            ctx.lineTo(cx - 18, cy - 12);
            ctx.lineTo(cx - 10, cy - 6);
            ctx.moveTo(cx + 10, cy - 10);
            ctx.lineTo(cx + 18, cy - 12);
            ctx.lineTo(cx + 10, cy - 6);
            ctx.fill();
            // Dagger
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx + 10, cy + 2);
            ctx.lineTo(cx + 16, cy - 2);
            ctx.stroke();
        } else if (isAcolyte) {
            // Acolyte dark hood + purple orb
            ctx.fillStyle = '#581c87';
            ctx.beginPath();
            ctx.arc(cx, cy - 8, 11, Math.PI * 0.7, Math.PI * 2.3);
            ctx.fill();
            // Purple orb
            const pOrb = ctx.createRadialGradient(cx, cy + 2, 1, cx, cy + 2, 7);
            pOrb.addColorStop(0, '#c084fc');
            pOrb.addColorStop(1, 'rgba(192, 132, 252, 0)');
            ctx.fillStyle = pOrb;
            ctx.beginPath();
            ctx.arc(cx, cy + 2, 6, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Default gear fallback
            ctx.fillStyle = '#64748b';
            ctx.beginPath();
            ctx.arc(cx, cy - 8, 9, Math.PI, Math.PI * 2);
            ctx.fill();
        }
    }

    // Boss gold crown/star marker above ring but below intent badge
    if (isBoss) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', cx, ry - 10);
    }

    // Class Glyph Badge at unit's lower-right
    let glyph = 'U';
    let badgeBg = '#475569';
    if (u.cls === 'Knight') { glyph = 'K'; badgeBg = '#3b82f6'; }
    else if (u.cls === 'Archer') { glyph = 'A'; badgeBg = '#10b981'; }
    else if (u.cls === 'Mage') { glyph = 'M'; badgeBg = '#8b5cf6'; }
    else if (u.cls === 'Cleric') { glyph = 'C'; badgeBg = '#ec4899'; }
    else if (u.cls === 'Rogue') { glyph = 'R'; badgeBg = '#f59e0b'; }
    else if (u.cls === 'Captain' || (u.name && u.name.includes('Captain'))) { glyph = '★'; badgeBg = '#b91c1c'; }
    else if (u.cls === 'Boss' || (u.name && u.name.includes('Wraith'))) { glyph = 'W'; badgeBg = '#b91c1c'; }
    else if (u.cls === 'Dark Acolyte' || u.cls === 'Acolyte' || (u.name && u.name.includes('Acolyte'))) { glyph = '✦'; badgeBg = '#7c3aed'; }
    else if (u.cls === 'Brute' || (u.name && (u.name.includes('Orc') || u.name.includes('Brute') || u.name.includes('Guard')))) { glyph = 'O'; badgeBg = '#dc2626'; }
    else if (u.cls === 'Skirmisher' || (u.name && (u.name.includes('Goblin') || u.name.includes('Scout')))) { glyph = 'G'; badgeBg = '#d97706'; }
    else {
        glyph = (u.cls ? u.cls[0] : (u.name ? u.name[0] : 'U')).toUpperCase();
        badgeBg = u.color || '#475569';
    }

    const badgeX = cx + 15;
    const badgeY = cy + 12;
    ctx.fillStyle = badgeBg;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, badgeX, badgeY);

    // HP Bar: wider (tile width - 8), taller (6px), dark background, green->amber->red by fraction, white 1px border
    const barW = TILE_SIZE - 8;
    const barH = 6;
    const barX = rx + 4;
    const barY = ry + TILE_SIZE - 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(barX, barY, barW, barH);

    const hpPct = Math.max(0, Math.min(1, u.hp / u.maxHp));
    let hpColor = '#10b981'; // green
    if (hpPct <= 0.25) {
        hpColor = '#ef4444'; // red
    } else if (hpPct <= 0.6) {
        hpColor = '#f59e0b'; // amber
    }
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barW * hpPct, barH);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.restore();

    // Draw Enemy Intent Badge if enemy is alive
    if (!isHero && u.alive) {
        const intent = enemyIntent(u);
        if (intent && intent.target) {
            const text = intent.kind === 'attack' ? `⚔ ${intent.target.name} ${intent.dmg}` : `➜ ${intent.target.name}`;
            ctx.save();
            ctx.font = 'bold 11px sans-serif';
            const textWidth = ctx.measureText(text).width;
            const pillW = textWidth + 12;
            const pillH = 18;
            const pillX = cx - pillW / 2;
            const pillY = u.enraged ? ry - 38 : ry - 18;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath();
            ctx.roundRect(pillX, pillY, pillW, pillH, 4);
            ctx.fill();

            ctx.strokeStyle = intent.kind === 'attack' ? '#ef4444' : '#fbbf24';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = '#f3f4f6';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, cx, pillY + pillH / 2);
            ctx.restore();
        }
    }

    if (u.enraged) {
        ctx.save();
        ctx.font = 'bold 10px sans-serif';
        const text = 'ENRAGED';
        const textWidth = ctx.measureText(text).width;
        const pillW = textWidth + 10;
        const pillH = 16;
        const hasIntent = !isHero && u.alive && enemyIntent(u).target;
        const pillY = hasIntent ? ry - 18 : ry - 18;
        const pillX = cx - pillW / 2;

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 4);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cx, pillY + pillH / 2);
        ctx.restore();
    }
}

function enemyIntent(enemy) {
    if (!enemy || !enemy.alive) return { target: null, dmg: 0, kind: 'advance' };
    const heroes = state.units.filter(u => u.team === 0 && u.alive);
    if (heroes.length === 0) return { target: null, dmg: 0, kind: 'advance' };

    let nearestHero = null;
    let minHeroDist = 999;
    heroes.forEach(hero => {
        const d = Math.abs(hero.x - enemy.x) + Math.abs(hero.y - enemy.y);
        if (d < minHeroDist) {
            minHeroDist = d;
            nearestHero = hero;
        }
    });

    const reach = (enemy.move || 3) + (enemy.range || 1);
    if (minHeroDist <= reach && nearestHero) {
        const defTerrain = terrainAt(nearestHero.x, nearestHero.y);
        let terrainDef = 0;
        if (defTerrain === 'F') terrainDef = 2;
        else if (defTerrain === 'S') terrainDef = 1;
        else if (defTerrain === 'M') terrainDef = 3;

        let dmg = Math.max(1, enemy.atk - nearestHero.def - terrainDef);
        return { target: nearestHero, dmg, kind: 'attack' };
    } else {
        return { target: nearestHero, dmg: 0, kind: 'advance' };
    }
}

function drawDamageForecast(ctx) {
    if (!state.selectedId) return;
    const selectedHero = state.units.find(u => u.id === state.selectedId && u.team === 0 && u.alive);
    if (!selectedHero) return;

    let forecastEnemy = null;
    const attackTiles = state.highlights.attack.length > 0 ? state.highlights.attack : computeAttackTiles(selectedHero);
    for (const t of attackTiles) {
        const occupant = unitAt(t.x, t.y);
        if (occupant && occupant.team === 1 && occupant.alive) {
            forecastEnemy = occupant;
            break;
        }
    }
    if (!forecastEnemy) return;

    const defTerrain = terrainAt(forecastEnemy.x, forecastEnemy.y);
    let terrainDef = 0;
    if (defTerrain === 'F') terrainDef = 2;
    else if (defTerrain === 'S') terrainDef = 1;
    else if (defTerrain === 'M') terrainDef = 3;

    const flank = flankBonus(selectedHero, forecastEnemy);

    let baseDmg = Math.max(1, selectedHero.atk - forecastEnemy.def - terrainDef + flank);
    let critDmg = Math.floor(baseDmg * 1.5);
    let newHp = Math.max(0, forecastEnemy.hp - baseDmg);

    const dist = Math.abs(selectedHero.x - forecastEnemy.x) + Math.abs(selectedHero.y - forecastEnemy.y);
    let counterText = '—';
    const defRng = forecastEnemy.range || 1;
    if (dist <= defRng) {
        const counterDmg = Math.max(1, Math.floor(forecastEnemy.atk * 0.6) - selectedHero.def);
        counterText = `${counterDmg}`;
    }

    const rx = BOARD_ORIGIN_X + forecastEnemy.x * TILE_SIZE;
    const ry = BOARD_ORIGIN_Y + forecastEnemy.y * TILE_SIZE;

    const lines = [];
    lines.push({ text: `DMG ${baseDmg}  (crit ${critDmg})`, color: '#f3f4f6' });
    if (flank > 0) {
        lines.push({ text: `Flank +${flank}`, color: '#10b981' });
    }
    if (terrainDef > 0) {
        lines.push({ text: `Terrain DEF +${terrainDef}`, color: '#f3f4f6' });
    }
    lines.push({ text: `Enemy HP ${forecastEnemy.hp} → ${newHp}`, color: '#f3f4f6' });
    lines.push({ text: `Counter ${counterText}`, color: '#f3f4f6' });
    lines.push({ text: `Hit 90%`, color: '#f3f4f6' });

    let panelW = 215;
    let panelH = 30 + lines.length * 18 + 10;
    let panelX = rx + TILE_SIZE + 12;
    let panelY = ry;
    if (panelX + panelW > ctx.canvas.width - 16) {
        panelX = rx - panelW - 12;
    }
    if (panelY + panelH > ctx.canvas.height - 16) {
        panelY = ctx.canvas.height - panelH - 16;
    }
    if (panelY < 16) panelY = 16;
    if (panelX < 16) panelX = 16;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 17, 23, 0.92)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`FORECAST  ${selectedHero.name} → ${forecastEnemy.name}`, panelX + 12, panelY + 10);

    ctx.font = '13px sans-serif';
    let yOffset = panelY + 36;
    for (const l of lines) {
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, panelX + 12, yOffset);
        yOffset += 18;
    }

    ctx.restore();
}

function drawSelection(ctx) {
    if (!state.selectedId) return;
    const u = state.units.find(item => item.id === state.selectedId && item.alive);
    if (!u) return;

    const rx = BOARD_ORIGIN_X + u.x * TILE_SIZE;
    const ry = BOARD_ORIGIN_Y + u.y * TILE_SIZE;

    const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.008);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(rx + 3, ry + 3, TILE_SIZE - 6, TILE_SIZE - 6);
}

function drawParticles(ctx) {
    state.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    });

    // Also add drifting ambient embers
    if (Math.random() < 0.3) {
        state.particles.push({
            x: BOARD_ORIGIN_X + Math.random() * (COLS * TILE_SIZE),
            y: BOARD_ORIGIN_Y + (ROWS * TILE_SIZE),
            vx: (Math.random() - 0.5) * 0.6,
            vy: -0.5 - Math.random() * 1.0,
            color: '#fbbf24',
            size: 1.5 + Math.random() * 2,
            life: 1.0,
            decay: 0.01 + Math.random() * 0.015
        });
    }
}

function drawFloaters(ctx) {
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    state.floaters.forEach(f => {
        ctx.fillStyle = f.color;
        ctx.globalAlpha = f.life;
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1.0;
    });
}

function drawVignette(ctx, w, h) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
}

// --- ANIMATION LOOP ---
function loop() {
    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
            state.particles.splice(i, 1);
        }
    }

    // Update floaters
    for (let i = state.floaters.length - 1; i >= 0; i--) {
        const f = state.floaters[i];
        f.y += f.vy;
        f.life -= 0.02;
        if (f.life <= 0) {
            state.floaters.splice(i, 1);
        }
    }

    render();
    requestAnimationFrame(loop);
}

// --- INITIALIZATION ON LOAD ---
window.addEventListener('DOMContentLoaded', () => {
    setupBattle();
    applyShotMode();
    updateHud();
    requestAnimationFrame(loop);
});

// --- PATHFINDING & MOVEMENT ---
function getMoveCost(x, y) {
    const t = terrainAt(x, y);
    if (t === 'M' || t === 'W') return 999;
    if (t === 'F') return 2;
    return 1;
}

function computeMoveTiles(unit) {
    if (!unit || !unit.alive || unit.moved) return [];
    const visited = new Map();
    const queue = [{x: unit.x, y: unit.y, cost: 0}];
    visited.set(`${unit.x},${unit.y}`, 0);
    const reachable = [];

    const dirs = [{x: 0, y: -1}, {x: 0, y: 1}, {x: -1, y: 0}, {x: 1, y: 0}];

    while (queue.length > 0) {
        queue.sort((a, b) => a.cost - b.cost);
        const curr = queue.shift();

        if (curr.cost > 0) {
            reachable.push({x: curr.x, y: curr.y});
        }

        if (curr.cost >= unit.move) continue;

        for (const d of dirs) {
            const nx = curr.x + d.x;
            const ny = curr.y + d.y;
            if (!inBounds(nx, ny)) continue;
            const c = getMoveCost(nx, ny);
            if (c > 900) continue;

            const occupant = unitAt(nx, ny);
            if (occupant && occupant.id !== unit.id) continue;

            const newCost = curr.cost + c;
            if (newCost <= unit.move) {
                const key = `${nx},${ny}`;
                if (!visited.has(key) || visited.get(key) > newCost) {
                    visited.set(key, newCost);
                    queue.push({x: nx, y: ny, cost: newCost});
                }
            }
        }
    }
    return reachable;
}

function computeAttackTiles(unit, originX = unit.x, originY = unit.y) {
    const tiles = [];
    const rngVal = unit.range || 1;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const dist = Math.abs(x - originX) + Math.abs(y - originY);
            if (dist >= 1 && dist <= rngVal) {
                tiles.push({x, y});
            }
        }
    }
    return tiles;
}

// --- SELECTION & HIGHLIGHTING ---
function selectUnit(id) {
    if (state.phase !== 'player') return;
    const u = state.units.find(item => item.id === id && item.alive);
    if (!u || u.team !== 0) return;

    state.selectedId = id;
    state.abilityArmed = false;

    if (!u.moved && !u.acted) {
        state.highlights.move = computeMoveTiles(u);
    } else {
        state.highlights.move = [];
    }

    if (!u.acted) {
        state.highlights.attack = computeAttackTiles(u);
    } else {
        state.highlights.attack = [];
    }

    updateHud();
}

function flankBonus(attacker, defender) {
    if (!attacker || !defender) return 0;
    const allies = state.units.filter(u => u.team === attacker.team && u.alive && u.id !== attacker.id);
    const adjacentAllies = allies.filter(u => Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
    if (adjacentAllies.length === 0) return 0;

    const adjacentTeam = [attacker, ...allies].filter(u => u.alive && Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
    const hasLeft = adjacentTeam.some(u => u.x === defender.x - 1 && u.y === defender.y);
    const hasRight = adjacentTeam.some(u => u.x === defender.x + 1 && u.y === defender.y);
    const hasTop = adjacentTeam.some(u => u.x === defender.x && u.y === defender.y - 1);
    const hasBottom = adjacentTeam.some(u => u.x === defender.x && u.y === defender.y + 1);

    if ((hasLeft && hasRight) || (hasTop && hasBottom)) {
        return 4;
    }
    return 2;
}

// --- COMBAT & ACTIONS ---
function executeAttack(attacker, defender) {
    if (!attacker || !defender) return;
    sfx('attack');

    const defTerrain = terrainAt(defender.x, defender.y);
    let terrainDef = 0;
    if (defTerrain === 'F') terrainDef = 2;
    else if (defTerrain === 'S') terrainDef = 1;
    else if (defTerrain === 'M') terrainDef = 3;

    const variance = Math.floor(rng() * 5) - 2;
    const flank = flankBonus(attacker, defender);
    let baseDmg = attacker.atk - defender.def - terrainDef + flank + variance;
    if (baseDmg < 1) baseDmg = 1;

    const isCrit = rng() < 0.15;
    let finalDmg = isCrit ? Math.floor(baseDmg * 1.5) : baseDmg;

    defender.hp -= finalDmg;
    burstParticles(defender.x, defender.y, isCrit ? 18 : 10, '#ef4444');
    addFloater(defender.x, defender.y, `-${finalDmg}${isCrit ? ' CRIT!' : ''}`, isCrit ? '#f59e0b' : '#ef4444');

    logMsg(`${attacker.name} attacks ${defender.name} for ${finalDmg} damage${flank > 0 ? ` (Flank +${flank}!)` : ''}${isCrit ? ' (Critical!)' : ''}.`);

    if (defender.hp > 0 && defender.maxHp >= 40 && !defender.enraged && defender.hp < defender.maxHp / 2) {
        defender.enraged = true;
        defender.atk += 3;
        defender.move += 1;
        logMsg(`The ${defender.name} ENRAGES! ATK up!`);
        addFloater(defender.x, defender.y, 'ENRAGED!', '#ef4444');
    }

    if (defender.hp <= 0) {
        defender.hp = 0;
        defender.alive = false;
        logMsg(`${defender.name} was defeated!`);
        burstParticles(defender.x, defender.y, 25, '#fbbf24');
    } else {
        const dist = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
        const defRng = defender.range || 1;
        if (dist <= defRng && defender.alive) {
            const counterDmg = Math.max(1, Math.floor(defender.atk * 0.6) - attacker.def);
            attacker.hp -= counterDmg;
            addFloater(attacker.x, attacker.y, `-${counterDmg} (Counter)`, '#f87171');
            logMsg(`${defender.name} counters for ${counterDmg} damage.`);
            if (attacker.hp <= 0) {
                attacker.hp = 0;
                attacker.alive = false;
                logMsg(`${attacker.name} fell to counterattack!`);
            }
        }
    }

    attacker.acted = true;
    attacker.moved = true;
    state.highlights.move = [];
    state.highlights.attack = [];
    state.abilityArmed = false;

    updateHud();
    checkWinCondition();
}

// --- ABILITIES SYSTEM ---
function armAbility() {
    const u = state.units.find(item => item.id === state.selectedId && item.alive);
    if (!u || u.team !== 0 || u.acted || u.ability.cd > 0) {
        logMsg('Ability not ready or unit already acted.');
        return;
    }
    state.abilityArmed = !state.abilityArmed;
    sfx('click');
    if (state.abilityArmed) {
        logMsg(`Armed ability: ${u.ability.name}. Select target.`);
        state.highlights.move = [];
        state.highlights.attack = computeAbilityRange(u);
    } else {
        selectUnit(u.id);
    }
}

function computeAbilityRange(u) {
    const tiles = [];
    const range = u.cls === 'Archer' ? 5 : (u.cls === 'Mage' ? 4 : (u.cls === 'Cleric' ? 3 : 2));
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const dist = Math.abs(x - u.x) + Math.abs(y - u.y);
            if (dist <= range) tiles.push({x, y});
        }
    }
    return tiles;
}

function resolveAbility(targetX, targetY) {
    const u = state.units.find(item => item.id === state.selectedId && item.alive);
    if (!u) return;

    sfx('ability');
    state.abilityArmed = false;
    u.ability.cd = u.ability.maxCd;

    if (u.cls === 'Knight') {
        const target = unitAt(targetX, targetY);
        if (target && target.team !== u.team) {
            target.hp -= 14;
            addFloater(targetX, targetY, '-14 Bash!', '#3b82f6');
            logMsg(`${u.name} uses Shield Bash on ${target.name} for 14 damage!`);
            if (target.hp <= 0) { target.hp = 0; target.alive = false; logMsg(`${target.name} defeated!`); }
        } else {
            logMsg(`${u.name} executes Shield Wall! Defense boosted.`);
            u.def += 3;
            state.units.forEach(a => {
                if (a.team === 0 && a.alive && Math.abs(a.x - u.x) + Math.abs(a.y - u.y) === 1) {
                    a.def += 2;
                }
            });
        }
    } else if (u.cls === 'Archer') {
        const target = unitAt(targetX, targetY);
        if (target && target.team !== u.team) {
            target.hp -= 15;
            addFloater(targetX, targetY, '-15 Pierce!', '#10b981');
            logMsg(`${u.name} fires Piercing Shot at ${target.name} for 15 true damage!`);
            if (target.hp <= 0) { target.hp = 0; target.alive = false; logMsg(`${target.name} defeated!`); }
        } else {
            logMsg(`${u.name} fires Volley into area.`);
            state.units.forEach(e => {
                if (e.team === 1 && e.alive && Math.abs(e.x - targetX) <= 1 && Math.abs(e.y - targetY) <= 1) {
                    e.hp -= 10;
                    addFloater(e.x, e.y, '-10 Volley', '#10b981');
                    if (e.hp <= 0) { e.hp = 0; e.alive = false; }
                }
            });
        }
    } else if (u.cls === 'Mage') {
        logMsg(`${u.name} casts Fireball!`);
        burstParticles(targetX, targetY, 30, '#f43f5e');
        state.units.forEach(e => {
            if (e.team === 1 && e.alive && Math.abs(e.x - targetX) <= 1 && Math.abs(e.y - targetY) <= 1) {
                e.hp -= 14;
                addFloater(e.x, e.y, '-14 Fire', '#f43f5e');
                if (e.hp <= 0) { e.hp = 0; e.alive = false; logMsg(`${e.name} incinerated!`); }
            }
        });
    } else if (u.cls === 'Cleric') {
        const target = unitAt(targetX, targetY);
        if (target && target.team === 0) {
            target.hp = Math.min(target.maxHp, target.hp + 14);
            addFloater(targetX, targetY, '+14 Heal', '#ec4899');
            logMsg(`${u.name} heals ${target.name} for 14 HP.`);
        } else {
            u.hp = Math.min(u.maxHp, u.hp + 14);
            logMsg(`${u.name} self-heals for 14 HP.`);
        }
    } else if (u.cls === 'Rogue') {
        if (!unitAt(targetX, targetY) && getMoveCost(targetX, targetY) < 900) {
            u.x = targetX;
            u.y = targetY;
            burstParticles(u.x, u.y, 15, '#f59e0b');
            logMsg(`${u.name} uses Shadowstep to teleport!`);
            const adjEnemy = state.units.find(e => e.team === 1 && e.alive && Math.abs(e.x - u.x) + Math.abs(e.y - u.y) === 1);
            if (adjEnemy) {
                executeAttack(u, adjEnemy);
                return;
            }
        } else {
            logMsg('Invalid Shadowstep destination.');
        }
    }

    u.acted = true;
    u.moved = true;
    state.highlights.move = [];
    state.highlights.attack = [];
    updateHud();
    checkWinCondition();
}

// --- CANVAS INTERACTION ---
function handleCanvasClick(e) {
    if (state.phase !== 'player') return;
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const canvasX = clientX * scaleX;
    const canvasY = clientY * scaleY;

    const gx = Math.floor((canvasX - BOARD_ORIGIN_X) / TILE_SIZE);
    const gy = Math.floor((canvasY - BOARD_ORIGIN_Y) / TILE_SIZE);

    if (!inBounds(gx, gy)) return;

    sfx('click');

    if (state.abilityArmed) {
        resolveAbility(gx, gy);
        return;
    }

    const clickedUnit = unitAt(gx, gy);
    const isMoveTile = state.highlights.move.some(m => m.x === gx && m.y === gy);

    if (isMoveTile && state.selectedId) {
        const selected = state.units.find(u => u.id === state.selectedId);
        if (selected && !selected.moved) {
            selected.x = gx;
            selected.y = gy;
            selected.moved = true;
            sfx('move');
            burstParticles(gx, gy, 10, selected.color);
            logMsg(`${selected.name} moves to (${gx}, ${gy}).`);

            state.highlights.move = [];
            state.highlights.attack = computeAttackTiles(selected);
            updateHud();
            return;
        }
    }

    const isAttackTile = state.highlights.attack.some(a => a.x === gx && a.y === gy);
    if (isAttackTile && clickedUnit && clickedUnit.team === 1 && state.selectedId) {
        const selected = state.units.find(u => u.id === state.selectedId);
        if (selected && !selected.acted) {
            executeAttack(selected, clickedUnit);
            return;
        }
    }

    if (clickedUnit && clickedUnit.team === 0) {
        selectUnit(clickedUnit.id);
        return;
    }

    if (!clickedUnit) {
        state.highlights.move = [];
        state.highlights.attack = [];
        state.selectedId = null;
        updateHud();
    }
}

// --- ENEMY AI PHASE ---
async function runEnemyPhase() {
    if (state.phase !== 'player') return;
    state.phase = 'enemy';
    const bannerEl = document.getElementById('banner');
    if (bannerEl) {
        bannerEl.textContent = 'ENEMY PHASE';
        bannerEl.style.display = 'block';
        setTimeout(() => { bannerEl.style.display = 'none'; }, 1500);
    }
    logMsg('Enemy phase begins.');
    updateHud();

    state.highlights.move = [];
    state.highlights.attack = [];
    state.selectedId = null;

    const enemies = state.units.filter(u => u.team === 1 && u.alive);

    for (const enemy of enemies) {
        if (!enemy.alive) continue;
        await new Promise(r => setTimeout(r, 450));

        let nearestHero = null;
        let minDist = 999;
        state.units.filter(u => u.team === 0 && u.alive).forEach(hero => {
            const d = Math.abs(hero.x - enemy.x) + Math.abs(hero.y - enemy.y);
            if (d < minDist) {
                minDist = d;
                nearestHero = hero;
            }
        });

        if (!nearestHero) continue;

        if (enemy.cls === 'Boss' && Math.random() < 0.6) {
            logMsg(`${enemy.name} unleashes Hellfire Nova!`);
            burstParticles(enemy.x, enemy.y, 40, '#dc2626');
            sfx('ability');
            state.units.forEach(hero => {
                if (hero.team === 0 && hero.alive && Math.abs(hero.x - enemy.x) + Math.abs(hero.y - enemy.y) <= 2) {
                    const dmg = 14;
                    hero.hp -= dmg;
                    addFloater(hero.x, hero.y, `-${dmg} Nova`, '#dc2626');
                    if (hero.hp <= 0) { hero.hp = 0; hero.alive = false; logMsg(`${hero.name} fell to Hellfire Nova!`); }
                }
            });
            continue;
        }

        const reachable = computeMoveTiles(enemy);
        let bestTile = {x: enemy.x, y: enemy.y};
        let bestDist = minDist;

        reachable.forEach(tile => {
            const d = Math.abs(tile.x - nearestHero.x) + Math.abs(tile.y - nearestHero.y);
            let bonus = terrainAt(tile.x, tile.y) === 'S' ? -2 : 0;
            if (d + bonus < bestDist) {
                bestDist = d + bonus;
                bestTile = tile;
            }
        });

        if (bestTile.x !== enemy.x || bestTile.y !== enemy.y) {
            enemy.x = bestTile.x;
            enemy.y = bestTile.y;
            burstParticles(enemy.x, enemy.y, 8, enemy.color);
        }

        const attackTiles = computeAttackTiles(enemy);
        const targetHero = state.units
            .filter(u => u.team === 0 && u.alive && attackTiles.some(t => t.x === u.x && t.y === u.y))
            .sort((a, b) => a.hp - b.hp)[0];

        if (targetHero) {
            sfx('attack');
            const defTerrain = terrainAt(targetHero.x, targetHero.y);
            let terrainDef = defTerrain === 'F' ? 2 : (defTerrain === 'S' ? 1 : 0);
            const flank = flankBonus(enemy, targetHero);
            const dmg = Math.max(1, enemy.atk - targetHero.def - terrainDef + flank + Math.floor(rng() * 3) - 1);
            targetHero.hp -= dmg;
            addFloater(targetHero.x, targetHero.y, `-${dmg}`, '#dc2626');
            logMsg(`${enemy.name} attacks ${targetHero.name} for ${dmg} damage${flank > 0 ? ` (Flank +${flank}!)` : ''}.`);
            burstParticles(targetHero.x, targetHero.y, 12, '#dc2626');

            if (targetHero.hp <= 0) {
                targetHero.hp = 0;
                targetHero.alive = false;
                logMsg(`${targetHero.name} was defeated!`);
            }
        }
    }

    state.round++;
    state.units.forEach(u => {
        u.moved = false;
        u.acted = false;
        if (u.ability.cd > 0) u.ability.cd--;
    });

    state.phase = 'player';
    const playerBanner = document.getElementById('banner');
    if (playerBanner) {
        playerBanner.textContent = 'PLAYER PHASE';
        playerBanner.style.display = 'block';
        setTimeout(() => { playerBanner.style.display = 'none'; }, 1500);
    }

    const shrineHolder = unitAt(5, 0);
    if (shrineHolder && shrineHolder.team === 1) {
        logMsg('Warning: Enemy controls the Ember Shrine!');
    } else if (shrineHolder && shrineHolder.team === 0) {
        logMsg('Ember Shrine secured by heroes! +2 HP regen.');
        shrineHolder.hp = Math.min(shrineHolder.maxHp, shrineHolder.hp + 2);
    }

    const firstHero = state.units.find(u => u.team === 0 && u.alive);
    if (firstHero) selectUnit(firstHero.id);

    checkWinCondition();
    updateHud();
}

// --- WIN / LOSS CONDITIONS ---
function checkWinCondition() {
    const heroesAlive = state.units.some(u => u.team === 0 && u.alive);
    const enemiesAlive = state.units.some(u => u.team === 1 && u.alive);

    if (!heroesAlive) {
        triggerEndScreen(false, 'All Heroes Fallen');
        return;
    }

    if (!enemiesAlive) {
        if (state.mission < 2) {
            triggerEndScreen(true, 'Mission Complete!');
        } else {
            triggerEndScreen(true, 'Campaign Victory — the Shrine is safe!');
        }
        return;
    }

    if (state.shotMode) return;
}

function triggerEndScreen(won, message) {
    state.phase = 'over';
    sfx(won ? 'win' : 'attack');

    const endScreenEl = document.getElementById('endScreen');
    const endTitleEl = document.getElementById('endTitle');
    const endStatsEl = document.getElementById('endStats');
    const btnPlayAgain = document.getElementById('btnPlayAgain');

    if (endScreenEl) endScreenEl.style.display = 'flex';
    if (endTitleEl) endTitleEl.textContent = message;

    const heroesAliveCount = state.units.filter(u => u.team === 0 && u.alive).length;
    const kills = state.units.filter(u => u.team === 1 && !u.alive).length;

    if (won) {
        if (state.mission < 2) {
            if (endStatsEl) {
                endStatsEl.innerHTML = `
                    <div style="font-weight: bold; color: #60a5fa; margin-bottom: 6px;">Next: Mission ${state.mission+2}/3 · ${MISSIONS[state.mission+1].name}</div>
                    <div>Rounds Survived: ${state.round}</div>
                    <div>Heroes Standing: ${heroesAliveCount} / 5</div>
                    <div>Enemies Defeated: ${kills} / 6</div>
                `;
            }
            if (btnPlayAgain) btnPlayAgain.textContent = `Next: Mission ${state.mission+2}/3 · ${MISSIONS[state.mission+1].name}`;
        } else {
            if (endStatsEl) {
                endStatsEl.innerHTML = `
                    <div style="font-weight: bold; color: #34d399; margin-bottom: 6px;">Campaign Victory — the Shrine is safe!</div>
                    <div>Rounds Survived: ${state.round}</div>
                    <div>Heroes Standing: ${heroesAliveCount} / 5</div>
                    <div>Enemies Defeated: ${kills} / 6</div>
                `;
            }
            if (btnPlayAgain) btnPlayAgain.textContent = 'Restart Campaign';
        }
    } else {
        if (endStatsEl) {
            endStatsEl.innerHTML = `
                <div>Rounds Survived: ${state.round}</div>
                <div>Heroes Standing: ${heroesAliveCount} / 5</div>
                <div>Enemies Defeated: ${kills} / 6</div>
            `;
        }
        if (btnPlayAgain) btnPlayAgain.textContent = 'Retry Mission';
    }
}

// --- EVENT LISTENERS & INITIALIZATION ---
window.addEventListener('DOMContentLoaded', () => {
    const btnPlay = document.getElementById('btnPlay');
    if (btnPlay) {
        btnPlay.addEventListener('click', () => {
            const titleEl = document.getElementById('titleScreen');
            if (titleEl) titleEl.style.display = 'none';
            state.phase = 'player';
            sfx('click');
            const first = state.units.find(u => u.team === 0 && u.alive);
            if (first) selectUnit(first.id);
            logMsg('Game started.');
        });
    }

    const btnEndTurn = document.getElementById('btnEndTurn');
    if (btnEndTurn) {
        btnEndTurn.addEventListener('click', () => {
            if (state.phase === 'player') runEnemyPhase();
        });
    }

    const btnWait = document.getElementById('btnWait');
    if (btnWait) {
        btnWait.addEventListener('click', () => {
            if (state.phase !== 'player' || !state.selectedId) return;
            const u = state.units.find(item => item.id === state.selectedId);
            if (u) {
                u.acted = true;
                u.moved = true;
                state.highlights.move = [];
                state.highlights.attack = [];
                state.abilityArmed = false;
                logMsg(`${u.name} waits.`);
                sfx('click');
                updateHud();
            }
        });
    }

    const btnSound = document.getElementById('btnSound');
    if (btnSound) {
        btnSound.addEventListener('click', () => {
            state.soundOn = !state.soundOn;
            btnSound.textContent = state.soundOn ? 'Sound: ON' : 'Sound: OFF';
            sfx('click');
        });
    }

    const btnRestart = document.getElementById('btnRestart');
    if (btnRestart) {
        btnRestart.addEventListener('click', () => {
            setupBattle(state.mission);
            const endEl = document.getElementById('endScreen');
            if (endEl) endEl.style.display = 'none';
            const first = state.units.find(u => u.team === 0 && u.alive);
            if (first) selectUnit(first.id);
            sfx('click');
        });
    }

    const btnPlayAgain = document.getElementById('btnPlayAgain');
    if (btnPlayAgain) {
        btnPlayAgain.addEventListener('click', () => {
            const endEl = document.getElementById('endScreen');
            if (endEl) endEl.style.display = 'none';

            const heroesAlive = state.units && state.units.some(u => u.team === 0 && u.alive);
            const enemiesAlive = state.units && state.units.some(u => u.team === 1 && u.alive);

            if (!heroesAlive) {
                setupBattle(state.mission);
            } else if (!enemiesAlive) {
                if (state.mission < 2) {
                    state.campaignBonus = true;
                    state.mission++;
                    setupBattle(state.mission);
                    logMsg(`Mission started: ${MISSIONS[state.mission].name}`);
                } else {
                    state.mission = 0;
                    state.campaignBonus = false;
                    state.units = null;
                    setupBattle(0);
                    logMsg(`Campaign restarted: ${MISSIONS[0].name}`);
                }
            } else {
                setupBattle(state.mission);
            }

            const first = state.units.find(u => u.team === 0 && u.alive);
            if (first) selectUnit(first.id);
            sfx('click');
        });
    }

    const btnRoster = document.getElementById('btnRoster');
    if (btnRoster) {
        btnRoster.addEventListener('click', () => {
            const rosterEl = document.getElementById('rosterPanel');
            if (rosterEl) {
                rosterEl.style.display = 'block';
                fillRosterGrid();
            }
            sfx('click');
        });
    }

    const btnCloseRoster = document.getElementById('btnCloseRoster');
    if (btnCloseRoster) {
        btnCloseRoster.addEventListener('click', () => {
            const rosterEl = document.getElementById('rosterPanel');
            if (rosterEl) rosterEl.style.display = 'none';
            sfx('click');
        });
    }

    const btnAbility = document.getElementById('btnAbility');
    if (btnAbility) {
        btnAbility.addEventListener('click', () => {
            armAbility();
        });
    }

    const canvas = document.getElementById('gameCanvas');
    if (canvas) {
        canvas.addEventListener('click', handleCanvasClick);
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (state.abilityArmed) {
                state.abilityArmed = false;
                const sel = state.units.find(u => u.id === state.selectedId);
                if (sel) selectUnit(sel.id);
            } else {
                state.highlights.move = [];
                state.highlights.attack = [];
                state.selectedId = null;
                updateHud();
            }
        } else if (e.key === 'e' || e.key === 'E') {
            if (state.phase === 'player') runEnemyPhase();
        } else if (e.key === 'a' || e.key === 'A') {
            armAbility();
        } else if (e.key === 'Tab') {
            e.preventDefault();
            const heroes = state.units.filter(u => u.team === 0 && u.alive);
            if (heroes.length === 0) return;
            const currentIndex = heroes.findIndex(u => u.id === state.selectedId);
            const nextHero = heroes[(currentIndex + 1) % heroes.length];
            selectUnit(nextHero.id);
        }
    });
});

