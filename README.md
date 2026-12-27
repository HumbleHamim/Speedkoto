# Speed Koto?

A typing speed test for English and Banglish: https://speedkoto.pages.dev

- **Free Write:** type anything. The clock pauses after 3 seconds without typing.
- **Practice:** type the given English or Banglish text.
- **Assisted button (phones):** on uses the phone's keyboard, off uses the built-in one.
- Results, graph, best scores and history are stored only in your browser.

## Run it
Open `index.html` in a browser. No build step.

## Deploy on Cloudflare Pages
1. Cloudflare dashboard, then Workers & Pages, then create a Pages project and import this Git repository.
2. Framework preset: None. Build command: empty. Output directory: `/`
3. Use the project name `speedkoto`.

## Add practice lines
Edit `texts.js`.

## Terminal version (Python)
The original command-line test is still here: `main.py` and `texts.txt`.

On Windows, first install curses support:

```bash
pip install windows-curses
```

Then run:

```bash
git clone https://github.com/HumbleHamim/Python-WPM-Typing-Test.git
cd Python-WPM-Typing-Test
python main.py
```
