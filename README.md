# Night Shift

Night Shift is a single-player detective game in Russian. Solve a paper puzzle, investigate a mystery across eight chapters, and open a letter at the end. Play the included story as it is, or turn it into a gift with a personal letter and an optional video.

**Language** — The game, setup prompts, and printable clues are in Russian. This guide is in English.

## Play on your computer

1. Install [Node.js](https://nodejs.org/) 24 or later. [Download the game](https://github.com/levis-vr/night-shift/archive/refs/heads/main.zip) and extract the ZIP.
2. Open a terminal in the folder containing `package.json` and run these commands in order.

   ```sh
   npm ci
   npm start
   ```

3. Keep the terminal open. When you see **Игра** (Game), open the address next to it in a browser on the same computer.
4. Open the `password.txt` file listed in the terminal and use the password to sign in.
5. Follow the terminal link to `paper.html`. Open the three sheets in another tab or print them on A4 paper at 100% scale. Solve the puzzle to get a separate five-digit code. Each game has its own sheets, so use the set from your current game.

To take a break, save and exit the game, then press **Ctrl+C** in the terminal. Run `npm start` again to resume. If the port is busy, try `npm start -- --port 8896`.

## Make it a gift

After running `npm ci`, save your letter as a UTF-8 `.txt` file of up to 12,000 characters. You can also prepare an MP4 video using codecs the player's browser supports, such as H.264 video and AAC audio.

Run the setup wizard, then start a new game.

```sh
npm run setup
npm start -- --new
```

The wizard asks for these items in order.

1. The player's name as it should appear on the printed sheets.
2. The name to sign the invitation with.
3. The contact the player will compare on the printed card and in the finale.
4. The path to your letter on this computer.
5. The path to your optional video.

Press **Enter** at any prompt to use the default. Leave the video path blank to skip it. If you include a video, the player can start it manually below the letter.

Give the player the new sheets and password. They’ll need to play on the computer running the game. Earlier games keep their own settings. To resume one, replace `game-XXXXXX` with its folder name under `.work/demo/`.

```sh
npm start -- --resume game-XXXXXX
```

## Privacy and local files

Installing dependencies requires an internet connection. The game runs locally on `127.0.0.1`. Keep the server off the public internet. Anyone with access to the project files can read the letter and look up puzzle solutions.

| Location | Contents |
| --- | --- |
| `personalization.local.json` | Gift settings and letter text |
| `personal-assets/` | Local video files |
| `.work/` | Saved games, passwords, printable sheets, and build files |
| `private/` | Private files generated during the build |

Git ignores these paths, but zipping the entire project folder can include them. **Share a fresh download from GitHub** to keep your personal files private.

To remove all local games and settings, stop the server and delete the four items listed above. Original letters and videos stored outside the project folder will remain untouched.

## Development

The interface and game logic live in `src/`. The tools in `scripts/` build the game and printable sheets. The local server lives in `server/`. Source files and tests contain spoilers.

```sh
node start.mjs --new --check
npm test
```

The first command creates a new game and checks its materials without opening a network port. To include integration tests, set the `TEST_DEMO_GAMES` environment variable to the new game's `.work/demo/game-XXXXXX/runtime/games` directory before running `npm test`.
