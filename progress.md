Original prompt: Build a game of naughts and crosses, but if no one manages to get 3 in a row or column, another row or column is added to a random side, this continues until someone wins.

- Created a minimal static web app with `index.html`, `styles.css`, and `game.js`.
- Implemented alternating turns, three-in-a-row/column win detection, random-side board expansion on a full board, restart control, and browser testing hooks.
- Added a local `verify-game.js` Playwright check to cover both a direct win and a forced expansion path.
- Tightened the board layout after screenshot review so expanded grids remain visually compact.
- Restyled the site to a minimal black-and-white presentation with only the title, grid lines, and footer rules visible.
- Refreshed the interface with a polished dark panel layout, smaller title, top-right restart button, turn status text, bot-controlled `O`, and endgame modal with a `New Game` action.
- Updated `verify-game.js` to validate bot response behavior, board expansion, and the win modal without console errors.
- Expanded win detection to include diagonals, removed the surrounding panel so the title and board float directly on the page, centered the game area in the viewport, pinned restart to the top-right corner, and added expansion animations for new rows and columns.
- Shifted the game into a survival/score-chasing loop: title pinned to the top, live score and best score HUD in the top-left, info button next to restart, bottom text updated, player lines now flash for 1 second and award 100 points without ending the run, expansions award 10 points, and only a bot line ends the run with a score-focused modal that congratulates new high scores.
- Added a dedicated homepage with a blurred preview of the game behind the centered title and mode buttons, introduced Beginner/Normal/Hard single-player modes plus Two-Player and Simulate routes, and added a leave icon on the game screen to return to the homepage.
- Removed Beginner, made Normal pause on a full board so the player can choose the expansion side, and kept Hard on the existing random-expansion survival behavior.
