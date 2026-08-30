const http = require('http');
const express = require('express');
const WebSocket = require('ws');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.use(express.static(__dirname));

const httpServer = http.createServer(app);

const webSocketServer = new WebSocket.Server({
    server: httpServer
});

const PORT = process.env.PORT || 8080;

httpServer.listen(PORT, () => {
    console.log(`Server is listening on port ${PORT}`);
});

// In-memory store for active clients and games
const clients = {};
const games = {};

const WIN_PATTERNS = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];

function generateId() {
    if (crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function checkWin(board) {
    for (const pattern of WIN_PATTERNS) {
        const [a, b, c] = pattern;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return {
                winner: board[a],
                winningLine: pattern
            };
        }
    }
    return null;
}

function isBoardFull(board) {
    return board.every(cell => cell === 'X' || cell === 'O');
}

function sanitizeGame(game) {
    if (!game) return null;
    return {
        id: game.id,
        hostId: game.hostId,
        clients: game.clients.map(c => ({
            clientId: c.clientId,
            mark: c.mark
        })),
        boardState: [...game.boardState],
        toPlay: game.toPlay,
        activePlayerMark: game.clients.find(c => c.clientId === game.toPlay)?.mark || null,
        isRoundActive: game.isRoundActive,
        winner: game.winner,
        winningLine: game.winningLine,
        isDraw: game.isDraw,
        scores: { ...game.scores }
    };
}

function sendToClient(clientId, payload) {
    const cl = clients[clientId];
    if (cl && cl.connection && cl.connection.readyState === WebSocket.OPEN) {
        try {
            cl.connection.send(JSON.stringify(payload));
        } catch (err) {
            console.error(`Error sending message to client ${clientId}:`, err.message);
        }
    }
}

function broadcastToGame(game, payload) {
    if (!game || !Array.isArray(game.clients)) return;
    game.clients.forEach(c => {
        sendToClient(c.clientId, payload);
    });
}

function handleLeaveGame(clientId) {
    const clientObj = clients[clientId];
    if (!clientObj || !clientObj.gameId) return;

    const gameId = clientObj.gameId;
    const game = games[gameId];
    clientObj.gameId = null;

    if (!game) return;

    // Remove client from game
    const leavingPlayerIndex = game.clients.findIndex(c => c.clientId === clientId);
    if (leavingPlayerIndex !== -1) {
        const leavingPlayer = game.clients[leavingPlayerIndex];
        game.clients.splice(leavingPlayerIndex, 1);

        // Pause / stop active round
        game.isRoundActive = false;
        game.toPlay = null;

        // If other players remain, notify them
        if (game.clients.length > 0) {
            broadcastToGame(game, {
                method: "player_left",
                message: `Player (${leavingPlayer.mark}) left the game. Waiting for a new opponent...`,
                game: sanitizeGame(game)
            });
        } else {
            // No players left, clean up room
            delete games[gameId];
        }
    }
}

webSocketServer.on('connection', (connection) => {
    const clientId = generateId();
    clients[clientId] = {
        id: clientId,
        connection: connection,
        gameId: null
    };

    console.log(`Client connected: ${clientId}`);

    // Send connection handshake
    sendToClient(clientId, {
        method: "connect",
        clientId: clientId
    });

    connection.on('close', () => {
        console.log(`Client disconnected: ${clientId}`);
        handleLeaveGame(clientId);
        delete clients[clientId];
    });

    connection.on('error', (err) => {
        console.error(`WebSocket connection error for client ${clientId}:`, err.message);
        handleLeaveGame(clientId);
        delete clients[clientId];
    });

    connection.on('message', (message) => {
        let data;
        try {
            data = JSON.parse(message);
        } catch (e) {
            console.error(`Invalid JSON received from client ${clientId}:`, e.message);
            sendToClient(clientId, {
                method: "error",
                message: "Invalid JSON format"
            });
            return;
        }

        const method = data.method;

        if (method === "create") {
            // If already in a game, leave first
            handleLeaveGame(clientId);

            const gameId = generateId().substring(0, 8); // Short user-friendly ID
            const newGame = {
                id: gameId,
                hostId: clientId,
                clients: [
                    {
                        clientId: clientId,
                        mark: "X"
                    }
                ],
                boardState: ["", "", "", "", "", "", "", "", ""],
                toPlay: null,
                isRoundActive: false,
                winner: null,
                winningLine: [],
                isDraw: false,
                scores: { X: 0, O: 0, draw: 0 },
                nextStarter: "X"
            };

            games[gameId] = newGame;
            clients[clientId].gameId = gameId;

            console.log(`Game created: ${gameId} by host: ${clientId}`);

            sendToClient(clientId, {
                method: "create",
                game: sanitizeGame(newGame),
                message: "Game created successfully. Share the Game ID with an opponent."
            });
            return;
        }

        if (method === "join") {
            const rawGameId = data.gameId ? String(data.gameId).trim() : "";
            if (!rawGameId) {
                sendToClient(clientId, {
                    method: "error",
                    code: "INVALID_GAME_ID",
                    message: "Please enter a valid Game ID."
                });
                return;
            }

            const game = games[rawGameId];
            if (!game) {
                sendToClient(clientId, {
                    method: "error",
                    code: "GAME_NOT_FOUND",
                    message: `Game room "${rawGameId}" does not exist.`
                });
                return;
            }

            // If already in this game, just resend game state
            const alreadyInGame = game.clients.some(c => c.clientId === clientId);
            if (alreadyInGame) {
                sendToClient(clientId, {
                    method: "join",
                    game: sanitizeGame(game),
                    message: "Reconnected to room."
                });
                return;
            }

            if (game.clients.length >= 2) {
                sendToClient(clientId, {
                    method: "error",
                    code: "GAME_FULL",
                    message: "Game room is already full (max 2 players)."
                });
                return;
            }

            // Leave any prior game before joining new one
            handleLeaveGame(clientId);

            // Assign mark: if X is taken, assign O, otherwise X
            const existingMark = game.clients[0] ? game.clients[0].mark : null;
            const newMark = existingMark === "X" ? "O" : "X";

            game.clients.push({
                clientId: clientId,
                mark: newMark
            });

            clients[clientId].gameId = game.id;
            console.log(`Client ${clientId} joined game ${game.id} as ${newMark}`);

            broadcastToGame(game, {
                method: "join",
                game: sanitizeGame(game),
                message: `Player (${newMark}) joined the room.`
            });
            return;
        }

        if (method === "play" || method === "start_round") {
            const gameId = clients[clientId]?.gameId || data.gameId;
            const game = games[gameId];

            if (!game) {
                sendToClient(clientId, {
                    method: "error",
                    code: "GAME_NOT_FOUND",
                    message: "Game not found. Please create or join a room first."
                });
                return;
            }

            if (game.clients.length < 2) {
                sendToClient(clientId, {
                    method: "error",
                    code: "WAITING_FOR_PLAYERS",
                    message: "Waiting for a second player to join before starting."
                });
                return;
            }

            // Reset board state for a new round
            game.boardState = ["", "", "", "", "", "", "", "", ""];
            game.winner = null;
            game.winningLine = [];
            game.isDraw = false;
            game.isRoundActive = true;

            // X always moves first
            const playerX = game.clients.find(c => c.mark === "X");
            game.toPlay = playerX ? playerX.clientId : game.clients[0].clientId;

            console.log(`Starting round in game ${game.id}. Turn: ${game.toPlay}`);

            broadcastToGame(game, {
                method: "play",
                game: sanitizeGame(game),
                ActivePlayer: game.toPlay,
                activePlayer: game.toPlay,
                boardState: game.boardState,
                message: "Round started! Player X's turn."
            });
            return;
        }

        if (method === "move") {
            const gameId = clients[clientId]?.gameId || data.gameId;
            const game = games[gameId];

            if (!game) {
                sendToClient(clientId, {
                    method: "error",
                    code: "GAME_NOT_FOUND",
                    message: "Game not found."
                });
                return;
            }

            if (!game.isRoundActive) {
                sendToClient(clientId, {
                    method: "error",
                    code: "ROUND_NOT_ACTIVE",
                    message: "Round is not active. Click 'Start Round' to begin."
                });
                return;
            }

            if (game.toPlay !== clientId) {
                sendToClient(clientId, {
                    method: "error",
                    code: "NOT_YOUR_TURN",
                    message: "It is not your turn."
                });
                return;
            }

            const moveIndex = Number(data.moveIndex);
            if (!Number.isInteger(moveIndex) || moveIndex < 0 || moveIndex > 8) {
                sendToClient(clientId, {
                    method: "error",
                    code: "INVALID_MOVE",
                    message: "Invalid move index."
                });
                return;
            }

            if (game.boardState[moveIndex] !== "") {
                sendToClient(clientId, {
                    method: "error",
                    code: "CELL_OCCUPIED",
                    message: "This cell is already occupied."
                });
                return;
            }

            const player = game.clients.find(c => c.clientId === clientId);
            if (!player) {
                sendToClient(clientId, {
                    method: "error",
                    code: "PLAYER_NOT_IN_GAME",
                    message: "Player not registered in this game."
                });
                return;
            }

            // Apply move
            game.boardState[moveIndex] = player.mark;

            // Check win/draw
            const winResult = checkWin(game.boardState);
            if (winResult) {
                game.isRoundActive = false;
                game.winner = winResult.winner;
                game.winningLine = winResult.winningLine;
                game.scores[winResult.winner] = (game.scores[winResult.winner] || 0) + 1;
                game.toPlay = null;

                console.log(`Game ${game.id} won by ${winResult.winner}`);
            } else if (isBoardFull(game.boardState)) {
                game.isRoundActive = false;
                game.isDraw = true;
                game.scores.draw = (game.scores.draw || 0) + 1;
                game.toPlay = null;

                console.log(`Game ${game.id} ended in a draw`);
            } else {
                // Switch turn to opponent
                const nextPlayer = game.clients.find(c => c.clientId !== clientId);
                game.toPlay = nextPlayer ? nextPlayer.clientId : null;
            }

            broadcastToGame(game, {
                method: "move",
                game: sanitizeGame(game),
                boardState: game.boardState,
                ActivePlayer: game.toPlay,
                activePlayer: game.toPlay
            });
            return;
        }

        if (method === "reset_round") {
            const gameId = clients[clientId]?.gameId || data.gameId;
            const game = games[gameId];
            if (!game) return;

            game.boardState = ["", "", "", "", "", "", "", "", ""];
            game.winner = null;
            game.winningLine = [];
            game.isDraw = false;
            game.isRoundActive = false;
            game.toPlay = null;

            broadcastToGame(game, {
                method: "reset_round",
                game: sanitizeGame(game),
                message: "Round reset by player."
            });
            return;
        }

        if (method === "reset_score") {
            const gameId = clients[clientId]?.gameId || data.gameId;
            const game = games[gameId];
            if (!game) return;

            game.scores = { X: 0, O: 0, draw: 0 };

            broadcastToGame(game, {
                method: "reset_score",
                game: sanitizeGame(game),
                message: "Scores reset."
            });
            return;
        }

        if (method === "leave") {
            handleLeaveGame(clientId);
            sendToClient(clientId, {
                method: "left_game",
                message: "You left the game."
            });
            return;
        }
    });
});
