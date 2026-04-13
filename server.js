const http = require('http');
const express = require('express');
const WebSocket = require('ws');


const app = express();
app.use(express.static(__dirname));

const httpServer = http.createServer(app);

const webSocketServer = new WebSocket.Server({
    server: httpServer
});


httpServer.listen(8080, () => {
    console.log('Server is listening on port 8080');
})

let client = {};
let games = {};

function guid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}


webSocketServer.on('connection', connection => {
    // Handle the WebSocket connection


    connection.onclose = () => {
        console.log(`Client: ${clientId} disconnected`);
        delete client[clientId];
    };
    connection.on('message', message => {
        const raw = message
        const data = JSON.parse(raw)
       if (data.method === "create"){
        const clientId = data.clientId;
        const gameId = guid();
        games[gameId] = {
            "id": gameId,
            "clients": [],
            "boardState": ["", "", "", "", "", "", "", "", ""],
            "toPlay": ""
        }

        const payload = {
            "method": "create",
            "game": games[gameId]
        }
        
        const con = client[clientId].connection;
        con.send(JSON.stringify(payload))
       }
       if (data.method === "join"){
        const clientId = data.clientId;
        const gameId = data.gameId;
        const game = games[gameId];
        if (game.clients.length > 2) {
            // Game is full
            return;
       }

       const mark = {"0": "x", "1": "o"}[game.clients.length]
       game.clients.push({
        "clientId": clientId,
        "mark": mark
       });

       const payload = {
        "method": "join",
        "game": game
       }

       game.clients.forEach(c => {
        client[c.clientId].connection.send(JSON.stringify(payload))
    })
}
        if (data.method === "play"){
            const clientId = data.clientId;
            const gameId = data.gameId;
            const game = games[gameId];
            game.toPlay = clientId
            const payload = {
                "method": "play",
                "ActivePlayer": game.toPlay

            }
            game.clients.forEach(c => {
                    client[c.clientId].connection.send(JSON.stringify(payload))
            })
        }

        if (data.method === "move"){
            const clientId = data.clientId;
            const gameId = data.gameId;
            const moveIndex = data.moveIndex;
            const game = games[gameId];
            const playerMark = game.clients.find(c => c.clientId === clientId)?.mark || null;
            if (game.toPlay !== clientId || game.boardState[moveIndex] !== "") {
                // Not this player's turn or cell is already occupied
                return;
            }
            game.boardState[moveIndex] = playerMark;
            game.toPlay = game.clients.find(c => c.clientId !== clientId)?.clientId || null; // Switch turn to the other player

            const payload = {
                "method": "move",
                "boardState": game.boardState,
                "activePlayer": game.toPlay
            }
            game.clients.forEach(c => {
                client[c.clientId].connection.send(JSON.stringify(payload))
            })
        }



});

    const clientId = guid();
    client[clientId] = {
        connection: connection
    };

    const payload = {
        "method": "connect",
        "clientId": `${clientId}`
    }
    connection.send( JSON.stringify(payload));

    
});

