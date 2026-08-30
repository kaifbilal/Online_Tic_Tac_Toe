/**
 * Tic Tac Toe Arena - Helper & Compatibility Layer
 * Provides auxiliary game utilities and backwards-compatible global helpers.
 */

(function () {
    // Expose helpers safely on window if needed for tests or extensions
    window.TTT = {
        WIN_PATTERNS: [
            [0, 1, 2],
            [3, 4, 5],
            [6, 7, 8],
            [0, 3, 6],
            [1, 4, 7],
            [2, 5, 8],
            [0, 4, 8],
            [2, 4, 6]
        ],

        checkWinner: function (board) {
            for (const pattern of this.WIN_PATTERNS) {
                const [a, b, c] = pattern;
                if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                    return {
                        winner: board[a],
                        pattern: pattern
                    };
                }
            }
            return null;
        }
    };
})();
