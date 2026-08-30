/**
 * Real-Time WebSocket Tic Tac Toe Client
 * Robust, Authoritative, Crash-Proof Client Architecture
 */

// DOM Elements
const indicator = document.getElementById('indicator');
const gameIndicator = document.getElementById('game-indicator');
const clientIdDisplay = document.getElementById('client-id');
const gameIdDisplay = document.getElementById('game-id');
const gameIdInput = document.getElementById('game-id-input');

const connectButton = document.getElementById('connect');
const disconnectButton = document.getElementById('disconnect');
const createGameButton = document.getElementById('create-game');
const joinGameButton = document.getElementById('join-game');
const leaveGameButton = document.getElementById('leave-game');
const copyGameIdButton = document.getElementById('copy-game-id');

const roomPlayers = document.getElementById('divPlayers');
const roomStatus = document.getElementById('room-status');
const gameStatus = document.getElementById('game-status');
const turnBadge = document.getElementById('turn-badge');

const startRoundButton = document.getElementById('start-local-game');
const resetRoundButton = document.getElementById('reset-local-game');
const resetScoreButton = document.getElementById('reset-score');

const scoreX = document.getElementById('score-x');
const scoreO = document.getElementById('score-o');
const scoreDraw = document.getElementById('score-draw');

const toastContainer = document.getElementById('toast-container');
const cells = Array.from(document.querySelectorAll('.cell'));

// Application State
const state = {
    ws: null,
    isConnected: false,
    clientId: null,
    game: null,
    myMark: null
};

// Toast Notifications
function showToast(message, type = 'info', duration = 3500) {
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';
    
    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-out');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, duration);
}

// WebSocket Connection
function connect() {
    if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) {
        return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host || 'localhost:8080';
    const wsUrl = `${protocol}//${host}`;

    try {
        state.ws = new WebSocket(wsUrl);
    } catch (err) {
        console.error('WebSocket initialization error:', err);
        showToast('Failed to initialize connection', 'error');
        return;
    }

    state.ws.onopen = () => {
        state.isConnected = true;
        console.log('WebSocket connected successfully');
        renderUI();
    };

    state.ws.onmessage = (event) => {
        let data;
        try {
            data = JSON.parse(event.data);
        } catch (e) {
            console.error('Failed to parse WebSocket message:', e, event.data);
            return;
        }
        handleMessage(data);
    };

    state.ws.onclose = () => {
        state.isConnected = false;
        state.clientId = null;
        state.game = null;
        state.myMark = null;
        console.log('WebSocket disconnected');
        renderUI();
    };

    state.ws.onerror = (err) => {
        console.error('WebSocket connection error:', err);
    };
}

function disconnect() {
    if (state.ws) {
        state.ws.close();
    }
}

function sendPayload(payload) {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
        showToast('You are not connected to the server.', 'error');
        return false;
    }
    state.ws.send(JSON.stringify(payload));
    return true;
}

// WebSocket Message Handler
function handleMessage(data) {
    console.log('Server message received:', data);

    switch (data.method) {
        case 'connect':
            state.clientId = data.clientId;
            showToast(`Connected as Client ID: ${state.clientId.substring(0, 8)}...`, 'success');
            renderUI();
            break;

        case 'create':
            state.game = data.game;
            state.myMark = 'X';
            if (gameIdInput) {
                gameIdInput.value = data.game.id;
            }
            showToast(`Room created! Code: ${data.game.id}`, 'success');
            // Auto copy to clipboard
            if (navigator.clipboard) {
                navigator.clipboard.writeText(data.game.id).catch(() => {});
            }
            renderUI();
            break;

        case 'join':
            state.game = data.game;
            const playerMe = state.game.clients.find(c => c.clientId === state.clientId);
            state.myMark = playerMe ? playerMe.mark : null;
            showToast(data.message || 'Joined room successfully!', 'success');
            renderUI();
            break;

        case 'play':
        case 'round_started':
            state.game = data.game;
            const me = state.game.clients.find(c => c.clientId === state.clientId);
            state.myMark = me ? me.mark : null;
            showToast(data.message || 'Round started!', 'info');
            renderUI();
            break;

        case 'move':
            state.game = data.game;
            renderUI();
            break;

        case 'reset_round':
            state.game = data.game;
            showToast('Board cleared. Start round when ready.', 'info');
            renderUI();
            break;

        case 'reset_score':
            state.game = data.game;
            showToast('Scores reset to 0.', 'info');
            renderUI();
            break;

        case 'player_left':
            state.game = data.game;
            showToast(data.message || 'Opponent left the room.', 'error');
            renderUI();
            break;

        case 'left_game':
            state.game = null;
            state.myMark = null;
            if (gameIdInput) gameIdInput.value = '';
            showToast(data.message || 'You left the room.', 'info');
            renderUI();
            break;

        case 'error':
            showToast(data.message || 'An error occurred.', 'error');
            break;

        default:
            console.warn('Unknown method received from server:', data.method);
    }
}

