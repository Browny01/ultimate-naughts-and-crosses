const homeScreenElement = document.querySelector("#home-screen");
const gameScreenElement = document.querySelector("#game-screen");
const boardElement = document.querySelector("#board");
const scoreValueElement = document.querySelector("#score-value");
const bestScoreValueElement = document.querySelector("#best-score-value");
const infoButton = document.querySelector("#info-btn");
const restartButton = document.querySelector("#restart-btn");
const leaveButton = document.querySelector("#leave-btn");
const turnStatusElement = document.querySelector("#turn-status");
const expansionPickerElement = document.querySelector("#expansion-picker");
const expansionButtons = [...document.querySelectorAll(".expansion-button")];
const modalElement = document.querySelector("#result-modal");
const modalTitleElement = document.querySelector("#modal-title");
const modalCopyElement = document.querySelector("#modal-copy");
const newGameButton = document.querySelector("#new-game-btn");
const infoModalElement = document.querySelector("#info-modal");
const closeInfoButton = document.querySelector("#close-info-btn");
const modeButtons = [...document.querySelectorAll(".mode-button")];
const hudElement = document.querySelector(".hud");

const WIN_LENGTH = 3;
const EXPANSION_SIDES = ["top", "right", "bottom", "left"];
const HUMAN_PLAYER = "X";
const BOT_PLAYER = "O";
const BOT_DELAY_MS = 420;
const EXPANSION_ANIMATION_MS = 620;
const LINE_FLASH_MS = 1000;
const EXPANSION_SCORE = 10;
const LINE_SCORE = 100;
const BEST_SCORE_KEY = "ultimate-naughts-best-score";
const SINGLE_PLAYER_MODES = new Set(["normal", "hard"]);
const COMPETITIVE_MODES = new Set(["two-player"]);

const state = createAppState();

function createAppState() {
  return {
    screen: "home",
    mode: null,
    board: createBoard(3, 3),
    currentPlayer: HUMAN_PLAYER,
    winner: null,
    expansionCount: 0,
    lastExpansionSide: null,
    isBotThinking: false,
    modalOpen: false,
    infoOpen: false,
    newlyAddedCells: [],
    highlightedCells: [],
    scoredLineKeys: [],
    score: 0,
    bestScore: loadBestScore(),
    isResolvingLine: false,
    lineOwner: null,
    pendingExpansionChoice: false,
  };
}

function createBoard(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(""));
}

function loadBestScore() {
  const stored = window.localStorage.getItem(BEST_SCORE_KEY);
  const parsed = Number(stored);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function saveBestScore(score) {
  window.localStorage.setItem(BEST_SCORE_KEY, String(score));
}

function startMode(mode) {
  state.mode = mode;
  state.screen = "game";
  resetRound({ preserveScreen: true });
  render();
  maybeTriggerAutomatedTurn();
}

function resetRound({ preserveScreen = true } = {}) {
  const nextBest = loadBestScore();
  state.board = createBoard(3, 3);
  state.currentPlayer = HUMAN_PLAYER;
  state.winner = null;
  state.expansionCount = 0;
  state.lastExpansionSide = null;
  state.isBotThinking = false;
  state.modalOpen = false;
  state.newlyAddedCells = [];
  state.highlightedCells = [];
  state.scoredLineKeys = [];
  state.score = 0;
  state.bestScore = Math.max(state.bestScore, nextBest);
  state.isResolvingLine = false;
  state.lineOwner = null;
  state.pendingExpansionChoice = false;

  if (!preserveScreen) {
    state.screen = "home";
    state.mode = null;
  }

  closeModal();
  closeInfoModal();
}

function returnHome() {
  resetRound({ preserveScreen: false });
  render();
}

function isSinglePlayerMode() {
  return SINGLE_PLAYER_MODES.has(state.mode);
}

function isCompetitiveMode() {
  return COMPETITIVE_MODES.has(state.mode);
}

function isTwoPlayerMode() {
  return state.mode === "two-player";
}

function currentTurnIsHuman() {
  if (isSinglePlayerMode()) {
    return state.currentPlayer === HUMAN_PLAYER;
  }

  return isTwoPlayerMode();
}

function handleCellClick(row, col) {
  if (
    state.screen !== "game" ||
    state.winner ||
    state.board[row][col] ||
    !currentTurnIsHuman() ||
    state.isBotThinking ||
    state.isResolvingLine ||
    state.pendingExpansionChoice
  ) {
    return;
  }

  applyMove(row, col, state.currentPlayer);
}

function applyMove(row, col, player) {
  state.currentPlayer = player;
  state.board[row][col] = player;
  resolveTurn();
}

function findAllLines(player) {
  const rows = state.board.length;
  const cols = state.board[0].length;
  const lines = [];
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      for (const [rowStep, colStep] of directions) {
        const cells = [];
        for (let offset = 0; offset < WIN_LENGTH; offset += 1) {
          const nextRow = row + rowStep * offset;
          const nextCol = col + colStep * offset;

          if (
            nextRow < 0 ||
            nextRow >= rows ||
            nextCol < 0 ||
            nextCol >= cols ||
            state.board[nextRow][nextCol] !== player
          ) {
            cells.length = 0;
            break;
          }

          cells.push({ row: nextRow, col: nextCol });
        }

        if (cells.length === WIN_LENGTH) {
          lines.push(cells);
        }
      }
    }
  }

  return lines;
}

