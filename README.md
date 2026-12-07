<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F2027,50:203A43,100:00F5D4&height=210&section=header&text=KPSI%20ADVENTURE&fontSize=56&fontColor=FFFFFF&fontAlignY=38&desc=12%20Mini-Games%20%E2%80%A2%20Kuhh%20Points%20%E2%80%A2%20Live%20Global%20Leaderboard&descAlignY=60&descSize=18&animation=fadeIn" width="100%" alt="KPSI Adventure Banner" />

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=20&duration=2400&pause=900&color=00F5D4&center=true&vCenter=true&width=850&height=45&lines=INSERT+COIN+TO+START...;12+MINI-GAMES+%E2%80%A2+ONE+GLOBAL+LEADERBOARD;STACK+KUHH+POINTS.+CLIMB+THE+RANKS." alt="Typing Tagline" />

<br />

<p align="center">
  <a href="https://kpsi.pages.dev">
    <img src="https://img.shields.io/badge/▶_PLAY_LIVE-kpsi.pages.dev-00F5D4?style=flat-square&logo=cloudflarepages&logoColor=000000" height="28" alt="Play Now" />
  </a>
  <a href="https://github.com/SpandanBiswaz/kpsi-adventure/stargazers">
    <img src="https://img.shields.io/github/stars/SpandanBiswaz/kpsi-adventure?style=flat-square&color=FFD166&logo=github" height="28" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/SpandanBiswaz/kpsi-adventure/commits/main">
    <img src="https://img.shields.io/github/last-commit/SpandanBiswaz/kpsi-adventure?style=flat-square&color=9B5DE5&logo=git&logoColor=white" height="28" alt="Last Commit" />
  </a>
  <a href="https://github.com/SpandanBiswaz/kpsi-adventure">
    <img src="https://img.shields.io/github/languages/top/SpandanBiswaz/kpsi-adventure?style=flat-square&color=3178C6&logo=typescript&logoColor=white" height="28" alt="Top Language" />
  </a>
</p>

</div>

---

> [!IMPORTANT]
> **Live & Playable Now:** Head to **[kpsi.pages.dev](https://kpsi.pages.dev)** — no installs, no downloads. Every run scores **Kuhh Points** and syncs straight to the global Firebase leaderboard.

---

## 🕹️ The Arcade — 12 Playable Games

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>🌟 Featured</h3>
      <ul>
        <li>🏔️ <b>Kelu Adventure</b><br /><code>kelu-adventure</code></li>
        <li>🏎️ <b>Sachin's Drive</b><br /><code>sachins-drive</code></li>
        <li>🌳 <b>Hanish Trees</b><br /><code>hanish-trees</code></li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>🔥 Chaos &amp; Action</h3>
      <ul>
        <li>🐸 <b>Atharva Mendhak</b><br /><code>atharva-mendhak</code></li>
        <li>☕ <b>Modi Chaiwala</b><br /><code>modi-chaiwala</code></li>
        <li>🏛️ <b>Yash Parliament</b><br /><code>yash-parliament</code></li>
        <li>🧹 <b>Rudra Maid</b><br /><code>rudra-maid</code></li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>⚡ Skill &amp; Grind</h3>
      <ul>
        <li>🎮 <b>Krishna Play</b><br /><code>krishna-play</code></li>
        <li>✨ <b>Raga Sona</b><br /><code>raga-sona</code></li>
        <li>💻 <b>Spandan Coder</b><br /><code>spandan-coder</code></li>
        <li>🚩 <b>Tanishq Andhbhakt</b><br /><code>tanishq-andhbhakt</code></li>
        <li>🏋️ <b>Vivek Exercise</b><br /><code>vivek-exercise</code></li>
      </ul>
    </td>
  </tr>
</table>

---

## ⚡ Under the Hood

```mermaid
flowchart LR
    A["🎮 Player<br/>React 19 + Motion"] --> B["🕹️ Game Registry<br/>12 Mini-Games"]
    B --> C["🏆 Marking Schemes<br/>Kuhh Points"]
    C --> D["🔥 Firebase Firestore<br/>Live Leaderboard"]
    A --> E["🤖 Gemini API<br/>@google/genai"]
    A --> F["☁️ Cloudflare Pages<br/>kpsi.pages.dev"]
```

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | `React 19` · `TypeScript 7` · `Tailwind CSS 4` · `Motion` · `Lucide React` |
| **Build & Lint** | `Vite 8` · `ESLint 10` · `tsx` |
| **Backend & DB** | `Firebase 13` (Firestore + `firestore.rules`) · `Express` |
| **AI Engine** | `Google Gemini API` (`@google/genai`) |
| **Hosting** | `Cloudflare Pages` (`wrangler.jsonc` → `dist/`) |

---

## 🚀 Run Locally

```bash
git clone https://github.com/SpandanBiswaz/kpsi-adventure.git
cd kpsi-adventure
npm install
cp .env.example .env   # Add GEMINI_API_KEY & APP_URL
npm run dev            # → http://localhost:3000
```

<details>
<summary><b>📦 Build, Lint &amp; Deploy Commands</b></summary>

```bash
npm run lint                   # Type-check with tsc --noEmit
npm run build                  # Production build into dist/
npm run preview                # Preview dist/ locally
npx wrangler pages deploy dist # Deploy to Cloudflare Pages
```

</details>

<details>
<summary><b>📁 Project Structure</b></summary>

```text
kpsi-adventure/
├── public/                 # Static assets
├── src/
│   ├── assets/             # Sprites, audio & media
│   ├── components/         # Shared UI components
│   ├── games/              # 12 mini-games + registry.ts + markingSchemes.ts
│   ├── lib/                # Firebase, Gemini API & helpers
│   ├── pages/              # BasecampPage.tsx & PlayGamePage.tsx
│   ├── App.tsx             # Root router & layout
│   └── main.tsx            # Entry point
├── firestore.rules         # Firestore security rules
├── wrangler.jsonc          # Cloudflare Pages config
└── package.json
```

</details>

---

<div align="center">

**Built with ❤️ by [Spandan Biswas](https://github.com/SpandanBiswaz)** · ⭐ Star the repo if you survived **Kelu Adventure**

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F2027,50:203A43,100:00F5D4&height=100&section=footer" width="100%" alt="Footer Wave" />

</div>
