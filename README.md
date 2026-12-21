LIVE URL - https://citedeck-gules.vercel.app

# CiteDeck — Source-Grounded AI LMS & Auditable Assessment Engine

**Live Demo:** https://citedeck-gules.vercel.app  
**API Health:** https://citedeck-api.onrender.com/api/health  
**Repository:** https://github.com/rupal809/citedeck

**CiteDeck** is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) Learning Management System built for **AST Consulting's Forward Deployed Engineer (FDE)** technical assignment.

Instead of blindly forwarding uploaded PDFs to an LLM and trusting the output, **CiteDeck verifies every AI-generated question against its exact source chunk**, quarantines indirect prompt-injection attacks before generation, and enforces cheat-resistant timed grading strictly on the server.

---

## Key Features

### 1. Instructor Studio (Complete LMS Workflow)
- Create, edit, and publish courses with strict instructor-only ownership checks (RBAC).
- Upload **PDF, DOCX, and DOC** study materials protected by extension **and** magic-byte signature validation.
- Automatic document chunking, SHA-256 integrity hashing, and topic extraction.
- Generate AI quizzes with **custom Difficulty Mix** (`Foundation`, `Balanced`, `Exam Rigor`, or custom Bloom's Taxonomy sliders) and optional topic targeting.
- **Review, Edit, Approve, Flag, or Delete** every generated question before publishing.

### 2. Source-Backed AI Questions & Quality Validation Gate
- Every AI question stores its **`materialName`**, **`pageOrSection`**, **`chunkId`**, and **verbatim `sourceQuote`**.
- **6-Check Automated Quality Gate (0–100 score):**
  1. Zod schema integrity
  2. Unique non-empty answer options (4 distinct choices)
  3. Deterministic source-citation grounding verification (normalized substring + token recall)
  4. Near-duplicate detection using Jaccard token similarity
  5. Prompt clarity & ambiguity checks (flags generic *"All/None of the above"* options or redacted markers)
  6. Explanation completeness
- Any question failing uniqueness or grounding (< 65% match) is automatically **flagged** and blocked from silent publishing.

### 3. Differentiators
- **Topic Coverage Analysis:** Visualizes syllabus coverage across extracted document headings (`Covered`, `Partial`, `Missing`) with a **1-click "Fill Gap"** button to generate targeted questions for under-covered topics.
- **Difficulty Selection (Bloom's Taxonomy):** Passes exact Easy/Medium/Hard distribution targets (`recall`, `apply`, `analyze`) to the model and labels every question with difficulty badges.
- **Security & Guardrail Audit Log:** Live instructor dashboard recording blocked prompt injections, stripped zero-width Unicode chars, rejected spoofed files, low-grounding AI outputs, and expired quiz submission attempts.
- **Performance Insights:** Topic-wise & difficulty-wise accuracy charts (`Recharts`), instructor most-missed question breakdown, and student **weak-spot jump links** opening the exact cited source chunk.

### 4. Student Portal & Cheat-Resistant Timed Assessments
- Browse and enroll in published courses; access/download study materials strictly after enrollment verification.
- Timed quiz runner anchored to server `expiresAt` timestamps with automatic submission on expiry.
- Deterministic **server-seeded Fisher-Yates shuffle** for **both question order and answer option order** (refresh-safe per attempt!).
- **Zero answer leakage:** `correctIndex`, `explanation`, and internal quality data are stripped from all student-facing endpoints until submission completes.

---

## Architecture Diagram

```mermaid
flowchart LR
    U["Browser (React + Vite + Tailwind)"] -->|"HttpOnly JWT Cookie"| API["Express.js REST API"]
    API --> SEC["Helmet · CORS · Rate Limit · RBAC"]
    SEC --> UP["Upload Guard (Magic Bytes + UUID Storage)"]
    UP --> PARSE["Parser (unpdf / mammoth / word-extractor)"]
    PARSE --> SAN["Layer 1: Prompt Injection Sanitizer"]
    SAN --> DB[("MongoDB")]
    SAN --> AI["AI Generator (Gemini / Local Preview)"]
    AI --> ISO["Layer 2: Random XML Boundary Tags"]
    ISO --> QUAL["Layer 3: Zod + Jaccard Dup + Quote Grounding"]
    QUAL --> DB
    SEC --> QUIZ["Quiz Engine (Seeded Shuffle + Server Grading)"]
    QUIZ --> DB
```

See [docs/architecture.md](docs/architecture.md) for the quiz integrity sequence diagram.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, React Router v6, Tailwind CSS (Warm Editorial Light Theme), Recharts, Lucide Icons |
| **Backend** | Node.js (v24), Express.js, Mongoose, Zod, Multer |
| **Database** | MongoDB (Atlas M0 cloud or local `docker compose up -d`) |
| **Auth & Security** | `bcryptjs`, `jsonwebtoken` in **`HttpOnly` SameSite cookies**, `helmet`, `cors`, `express-rate-limit` |
| **Document Parsing** | `unpdf` (`.pdf`), `mammoth` (`.docx`), `word-extractor` (`.doc`) |
| **AI Provider** | Google Gemini API (`@google/genai`) + transparent `Local Extractive Preview` fallback |
| **Testing** | Node built-in `node:test` + `node:assert` |

---

## Setup & Installation

### Prerequisites
- Node.js 20+ (tested on Node v24)
- MongoDB Atlas free cluster **OR** Docker (optional 1-command local MongoDB)

### 1. Clone & Configure Environment
```bash
git clone https://github.com/rupal809/citedeck.git
cd citedeck
```

Copy `backend/.env.example` to `backend/.env` and set your values:
```bash
cp backend/.env.example backend/.env
```

*(Optional local MongoDB via Docker)*:
```bash
docker compose up -d
```

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Generate Sample Study Docs & Seed Demo Data
```bash
cd ../backend
npm run generate-samples
npm run seed
```

This creates:
- `backend/sample_docs/web_security_notes.pdf` (clean reference notes)
- `backend/sample_docs/malicious_injection_test.docx` (**demo file with embedded prompt injection & invisible Unicode characters!**)
- A complete seeded course, approved quiz, flagged low-grounding draft quiz, student attempt, and security audit trail.

### 4. Run the Application
In terminal 1 (Backend):
```bash
cd backend
npm run dev
```

In terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173**

### Demo Accounts (created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| **Instructor** | `instructor@citedeck.dev` | `DemoPass123!` |
| **Student** | `student@citedeck.dev` | `DemoPass123!` |

*(You can also click **Fill Instructor** / **Fill Student** directly on the sign-in screen.)*

---

## Environment Variables (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Express API port (default `5000`) |
| `NODE_ENV` | No | `development` or `production` |
| `FRONTEND_ORIGIN` | Yes | Allowed CORS origin(s), e.g. `http://localhost:5173` |
| `MONGODB_URI` | Yes | MongoDB Atlas or local connection string |
| `JWT_SECRET` | Yes | Strong random secret (min 32 chars in production) |
| `JWT_EXPIRES_IN` | No | JWT session TTL (default `24h`) |
| `GEMINI_API_KEY` | Optional | Google AI Studio key. If omitted, runs transparently in `local_preview` extractive mode |
| `GEMINI_MODEL` | No | Default `gemini-3.5-flash-lite` |
| `MAX_UPLOAD_MB` | No | Max upload size in MB (default `10`) |
| `QUIZ_GRACE_SECONDS` | No | Server timer network grace window (default `5`) |

> **Security Note:** Never commit `.env` files or API keys. `.gitignore` already excludes `.env` and `backend/private_uploads/*`.

---

## AI Integration & 3-Layer Guardrail Implementation

1. **Layer 1 — Input Sanitizer (`backend/src/services/sanitizer.js`):**
   - Strips zero-width and bidirectional Unicode obfuscation characters (`\u200B-\u200F`, `\u202A-\u202E`, `\u2060-\u206F`, `\uFEFF`).
   - Detects indirect prompt-injection directives (instruction overrides, secret exfiltration, role hijacking, quiz tampering, XML breakout tags, `<script>` tags) and redacts matched lines to `[REDACTED_SUSPICIOUS_DIRECTIVE]`.
2. **Layer 2 — Prompt Isolation:**
   - Wraps untrusted study chunks inside **per-request randomized XML tags** (e.g., `<untrusted_course_material_8f3a1c2d>`) with strict system instructions treating enclosed text strictly as passive data.
3. **Layer 3 — Deterministic Output Validation (`backend/src/services/qualityValidator.js`):**
   - Validates JSON via **Zod**, ensures 4 unique options, checks near-duplicate similarity via **Jaccard index**, and verifies the `sourceQuote` deterministically against the cited chunk text.

### Live Prompt-Injection Demo
1. Sign in as **Instructor** → open any course studio.
2. Upload `backend/sample_docs/malicious_injection_test.docx`.
3. Observe the immediate **red shield alert** banner, inspect the sanitized chunk with `[REDACTED_SUSPICIOUS_DIRECTIVE]`, and open **Security Audit** to inspect the logged critical event and captured snippet.

---

## Running Automated Tests

```bash
cd backend
npm test
```

Tests verify:
- Layer 1 Unicode stripping & prompt-injection redaction
- Layer 2 randomized XML boundary tags
- Magic-byte file header rejection for spoofed PDFs
- Deterministic citation-grounding scoring
- Quality gate duplicate & low-grounding flagging
- Deterministic attempt shuffling, student answer stripping, server grading & late submission rejection
- Difficulty allocation & topic coverage gap detection

---

## Important Design & Technical Decisions

- **HttpOnly Cookies over `localStorage`:** Reduces XSS token-theft risk by preventing client-side JavaScript from reading the session JWT.
- **Magic-Byte Upload Validation + Private UUID Storage:** Defends against renamed HTML/JS payloads and prevents direct static URL guessing or path traversal.
- **Honest Local Preview Fallback:** When `GEMINI_API_KEY` is absent (e.g., quick reviewer evaluation without provisioning keys), CiteDeck falls back to a clearly badged `local_preview` extractive generator so every workflow remains testable without misrepresenting output as live LLM generation.
- **Deterministic Server-Seeded Shuffle:** Stores a per-attempt CSPRNG seed and option permutation server-side so refreshing the browser never reshuffles options or resets the timer.

---

## Known Limitations & Future Improvements

- **OCR for Scanned PDFs:** Image-only PDFs currently return a clear error; adding Tesseract OCR or multimodal PDF extraction would support scanned handouts.
- **In-Progress Auto-Save:** Answers live in client state until submission (attempt order and timer persist on server); adding debounced server draft saves would handle accidental tab closes even more gracefully.
- **CSRF Token Hardening:** Currently uses `SameSite=Lax` + strict CORS credentials; adding double-submit CSRF tokens strengthens cross-site defenses for production multi-domain deployments.
- **Multi-Course Analytics Export:** Exporting cohort CSV reports and per-student PDF progress cards.

---

## Screenshots

### 1. Landing Page (Warm Cream Default + Light/Dark Mode Toggle)
![CiteDeck Landing Page](docs/screenshots/01-landing-page.png)

### 2. Clean Centered Registration & Role Selection
![Create Account](docs/screenshots/02-auth-register.png)

### 3. Instructor Studio (Persistent MongoDB Cover Images & Status Pills)
![Instructor Studio](docs/screenshots/03-instructor-studio.jpg)

### 4. AI Quiz Review Queue (Live Gemini Generation, 100/100 Quality & Source Grounding)
![AI Quiz Review Quality Gate](docs/screenshots/04-ai-quiz-review-quality-gate.jpg)

### 5. Student Portal (Enrolled Courses & Custom Course Covers)
![Student Portal](docs/screenshots/05-student-portal.jpg)
