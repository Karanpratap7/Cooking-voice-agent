# Cooking Voice Agent

A hands-free voice assistant that guides you through recipes step by step. Built for the Comsync Forward Deployed Engineering Intern application.

## 🎯 Live Demo

| Component | URL |
|-----------|-----|
| **Frontend (Vercel)** | **[https://frontend-mu-ecru-28.vercel.app](https://frontend-mu-ecru-28.vercel.app)** |
| **Agent (Railway)** | Deployed on Railway (persistent worker) |
| **LiveKit Cloud** | `wss://cooking-help-hyyqk7v2.livekit.cloud` |

## ✨ Features

- **Real spoken conversation** — Talk naturally, hear responses via Deepgram TTS
- **5 Hardcoded recipes** — Chicken Tikka Masala, Chicken Stir-Fry, Spaghetti Carbonara, Dal Tadka, Vegetable Fried Rice
- **Step-by-step guidance** — Each step has a confirmation cue and "while you wait" tips
- **Siri-like animated orb** — Visual feedback: connecting (yellow spin), listening (green pulse), speaking (red wobble), idle (blue)
- **Session reset** — Fresh greeting every time you start a new session
- **Free tier deployment** — Railway (agent) + Vercel (frontend) + LiveKit Cloud + OpenRouter (free models)

## 🏗 Architecture

```
┌─────────────────┐     WebRTC      ┌──────────────────┐
│   Frontend      │ ◄─────────────► │   LiveKit Cloud  │
│   (Next.js)     │                 │   (SFU)          │
└────────┬────────┘                 └────────┬─────────┘
         │                                   │
         │ HTTPS (token)                     │ WebSocket (dispatch)
         ▼                                   ▼
┌─────────────────┐                 ┌──────────────────┐
│   Vercel        │                 │   Railway        │
│   /api/token    │                 │   Agent Worker   │
└─────────────────┘                 │   (Python)       │
                                    │   STT → LLM → TTS│
                                    └──────────────────┘
```

**Pipeline:** Microphone → Deepgram STT → OpenRouter LLM (Nemotron 3.5 Lightning) → Deepgram TTS → Speaker

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Python 3.11+
- LiveKit Cloud account
- OpenRouter API key
- Deepgram API key

### Local Development

**Frontend:**
```bash
cd frontend
npm install
cp .env.example .env.local  # Add LIVEKIT_API_KEY, LIVEKIT_API_SECRET, NEXT_PUBLIC_LIVEKIT_URL
npm run dev
```

**Agent:**
```bash
cd agent
pip install -r requirements.txt
cp .env.example .env  # Add OPENROUTER_API_KEY, DEEPGRAM_API_KEY, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
python agent.py start
```

### Environment Variables

**Frontend (Vercel):**
- `NEXT_PUBLIC_LIVEKIT_URL` — LiveKit WebSocket URL (e.g., `wss://xxx.livekit.cloud`)
- `LIVEKIT_API_KEY` — LiveKit API key
- `LIVEKIT_API_SECRET` — LiveKit API secret

**Agent (Railway):**
- `LIVEKIT_URL` — LiveKit WebSocket URL
- `LIVEKIT_API_KEY` — LiveKit API key
- `LIVEKIT_API_SECRET` — LiveKit API secret
- `OPENROUTER_API_KEY` — OpenRouter API key
- `DEEPGRAM_API_KEY` — Deepgram API key

## 📁 Project Structure

```
cooking-voice-agent/
├── agent/
│   ├── agent.py           # Main agent with voice pipeline
│   ├── recipes.json       # 5 hardcoded recipes
│   ├── requirements.txt   # Python deps
│   └── Dockerfile         # Railway deployment
├── frontend/
│   ├── app/
│   │   ├── page.tsx       # Main UI with Siri-like orb
│   │   ├── page.module.css # Orb animations
│   │   └── api/token/     # LiveKit token endpoint
│   ├── package.json
│   └── next.config.js
└── README.md
```

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| Voice Pipeline | LiveKit Agents 0.12 |
| STT | Deepgram Nova-2 |
| LLM | NVIDIA Nemotron 3.5 Lightning (via OpenRouter, free) |
| TTS | Deepgram Aura |
| VAD | Silero |
| Frontend | Next.js 14, React 18, livekit-client |
| Deployment | Railway (agent), Vercel (frontend) |
| WebRTC | LiveKit Cloud |

## 🎬 Demo Flow

1. Open **[https://frontend-mu-ecru-28.vercel.app](https://frontend-mu-ecru-28.vercel.app)**
2. Click **"Start Cooking"**
3. Allow microphone permission
4. Say: *"I want to make chicken tikka masala"*
5. Agent reads ingredients → you confirm → step-by-step guidance begins
6. Say the confirmation cue (e.g., "onions are golden") to advance
7. Click **"End Session"** — next session starts fresh with greeting

## 🐛 Known Issues / What Broke

- **LiveKit worker pre-forking** — Old worker processes persist across deploys; requires service restart to pick up code changes
- **Room param in `ctx.connect()`** — Worker dispatches to correct room automatically; passing `room=` causes TypeError
- **NEXT_PUBLIC_LIVEKIT_URL stored as JSON** — Vercel dashboard sometimes double-encodes; must be plain string
- **TTS via OpenRouter** — 400/404 errors; switched to Deepgram TTS for reliability
- **Model availability** — Free models rotate on OpenRouter; currently using `nvidia/nemotron-3.5-lightning:free`
- **Token caching** — Vercel cached expired tokens; added `force-dynamic` + no-cache headers

## 📝 Submission Notes

- **Who it's for:** Home cooks who want hands-free recipe guidance while cooking
- **What broke:** Multiple deployment issues (worker pre-forking, env var sync, model availability, TTS provider)
- **Tester feedback:** *Pending — need real person to test full cooking flow*
- **What's next:** Add more recipes, improve interruption handling, add timer integration
- **Tools used:** LiveKit Agents, OpenRouter, Deepgram, Railway, Vercel, Next.js, Docker

## 📹 Video Demo

*To be recorded — 3 minutes of real person using the app*

---

Built for Comsync Forward Deployed Engineering Intern application.