function lineKey(cells, player) {
  return `${player}:${cells
    .map((cell) => `${cell.row},${cell.col}`)
    .sort()
    .join("|")}`;
}

function getFreshLines(player) {
  return findAllLines(player).filter((cells) => !state.scoredLineKeys.includes(lineKey(cells, player)));
}

function rememberLines(player, lines) {
  lines.forEach((cells) => {
    const key = lineKey(cells, player);
    if (!state.scoredLineKeys.includes(key)) {
      state.scoredLineKeys.push(key);
    }
  });
}

function highlightCells(cells) {
  state.highlightedCells = cells.map((cell) => ({ ...cell }));
}

function clearHighlights() {
  state.highlightedCells = [];
}

function isBoardFull() {
  return state.board.every((row) => row.every(Boolean));
}

function expandBoard(side = EXPANSION_SIDES[Math.floor(Math.random() * EXPANSION_SIDES.length)]) {
  const width = state.board[0].length;
  const height = state.board.length;

  state.newlyAddedCells = [];

  if (side === "top") {
    state.board.unshift(Array(width).fill(""));
    state.newlyAddedCells = Array.from({ length: width }, (_, col) => ({ row: 0, col }));
  } else if (side === "bottom") {
    state.board.push(Array(width).fill(""));
    state.newlyAddedCells = Array.from({ length: width }, (_, col) => ({ row: height, col }));
  } else if (side === "left") {
    state.board = state.board.map((row) => ["", ...row]);
    state.newlyAddedCells = Array.from({ length: height }, (_, row) => ({ row, col: 0 }));
  } else {
    state.board = state.board.map((row) => [...row, ""]);
    state.newlyAddedCells = Array.from({ length: height }, (_, row) => ({ row, col: width }));
  }

  state.expansionCount += 1;
  state.lastExpansionSide = side;

  if (isSinglePlayerMode()) {
    state.score += EXPANSION_SCORE;
  }

  window.setTimeout(() => {
    state.newlyAddedCells = [];
    render();
  }, EXPANSION_ANIMATION_MS);
}

