'use strict';

const SIZE = 4;
const STORAGE_KEY = '2048-game-state';
const LEADERBOARD_KEY = '2048-leaderboard';
const LEADERBOARD_SIZE = 10;
const SLIDE_DURATION_MS = 120;
const POP_DURATION_MS = 150;
const SPAWN_DURATION_MS = 150;
const SWIPE_THRESHOLD = 30;

const boardEl = document.getElementById('board');
const boardWrapperEl = document.getElementById('board-wrapper');
const tilesEl = document.getElementById('tiles');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const newGameBtn = document.getElementById('new-game-btn');
const restartBtn = document.getElementById('restart-btn');
const undoBtn = document.getElementById('undo-btn');
const gameOverEl = document.getElementById('game-over');
const gameOverMessageEl = document.getElementById('game-over-message');
const nameInputEl = document.getElementById('name-input');
const saveScoreBtn = document.getElementById('save-score-btn');
const gameOverRestartBtn = document.getElementById('game-over-restart-btn');
const controlsEl = document.getElementById('controls');
const leaderboardEl = document.getElementById('leaderboard');
const leaderboardBodyEl = document.getElementById('leaderboard-body');
const leaderboardBtn = document.getElementById('leaderboard-btn');
const leaderboardCloseBtn = document.getElementById('leaderboard-close-btn');

let board = createEmptyBoard();
let score = 0;
let best = 0;
let isOver = false;
let history = [];
let tileEls = createEmptyBoard().map((row) => row.map(() => null));
let isAnimating = false;
let renderGeneration = 0;

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(source) {
  return source.map((row) => row.slice());
}

