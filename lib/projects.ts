/**
 * Selected projects. Shaped like the planned Sanity `project` document so the source can be
 * swapped for a GROQ query later without touching the components.
 */
export type CoverMotif = "board" | "voxels" | "pages" | "score" | "branches" | "keys" | "trace";

export type Shot = { src: string; width: number; height: number; alt: string };

/** Long-form case study, shown in the reader after the disc spins up. */
export type Edition = {
  thesis: string;
  statement: { heading: string; body: string };
  lexicon: { title: string; terms: { term: string; note: string }[] };
  epilogue: string;
  dedication: string;
  /** Up to five images: opening, wide, inset, wide, closing artifact. */
  shots: Shot[];
};

export type Project = {
  slug: string;
  title: string;
  category: string; // shown as "<category> / <year>"
  year: string;
  /** One line printed inside the lid. */
  liner: string;
  /** Back-of-case paragraph. */
  summary: string;
  /** Three highlights, printed as the back-cover track list. */
  tracks: [string, string, string];
  stack: string[];
  repo: string;
  /** Disc colour and the printing ink used on the cover and liner. */
  disc: string;
  ink: string;
  motif: CoverMotif;
  edition: Edition;
};

export const author = "Eldo António Macuácua";

export const projects: Project[] = [
  {
    slug: "deepchess",
    title: "DeepChess",
    category: "Game & AI",
    year: "2026",
    liner: "An engine that explains itself.",
    summary:
      "Play, analyse and train with Stockfish 17.1 running in the browser, and an AI coach grounded in real engine output.",
    tracks: ["Analysis board", "Ten bots, 100–3200 Elo", "Supercoach reports"],
    stack: ["Next.js", "FastAPI", "Stockfish WASM", "Socket.IO", "SQLAlchemy"],
    repo: "https://github.com/eldoJr/deepchess",
    disc: "#2f5d50",
    ink: "#1f3a31",
    motif: "board",
    edition: {
      thesis: "Play, analyse and train with Stockfish 17.1 running in the browser, and a coach grounded in real engine output.",
      statement: {
        heading: "The coach does not guess.",
        body: "Before the language model answers a question about a position, the backend runs Stockfish and hands it verified facts: the evaluation, the best lines, the material and what each top move does. In the browser the engine runs as WebAssembly in a Web Worker, multi-threaded when the browser allows it.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "Analysis board", note: "MultiPV lines, an evaluation graph and one-click game review." },
          { term: "Ten bots", note: "From Pawn at 100 to Nemesis at 3200, across eleven time controls." },
          { term: "Training", note: "Puzzles, Woodpecker cycles, Blunder Shield and an opening trainer." },
          { term: "Supercoach", note: "A daily insight and a five-part report written from your own games." },
        ],
      },
      epilogue: "Every game ends with a result, a review and a rematch.",
      dedication: "Grounded in the engine, written for the player.",
      shots: [
        { src: "/work/deepchess/01.jpg", width: 1500, height: 1000, alt: "Analysis board with engine lines, review and evaluation graph" },
        { src: "/work/deepchess/02.jpg", width: 1440, height: 900, alt: "A game in progress against Rook" },
        { src: "/work/deepchess/03.jpg", width: 1440, height: 900, alt: "Puzzle trainer" },
        { src: "/work/deepchess/04.jpg", width: 1440, height: 900, alt: "Supercoach report" },
        { src: "/work/deepchess/05.jpg", width: 1440, height: 900, alt: "Game over card after a checkmate" },
      ],
    },
  },
  {
    slug: "voxelmarket",
    title: "VoxelMarket",
    category: "3D Platform",
    year: "2026",
    liner: "Edit the same scene, live.",
    summary:
      "An open-source 3D model library where teams edit scenes together in the browser, with conflict-free merging.",
    tracks: ["Live collaborative scenes", "Full-text model search", "Passwordless sign-in"],
    stack: ["Next.js", "tRPC", "Prisma", "Supabase", "three.js", "CRDT"],
    repo: "https://github.com/eldoJr/voxelmarket",
    disc: "#3f5a9a",
    ink: "#22355c",
    motif: "voxels",
    edition: {
      thesis: "An open-source 3D model library where teams edit scenes together, live, in the browser.",
      statement: {
        heading: "Edits that agree on every screen.",
        body: "Each object in a scene is a set of independent fields: position, rotation, scale and deleted. Each field is a last-writer-wins register stamped with a Lamport clock and a replica id, so conflicting edits resolve the same way everywhere. Collaboration runs as its own small Node process, because serverless hosts can't hold WebSocket connections.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "Live scenes", note: "Invite editors or viewers by email and see every selection as it happens." },
          { term: "Search", note: "Postgres full-text search that ranks title matches above tags and descriptions." },
          { term: "Preview", note: "Orbit any model in the browser before a free, one-click download." },
          { term: "Sign-in", note: "A six-digit code instead of a magic link, so mail scanners can't use it." },
        ],
      },
      epilogue: "Light and dark by default, so the models stay the focus.",
      dedication: "Made for people who build worlds together.",
      shots: [
        { src: "/work/voxelmarket/01.jpg", width: 2000, height: 1250, alt: "Two people editing the same scene, each selection outlined in its own colour" },
        { src: "/work/voxelmarket/02.jpg", width: 2000, height: 1250, alt: "Explore page in light mode" },
        { src: "/work/voxelmarket/03.jpg", width: 2000, height: 1250, alt: "Asset page with an interactive 3D preview, a download button and its CC0 license" },
        { src: "/work/voxelmarket/04.jpg", width: 2000, height: 1250, alt: "Dashboard with an upload zone, a list of scenes and a library of models" },
        { src: "/work/voxelmarket/05.jpg", width: 2000, height: 1250, alt: "Explore page in dark mode" },
      ],
    },
  },
  {
    slug: "lumina",
    title: "Lumina",
    category: "AI Study Tool",
    year: "2026",
    liner: "Every answer cites its page.",
    summary:
      "Turn PDFs into a place to ask questions, review and practise: summaries, flashcards, quizzes and mock exams.",
    tracks: ["Chat with a PDF", "Flashcards and quizzes", "OCR for scanned pages"],
    stack: ["Angular", "FastAPI", "pdf.js", "NumPy vector search", "NVIDIA NIM"],
    repo: "https://github.com/eldoJr/pdf-study-platform",
    disc: "#c08a2a",
    ink: "#4a3b18",
    motif: "pages",
    edition: {
      thesis: "Turn your PDFs into a place to ask questions, review and practise.",
      statement: {
        heading: "Answers that point back to the page.",
        body: "Every answer is grounded in excerpts from the document and cites pages like [p. 14]; each citation scrolls the viewer to that page. Pages with no text layer are read by a vision model, with progress shown as it goes. Embeddings, reranking and chat run through NVIDIA NIM, with vector search in NumPy.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "Chat with a PDF", note: "Ask next to the document; every answer cites its pages." },
          { term: "Summaries", note: "Short or detailed, for the whole document or a page range." },
          { term: "Flashcards", note: "Five to thirty cards per set; missed cards come back later in the round." },
          { term: "Mock exams", note: "Timed practice tests built from your own quizzes and sets." },
        ],
      },
      epilogue: "Accessible by default: keyboard focus, reduced motion and status text beside every activity.",
      dedication: "A document becomes a place to study.",
      shots: [
        { src: "/work/lumina/01.jpg", width: 2000, height: 1249, alt: "Study page: the PDF beside a chat with page citations" },
        { src: "/work/lumina/02.jpg", width: 2000, height: 1250, alt: "Lumina dashboard" },
        { src: "/work/lumina/03.jpg", width: 2000, height: 1159, alt: "Flashcard study" },
        { src: "/work/lumina/04.jpg", width: 2000, height: 1244, alt: "Library of documents, flashcards, quizzes and summaries" },
        { src: "/work/lumina/05.jpg", width: 2000, height: 1310, alt: "Mock exam" },
      ],
    },
  },
  {
    slug: "resumeiq",
    title: "ResumeIQ",
    category: "AI Analysis",
    year: "2026",
    liner: "Every point is explained.",
    summary:
      "An explainable resume parser and job-match analyzer. Each score shows the evidence behind it and what to change.",
    tracks: ["Match analysis", "ATS check", "Cover letter drafts"],
    stack: ["React", "TanStack Query", "FastAPI", "PyMuPDF", "python-docx"],
    repo: "https://github.com/eldoJr/resume-analyzer",
    disc: "#9c433b",
    ink: "#532e29",
    motif: "score",
    edition: {
      thesis: "See how well your resume matches a job, why, and what to change.",
      statement: {
        heading: "Every point is explained.",
        body: "ResumeIQ reads a PDF or DOCX resume, compares it with a job description and returns a score out of 100 across five weighted measures. Each point shows its evidence: which skills were found and on which line. The score estimates how well a document matches a job; it is not a prediction of hiring outcomes.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "Match analysis", note: "Five weighted measures, each with the evidence behind it." },
          { term: "Improvements", note: "Ranked by impact, quoting the job sentence and resume line each one answers." },
          { term: "ATS check", note: "Ten checks for formatting that tracking systems drop or scramble." },
          { term: "Cover letter", note: "Drafted from your matched skills, in four languages." },
        ],
      },
      epilogue: "Resumes, letters and reports print as clean A4 documents.",
      dedication: "A score you can argue with.",
      shots: [
        { src: "/work/resumeiq/01.jpg", width: 2000, height: 1250, alt: "Match report: an overall score of 81 out of 100 with its weighted breakdown" },
        { src: "/work/resumeiq/02.jpg", width: 2000, height: 1250, alt: "Overview dashboard with the latest match score, top improvements and recent reports" },
        { src: "/work/resumeiq/03.jpg", width: 2000, height: 1250, alt: "Improvements tab: each recommendation quotes the job description and the resume line it refers to" },
        { src: "/work/resumeiq/04.jpg", width: 2000, height: 1250, alt: "ATS check with a score of 95 and one issue with a suggested fix" },
        { src: "/work/resumeiq/05.jpg", width: 2000, height: 1250, alt: "Resume builder with section tabs and a live template preview" },
      ],
    },
  },
  {
    slug: "codepilot",
    title: "Codepilot",
    category: "Developer Tool",
    year: "2026",
    liner: "The next project, already planned.",
    summary:
      "A personal project generator that plans milestones, creates the GitHub repo on approval and tracks skills as you ship.",
    tracks: ["One-click briefs", "Approve to repo", "Skill analytics"],
    stack: ["FastAPI", "SQLModel", "Jinja", "GitHub API", "NVIDIA NIM"],
    repo: "https://github.com/eldoJr/codepilot",
    disc: "#4b4f86",
    ink: "#2c2f57",
    motif: "branches",
    edition: {
      thesis: "A personal project generator: it picks what you haven't built, plans it, and opens the repo when you approve.",
      statement: {
        heading: "Rotation with a memory.",
        body: "Each area is weighted by the days since you last built in it and by your skill score there, and your last two projects are penalised. All history goes into the prompt, and every result is checked locally for similarity and regenerated if it is too close. Every brief says why that area was chosen.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "One-click brief", note: "Title, summary, stack, goals, milestones and tasks from one request." },
          { term: "Approve to repo", note: "A private GitHub repository with the roadmap as its README." },
          { term: "Tracker", note: "Tick off tasks, watch the progress ring, mark the project complete." },
          { term: "Skill analytics", note: "A radar by area and an 18-week grid; unused skills fade over 120 days." },
        ],
      },
      epilogue: "Light and dark themes follow the system, down to phone width.",
      dedication: "Always something new to build.",
      shots: [
        { src: "/work/codepilot/01.jpg", width: 1440, height: 1100, alt: "Studio in the light theme" },
        { src: "/work/codepilot/02.jpg", width: 1440, height: 820, alt: "History of assigned projects" },
        { src: "/work/codepilot/03.jpg", width: 1440, height: 1500, alt: "Skill analytics" },
        { src: "/work/codepilot/04.jpg", width: 1440, height: 900, alt: "Settings" },
        { src: "/work/codepilot/05.jpg", width: 1440, height: 1500, alt: "Project page with milestones and tasks" },
      ],
    },
  },
  {
    slug: "typechord",
    title: "TypeChord",
    category: "Audio Web App",
    year: "2026",
    liner: "Typing becomes music.",
    summary:
      "A typing instrument: every keystroke plays a sampled grand piano, and how well you type decides how good it sounds.",
    tracks: ["Free play", "Twenty-one songs", "Quality-shaped sound"],
    stack: ["React", "Tone.js", "Zustand", "Framer Motion"],
    repo: "https://github.com/eldoJr/typechord",
    disc: "#ab3747",
    ink: "#612936",
    motif: "keys",
    edition: {
      thesis: "A typing instrument: every keystroke plays a sampled grand piano, and how well you type decides how good it sounds.",
      statement: {
        heading: "Typing quality shapes the sound.",
        body: "A quality score from 0 to 100 is worked out over your last ten keystrokes: half accuracy, then rhythm evenness, then speed. Below 85 the melody gets softer and slightly out of tune; a streak of correct keys brings in a bass line, then a soft kick.",
      },
      lexicon: {
        title: "Inside the app",
        terms: [
          { term: "Free play", note: "Every letter plays a note of C major pentatonic; each word strums the next chord." },
          { term: "Songs", note: "Twenty-one public-domain songs, typed syllable by syllable." },
          { term: "Modes", note: "Demo, Play Along and Practice, with the next key hinted." },
          { term: "Instruments", note: "Sampled grand piano and strings, six more voices and a room reverb." },
        ],
      },
      epilogue: "A perfect performance: an average of 90 with 97% accuracy.",
      dedication: "Practice that sounds like music.",
      shots: [
        { src: "/work/typechord/01.jpg", width: 2000, height: 1250, alt: "TypeChord intro screen" },
        { src: "/work/typechord/02.jpg", width: 2000, height: 1250, alt: "Playing Amazing Grace in Play Along mode" },
        { src: "/work/typechord/03.jpg", width: 2000, height: 1250, alt: "Song browser" },
        { src: "/work/typechord/04.jpg", width: 2000, height: 1250, alt: "Results screen with a perfect performance" },
        { src: "/work/typechord/05.jpg", width: 2000, height: 1250, alt: "Settings panel" },
      ],
    },
  },
  {
    slug: "archilogger",
    title: "ArchiLogger",
    category: "CLI & Systems",
    year: "2026",
    liner: "Follow one request everywhere.",
    summary:
      "A Rust TUI that ingests structured logs, correlates trace IDs across services and draws the request as a live graph.",
    tracks: ["Log stream", "Trace timeline", "Latency graph"],
    stack: ["Rust", "Tokio", "ratatui", "crossterm", "clap"],
    repo: "https://github.com/eldoJr/archilogger",
    disc: "#6b7a3a",
    ink: "#3e4827",
    motif: "trace",
    edition: {
      thesis: "A terminal log analyzer that follows one request across microservice boundaries, in real time.",
      statement: {
        heading: "Logs become a graph.",
        body: "ArchiLogger reads newline-delimited JSON from a file or a pipe, groups entries by trace ID and links spans through their parent ids. Traces without span ids fall back to service hand-offs by timestamp. Graph layout and PNG rendering are built in, so no external service is needed.",
      },
      lexicon: {
        title: "Inside the tool",
        terms: [
          { term: "Logs", note: "Tail a file or a kubectl pipe, filtered by level and text." },
          { term: "Traces", note: "The path and timeline of a single request." },
          { term: "Graph", note: "Services as nodes, edges coloured by latency: ok, slow, critical." },
          { term: "Export", note: "Headless PNG or JSON export of any trace." },
        ],
      },
      epilogue: "The graphs on this page are its own exports, rendered from the sample logs.",
      dedication: "One request, followed everywhere.",
      shots: [
        { src: "/work/archilogger/01.png", width: 2256, height: 442, alt: "Trace graph for a checkout request across six services, edges labelled with latency" },
        { src: "/work/archilogger/02.png", width: 2256, height: 442, alt: "Trace graph exported from the sample logs" },
        { src: "/work/archilogger/03.png", width: 2256, height: 442, alt: "Another trace graph exported from the sample logs" },
      ],
    },
  },
];