function resolveTurn() {
  const freshLines = getFreshLines(state.currentPlayer);

  if (freshLines.length > 0) {
    state.isResolvingLine = true;
    state.lineOwner = state.currentPlayer;
    rememberLines(state.currentPlayer, freshLines);
    highlightCells(freshLines.flat());

    if (isSinglePlayerMode() && state.currentPlayer === HUMAN_PLAYER) {
      state.score += freshLines.length * LINE_SCORE;
    }

    render();

    window.setTimeout(() => {
      clearHighlights();
      state.isResolvingLine = false;

      if (isSinglePlayerMode() && state.currentPlayer === BOT_PLAYER) {
        endSinglePlayerRun();
        return;
      }

      if (isCompetitiveMode()) {
        endCompetitiveRound(state.currentPlayer);
        return;
      }

      continueTurnFlow();
    }, LINE_FLASH_MS);
    return;
  }

  continueTurnFlow();
}

function continueTurnFlow() {
  if (isBoardFull()) {
    if (state.mode === "normal") {
      state.pendingExpansionChoice = true;
      render();
      return;
    }

    expandBoard();
  }

  state.currentPlayer = state.currentPlayer === HUMAN_PLAYER ? BOT_PLAYER : HUMAN_PLAYER;
  render();
  maybeTriggerAutomatedTurn();
}

function chooseExpansionSide(side) {
  if (!state.pendingExpansionChoice || state.mode !== "normal") {
    return;
  }

  state.pendingExpansionChoice = false;
  expandBoard(side);
  state.currentPlayer = state.currentPlayer === HUMAN_PLAYER ? BOT_PLAYER : HUMAN_PLAYER;
  render();
  maybeTriggerAutomatedTurn();
}

function endSinglePlayerRun() {
  state.winner = BOT_PLAYER;
  const isNewHighScore = state.score > state.bestScore;

  if (isNewHighScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }

  openResultModal(`Score: ${state.score}`, isNewHighScore ? "New high score." : "The bot found a line of 3.");
  render();
}

function endCompetitiveRound(winner) {
  state.winner = winner;
  openResultModal(`${winner} wins`, `${winner} completed a line of 3.`);
  render();
}

function maybeTriggerAutomatedTurn() {
  if (state.winner || state.isResolvingLine || state.screen !== "game") {
    return;
  }

  if (isTwoPlayerMode()) {
    return;
  }

  const automatedTurn = isSinglePlayerMode() && state.currentPlayer === BOT_PLAYER;

  if (!automatedTurn) {
    return;
  }

  state.isBotThinking = true;
  render();

  window.setTimeout(() => {
    const move = chooseMoveForMode(state.currentPlayer);
    state.isBotThinking = false;

    if (!move || state.winner) {
      render();
      return;
    }

    applyMove(move.row, move.col, state.currentPlayer);
  }, BOT_DELAY_MS);
}

function chooseMoveForMode(player) {
  if (state.mode === "normal") {
    return chooseNormalMove(player);
  }

  if (state.mode === "hard") {
    return chooseHardMove(player);
  }

  return chooseHardMove(player);
}

function getEmptyCells() {
  return state.board.flatMap((row, rowIndex) =>
    row.flatMap((value, colIndex) => (value ? [] : [{ row: rowIndex, col: colIndex }])),
  );
}

function wouldCreateLine(row, col, player) {
  state.board[row][col] = player;
  const createdLine = findAllLines(player).length > 0;
  state.board[row][col] = "";
  return createdLine;
}

function sortCellsByCenter(cells) {
  return [...cells].sort((left, right) => {
    const centerRow = (state.board.length - 1) / 2;
    const centerCol = (state.board[0].length - 1) / 2;
    const leftDistance = Math.abs(left.row - centerRow) + Math.abs(left.col - centerCol);
    const rightDistance = Math.abs(right.row - centerRow) + Math.abs(right.col - centerCol);
    return leftDistance - rightDistance;
  });
}

function chooseNormalMove(player) {
  const emptyCells = getEmptyCells();
  const opponent = player === HUMAN_PLAYER ? BOT_PLAYER : HUMAN_PLAYER;

  for (const move of emptyCells) {
    if (wouldCreateLine(move.row, move.col, player)) {
      return move;
    }
  }

  for (const move of emptyCells) {
    if (wouldCreateLine(move.row, move.col, opponent)) {
      return move;
    }
  }

  const centered = sortCellsByCenter(emptyCells);
  return centered[Math.floor(Math.random() * Math.min(3, centered.length))] ?? centered[0] ?? null;
}

