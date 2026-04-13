const indicator = document.getElementById('indicator');
const disconnectButton = document.getElementById('disconnect');
const connectButton = document.getElementById('connect');
const clientIdDisplay = document.getElementById('client-id');
const createGameButton = document.getElementById('create-game');
const joinGameButton = document.getElementById('join-game');
const joinGameDisplay = document.getElementById('game-id');
const joinGameInput = document.getElementById('game-id-input');
const gameIndicator = document.getElementById('game-indicator');
const divPlayers = document.getElementById('divPlayers');
const startLocalGameButton = document.getElementById('start-local-game');


const cell0 = document.querySelector('.cell[data-index="0"]');
const cell1 = document.querySelector('.cell[data-index="1"]');
const cell2 = document.querySelector('.cell[data-index="2"]');
const cell3 = document.querySelector('.cell[data-index="3"]');
const cell4 = document.querySelector('.cell[data-index="4"]');
const cell5 = document.querySelector('.cell[data-index="5"]');
const cell6 = document.querySelector('.cell[data-index="6"]');
const cell7 = document.querySelector('.cell[data-index="7"]');
const cell8 = document.querySelector('.cell[data-index="8"]');



let ws;
let clientId;
let gameId = null;
function connect() {
  ws = new WebSocket('ws://localhost:8080');
  ws.onopen = () => {
    indicator.style.backgroundColor = 'rgba(0,255,0,0.5)';
    console.log('WebSocket connection opened');
    // ws.send('hello'); // optional
  };
  ws.onmessage = message => { 
    const raw = message.data; 
    
    const data = JSON.parse(raw);
    console.log('Parsed: Received from server:', data);
    if (data.method === 'connect') {
        clientId = data.clientId
        console.log('Connected with clientId:', clientId);
        clientIdDisplay.textContent = `Client ID: ${clientId}`;
        };

    if (data.method === 'create'){
        gameId = data.game.id;
        joinGameInput.value = gameId;
    }

    if (data.method === 'join') {
        gameIndicator.style.backgroundColor = 'rgba(0,255,0,0.5)';
        const game = data.game;
        joinGameDisplay.textContent = `Game ID: ${game.id}`;

        while(divPlayers.firstChild) {
            divPlayers.removeChild(divPlayers.firstChild);
        }

        game.clients.forEach(element => {
            const d = document.createElement('div');
            d.textContent = `Player ${element.mark} : ${element.clientId}`;
            divPlayers.appendChild(d);
        });
        my_mark = game.clients.find(c => c.clientId === clientId)?.mark || null;
    }

    if (data.method === 'play') {
        //  start both of the clients' games at the same time
        startRound();
        activePlayer = data.ActivePlayer;
        setStatus(`Player ${activePlayer}'s turn`);

    }

    if (data.method === 'move') {
        boardState = data.boardState;
        activePlayer = data.ActivePlayer;
        setStatus(`Player ${activePlayer}'s turn`);
        renderBoard();
    }


    
}
ws.onclose = () => {np
    indicator.style.backgroundColor = 'rgba(255,0,0,0.5)';
    console.log('WebSocket connection closed');
    };

ws.onerror = err => console.error('WebSocket error', err);
}



connect();





disconnectButton.addEventListener('click', () => { if (ws && ws.readyState === WebSocket.OPEN) ws.close(); });
connectButton.addEventListener('click', () => { if (!ws || ws.readyState === WebSocket.CLOSED) connect(); });

createGameButton.addEventListener('click', e => {
    const payload = {
        "method": "create",
        "clientId": clientId
    }
    ws.send(JSON.stringify(payload))
})

joinGameButton.addEventListener('click', e => {

    if (gameId === null) {
        gameId = joinGameInput.value.trim();
    }

    const payload = {
        "method": "join",
        "clientId": clientId,
        "gameId": gameId
    }
    ws.send(JSON.stringify(payload))
});


startLocalGameButton.addEventListener('click', () => {
    const payload = {
        "method" : "play",
        "gameId": gameId,
        "clientId": clientId
    }
    ws.send(JSON.stringify(payload))
});



cell0.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 0
    }
    ws.send(JSON.stringify(payload));
});

cell1.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 1
    }
    ws.send(JSON.stringify(payload));
});

cell2.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 2
    }
    ws.send(JSON.stringify(payload));
});

cell3.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 3
    }
    ws.send(JSON.stringify(payload));
});

cell4.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 4
    }
    ws.send(JSON.stringify(payload));
});

cell5.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 5
    }
    ws.send(JSON.stringify(payload));
});

cell6.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 6
    }
    ws.send(JSON.stringify(payload));
});

cell7.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 7
    }
    ws.send(JSON.stringify(payload));
});

cell8.addEventListener('click', () => {
    const payload = {
        "method": "move",
        "clientId": clientId,
        "gameId": gameId,
        "moveIndex": 8
    }
    ws.send(JSON.stringify(payload));
});




