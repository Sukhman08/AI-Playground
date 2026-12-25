# AI Playground

A lightweight, static browser UI for chatting with OpenAI-compatible APIs and Google Gemini using your own API keys. There is no backend, build step, or package install—just HTML, CSS, and vanilla JavaScript.

## Quick Start

Serve the repository folder over a local HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser, click the gear icon to open **Settings**, choose a provider, and enter your API key (plus the base URL if using an OpenAI-compatible endpoint).

## Supported Providers

- **OpenAI-Compatible** — Works with OpenAI (`https://api.openai.com/v1`) and compatible servers that implement `/v1/models` and `/v1/chat/completions`.
- **Google AI (Gemini)** — Calls the Gemini `v1beta` REST API (`models`, `generateContent`, and `streamGenerateContent?alt=sse`) using the `x-goog-api-key` header.

Each provider keeps its own saved API key, base URL (when applicable), and selected model, so switching providers does not overwrite another provider's configuration.

## Features

- **Streaming & non-streaming modes** — Server-Sent Events (SSE) streaming is enabled by default for both OpenAI-compatible endpoints and Google Gemini, with a **Stream** toggle in the input bar to switch to standard JSON responses. Active generations can be cancelled with the stop button.
- **Markdown rendering with sanitization** — Assistant replies are parsed with `marked` and sanitized with `DOMPurify` (loaded with Subresource Integrity hashes). If `DOMPurify` fails to load, the UI falls back to escaped plain text instead of rendering raw HTML.
- **Model discovery & caching** — Credential inputs are debounced (~400 ms) to avoid hammering `/models` while typing. Fetched model lists are cached in `sessionStorage` under a non-reversible hashed key so raw API keys are never embedded in cache keys.
- **Generation parameters** — Toggle and tune Temperature, Max Tokens, Top P, Frequency Penalty, and Presence Penalty. Controls unsupported by Google AI (`Frequency Penalty` and `Presence Penalty`) are automatically disabled with a note when Google AI is selected.
- **Dark & light themes** — Persisted locally in `localStorage`.

## Privacy & Storage

This is a bring-your-own-key (BYOK), client-side application:

- There is no server, proxy, or telemetry.
- Your API keys, provider settings, theme preference, and parameter values are stored in plain text in browser `localStorage`.
- Cached model lists are stored in `sessionStorage` for the current browser tab session.
- Requests go straight from your browser to the API provider you configure.

Do not save API keys in a shared or untrusted browser profile.

## Limitations

- **CORS restrictions** — Because requests originate directly from the browser, providers or self-hosted servers must allow cross-origin requests from your local origin.
- **No persistent chat history** — Messages live only in memory for the current page session and are cleared on refresh or with the Clear Chat button. The most recent 10 user/assistant messages are sent as context.
- **API keys in `localStorage`** — Browser storage is readable by any script running on the same origin.
- **Streaming compatibility** — Some OpenAI-compatible proxies buffer or ignore `stream: true`; the client falls back to reading a standard JSON response when the server does not return SSE.

## License

This project is licensed under the [MIT License](LICENSE).