// UI Rendering Engine
function renderUI() {
    renderConnectionState();
    renderRoomState();
    renderGameBoard();
    renderScores();
}

function renderConnectionState() {
    if (state.isConnected && state.clientId) {
        clientIdDisplay.textContent = `Client ID: ${state.clientId}`;
        indicator.className = 'status-dot connected';
        indicator.title = 'Connected';
        connectButton.disabled = true;
        disconnectButton.disabled = false;
        createGameButton.disabled = false;
        joinGameButton.disabled = false;
    } else {
        clientIdDisplay.textContent = 'Client ID: Not connected';
        indicator.className = 'status-dot';
        indicator.title = 'Disconnected';
        connectButton.disabled = false;
        disconnectButton.disabled = true;
        createGameButton.disabled = true;
        joinGameButton.disabled = true;
    }
}

function renderRoomState() {
    if (state.game) {
        gameIdDisplay.textContent = `Game ID: ${state.game.id}`;
        leaveGameButton.disabled = false;
        copyGameIdButton.disabled = false;

        const playerCount = state.game.clients.length;

        if (playerCount === 2) {
            gameIndicator.className = 'status-dot connected';
            gameIndicator.title = 'Match Ready (2 Players)';
            roomStatus.textContent = '2/2 players connected. Ready to play!';
        } else {
            gameIndicator.className = 'status-dot waiting';
            gameIndicator.title = 'Waiting for opponent';
            roomStatus.textContent = 'Waiting for an opponent to join...';
        }

        // Render Players List
        roomPlayers.innerHTML = '';
        state.game.clients.forEach(c => {
            const item = document.createElement('div');
            item.className = 'player-item';

            const isYou = c.clientId === state.clientId;
            const isHost = c.clientId === state.game.hostId;
            const markClass = c.mark === 'X' ? 'mark-x' : 'mark-o';

            item.innerHTML = `
                <div class="player-item-left">
                    <span class="player-badge ${markClass}">${c.mark}</span>
                    <span class="player-id-text">${c.clientId.substring(0, 8)}...</span>
                </div>
                <div>
                    ${isHost ? '<span class="player-tag">Host</span> ' : ''}
                    ${isYou ? '<span class="player-tag you-tag">You</span>' : '<span class="player-tag">Opponent</span>'}
                </div>
            `;
            roomPlayers.appendChild(item);
        });

        // Controls state
        startRoundButton.disabled = playerCount < 2 || state.game.isRoundActive;
        resetRoundButton.disabled = false;
        resetScoreButton.disabled = false;
    } else {
        gameIdDisplay.textContent = 'Game ID: Not in a game';
        gameIndicator.className = 'status-dot';
        gameIndicator.title = 'Not in a game';
        leaveGameButton.disabled = true;
        copyGameIdButton.disabled = true;
        startRoundButton.disabled = true;
        resetRoundButton.disabled = true;
        resetScoreButton.disabled = true;
        roomStatus.textContent = state.isConnected ? 'Create or join a room to play.' : 'Not connected';

        roomPlayers.innerHTML = '<div class="player-empty">No players in room</div>';
    }
}

function renderGameBoard() {
    const game = state.game;

    if (!game) {
        turnBadge.className = 'turn-badge hidden';
        gameStatus.textContent = state.isConnected ? 'Create or join a room to begin.' : 'Connect to the server to begin.';
        cells.forEach((cell, i) => {
            cell.textContent = '';
            cell.className = 'cell';
            cell.disabled = true;
        });
        return;
    }

    const boardState = game.boardState || Array(9).fill('');
    const winningLine = game.winningLine || [];
    const isMyTurn = game.isRoundActive && (game.toPlay === state.clientId);

    // Update Turn Badge & Game Status
    if (game.winner) {
        turnBadge.className = 'turn-badge hidden';
        if (game.winner === state.myMark) {
            gameStatus.textContent = `🎉 Victory! You won this round!`;
        } else {
            gameStatus.textContent = `Round Over! Player ${game.winner} won.`;
        }
    } else if (game.isDraw) {
        turnBadge.className = 'turn-badge hidden';
        gameStatus.textContent = `It's a draw! Well played.`;
    } else if (game.isRoundActive) {
        if (isMyTurn) {
            turnBadge.className = 'turn-badge your-turn';
            turnBadge.textContent = `Your Turn (${state.myMark})`;
            gameStatus.textContent = `Your turn! Make your move.`;
        } else {
            const oppMark = state.myMark === 'X' ? 'O' : 'X';
            turnBadge.className = 'turn-badge opp-turn';
            turnBadge.textContent = `Opponent's Turn (${oppMark})`;
            gameStatus.textContent = `Waiting for opponent to move...`;
        }
    } else {
        turnBadge.className = 'turn-badge hidden';
        if (game.clients.length < 2) {
            gameStatus.textContent = `Waiting for an opponent to join. Share Game ID: ${game.id}`;
        } else {
            gameStatus.textContent = `Both players ready! Click 'Start Round' to begin.`;
        }
    }

    // Render cells
    cells.forEach((cell, idx) => {
        const val = boardState[idx] || '';
        cell.textContent = val;
        cell.className = 'cell';

        if (val === 'X') cell.classList.add('x');
        if (val === 'O') cell.classList.add('o');
        if (winningLine.includes(idx)) cell.classList.add('win');

        // Cell is clickable only if round is active, cell is empty, and it is local player's turn
        const canClick = game.isRoundActive && isMyTurn && val === '';
        cell.disabled = !canClick;
    });
}

