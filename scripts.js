const winPatterns = [
	[0, 1, 2],
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6],
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8],
	[2, 4, 6]
];

const board = document.getElementById("board");
const cells = Array.from(document.querySelectorAll(".cell"));
const gameStatus = document.getElementById("game-status");

const resetRoundBtn = document.getElementById("reset-local-game");
const resetScoreBtn = document.getElementById("reset-score");

const scoreX = document.getElementById("score-x");
const scoreO = document.getElementById("score-o");
const scoreDraw = document.getElementById("score-draw");

const roomPlayers = document.getElementById("divPlayers");
const roomStatus = document.getElementById("room-status");
const gameIdText = document.getElementById("game-id");
const clientIdText = document.getElementById("client-id");

const state = {
	boardState: Array(9).fill(""),
	activePlayer: null,
	myMark: null,
	isRoundActive: false,
	winningLine: [],
	lastFinishedKey: "",
	scores: {
		X: 0,
		O: 0,
		draw: 0
	}
};

function normalizeMark(value) {
	if (typeof value !== "string") {
		return null;
	}

	const normalized = value.trim().toUpperCase();
	if (normalized === "X" || normalized === "O") {
		return normalized;
	}

	return null;
}

function normalizeBoard(nextBoard) {
	const incoming = Array.isArray(nextBoard) ? nextBoard.slice(0, 9) : [];
	while (incoming.length < 9) {
		incoming.push("");
	}

	return incoming.map((cell) => normalizeMark(cell) || "");
}

function parsePlayerRow(text) {
	const match = String(text || "").match(/^Player\s+([XO])\s*:\s*(.+)$/i);
	if (!match) {
		return null;
	}

	return {
		mark: normalizeMark(match[1]),
		clientId: match[2].trim()
	};
}

function getCurrentClientId() {
	if (!clientIdText) {
		return null;
	}

	const content = String(clientIdText.textContent || "").trim();
	const prefix = "Client ID:";
	if (!content.toLowerCase().startsWith(prefix.toLowerCase())) {
		return null;
	}

	const id = content.slice(prefix.length).trim();
	if (!id || id.toLowerCase() === "not connected") {
		return null;
	}

	return id;
}

function getMarkByClientId(clientId) {
	if (!clientId || !roomPlayers) {
		return null;
	}

	for (const row of Array.from(roomPlayers.children)) {
		const parsed = parsePlayerRow(row.textContent);
		if (parsed && parsed.clientId === clientId) {
			return parsed.mark;
		}
	}

	return null;
}

function resolveMyMark() {
	if (state.myMark) {
		return state.myMark;
	}

	const inferred = getMarkByClientId(getCurrentClientId());
	if (inferred) {
		state.myMark = inferred;
	}

	return state.myMark;
}

function inferTurnMarkFromBoard() {
	const xCount = state.boardState.filter((value) => value === "X").length;
	const oCount = state.boardState.filter((value) => value === "O").length;

	if (xCount === oCount) {
		return "X";
	}

	if (xCount === oCount + 1) {
		return "O";
	}

	return null;
}

function resolveTurnMark() {
	const directMark = normalizeMark(state.activePlayer);
	if (directMark) {
		return directMark;
	}

	if (typeof state.activePlayer === "string" && state.activePlayer.trim() !== "") {
		const mapped = getMarkByClientId(state.activePlayer.trim());
		if (mapped) {
			return mapped;
		}
	}

	return inferTurnMarkFromBoard();
}

function isMyTurn() {
	const myMark = resolveMyMark();
	const turnMark = resolveTurnMark();
	return Boolean(state.isRoundActive && myMark && turnMark && myMark === turnMark);
}

function setStatus(message) {
	if (!gameStatus) {
		return;
	}

	gameStatus.textContent = String(message);
}

function renderScores() {
	if (scoreX) {
		scoreX.textContent = String(state.scores.X);
	}
	if (scoreO) {
		scoreO.textContent = String(state.scores.O);
	}
	if (scoreDraw) {
		scoreDraw.textContent = String(state.scores.draw);
	}
}

function getWinnerPattern() {
	return winPatterns.find((pattern) => {
		const first = state.boardState[pattern[0]];
		return first !== "" && pattern.every((idx) => state.boardState[idx] === first);
	});
}

function evaluateRoundResult() {
	const winnerPattern = getWinnerPattern();
	const snapshot = state.boardState.join("");

	if (winnerPattern) {
		const winnerMark = state.boardState[winnerPattern[0]];
		state.winningLine = winnerPattern.slice();
		state.isRoundActive = false;

		const finishKey = "W:" + winnerMark + ":" + snapshot;
		if (state.lastFinishedKey !== finishKey) {
			state.scores[winnerMark] += 1;
			state.lastFinishedKey = finishKey;
			renderScores();
		}

		return {
			winnerMark: winnerMark
		};
	}

	const isDraw = state.boardState.every((value) => value !== "");
	if (isDraw) {
		state.winningLine = [];
		state.isRoundActive = false;

		const finishKey = "D:" + snapshot;
		if (state.lastFinishedKey !== finishKey) {
			state.scores.draw += 1;
			state.lastFinishedKey = finishKey;
			renderScores();
		}

		return {
			draw: true
		};
	}

	state.winningLine = [];
	if (state.boardState.every((value) => value === "")) {
		state.lastFinishedKey = "";
	}

	return null;
}

