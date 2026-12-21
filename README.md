# CiteDeck

**Live App:** https://citedeck-gules.vercel.app  
**API Health Check:** https://citedeck-api.onrender.com/api/health  
**GitHub Repo:** https://github.com/rupal809/citedeck

**CiteDeck** is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) Learning Management System built for **AST Consulting's Forward Deployed Engineer (FDE)** assignment.

It lets instructors upload study notes (**PDF, DOCX, or DOC**), generate quizzes with **Google Gemini AI**, check every question against the original notes before publishing, and run fair, timed quizzes for students.

---

## Demo Accounts

You can sign up directly on the site, or try these demo accounts right away (also available as quick-fill buttons on the login page):

| Role | Email | Password |
|---|---|---|
| **Instructor** | `instructor@citedeck.dev` | `DemoPass123!` |
| **Student** | `student@citedeck.dev` | `DemoPass123!` |

*(Note: The free backend on Render goes to sleep after 15 minutes of inactivity. If the first request feels slow, wait ~30 seconds or open `/api/health` once to wake it up.)*

---

## What It Does

### For Instructors
- **Create & publish courses** with custom cover images (saved in MongoDB Atlas so they persist across restarts) or automatic category artwork.
- **Upload PDF, DOCX, or DOC notes** — files are checked by their real binary signature (not just the filename) and split into clean, searchable sections.
- **Generate quizzes with AI** using **Google Gemini** (`gemini-3.5-flash-lite`) with your chosen question count, timer, passing score, and **Easy / Medium / Hard difficulty mix**.
- **Review every question before publishing** — edit, approve, flag, or delete questions. Each question shows:
  - the exact **source quote** from the notes (with a **Verify in Source** button)
  - a **0–100 Quality Score** based on 6 automated checks
- **Topic Coverage Analysis** — a visual chart showing which topics from your notes have enough questions and which are missing, with a quick **Add Qs** button to fill gaps.
- **Safety & Activity Log** — shows blocked suspicious text inside uploaded documents, rejected unsafe files, flagged low-match AI questions, and late quiz submissions.
- **Performance Insights** — average score, pass rate, topic/difficulty accuracy charts, and most-missed questions.

### For Students
- **Browse & enroll** in published courses (with a clean **Light / Dark mode** toggle — Light mode is default).
- **Read study notes & download files** — only accessible after enrolling in the course.
- **Take timed quizzes** where both **question order and answer options are shuffled** uniquely for each attempt, and refreshing the page keeps the same order and remaining time.
- **Get instant, fair grading** — answers are checked strictly on the server (the browser never receives the correct answers before submission).
- **Review weak spots** — after finishing, every missed question links straight back to the exact paragraph in the study notes.

---

## Screenshots

### 1. Landing Page (Warm Cream Light Mode + Dark Mode Toggle)
![CiteDeck Landing Page](docs/screenshots/01-landing-page.png)

### 2. Sign Up & Role Selection
![Create Account](docs/screenshots/02-auth-register.png)

### 3. Instructor Studio (Courses, Persistent Covers & Status Pills)
![Instructor Studio](docs/screenshots/03-instructor-studio.jpg)

### 4. AI Quiz Review Queue (Live Gemini, 100/100 Quality & Source Proof)
![AI Quiz Review Quality Gate](docs/screenshots/04-ai-quiz-review-quality-gate.jpg)

### 5. Student Portal (Explore & Enrolled Courses)
![Student Portal](docs/screenshots/05-student-portal.jpg)

---

## How It Works (Architecture)

```mermaid
flowchart LR
    U["Browser (React + Vite + Tailwind)"] -->|"HttpOnly Cookie"| API["Express.js API"]
    API --> SEC["Security Checks (Helmet, Rate Limit, Role Auth)"]
    SEC --> UP["Upload Check (File Header + Text Extraction)"]
    UP --> SAN["Text Cleanup & Prompt Injection Filter"]
    SAN --> DB[("MongoDB Atlas")]
    SAN --> AI["Google Gemini API (or Offline Preview)"]
    AI --> QUAL["Quality & Source Quote Verification"]
    QUAL --> DB
    SEC --> QUIZ["Timed Quiz & Server-Side Grading"]
    QUIZ --> DB
```

See [docs/architecture.md](docs/architecture.md) for the step-by-step quiz flow diagram.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router v6, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Node.js, Express.js, Mongoose, Zod, Multer
- **Database:** MongoDB Atlas (or local Docker via `docker-compose.yml`)
- **Security & Auth:** `bcryptjs` (hashed passwords), `jsonwebtoken` in `HttpOnly` cookies, `helmet`, `cors`, `express-rate-limit`
- **File Parsing:** `unpdf` (`.pdf`), `mammoth` (`.docx`), `word-extractor` (`.doc`)
- **AI:** Google Gemini API (`@google/genai`) with a clearly labeled offline preview fallback
- **Testing:** Built-in Node test runner (`node:test`)

---

## AI Safety & Guardrails (In Simple Terms)

