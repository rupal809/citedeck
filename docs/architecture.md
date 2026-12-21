# CiteDeck Architecture & Security Design

## High-Level System Architecture

```mermaid
flowchart LR
    U["Browser (React + Vite + Tailwind)"] -->|"HttpOnly JWT Cookie"| API["Express.js REST API"]
    API --> SEC["Helmet · CORS · Rate Limit · RBAC"]

    SEC --> UP["Upload Guard (Magic Bytes + SHA-256)"]
    UP --> STORE["Private Disk Storage (UUID Filenames)"]
    UP --> PARSE["Parser (unpdf / mammoth / word-extractor)"]
    PARSE --> SAN["Layer 1: Prompt Injection Sanitizer"]
    SAN --> CHUNK["Chunker + Heading Topic Extractor"]
    CHUNK --> DB[("MongoDB")]

    SEC --> GEN["AI Generator (Gemini / Local Preview)"]
    GEN --> ISO["Layer 2: Random XML Boundary Tags"]
    ISO --> QUAL["Layer 3: Zod + Jaccard Dup + Quote Grounding"]
    QUAL --> DB
    QUAL --> LOG["Security Audit Logs"]
    LOG --> DB

    SEC --> QUIZ["Quiz Engine (Seeded Shuffle + Server Timer)"]
    QUIZ --> DB
```

## Quiz Integrity Sequence

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as React QuizRunner
    participant API as Express API
    participant DB as MongoDB

    S->>UI: Click "Start Timed Quiz"
    UI->>API: POST /api/attempts/quiz/:quizId/start
    API->>DB: Create Attempt (CSPRNG seed, questionOrder, optionOrders, expiresAt)
    API-->>UI: Sanitized questions ONLY (NO correctIndex / explanation)
    Note over UI: Refreshing keeps same shuffled order & remaining timer
    S->>UI: Submit answers
    UI->>API: POST /api/attempts/:attemptId/submit
    API->>API: Validate now <= expiresAt + grace window
    API->>API: Un-map display index -> canonical index & score
    API->>DB: Save Attempt breakdown + weak-spot citations
    API-->>UI: Final score, explanation & source chunk links
```