function chooseHardMove(player) {
  const emptyCells = getEmptyCells();
  const opponent = player === HUMAN_PLAYER ? BOT_PLAYER : HUMAN_PLAYER;

  for (const move of emptyCells) {
    if (wouldCreateLine(move.row, move.col, player)) {
      return move;
    }
  }

  for (const move of emptyCells) {
    if (wouldCreateLine(move.row, move.col, opponent)) {
      return move;
    }
  }

  const safeMoves = emptyCells.filter((move) => !wouldCreateLine(move.row, move.col, opponent));
  const candidateMoves = safeMoves.length > 0 ? safeMoves : emptyCells;
  return sortCellsByCenter(candidateMoves)[0] ?? null;
}

function openResultModal(title, copy) {
  state.modalOpen = true;
  modalTitleElement.textContent = title;
  modalCopyElement.textContent = copy;
  modalElement.classList.remove("hidden");
  modalElement.setAttribute("aria-hidden", "false");
}

function closeModal() {
  state.modalOpen = false;
  modalElement.classList.add("hidden");
  modalElement.setAttribute("aria-hidden", "true");
}

function openInfoModal() {
  state.infoOpen = true;
  infoModalElement.classList.remove("hidden");
  infoModalElement.setAttribute("aria-hidden", "false");
}

function closeInfoModal() {
  state.infoOpen = false;
  infoModalElement.classList.add("hidden");
  infoModalElement.setAttribute("aria-hidden", "true");
}

function getTurnMessage() {
  if (state.mode === null) {
    return "";
  }

  if (state.winner) {
    if (isSinglePlayerMode()) {
      return `Run over. Final score: ${state.score}.`;
    }

    return `${state.winner} won the round.`;
  }

  if (state.isBotThinking) {
    return "Bot is thinking...";
  }

  if (state.isResolvingLine) {
    if (isSinglePlayerMode()) {
      return state.currentPlayer === HUMAN_PLAYER ? "Line scored. Hold the board." : "Bot found a line...";
    }

    return `${state.lineOwner} made a line.`;
  }

  if (state.pendingExpansionChoice) {
    return "Choose which side unlocks next.";
  }

  if (isTwoPlayerMode()) {
    return `${state.currentPlayer}'s turn.`;
  }

  return state.currentPlayer === HUMAN_PLAYER ? "Your turn as X." : "Bot turn as O.";
}

function renderBoard() {
  const cols = state.board[0].length;
  boardElement.style.gridTemplateColumns = `repeat(${cols}, var(--cell))`;
  boardElement.classList.toggle("expanding", state.newlyAddedCells.length > 0);
  boardElement.innerHTML = "";

  state.board.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `cell ${value ? value.toLowerCase() : ""}`.trim();
      cell.textContent = value;
      cell.disabled =
        Boolean(value) ||
        Boolean(state.winner) ||
        !currentTurnIsHuman() ||
        state.isBotThinking ||
        state.isResolvingLine ||
        state.pendingExpansionChoice;

      if (state.isBotThinking && !value) {
        cell.classList.add("bot-thinking");
      }

      if (state.newlyAddedCells.some((entry) => entry.row === rowIndex && entry.col === colIndex)) {
        cell.classList.add("new-cell");
      }

      if (state.highlightedCells.some((entry) => entry.row === rowIndex && entry.col === colIndex)) {
        cell.classList.add("highlighted-line");
      }

      cell.setAttribute("aria-label", `Row ${rowIndex + 1} column ${colIndex + 1}`);
      cell.addEventListener("click", () => handleCellClick(rowIndex, colIndex));
      boardElement.appendChild(cell);
    });
  });
}

