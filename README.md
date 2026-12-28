# Speed Koto?

A typing speed test for English and Banglish. Try it at https://speedkoto.pages.dev

- **Free Write:** type anything. The clock pauses after 3 seconds without typing.
- **Practice:** type the given English or Banglish text.
- **Assisted button (phones):** on uses the phone's keyboard, off uses the built-in one.
- Results, graph, best scores and history are stored only in your browser.
- **Leaderboard (Free Write only):** top 100. Only the name, score and keyboard type are sent, never the text you type.
  Uses a Pages Function (`functions/api/leaderboard.js`) and a D1 database bound as `DB`.

## Run it
Open `index.html` in a browser. No build step.

## Deploy on Cloudflare Pages
1. Cloudflare dashboard, then Workers & Pages, then create a Pages project and import this Git repository.
2. Framework preset: None. Build command: empty. Output directory: `/`
3. Use the project name `speedkoto`.

## Add practice lines
Edit `texts.js`.