function saveState() {
  const state = { board, score, best, isOver };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function loadLeaderboard() {
  const raw = localStorage.getItem(LEADERBOARD_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveLeaderboard(entries) {
  const top = entries
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, LEADERBOARD_SIZE);

  localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(top));
}

function formatDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${day}.${month}.${date.getFullYear()}`;
}

function renderLeaderboard() {
  const entries = loadLeaderboard().sort((a, b) => b.score - a.score);
  leaderboardBodyEl.innerHTML = '';

  if (entries.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');

    cell.colSpan = 3;
    cell.className = 'leaderboard-empty';
    cell.textContent = 'Пока нет результатов';

    row.appendChild(cell);
    leaderboardBodyEl.appendChild(row);
    return;
  }

  entries.forEach((entry) => {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    nameCell.textContent = entry.name;

    const scoreCell = document.createElement('td');
    scoreCell.textContent = entry.score;

    const dateCell = document.createElement('td');
    dateCell.textContent = formatDate(entry.date);

    row.append(nameCell, scoreCell, dateCell);
    leaderboardBodyEl.appendChild(row);
  });
}

function openLeaderboard() {
  renderLeaderboard();
  leaderboardEl.hidden = false;
  controlsEl.hidden = true;
}

function closeLeaderboard() {
  leaderboardEl.hidden = true;
  controlsEl.hidden = false;
}

function arraysEqual(a, b) {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function mergeLine(line) {
  let current = [];
  line.forEach((value, index) => {
    if (value !== 0) current.push({ value, from: [index] });
  });

  let gained = 0;
  let merged = true;

  while (merged) {
    merged = false;
    const next = [];
    let i = 0;

    while (i < current.length) {
      if (i + 1 < current.length && current[i].value === current[i + 1].value) {
        const value = current[i].value * 2;
        next.push({ value, from: current[i].from.concat(current[i + 1].from) });
        gained += value;
        merged = true;
        i += 2;
      } else {
        next.push(current[i]);
        i += 1;
      }
    }

    current = next;
  }

  const values = current.map((tile) => tile.value);
  while (values.length < SIZE) values.push(0);

  return { values, gained, tiles: current };
}

function collectMoves(tiles, toCoord, fromCoord) {
  const moves = [];

  tiles.forEach((tile, destIndex) => {
    tile.from.forEach((originIndex, i) => {
      const { r: toR, c: toC } = toCoord(destIndex);
      const { r: fromR, c: fromC } = fromCoord(originIndex);

      moves.push({
        fromR,
        fromC,
        toR,
        toC,
        merged: tile.from.length > 1,
        survivor: i === 0,
        value: tile.value,
      });
    });
  });

  return moves;
}

function moveLeft() {
  let moved = false;
  let scoreGained = 0;
  let moves = [];

  for (let r = 0; r < SIZE; r++) {
    const original = board[r];
    const { values, gained, tiles } = mergeLine(original);

    board[r] = values;
    scoreGained += gained;
    if (!arraysEqual(original, values)) moved = true;

    moves = moves.concat(
      collectMoves(
        tiles,
        (index) => ({ r, c: index }),
        (index) => ({ r, c: index })
      )
    );
  }

  return { moved, scoreGained, moves };
}

function moveRight() {
  let moved = false;
  let scoreGained = 0;
  let moves = [];

  for (let r = 0; r < SIZE; r++) {
    const original = board[r];
    const { values, gained, tiles } = mergeLine(original.slice().reverse());
    const result = values.slice().reverse();

    board[r] = result;
    scoreGained += gained;
    if (!arraysEqual(original, result)) moved = true;

    moves = moves.concat(
      collectMoves(
        tiles,
        (index) => ({ r, c: SIZE - 1 - index }),
        (index) => ({ r, c: SIZE - 1 - index })
      )
    );
  }

  return { moved, scoreGained, moves };
}

function moveUp() {
  let moved = false;
  let scoreGained = 0;
  let moves = [];

  for (let c = 0; c < SIZE; c++) {
    const original = board.map((row) => row[c]);
    const { values, gained, tiles } = mergeLine(original);

    for (let r = 0; r < SIZE; r++) board[r][c] = values[r];
    scoreGained += gained;
    if (!arraysEqual(original, values)) moved = true;

    moves = moves.concat(
      collectMoves(
        tiles,
        (index) => ({ r: index, c }),
        (index) => ({ r: index, c })
      )
    );
  }

  return { moved, scoreGained, moves };
}

function moveDown() {
  let moved = false;
  let scoreGained = 0;
  let moves = [];

  for (let c = 0; c < SIZE; c++) {
    const original = board.map((row) => row[c]);
    const { values, gained, tiles } = mergeLine(original.slice().reverse());
    const result = values.slice().reverse();

    for (let r = 0; r < SIZE; r++) board[r][c] = result[r];
    scoreGained += gained;
    if (!arraysEqual(original, result)) moved = true;

    moves = moves.concat(
      collectMoves(
        tiles,
        (index) => ({ r: SIZE - 1 - index, c }),
        (index) => ({ r: SIZE - 1 - index, c })
      )
    );
  }

  return { moved, scoreGained, moves };
}

function getEmptyCells() {
  const cells = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) cells.push([r, c]);
    }
  }

  return cells;
}

function addRandomTile() {
  const empty = getEmptyCells();
  if (empty.length === 0) return null;

  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const value = Math.random() < 0.9 ? 2 : 4;
  board[r][c] = value;

  return { r, c, value };
}

function hasAvailableMoves() {
  if (getEmptyCells().length > 0) return true;

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE - 1; c++) {
      if (board[r][c] === board[r][c + 1]) return true;
    }
  }

  for (let c = 0; c < SIZE; c++) {
    for (let r = 0; r < SIZE - 1; r++) {
      if (board[r][c] === board[r + 1][c]) return true;
    }
  }

  return false;
}

function resetGameOverModal() {
  gameOverMessageEl.textContent = 'Игра окончена';
  nameInputEl.value = '';
  nameInputEl.hidden = false;
  saveScoreBtn.hidden = false;
}

function showGameOver() {
  isOver = true;
  resetGameOverModal();
  gameOverEl.hidden = false;
  updateUndoState();
}

function hideGameOver() {
  isOver = false;
  gameOverEl.hidden = true;
  updateUndoState();
}

function saveScore() {
  const name = nameInputEl.value.trim();
  if (!name) {
    nameInputEl.focus();
    return;
  }

  const leaderboard = loadLeaderboard();
  leaderboard.push({ name, score, date: new Date().toISOString() });
  saveLeaderboard(leaderboard);

  nameInputEl.hidden = true;
  saveScoreBtn.hidden = true;
  gameOverMessageEl.textContent = 'Ваш рекорд сохранён';
}

function updateUndoState() {
  undoBtn.disabled = isOver || history.length === 0;
}

function getCellRect(r, c) {
  const cellEl = boardEl.children[r * SIZE + c];
  return {
    left: cellEl.offsetLeft,
    top: cellEl.offsetTop,
    width: cellEl.offsetWidth,
    height: cellEl.offsetHeight,
  };
}

function createTileElement(value) {
  const tile = document.createElement('div');
  tile.className = 'tile';

  const inner = document.createElement('div');
  inner.className = 'tile-inner';
  inner.dataset.value = value;
  inner.textContent = value;

  tile.appendChild(inner);
  return tile;
}

function positionTileElement(el, r, c) {
  const rect = getCellRect(r, c);
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
}

function repositionTiles() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const el = tileEls[r][c];
      if (el) positionTileElement(el, r, c);
    }
  }
}

function renderSnapshot() {
  renderGeneration += 1;
  isAnimating = false;

  tilesEl.innerHTML = '';
  tileEls = createEmptyBoard().map((row) => row.map(() => null));

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const value = board[r][c];
      if (value === 0) continue;

      const el = createTileElement(value);
      positionTileElement(el, r, c);
      tilesEl.appendChild(el);
      tileEls[r][c] = el;
    }
  }

  scoreEl.textContent = score;
  bestEl.textContent = best;
}

function animateMove(moves, spawn, onComplete) {
  isAnimating = true;
  const generation = renderGeneration;

  const arrivals = new Map();

  moves.forEach((move) => {
    const el = tileEls[move.fromR][move.fromC];
    tileEls[move.fromR][move.fromC] = null;

    positionTileElement(el, move.toR, move.toC);

    const key = `${move.toR},${move.toC}`;
    if (!arrivals.has(key)) arrivals.set(key, []);
    arrivals.get(key).push({ ...move, el });
  });

  setTimeout(() => {
    if (generation !== renderGeneration) return;

    arrivals.forEach((group, key) => {
      const [toR, toC] = key.split(',').map(Number);
      const survivorEntry = group.find((entry) => entry.survivor) || group[0];
      const survivorEl = survivorEntry.el;

      group.forEach((entry) => {
        if (entry.el !== survivorEl) entry.el.remove();
      });

      if (group.length > 1) {
        const inner = survivorEl.querySelector('.tile-inner');
        inner.textContent = survivorEntry.value;
        inner.dataset.value = survivorEntry.value;
        inner.classList.add('tile-inner--pop');
        setTimeout(() => inner.classList.remove('tile-inner--pop'), POP_DURATION_MS);
      }

      tileEls[toR][toC] = survivorEl;
    });

    if (spawn) {
      const spawnEl = createTileElement(spawn.value);
      positionTileElement(spawnEl, spawn.r, spawn.c);
      tilesEl.appendChild(spawnEl);
      tileEls[spawn.r][spawn.c] = spawnEl;

      const inner = spawnEl.querySelector('.tile-inner');
      inner.classList.add('tile-inner--spawn');
      setTimeout(() => inner.classList.remove('tile-inner--spawn'), SPAWN_DURATION_MS);
    }

    isAnimating = false;
    if (onComplete) onComplete();
  }, SLIDE_DURATION_MS);
}

function handleMove(direction) {
  if (isOver || isAnimating) return;

  const directionHandlers = { left: moveLeft, right: moveRight, up: moveUp, down: moveDown };
  const handler = directionHandlers[direction];
  if (!handler) return;

  const previousBoard = cloneBoard(board);
  const previousScore = score;

  const { moved, scoreGained, moves } = handler();
  if (!moved) return;

  history.push({ board: previousBoard, score: previousScore });

  score += scoreGained;
  if (score > best) best = score;
  scoreEl.textContent = score;
  bestEl.textContent = best;

  const spawn = addRandomTile();

  updateUndoState();
  saveState();

  animateMove(moves, spawn, () => {
    if (!hasAvailableMoves()) showGameOver();
  });
}

function undo() {
  if (isOver || history.length === 0) return;

  const previous = history.pop();
  board = previous.board;
  score = previous.score;

  renderSnapshot();
  updateUndoState();
  saveState();
}

function startGame() {
  board = createEmptyBoard();
  score = 0;
  history = [];
  hideGameOver();

  const startTiles = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < startTiles; i++) addRandomTile();

  renderSnapshot();
  updateUndoState();
  saveState();
}

const KEY_DIRECTIONS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

document.addEventListener('keydown', (event) => {
  const direction = KEY_DIRECTIONS[event.key];
  if (!direction) return;

  event.preventDefault();
  handleMove(direction);
});

let touchStartX = 0;
let touchStartY = 0;

boardWrapperEl.addEventListener(
  'touchstart',
  (event) => {
    const touch = event.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  },
  { passive: true }
);

boardWrapperEl.addEventListener('touchend', (event) => {
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;

  if (Math.abs(dx) > Math.abs(dy)) {
    handleMove(dx > 0 ? 'right' : 'left');
  } else {
    handleMove(dy > 0 ? 'down' : 'up');
  }
});

window.addEventListener('resize', repositionTiles);

newGameBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
gameOverRestartBtn.addEventListener('click', startGame);
undoBtn.addEventListener('click', undo);
leaderboardBtn.addEventListener('click', openLeaderboard);
leaderboardCloseBtn.addEventListener('click', closeLeaderboard);
saveScoreBtn.addEventListener('click', saveScore);

function init() {
  const saved = loadState();

  if (saved && Array.isArray(saved.board)) {
    board = saved.board;
    score = saved.score || 0;
    best = saved.best || 0;
    isOver = Boolean(saved.isOver);

    if (isOver) resetGameOverModal();
    gameOverEl.hidden = !isOver;

    renderSnapshot();
    updateUndoState();
  } else {
    startGame();
  }
}

init();