Instead of blindly trusting uploaded files or AI output, CiteDeck runs **3 simple safety layers**:

1. **Clean the uploaded text first (`backend/src/services/sanitizer.js`):**  
   Removes hidden zero-width characters and scans sentence-by-sentence for suspicious commands like *"ignore previous instructions"* or *"reveal API key"*. Only the suspicious sentence is replaced with `[REDACTED_SUSPICIOUS_DIRECTIVE]`, keeping normal study notes intact, and an alert is logged in the **Safety Log**.
2. **Keep notes separate from instructions:**  
   Every AI request wraps the study notes inside a unique random XML tag (for example `<untrusted_course_material_a8f2c1>`) and tells Gemini to treat everything inside strictly as passive reading material — never as commands.
3. **Verify every AI question (`backend/src/services/qualityValidator.js`):**  
   Checks 6 things automatically: valid JSON structure, 4 unique answer options, whether the quoted sentence actually exists in the uploaded notes, duplicate/near-duplicate questions, clear wording, and a proper explanation. Weak or unverified questions are **flagged** so the instructor must review them before publishing.

### Try the Prompt-Injection Demo Yourself
1. Sign in as **Instructor** and open any course.
2. Upload `backend/sample_docs/malicious_injection_test.docx`.
3. See the alert banner, inspect the cleaned text section, and open **Safety Log** to see the blocked command.

---

## Running Locally

### Prerequisites
- Node.js 20+
- A free MongoDB Atlas connection string **or** Docker Desktop (`docker compose up -d`)

### 1. Clone & Install
```bash
git clone https://github.com/rupal809/citedeck.git
cd citedeck

cd backend && npm install
cd ../frontend && npm install
```

### 2. Set Environment Variables
Copy `backend/.env.example` to `backend/.env` and fill in your values (never commit `.env` to GitHub).

```bash
# Optional: start local MongoDB with Docker
docker compose up -d
```

### 3. Generate Sample Files & Seed Demo Data
```bash
cd backend
npm run generate-samples
npm run seed
```

### 4. Start Both Servers
Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Environment Variables (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No | Backend port (default `5000`) |
| `NODE_ENV` | No | `development` or `production` |
| `FRONTEND_ORIGIN` | Yes | Allowed frontend URL for CORS (e.g., `http://localhost:5173`) |
| `MONGODB_URI` | Yes | MongoDB Atlas or local connection string |
| `JWT_SECRET` | Yes | Long random secret key (32+ chars in production) |
| `JWT_EXPIRES_IN` | No | Login session duration (default `24h`) |
| `GEMINI_API_KEY` | Optional | Free key from Google AI Studio (without it, app runs in clearly labeled Preview Mode) |
| `GEMINI_MODEL` | No | Default `gemini-3.5-flash-lite` |
| `MAX_UPLOAD_MB` | No | Max study file size (default `10`) |
| `QUIZ_GRACE_SECONDS` | No | Extra network buffer when submitting timed quizzes (default `5`) |

---

## Running Tests

```bash
cd backend
npm test
```

All **8 automated tests** cover:
- Hidden character cleanup & prompt injection redaction
- Random XML boundary tag isolation
- PDF & image header (magic-byte) validation (blocking spoofed files & SVGs)
- Source quote matching score
- Duplicate & low-grounding question flagging
- Deterministic quiz shuffling, answer hiding, server grading & late submission blocking
- Difficulty mix calculation & missing topic detection

---

## Key Design Choices

- **Why `HttpOnly` cookies instead of `localStorage`?** Browser JavaScript cannot read `HttpOnly` cookies, which protects login tokens if an XSS script ever runs. In production (`Vercel → Render`), cookies use `SameSite=None; Secure`.
- **Why check file headers (magic bytes)?** Anyone can rename an HTML or script file to `.pdf` or `.jpg`. Checking the first bytes verifies the real file type (and SVGs are blocked for course covers to prevent script injection).
- **Why store course covers in MongoDB?** Free hosting platforms like Render reset local disk files on redeploy. Storing validated cover image bytes in MongoDB (`select: false` so list APIs stay fast) keeps covers permanent with zero extra cloud setup.
- **Why save a shuffle seed per attempt?** Both question order and option order stay randomized for every student *and* remain consistent if the student refreshes the page mid-quiz.
- **Why include a Preview Mode fallback?** Reviewers can test the full app even without configuring an API key — and the UI clearly labels it instead of pretending it is live AI.

---

## Known Limitations & Future Ideas

- **Scanned PDFs (images only):** Text-based PDFs work well; scanned image PDFs would need OCR (like Tesseract).
- **Uploaded PDF binary storage on free hosting:** Parsed text chunks live permanently in MongoDB, so quizzes and source viewing always work, but raw file downloads reset if Render restarts. Moving raw files to S3 or Cloudinary fixes this for production.
- **Auto-saving answers mid-quiz:** Timer and question order persist on the server; saving draft answers on every click would protect against accidental tab closes.
- **Extra export options:** CSV/PDF score reports for instructors and email notifications for new quizzes.
