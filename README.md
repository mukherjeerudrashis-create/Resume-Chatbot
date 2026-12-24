# Resume-Chatbot

Ask questions about a PDF résumé or browse an illustrated portfolio. The chat reads a local PDF for every question. The interactive book uses a separate set of editable pages.

[Quick start](#quick-start) · [How it works](#how-it-works)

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

The included PDF is fictional so you can test the chat with sample data. The interactive book shows my portfolio independently of the PDF. For a fresh clone, copy the files using the commands for your shell. Skip a copy if the destination already exists.

**PowerShell**

```powershell
Copy-Item .env.example .env
Copy-Item examples/sample.pdf backend/Resume.pdf
```

**macOS or Linux**

```sh
cp -n .env.example .env
cp -n examples/sample.pdf backend/Resume.pdf
```

Set `GROQ_API_KEY` in the root `.env` file or your environment. Then run the server from the project root.

```sh
uv run --locked python -m uvicorn backend.main:app --host 127.0.0.1 --port 8002
```

Open [the landing page](http://127.0.0.1:8002/frontend/landing.html). Choose **Chat with my CV** and ask “What did you build with Streamlit?” To browse the book, choose **Initiate visualizer**, open the folder and select a section or drag a page corner.

## How it works

1. FastAPI validates the question. The backend reads `backend/Resume.pdf` with pypdf.
2. Groq runs `openai/gpt-oss-120b` to extract structured information. Pydantic validates the returned JSON.
3. A second model call uses the parsed profile to answer the question. The prompt asks the model to acknowledge missing details. Check important answers against the source document.
4. The React chat renders streamed words. The book supports keyboard navigation, animated annotations and expandable project images.

Both endpoints accept `{"question":"What are your top skills?"}`. Try them in the [local API docs](http://127.0.0.1:8002/docs).

| Endpoint | Response |
| --- | --- |
| `POST /chat` | JSON with an `answer` field |
| `POST /chat/stream` | Newline-delimited JSON with `text` chunks followed by `done` or `error` |

## Privacy and customization

- Each question sends the extracted résumé text to Groq for parsing, followed by the parsed profile and your question for answering. Use only information you intend to share. Groq usage limits and charges may apply.
- Replace the local `backend/Resume.pdf` with a text-based PDF. Leave `examples/sample.pdf` fictional. Scanned images require OCR first.
- Edit `src/resumePages.jsx`, `src/visualizer.jsx` and `frontend/visualizer.html` to customize the book. Replace the portrait in `frontend/landing.html` before using it for your own portfolio. Everything under `frontend/` is served to browsers.
- Run `npm run build` after editing React source. Generated bundles, local credentials and the runtime PDF are ignored by Git.
- This is a local demo. The API has no authentication or rate limiting. Add access controls and review the information exposed by the UI and model before hosting it.

## Credits

The original Python backend handles résumé parsing and question answering. The frontend and streaming integration were developed with AI assistance. Motion references include [Bencho](https://bencho.dev/licence), [Design Bookmark](https://designbookmark.com/motion/streaming-reply) and [Libraries.dev](https://libraries.dev/). The bundled Transitions.dev effects retain their [license](src/vendor/transitions/LICENSE.txt).