function render() {
  homeScreenElement.classList.toggle("hidden", state.screen !== "home");
  gameScreenElement.classList.toggle("hidden", state.screen !== "game");
  hudElement.classList.toggle("hidden", !isSinglePlayerMode() || state.screen !== "game");
  expansionPickerElement.classList.toggle("hidden", !state.pendingExpansionChoice || state.screen !== "game");

  if (state.screen === "game") {
    renderBoard();
    turnStatusElement.textContent = getTurnMessage();
    scoreValueElement.textContent = String(state.score);
    bestScoreValueElement.textContent = String(state.bestScore);
  }
}

function renderGameToText() {
  return JSON.stringify({
    screen: state.screen,
    mode: state.mode,
    status: getTurnMessage(),
    currentPlayer: state.currentPlayer,
    winner: state.winner,
    boardSize: {
      rows: state.board.length,
      cols: state.board[0].length,
    },
    score: state.score,
    bestScore: state.bestScore,
    isBotThinking: state.isBotThinking,
    modalOpen: state.modalOpen,
    board: state.board,
  });
}

window.render_game_to_text = renderGameToText;
window.advanceTime = () => render();
window.resetGame = () => resetRound({ preserveScreen: true });
window.__gameTest = {
  startMode,
  setState(patch) {
    if (patch.screen !== undefined) {
      state.screen = patch.screen;
    }
    if (patch.mode !== undefined) {
      state.mode = patch.mode;
    }
    if (patch.board) {
      state.board = patch.board.map((row) => [...row]);
    }
    if (patch.currentPlayer) {
      state.currentPlayer = patch.currentPlayer;
    }
    if (patch.winner !== undefined) {
      state.winner = patch.winner;
    }
    if (patch.score !== undefined) {
      state.score = patch.score;
    }
    if (patch.bestScore !== undefined) {
      state.bestScore = patch.bestScore;
    }
    if (patch.isBotThinking !== undefined) {
      state.isBotThinking = patch.isBotThinking;
    }
    if (patch.modalOpen !== undefined) {
      state.modalOpen = patch.modalOpen;
    }
    if (patch.newlyAddedCells !== undefined) {
      state.newlyAddedCells = patch.newlyAddedCells.map((entry) => ({ ...entry }));
    }
    if (patch.highlightedCells !== undefined) {
      state.highlightedCells = patch.highlightedCells.map((entry) => ({ ...entry }));
    }
    if (patch.scoredLineKeys !== undefined) {
      state.scoredLineKeys = [...patch.scoredLineKeys];
    }
    if (patch.expansionCount !== undefined) {
      state.expansionCount = patch.expansionCount;
    }
    if (patch.lastExpansionSide !== undefined) {
      state.lastExpansionSide = patch.lastExpansionSide;
    }
    if (patch.isResolvingLine !== undefined) {
      state.isResolvingLine = patch.isResolvingLine;
    }
    if (patch.pendingExpansionChoice !== undefined) {
      state.pendingExpansionChoice = patch.pendingExpansionChoice;
    }
    closeModal();
    closeInfoModal();
    render();
  },
  playMove(row, col, player) {
    applyMove(row, col, player);
  },
};

modeButtons.forEach((button) => {
  button.addEventListener("click", () => startMode(button.dataset.mode));
});

expansionButtons.forEach((button) => {
  button.addEventListener("click", () => chooseExpansionSide(button.dataset.side));
});

infoButton.addEventListener("click", openInfoModal);
closeInfoButton.addEventListener("click", closeInfoModal);
restartButton.addEventListener("click", () => {
  resetRound({ preserveScreen: true });
  render();
  maybeTriggerAutomatedTurn();
});
leaveButton.addEventListener("click", returnHome);
newGameButton.addEventListener("click", () => {
  closeModal();
  resetRound({ preserveScreen: true });
  render();
  maybeTriggerAutomatedTurn();
});

render();
