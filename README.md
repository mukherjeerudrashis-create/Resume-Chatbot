# Resume-Chatbot

Ask questions about Rudrashis Mukherjee's résumé or explore the 12-page interactive portfolio. The chat uses a saved JSON profile generated from the included PDF. The illustrated book has separate, editable pages for the profile, education, skills, projects, hackathons and certifications.

[Live site](https://resume-chatbot-iota.vercel.app/) · [Quick start](#quick-start) · [How it works](#how-it-works)

[![Landing page with links to the chatbot and interactive résumé](docs/landing.png)](docs/landing.png?raw=true)

## Screenshots

These screenshots show Rudrashis Mukherjee's portfolio and a live chat about his résumé. Select any screenshot to open the full-resolution PNG (3840 × 2400).

| Chat with my CV | Explore a project |
| --- | --- |
| [![Chat response about Rudrashis's projects](docs/chat.png)](docs/chat.png?raw=true) | [![Interactive portfolio with project images and annotations](docs/visualizer.png)](docs/visualizer.png?raw=true) |

## Quick start

Use Python 3.14, [uv](https://docs.astral.sh/uv/), Node.js with npm and a [Groq API key](https://console.groq.com/keys). The project was tested with Node.js 24.

```sh
git clone https://github.com/mukherjeerudrashis-create/Resume-Chatbot.git
cd Resume-Chatbot
uv sync --locked
npm ci
npm run build
```

The chat uses `backend/resume.json` out of the box. Set `GROQ_API_KEY` in your environment or copy `.env.example` to `.env` and fill in your key. Run the server from the project root.

```sh
uv run --locked python -m uvicorn backend.main:app --host 127.0.0.1 --port 8002
```

Open [the landing page](http://127.0.0.1:8002/). Choose **Chat with my CV** and ask “What did you build with Streamlit?” To browse the book, choose **Initiate visualizer**, open the folder and select a section or drag a page corner.

## How it works

1. After you replace `backend/Resume.pdf`, run `uv run python -m backend.main` from the repository root. This sends the extracted text to Groq once, validates the result with Pydantic and overwrites `backend/resume.json`. Review the generated details against the PDF and commit both files together.
2. For each question, FastAPI loads the saved JSON into the same Pydantic model. A single call to `openai/gpt-oss-120b` generates the answer.
3. The React chat renders streamed words. The book supports keyboard navigation, animated annotations and expandable project images.

Both endpoints accept `{"question":"What are your top skills?"}`. Try them in the [local API docs](http://127.0.0.1:8002/docs).

| Endpoint | Response |
| --- | --- |
| `POST /chat` | JSON with an `answer` field |
| `POST /chat/stream` | Newline-delimited JSON with `text` chunks followed by `done` or `error` |

## Privacy and customization

- Each question sends the saved profile and your question to Groq. Use only information you intend to share. Groq usage limits and charges may apply.
- Both the PDF and JSON are tracked by Git. Review changes before committing a replacement. For a fictional test profile, use a local copy of `examples/sample.pdf`. Scanned images require OCR first.
- Edit `src/resumePages.jsx`, `src/visualizer.jsx` and `frontend/visualizer.html` to customize the book. Replace the portrait in `frontend/landing.html` before using it for your own portfolio. Everything under `frontend/` is served to browsers.
- Run `npm run build` after editing React source. Generated bundles and local environment files are ignored by Git.
- The API has no authentication or rate limiting. Review the information exposed by the UI and model before hosting your own copy.

## Deploying on Vercel

Use the repository root and the FastAPI preset. Set `GROQ_API_KEY` in the project's environment settings. The build installs the locked npm dependencies and bundles the frontend. The public pages use `/`, `/chat` and `/visualizer`. The two chat API endpoints accept POST requests as described above.

## Credits

The original Python backend handles résumé parsing and question answering. The frontend and streaming integration were developed with AI assistance. Motion references include [Bencho](https://bencho.dev/licence), [Design Bookmark](https://designbookmark.com/motion/streaming-reply) and [Libraries.dev](https://libraries.dev/). The bundled Transitions.dev effects retain their [license](src/vendor/transitions/LICENSE.txt).