function renderScores() {
    if (state.game && state.game.scores) {
        scoreX.textContent = String(state.game.scores.X || 0);
        scoreO.textContent = String(state.game.scores.O || 0);
        scoreDraw.textContent = String(state.game.scores.draw || 0);
    } else {
        scoreX.textContent = '0';
        scoreO.textContent = '0';
        scoreDraw.textContent = '0';
    }
}

// User Actions
function handleCellClick(index) {
    if (!state.game || !state.game.isRoundActive) return;
    if (state.game.toPlay !== state.clientId) return;
    if (state.game.boardState[index] !== '') return;

    sendPayload({
        method: 'move',
        clientId: state.clientId,
        gameId: state.game.id,
        moveIndex: index
    });
}

function handleCreateGame() {
    if (!state.clientId) {
        showToast('Please wait until connected to server.', 'error');
        return;
    }
    sendPayload({
        method: 'create',
        clientId: state.clientId
    });
}

function handleJoinGame() {
    if (!state.clientId) {
        showToast('Please wait until connected to server.', 'error');
        return;
    }
    const inputVal = gameIdInput.value.trim();
    if (!inputVal) {
        showToast('Please enter a Game ID to join.', 'error');
        gameIdInput.focus();
        return;
    }
    sendPayload({
        method: 'join',
        clientId: state.clientId,
        gameId: inputVal
    });
}

function handleLeaveGame() {
    if (!state.game) return;
    sendPayload({
        method: 'leave',
        clientId: state.clientId,
        gameId: state.game.id
    });
}

function handleCopyGameId() {
    const idToCopy = state.game ? state.game.id : (gameIdInput ? gameIdInput.value.trim() : '');
    if (!idToCopy) {
        showToast('No Game ID available to copy.', 'error');
        return;
    }

    if (navigator.clipboard) {
        navigator.clipboard.writeText(idToCopy).then(() => {
            showToast(`Copied Game ID: ${idToCopy}`, 'success');
        }).catch(() => {
            fallbackCopy(idToCopy);
        });
    } else {
        fallbackCopy(idToCopy);
    }
}

function fallbackCopy(text) {
    const tempInput = document.createElement('input');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
        document.execCommand('copy');
        showToast(`Copied Game ID: ${text}`, 'success');
    } catch (e) {
        showToast('Failed to copy. Please select and copy manually.', 'error');
    }
    document.body.removeChild(tempInput);
}

function handleStartRound() {
    if (!state.game) return;
    sendPayload({
        method: 'start_round',
        clientId: state.clientId,
        gameId: state.game.id
    });
}

function handleResetRound() {
    if (!state.game) return;
    sendPayload({
        method: 'reset_round',
        clientId: state.clientId,
        gameId: state.game.id
    });
}

function handleResetScore() {
    if (!state.game) return;
    sendPayload({
        method: 'reset_score',
        clientId: state.clientId,
        gameId: state.game.id
    });
}

// Event Listeners Registration
connectButton.addEventListener('click', connect);
disconnectButton.addEventListener('click', disconnect);
createGameButton.addEventListener('click', handleCreateGame);
joinGameButton.addEventListener('click', handleJoinGame);
leaveGameButton.addEventListener('click', handleLeaveGame);
copyGameIdButton.addEventListener('click', handleCopyGameId);

startRoundButton.addEventListener('click', handleStartRound);
resetRoundButton.addEventListener('click', handleResetRound);
resetScoreButton.addEventListener('click', handleResetScore);

gameIdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        handleJoinGame();
    }
});

cells.forEach((cell, index) => {
    cell.addEventListener('click', () => handleCellClick(index));
});

// Auto-connect on page load
connect();

// Export helper state for inspection/debugging if needed
window.__TTT_STATE__ = state;