function getStatusMessage(roundResult) {
	if (roundResult && roundResult.winnerMark) {
		return resolveMyMark() === roundResult.winnerMark
			? "You win this round."
			: "Player " + roundResult.winnerMark + " wins this round.";
	}

	if (roundResult && roundResult.draw) {
		return "Draw. Start a new round.";
	}

	if (!state.isRoundActive) {
		return "Press Start Round to begin.";
	}

	const myMark = resolveMyMark();
	if (!myMark) {
		return "Waiting for your player mark...";
	}

	const turnMark = resolveTurnMark();
	if (!turnMark) {
		return "Waiting for turn data from server...";
	}

	if (myMark === turnMark) {
		return "Your turn (" + myMark + ").";
	}

	return "Opponent turn (" + turnMark + ").";
}

function renderBoard() {
	const roundResult = evaluateRoundResult();
	const myTurn = isMyTurn();

	cells.forEach((cell, idx) => {
		const value = state.boardState[idx] || "";

		cell.textContent = value;
		cell.classList.remove("x", "o", "win");

		if (value === "X") {
			cell.classList.add("x");
		}
		if (value === "O") {
			cell.classList.add("o");
		}
		if (state.winningLine.indexOf(idx) !== -1) {
			cell.classList.add("win");
		}

		const canPlayCell = state.isRoundActive && !roundResult && myTurn && value === "";
		cell.disabled = !canPlayCell;
	});

	setStatus(getStatusMessage(roundResult));
}

function resetRoundState() {
	state.boardState = Array(9).fill("");
	state.winningLine = [];
	state.lastFinishedKey = "";
	state.activePlayer = "X";
}

function startRound() {
	resetRoundState();
	state.isRoundActive = true;
	renderBoard();
}

function resetScore() {
	state.scores.X = 0;
	state.scores.O = 0;
	state.scores.draw = 0;
	renderScores();
}

function updateRoomMeta() {
	if (!roomStatus || !roomPlayers || !gameIdText) {
		return;
	}

	const count = roomPlayers.children.length;
	const gameIdTextValue = String(gameIdText.textContent || "").toLowerCase();
	const inRoom = gameIdTextValue.includes("game id:") && !gameIdTextValue.includes("not in a game");

	if (!inRoom) {
		roomStatus.textContent = "Create or join a room to play online.";
		renderBoard();
		return;
	}

	if (count === 0) {
		roomStatus.textContent = "Room created. Waiting for opponent...";
	} else if (count === 1) {
		roomStatus.textContent = "1 player in room. Waiting for one more.";
	} else {
		roomStatus.textContent = count + " players in room. Match ready.";
	}

	resolveMyMark();
	renderBoard();
}

function guardCellClick(event) {
	const index = Number(event.currentTarget.dataset.index);
	const value = state.boardState[index] || "";

	if (!state.isRoundActive || !isMyTurn() || value !== "") {
		event.preventDefault();
		event.stopImmediatePropagation();
	}
}

function defineSharedState() {
	Object.defineProperty(window, "my_mark", {
		get: function () {
			return state.myMark;
		},
		set: function (nextMark) {
			const normalized = normalizeMark(nextMark);
			if (!normalized) {
				return;
			}

			if (state.myMark && state.myMark !== normalized) {
				console.warn("my_mark is locked for this screen:", state.myMark);
				return;
			}

			state.myMark = normalized;
			renderBoard();
		},
		configurable: true
	});

	Object.defineProperty(window, "activePlayer", {
		get: function () {
			return state.activePlayer;
		},
		set: function (nextPlayer) {
			const asMark = normalizeMark(nextPlayer);
			if (asMark) {
				state.activePlayer = asMark;
			} else if (typeof nextPlayer === "string" && nextPlayer.trim() !== "") {
				const byId = getMarkByClientId(nextPlayer.trim());
				state.activePlayer = byId || nextPlayer.trim();
			} else {
				state.activePlayer = inferTurnMarkFromBoard();
			}

			if (state.activePlayer) {
				state.isRoundActive = true;
			}

			renderBoard();
		},
		configurable: true
	});

	Object.defineProperty(window, "boardState", {
		get: function () {
			return state.boardState;
		},
		set: function (nextBoard) {
			state.boardState = normalizeBoard(nextBoard);

			if (state.boardState.some((value) => value !== "")) {
				state.isRoundActive = true;
			}

			if (state.boardState.every((value) => value === "")) {
				state.winningLine = [];
				state.lastFinishedKey = "";
			}

			renderBoard();
		},
		configurable: true
	});
}

defineSharedState();
window.setStatus = setStatus;
window.renderBoard = renderBoard;
window.startRound = startRound;

cells.forEach((cell) => {
	cell.addEventListener("click", guardCellClick, true);
});

if (resetRoundBtn) {
	resetRoundBtn.addEventListener("click", () => {
		resetRoundState();
		state.isRoundActive = false;
		renderBoard();
		setStatus("Round cleared. Press Start Round.");
	});
}

if (resetScoreBtn) {
	resetScoreBtn.addEventListener("click", () => {
		resetScore();
		resetRoundState();
		state.isRoundActive = false;
		renderBoard();
		setStatus("Scores reset. Press Start Round.");
	});
}

if (roomPlayers) {
	const roomObserver = new MutationObserver(updateRoomMeta);
	roomObserver.observe(roomPlayers, { childList: true, subtree: true });
}

if (gameIdText) {
	const gameIdObserver = new MutationObserver(updateRoomMeta);
	gameIdObserver.observe(gameIdText, { childList: true, subtree: true, characterData: true });
}

if (clientIdText) {
	const clientIdObserver = new MutationObserver(updateRoomMeta);
	clientIdObserver.observe(clientIdText, { childList: true, subtree: true, characterData: true });
}

renderScores();
renderBoard();
updateRoomMeta();

if (!board) {
	console.error("Board element missing: #board");
}
