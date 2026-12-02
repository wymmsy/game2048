'use strict';

const SIZE = 4;
const STORAGE_KEY = '2048-game-state';
const LEADERBOARD_KEY = '2048-leaderboard';
const LEADERBOARD_SIZE = 10;

const boardEl = document.getElementById('board');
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
  let current = line.filter((value) => value !== 0);
  let gained = 0;
  let merged = true;

  while (merged) {
    merged = false;
    const next = [];
    let i = 0;

    while (i < current.length) {
      if (i + 1 < current.length && current[i] === current[i + 1]) {
        const value = current[i] * 2;
        next.push(value);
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

  while (current.length < SIZE) {
    current.push(0);
  }

  return { line: current, gained };
}

function moveLeft() {
  let moved = false;
  let scoreGained = 0;

  for (let r = 0; r < SIZE; r++) {
    const original = board[r];
    const { line, gained } = mergeLine(original);

    board[r] = line;
    scoreGained += gained;
    if (!arraysEqual(original, line)) moved = true;
  }

  return { moved, scoreGained };
}

function moveRight() {
  let moved = false;
  let scoreGained = 0;

  for (let r = 0; r < SIZE; r++) {
    const original = board[r];
    const { line, gained } = mergeLine(original.slice().reverse());
    const result = line.reverse();

    board[r] = result;
    scoreGained += gained;
    if (!arraysEqual(original, result)) moved = true;
  }

  return { moved, scoreGained };
}

function moveUp() {
  let moved = false;
  let scoreGained = 0;

  for (let c = 0; c < SIZE; c++) {
    const original = board.map((row) => row[c]);
    const { line, gained } = mergeLine(original);

    for (let r = 0; r < SIZE; r++) board[r][c] = line[r];
    scoreGained += gained;
    if (!arraysEqual(original, line)) moved = true;
  }

  return { moved, scoreGained };
}

function moveDown() {
  let moved = false;
  let scoreGained = 0;

  for (let c = 0; c < SIZE; c++) {
    const original = board.map((row) => row[c]);
    const { line, gained } = mergeLine(original.slice().reverse());
    const result = line.reverse();

    for (let r = 0; r < SIZE; r++) board[r][c] = result[r];
    scoreGained += gained;
    if (!arraysEqual(original, result)) moved = true;
  }

  return { moved, scoreGained };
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
  if (empty.length === 0) return false;

  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  board[r][c] = Math.random() < 0.9 ? 2 : 4;

  return true;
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

function render() {
  boardEl.innerHTML = '';

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const value = board[r][c];
      const cellEl = document.createElement('div');

      if (value === 0) {
        cellEl.className = 'cell';
      } else {
        cellEl.className = 'tile';
        cellEl.dataset.value = value;
        cellEl.textContent = value;
      }

      boardEl.appendChild(cellEl);
    }
  }

  scoreEl.textContent = score;
  bestEl.textContent = best;
}

function handleMove(direction) {
  if (isOver) return;

  const moves = { left: moveLeft, right: moveRight, up: moveUp, down: moveDown };
  const move = moves[direction];
  if (!move) return;

  const previousBoard = cloneBoard(board);
  const previousScore = score;

  const { moved, scoreGained } = move();
  if (!moved) return;

  history.push({ board: previousBoard, score: previousScore });

  score += scoreGained;
  if (score > best) best = score;

  addRandomTile();
  render();
  updateUndoState();

  if (!hasAvailableMoves()) showGameOver();

  saveState();
}

function undo() {
  if (isOver || history.length === 0) return;

  const previous = history.pop();
  board = previous.board;
  score = previous.score;

  render();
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

  render();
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

    render();
    updateUndoState();
  } else {
    startGame();
  }
}

init();
