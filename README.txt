WAR WORD BATTLE V3 — FULL AI + RENDER PACKAGE

This package restores the AI Edition features into a Render-ready project.

Included:
- Original learning modes, word cards, quiz, dictionary, results and level test
- AI BOT with Beginner, Normal, Advanced, Expert and Master AI difficulty
- Separate Shop and Inventory pages
- Token, XP, Sila, 2x Token and Jon damlamasi items
- AI battle HP bars, damage animations and consumable items
- Theme presets and custom accent/background/text colors in Settings
- Online multiplayer room server using WebSocket
- Existing word database (132 entries)

LOCAL RUN:
1. Install Node.js 18 or newer.
2. Open this folder in terminal.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:3000

RENDER:
- Create a Web Service and connect the GitHub repository.
- Runtime: Node
- Root Directory: leave blank if these files are at repository root.
- Build Command: npm install
- Start Command: npm start
- Node version: 18 or newer

IMPORTANT LIMITATIONS:
- Player profile, tokens, XP and inventory are currently stored in browser localStorage, not a central database.
- AI BOT runs locally in the browser; it does not require a separate AI API.
- Online multiplayer room state is held in server memory and resets when the service restarts.
- This is a restored feature-complete prototype, not yet a production-secure commercial release. Add authentication, persistent database, server-authoritative rewards, anti-cheat, rate limits and moderation before accepting payments or launching publicly.
- Word database currently contains 132 entries; 1000+ words have not yet been added.
