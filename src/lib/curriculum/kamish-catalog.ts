import type { RoadmapCategory } from "@/types/kamish";
import type { DifficultyLevel } from "@/types/planly";

export interface RoadmapTopicSeed {
  slug: string;
  title: string;
  summary: string;
  whyItMatters: string;
  estMinutes: number;
  difficulty: DifficultyLevel;
  xpReward: number;
  nodeKind: "core" | "recommended" | "optional" | "milestone";
  posX: number;
  posY: number;
  prerequisiteSlugs?: string[];
  resources: Array<{ title: string; kind: "docs" | "article" | "guide" | "practice"; summary: string }>;
  practicePrompts: string[];
  isOptional?: boolean;
}

export interface RoadmapModuleSeed {
  title: string;
  description: string;
  isOptional?: boolean;
  topics: RoadmapTopicSeed[];
}

export interface RoadmapStageSeed {
  title: string;
  description: string;
  milestoneTitle: string;
  xpReward: number;
  modules: RoadmapModuleSeed[];
}

export interface RoadmapSeed {
  slug: string;
  title: string;
  subtitle: string;
  category: RoadmapCategory;
  difficulty: DifficultyLevel;
  estHours: number;
  description: string;
  objectives: string[];
  prerequisites: string[];
  tags: string[];
  isFeatured: boolean;
  displayOrder: number;
  stages: RoadmapStageSeed[];
}

type NodeDef = {
  slug: string;
  title: string;
  summary: string;
  whyItMatters: string;
  estMinutes?: number;
  difficulty?: DifficultyLevel;
  nodeKind?: "core" | "recommended" | "optional" | "milestone";
  prereqs?: string[];
  prompts?: string[];
};

function buildRoadmapFromStages(
  base: Omit<RoadmapSeed, "stages">,
  stagesSpec: Array<{
    title: string;
    description: string;
    milestoneTitle: string;
    xpReward?: number;
    modules: Array<{
      title: string;
      description: string;
      isOptional?: boolean;
      nodes: NodeDef[];
    }>;
  }>
): RoadmapSeed {
  return {
    ...base,
    stages: stagesSpec.map((stage, stageIdx) => ({
      title: stage.title,
      description: stage.description,
      milestoneTitle: stage.milestoneTitle,
      xpReward: stage.xpReward ?? 120,
      modules: stage.modules.map((mod, modIdx) => ({
        title: mod.title,
        description: mod.description,
        isOptional: mod.isOptional ?? false,
        topics: mod.nodes.map((node, nodeIdx) => ({
          slug: node.slug,
          title: node.title,
          summary: node.summary,
          whyItMatters: node.whyItMatters,
          estMinutes: node.estMinutes ?? 50,
          difficulty: node.difficulty ?? (stageIdx === 0 ? "easy" : stageIdx >= 2 ? "hard" : "medium"),
          xpReward: node.nodeKind === "milestone" ? 60 : stageIdx === 0 ? 30 : stageIdx >= 2 ? 50 : 40,
          nodeKind: node.nodeKind ?? "core",
          posX: 70 + stageIdx * 290 + (nodeIdx % 2) * 35,
          posY: 75 + (modIdx * 2 + nodeIdx) * 96,
          prerequisiteSlugs: node.prereqs ?? [],
          resources: [
            {
              title: `${node.title} — Reference Guide`,
              kind: "guide",
              summary: `Structured mental models, edge cases, and implementation notes for ${node.title}.`,
            },
            {
              title: `${node.title} — Applied Drills`,
              kind: "practice",
              summary: `Hands-on engineering exercises covering ${node.title} in real production systems.`,
            },
          ],
          practicePrompts: node.prompts ?? [
            `Explain the core trade-offs of ${node.title} and when to avoid overusing it.`,
            `Implement a minimal production-ready example demonstrating ${node.title}.`,
          ],
          isOptional: node.nodeKind === "optional",
        })),
      })),
    })),
  };
}

export const ROADMAP_CATALOG: RoadmapSeed[] = [
  buildRoadmapFromStages(
    {
      slug: "frontend",
      title: "Frontend Engineering",
      subtitle: "Modern UI architecture, TypeScript, React, Next.js & browser performance",
      category: "frontend",
      difficulty: "medium",
      estHours: 95,
      description:
        "Master accessible semantics, layout systems, TypeScript patterns, React rendering architecture, state modeling, and Web Vitals optimization.",
      objectives: [
        "Build accessible responsive interfaces using semantic HTML and modern CSS",
        "Eliminate stale-state and waterfall bugs in React & Next.js App Router",
        "Measure and optimize Core Web Vitals, bundle budgets, and Playwright test coverage",
      ],
      prerequisites: ["Basic Git workflows", "Comfort writing simple scripts"],
      tags: ["HTML/CSS", "TypeScript", "React", "Next.js", "Web Perf"],
      isFeatured: true,
      displayOrder: 1,
    },
    [
      {
        title: "Stage 1 · Web Platform Foundations",
        description: "Browser DOM, semantic accessibility, CSS Grid/Flexbox, and HTTP caching.",
        milestoneTitle: "Responsive Accessible UI",
        modules: [
          {
            title: "Semantic HTML & CSS Systems",
            description: "Accessible landmarks, Grid, Flexbox, and container queries.",
            nodes: [
              {
                slug: "fe-semantic-a11y",
                title: "Semantic HTML & ARIA",
                summary: "Landmarks, keyboard focus management, contrast, and screen reader flows.",
                whyItMatters: "Accessible markup prevents brittle custom widgets and unlocks keyboard users.",
              },
              {
                slug: "fe-css-layout",
                title: "CSS Grid, Flexbox & Tokens",
                summary: "Intrinsic sizing, fluid typography, custom properties, and responsive tokens.",
                whyItMatters: "Tokenized layouts scale across themes without CSS specificity wars.",
                prereqs: ["fe-semantic-a11y"],
              },
            ],
          },
          {
            title: "JavaScript Runtime & TypeScript",
            description: "Event loop, closures, async streams, and strict TypeScript.",
            nodes: [
              {
                slug: "fe-js-event-loop",
                title: "Event Loop & Async Execution",
                summary: "Call stack, microtasks, macrotasks, AbortController, and memory leaks.",
                whyItMatters: "Explains race conditions, frozen frames, and async cancellation bugs.",
                prereqs: ["fe-semantic-a11y"],
              },
              {
                slug: "fe-typescript-strict",
                title: "Strict TypeScript Patterns",
                summary: "Discriminated unions, generics, Zod runtime validation, and narrowing.",
                whyItMatters: "Eliminates entire classes of UI runtime errors across API boundaries.",
                prereqs: ["fe-js-event-loop"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · React & Next.js Architecture",
        description: "Component composition, Server/Client boundaries, and data synchronization.",
        milestoneTitle: "Full-Featured React App",
        modules: [
          {
            title: "React Rendering & State",
            description: "Hooks invariants, derived state, Server Actions, and optimistic UI.",
            nodes: [
              {
                slug: "fe-react-rendering",
                title: "React Rendering & Hooks",
                summary: "Reconciliation, key stability, effect cleanup, and avoiding derived-state bugs.",
                whyItMatters: "Bad effect dependencies cause infinite loops and sluggish renders.",
                prereqs: ["fe-typescript-strict"],
              },
              {
                slug: "fe-nextjs-rsc",
                title: "Next.js App Router & RSC",
                summary: "Server vs Client components, streaming Suspense, and route caching.",
                whyItMatters: "Reduces client JS payloads while keeping sensitive data on the server.",
                prereqs: ["fe-react-rendering"],
                nodeKind: "recommended",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 3 · Performance, Testing & Production",
        description: "Core Web Vitals, testing pyramids, and CI observability.",
        milestoneTitle: "Production Grade Frontend",
        modules: [
          {
            title: "Testing & Web Vitals",
            description: "LCP/INP/CLS profiling, Vitest, and end-to-end verification.",
            nodes: [
              {
                slug: "fe-web-vitals",
                title: "Core Web Vitals & Bundling",
                summary: "Code splitting, image priority, layout shift budgets, and profiling.",
                whyItMatters: "Performance directly impacts retention and conversion under slow networks.",
                prereqs: ["fe-nextjs-rsc"],
              },
              {
                slug: "fe-testing-e2e",
                title: "Testing Pyramid & E2E",
                summary: "Unit testing pure logic, Testing Library behavior tests, and Playwright E2E.",
                whyItMatters: "Lets engineers refactor rapidly without regression surprises.",
                prereqs: ["fe-react-rendering", "fe-web-vitals"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "backend",
      title: "Backend Engineering",
      subtitle: "APIs, relational databases, caching, authentication, queues & observability",
      category: "backend",
      difficulty: "medium",
      estHours: 110,
      description:
        "Design resilient HTTP/gRPC APIs, master PostgreSQL indexing & transactions, build background job pipelines, and instrument production services.",
      objectives: [
        "Design idempotent REST APIs with strict input validation and authorization",
        "Tune PostgreSQL queries, indexes, connection pools, and transactions",
        "Build fault-tolerant async workers, rate limiters, and structured telemetry",
      ],
      prerequisites: ["Basic programming in Python, JS/TS, Go, or Java"],
      tags: ["APIs", "PostgreSQL", "Auth", "Redis", "Queues"],
      isFeatured: true,
      displayOrder: 2,
    },
    [
      {
        title: "Stage 1 · Networking, HTTP & Data",
        description: "Core protocol semantics, REST design, and relational database mastery.",
        milestoneTitle: "Transactional REST Service",
        modules: [
          {
            title: "Protocols & API Contracts",
            description: "HTTP semantics, status codes, pagination, and Zod/OpenAPI validation.",
            nodes: [
              {
                slug: "be-http-rest",
                title: "HTTP Semantics & REST Design",
                summary: "Methods, idempotency keys, cursor pagination, and consistent error envelopes.",
                whyItMatters: "Clean API contracts prevent client retries from corrupting state.",
              },
              {
                slug: "be-postgres-indexing",
                title: "PostgreSQL Schema & Indexing",
                summary: "Normalization, B-Tree vs GIN indexes, EXPLAIN ANALYZE, and poolers.",
                whyItMatters: "Slow unindexed queries are the #1 bottleneck in backend systems.",
                prereqs: ["be-http-rest"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Security, Caching & Async Jobs",
        description: "Auth boundaries, Redis caching strategies, and reliable background queues.",
        milestoneTitle: "Scalable API with Workers",
        modules: [
          {
            title: "Auth, Rate Limiting & Caching",
            description: "JWT/sessions, RBAC/RLS, Redis TTL patterns, and token buckets.",
            nodes: [
              {
                slug: "be-auth-rls",
                title: "Authentication, RBAC & RLS",
                summary: "Session cookies, CSRF, JWT validation, and row-level ownership checks.",
                whyItMatters: "Broken object-level authorization is the top OWASP API risk.",
                prereqs: ["be-http-rest"],
              },
              {
                slug: "be-redis-queues",
                title: "Caching & Background Queues",
                summary: "Cache-aside, stampede protection, dead-letter queues, and retries.",
                whyItMatters: "Offloading slow work keeps tail latency predictable under traffic spikes.",
                prereqs: ["be-postgres-indexing", "be-auth-rls"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 3 · Reliability & Observability",
        description: "Structured logs, distributed tracing, circuit breakers, and graceful shutdown.",
        milestoneTitle: "Observable Production Backend",
        modules: [
          {
            title: "Telemetry & Resilience",
            description: "OpenTelemetry, SLOs, health checks, and chaos failure handling.",
            nodes: [
              {
                slug: "be-observability",
                title: "Logs, Metrics & OpenTelemetry",
                summary: "Correlation IDs, RED metrics, percentiles, and actionable alerts.",
                whyItMatters: "Without traces and metrics, production incidents become guesswork.",
                prereqs: ["be-redis-queues"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "fullstack",
      title: "Full-Stack Product Engineer",
      subtitle: "End-to-end TypeScript product architecture with Next.js, Drizzle & Postgres",
      category: "fullstack",
      difficulty: "medium",
      estHours: 105,
      description:
        "Bridge UX craft and backend reliability by shipping type-safe full-stack systems with end-to-end validation, auth, migrations, and CI/CD.",
      objectives: [
        "Build cohesive frontend-to-database workflows with zero type drift",
        "Manage schema migrations, transactions, and secure server actions cleanly",
        "Ship monitored full-stack applications with E2E verification",
      ],
      prerequisites: ["Basic HTML/CSS and JavaScript/TypeScript"],
      tags: ["Next.js", "TypeScript", "Drizzle ORM", "Supabase", "CI/CD"],
      isFeatured: true,
      displayOrder: 3,
    },
    [
      {
        title: "Stage 1 · Type-Safe Core",
        description: "Shared schemas, Drizzle ORM, and Server Components.",
        milestoneTitle: "Verified Full-Stack Core",
        modules: [
          {
            title: "Type-Safe Data Pipeline",
            description: "Zod schemas shared across forms, APIs, and Postgres migrations.",
            nodes: [
              {
                slug: "fs-schema-validation",
                title: "End-to-End Schema Modeling",
                summary: "Single source of truth between Drizzle tables, Zod validators, and React forms.",
                whyItMatters: "Stops payload mismatches before they reach production.",
              },
              {
                slug: "fs-auth-sessions",
                title: "SSR Sessions & Middleware",
                summary: "Cookie-based auth, protected routes, and server-side user derivation.",
                whyItMatters: "Prevents trusting client-supplied user IDs across mutations.",
                prereqs: ["fs-schema-validation"],
              },
              {
                slug: "fs-tx-services",
                title: "Transactional Service Layer",
                summary: "Atomic multi-table writes, idempotency, and clean repository boundaries.",
                whyItMatters: "Keeps UI components simple while protecting data invariants.",
                prereqs: ["fs-auth-sessions"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Delivery & Scale",
        description: "Edge/node deployment, monitoring, and automated verification.",
        milestoneTitle: "Shipped Production Product",
        modules: [
          {
            title: "Testing & Deployment",
            description: "Automated smoke suites, previews, and production error budgets.",
            nodes: [
              {
                slug: "fs-cicd-ship",
                title: "Migrations, Previews & CI/CD",
                summary: "Zero-downtime schema changes, env hygiene, and automated E2E checks.",
                whyItMatters: "Confidence to deploy multiple times per day safely.",
                prereqs: ["fs-tx-services"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "flutter-mobile",
      title: "Flutter & Mobile Engineering",
      subtitle: "Dart, reactive widget trees, state architecture, offline sync & store releases",
      category: "flutter-mobile",
      difficulty: "medium",
      estHours: 80,
      description:
        "Build smooth 60/120fps cross-platform mobile apps with Flutter, Riverpod/BLoC, local persistence, native platform channels, and automated store pipelines.",
      objectives: [
        "Master Dart sound null safety, isolates, and async streams",
        "Architect scalable Flutter apps using clean state management & navigation",
        "Implement offline-first local storage and native platform integrations",
      ],
      prerequisites: ["Basic OOP concepts"],
      tags: ["Dart", "Flutter", "Riverpod", "Offline Sync", "Mobile"],
      isFeatured: false,
      displayOrder: 4,
    },
    [
      {
        title: "Stage 1 · Dart & Reactive Widgets",
        description: "Dart runtime, widget lifecycle, layout constraints, and adaptive UI.",
        milestoneTitle: "Multi-Screen Responsive App",
        modules: [
          {
            title: "Dart & UI Engine",
            description: "Futures, streams, RenderObject constraints, and adaptive widgets.",
            nodes: [
              {
                slug: "fl-dart-async",
                title: "Dart, Isolates & Streams",
                summary: "Sound null safety, pattern matching, Future/Stream APIs, and isolates.",
                whyItMatters: "Heavy JSON parsing on the UI isolate drops frames visibly.",
              },
              {
                slug: "fl-widget-constraints",
                title: "Widget Trees & Layout Constraints",
                summary: "Constraints go down, sizes go up, keys, and CustomScrollView slivers.",
                whyItMatters: "Eliminates overflow errors and unnecessary subtree rebuilds.",
                prereqs: ["fl-dart-async"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · State, Storage & Release",
        description: "Riverpod/BLoC, GoRouter, Drift SQLite, and Fastlane CI.",
        milestoneTitle: "Offline-Capable Mobile Release",
        modules: [
          {
            title: "Architecture & Native Channels",
            description: "Typed routing, local DB caching, MethodChannels, and profiling.",
            nodes: [
              {
                slug: "fl-state-routing",
                title: "Riverpod / BLoC & Deep Links",
                summary: "Unidirectional data flow, GoRouter guards, and testable controllers.",
                whyItMatters: "Clean separation keeps feature teams productive as screens multiply.",
                prereqs: ["fl-widget-constraints"],
              },
              {
                slug: "fl-offline-channels",
                title: "Offline DB, MethodChannels & Perf",
                summary: "Local SQLite sync queues, platform APIs, and DevTools frame profiling.",
                whyItMatters: "Mobile users constantly move across flaky cellular networks.",
                prereqs: ["fl-state-routing"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "android",
      title: "Android Engineering",
      subtitle: "Kotlin, Coroutines/Flow, Jetpack Compose, Room & Modern App Architecture",
      category: "android",
      difficulty: "medium",
      estHours: 85,
      description:
        "Modern Android development centered on Kotlin, Jetpack Compose, unidirectional state management, Room persistence, and Play release tooling.",
      objectives: [
        "Write structured concurrency with Kotlin Coroutines & StateFlow",
        "Build declarative UIs with Jetpack Compose & Material 3",
        "Implement offline caching with Room, WorkManager, and Hilt DI",
      ],
      prerequisites: ["Java or Kotlin fundamentals"],
      tags: ["Kotlin", "Compose", "Coroutines", "Room", "Android"],
      isFeatured: false,
      displayOrder: 5,
    },
    [
      {
        title: "Stage 1 · Kotlin & Declarative UI",
        description: "Structured concurrency and Jetpack Compose state hoisting.",
        milestoneTitle: "Compose Feature Module",
        modules: [
          {
            title: "Kotlin & Compose",
            description: "Coroutines, Flow, recomposition stability, and Navigation Compose.",
            nodes: [
              {
                slug: "and-kotlin-flow",
                title: "Kotlin Coroutines & StateFlow",
                summary: "Dispatchers, structured cancellation, cold Flows vs hot StateFlow.",
                whyItMatters: "Prevents lifecycle memory leaks across screen rotations.",
              },
              {
                slug: "and-compose-ui",
                title: "Jetpack Compose & State Hoisting",
                summary: "Modifiers, Lazy layouts, remember/derivedStateOf, and stable parameters.",
                whyItMatters: "Minimizes recomposition jitter on mid-tier Android devices.",
                prereqs: ["and-kotlin-flow"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Persistence, DI & Testing",
        description: "Room database, WorkManager sync, Hilt DI, and baseline profiles.",
        milestoneTitle: "Release-Ready Android App",
        modules: [
          {
            title: "Architecture & Optimization",
            description: "Clean MVVM, offline Room cache, WorkManager, and startup profiles.",
            nodes: [
              {
                slug: "and-room-hilt",
                title: "Room, WorkManager & Hilt",
                summary: "Repository offline-first patterns, background constraints, and scoped DI.",
                whyItMatters: "Guarantees reliable background sync even after process death.",
                prereqs: ["and-compose-ui"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "ai-ml",
      title: "AI & Machine Learning",
      subtitle: "Math foundations, Classical ML, PyTorch, Transformers, RAG & LLM Agents",
      category: "ai-ml",
      difficulty: "hard",
      estHours: 120,
      description:
        "Go from vector calculus and scikit-learn baselines to PyTorch neural networks, attention mechanisms, evaluation harnesses, and production RAG/agent systems.",
      objectives: [
        "Understand gradient optimization, generalization, and proper evaluation splits",
        "Train and fine-tune PyTorch models and understand Transformer internals",
        "Build evaluated RAG pipelines, structured tool-use workflows, and inference optimization",
      ],
      prerequisites: ["Python programming", "High-school algebra & probability"],
      tags: ["Python", "PyTorch", "Transformers", "RAG", "Evaluations"],
      isFeatured: true,
      displayOrder: 6,
    },
    [
      {
        title: "Stage 1 · Foundations & Classical ML",
        description: "Linear algebra, probability, feature pipelines, and gradient-boosted trees.",
        milestoneTitle: "Evaluated Tabular Baseline",
        modules: [
          {
            title: "Core Math & Classical Models",
            description: "NumPy vectorization, loss functions, cross-validation, and XGBoost.",
            nodes: [
              {
                slug: "ai-math-numpy",
                title: "Linear Algebra, Calculus & NumPy",
                summary: "Dot products, eigenvalues, chain rule gradients, and broadcasting.",
                whyItMatters: "Every deep learning layer is matrix calculus under the hood.",
              },
              {
                slug: "ai-classical-ml",
                title: "Supervised ML & Validation Hygiene",
                summary: "Bias-variance tradeoff, data leakage prevention, ROC-AUC, and LightGBM.",
                whyItMatters: "Well-tuned gradient boosted trees beat deep nets on most tabular data.",
                prereqs: ["ai-math-numpy"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Deep Learning & LLMs",
        description: "PyTorch autograd, Transformers, embeddings, RAG, and agent evaluation.",
        milestoneTitle: "Evaluated LLM Application",
        modules: [
          {
            title: "Neural Networks & Generative AI",
            description: "Attention, LoRA, vector retrieval, hybrid search, and automated evals.",
            nodes: [
              {
                slug: "ai-pytorch-transformers",
                title: "PyTorch & Transformer Architecture",
                summary: "Autograd, self-attention, positional encoding, KV caching, and fine-tuning.",
                whyItMatters: "Understanding KV cache and attention bottlenecks unlocks latency tuning.",
                prereqs: ["ai-classical-ml"],
              },
              {
                slug: "ai-rag-evals",
                title: "Production RAG, Agents & Evals",
                summary: "Chunking, hybrid BM25 + semantic retrieval, structured JSON schemas, and golden evals.",
                whyItMatters: "Prompt tweaks without deterministic eval harnesses fail silently.",
                prereqs: ["ai-pytorch-transformers"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "data-engineering",
      title: "Data Engineering",
      subtitle: "Analytical SQL, dimensional modeling, batch/stream pipelines & dbt",
      category: "data-engineering",
      difficulty: "medium",
      estHours: 90,
      description:
        "Design reliable data platforms using star/snowflake schemas, Parquet/Iceberg lakehouses, idempotent Airflow/Dagster pipelines, Spark, Kafka, and dbt.",
      objectives: [
        "Model clean dimensional warehouses supporting historical slowly-changing dimensions",
        "Build idempotent backfill-safe batch and streaming pipelines",
        "Enforce data contracts, lineage, and automated quality assertions",
      ],
      prerequisites: ["Basic Python and SQL"],
      tags: ["SQL", "Spark", "Kafka", "dbt", "Lakehouse"],
      isFeatured: false,
      displayOrder: 7,
    },
    [
      {
        title: "Stage 1 · Warehouse & SQL Mastery",
        description: "Window functions, query plans, Parquet columnar layouts, and Kimball modeling.",
        milestoneTitle: "Tested Analytics Warehouse",
        modules: [
          {
            title: "Modeling & Storage Internals",
            description: "Facts/dimensions, partitioning, clustering, and Parquet internals.",
            nodes: [
              {
                slug: "de-sql-modeling",
                title: "Dimensional Modeling & Window SQL",
                summary: "Fact/dim grain, SCD Type 2, window functions, and recursive CTEs.",
                whyItMatters: "Wrong grain definitions silently corrupt downstream business metrics.",
              },
              {
                slug: "de-dbt-pipelines",
                title: "dbt, Incremental Loads & Contracts",
                summary: "DAG transformations, incremental merge strategies, and data quality tests.",
                whyItMatters: "Turns fragile SQL scripts into versioned, tested software assets.",
                prereqs: ["de-sql-modeling"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Distributed Batch & Streaming",
        description: "Apache Spark, Kafka partitions, consumer groups, and exactly-once semantics.",
        milestoneTitle: "End-to-End Streaming & Batch Lakehouse",
        modules: [
          {
            title: "Spark & Kafka Internals",
            description: "Shuffle tuning, watermarks, Iceberg tables, and backfill orchestration.",
            nodes: [
              {
                slug: "de-spark-kafka",
                title: "Spark Execution & Kafka Streaming",
                summary: "Partitioning, skew mitigation, consumer offsets, and late-arriving watermarks.",
                whyItMatters: "Handles terabyte-scale events without out-of-memory failures.",
                prereqs: ["de-dbt-pipelines"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "devops-cloud",
      title: "DevOps & Cloud Engineering",
      subtitle: "Linux internals, Docker, Kubernetes, Terraform IaC, CI/CD & SRE practices",
      category: "devops-cloud",
      difficulty: "medium",
      estHours: 95,
      description:
        "Automate reliable infrastructure with Linux networking, multi-stage Docker builds, Kubernetes scheduling, Terraform modules, GitHub Actions, and incident playbooks.",
      objectives: [
        "Debug Linux processes, namespaces, DNS, TLS, and firewall routing",
        "Containerize and orchestrate workloads safely on Kubernetes",
        "Provision reproducible cloud environments via Terraform and automated CI/CD",
      ],
      prerequisites: ["Basic terminal familiarity"],
      tags: ["Linux", "Docker", "Kubernetes", "Terraform", "SRE"],
      isFeatured: false,
      displayOrder: 8,
    },
    [
      {
        title: "Stage 1 · Linux & Containers",
        description: "Processes, systemd, networking basics, and lean secure Docker images.",
        milestoneTitle: "Hardened Container Service",
        modules: [
          {
            title: "OS, Networking & Docker",
            description: "cgroups, DNS/TLS handshakes, multi-stage Dockerfiles, and non-root containers.",
            nodes: [
              {
                slug: "do-linux-net",
                title: "Linux Internals, DNS & TLS",
                summary: "Sockets, cgroups/namespaces, reverse proxies, and TLS termination.",
                whyItMatters: "Containers and cloud VPCs are built directly atop these Linux primitives.",
              },
              {
                slug: "do-docker-ci",
                title: "Docker Multi-Stage & CI/CD",
                summary: "Layer caching, distroless images, vulnerability scanning, and GitHub Actions.",
                whyItMatters: "Shrinks image size and deployment time while reducing attack surface.",
                prereqs: ["do-linux-net"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Kubernetes, Terraform & SRE",
        description: "Declarative orchestration, state management, and error-budget alerting.",
        milestoneTitle: "IaC Automated Cloud Cluster",
        modules: [
          {
            title: "K8s & Infrastructure as Code",
            description: "Pods, Services, HPA, Terraform state locking, and Prometheus/Grafana.",
            nodes: [
              {
                slug: "do-k8s-terraform",
                title: "Kubernetes & Terraform IaC",
                summary: "Deployments, liveness/readiness probes, Terraform modules, and SLO alerts.",
                whyItMatters: "Enables repeatable disaster recovery and multi-environment parity.",
                prereqs: ["do-docker-ci"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "cybersecurity",
      title: "Cybersecurity & AppSec",
      subtitle: "Threat modeling, OWASP Top 10, identity cryptography, cloud hardening & SOC",
      category: "cybersecurity",
      difficulty: "medium",
      estHours: 85,
      description:
        "Learn defensive software security: threat modeling, preventing injection/SSRF/auth bypasses, cryptographic primitives, IAM least privilege, and incident response.",
      objectives: [
        "Perform STRIDE threat modeling before writing features",
        "Identify and remediate OWASP Web & API Top 10 vulnerabilities",
        "Enforce least-privilege IAM, secret rotation, and security audit logging",
      ],
      prerequisites: ["HTTP fundamentals and basic backend experience"],
      tags: ["AppSec", "OWASP", "Crypto", "IAM", "Threat Modeling"],
      isFeatured: false,
      displayOrder: 9,
    },
    [
      {
        title: "Stage 1 · Web & Identity Defense",
        description: "Threat modeling, OWASP Top 10 defenses, and modern cryptography usage.",
        milestoneTitle: "Hardened Web Application",
        modules: [
          {
            title: "AppSec Fundamentals",
            description: "XSS/CSRF/SSRF/SQLi prevention, OAuth2/PKCE, and password/key management.",
            nodes: [
              {
                slug: "sec-threat-owasp",
                title: "Threat Modeling & OWASP Top 10",
                summary: "STRIDE boundaries, BOLA/IDOR, parameterized queries, CSP, and SSRF controls.",
                whyItMatters: "Catching design-level flaws early is 10x cheaper than patching in prod.",
              },
              {
                slug: "sec-auth-crypto",
                title: "Applied Crypto, OAuth2 & PKCE",
                summary: "TLS, Argon2id/scrypt hashing, HMAC, JWT pitfalls, and token rotation.",
                whyItMatters: "Subtle misconfigurations like weak JWT validation expose user accounts.",
                prereqs: ["sec-threat-owasp"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Cloud & Detection",
        description: "Least-privilege cloud IAM, dependency supply chain, and audit trails.",
        milestoneTitle: "Zero-Trust Cloud Posture",
        modules: [
          {
            title: "Cloud IAM & Incident Readiness",
            description: "IAM policies, SBOM/SCA checks, runtime anomaly alerts, and containment.",
            nodes: [
              {
                slug: "sec-cloud-iam",
                title: "IAM Hardening & Incident Response",
                summary: "Least-privilege policies, short-lived credentials, and audit forensics.",
                whyItMatters: "Limits blast radius even when a single credential is leaked.",
                prereqs: ["sec-auth-crypto"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "system-design",
      title: "System Design & Architecture",
      subtitle: "HLD, LLD, distributed consensus, scaling databases, caching & real case studies",
      category: "system-design",
      difficulty: "hard",
      estHours: 90,
      description:
        "Master back-of-the-envelope capacity math, horizontal sharding, consistent hashing, distributed queues, clean OOP/LLD extensibility, and realistic architecture trade-offs.",
      objectives: [
        "Estimate QPS, storage, bandwidth, and tail latency systematically",
        "Design fault-tolerant distributed systems with caching, sharding, and queues",
        "Translate requirements into clean extensible Low-Level Design class hierarchies",
      ],
      prerequisites: ["Backend & database fundamentals"],
      tags: ["HLD", "LLD", "Distributed Systems", "Scalability", "Patterns"],
      isFeatured: true,
      displayOrder: 10,
    },
    [
      {
        title: "Stage 1 · Core Building Blocks",
        description: "Latency numbers, load balancers, CDN/caching, and database scaling.",
        milestoneTitle: "Single-Service Scale Architecture",
        modules: [
          {
            title: "Traffic & Storage Scaling",
            description: "L4/L7 balancing, Redis patterns, read replicas, partitioning, and consistent hashing.",
            nodes: [
              {
                slug: "sd-capacity-lb",
                title: "Capacity Estimation & Load Balancing",
                summary: "Latency vs throughput, L4 vs L7 proxies, health checks, and CDNs.",
                whyItMatters: "Grounds architecture choices in concrete resource math rather than buzzwords.",
              },
              {
                slug: "sd-caching-cdn",
                title: "Distributed Caching & Eviction",
                summary: "Write-through/write-back, hot-key mitigation, Redis clustering, and TTL jitter.",
                whyItMatters: "Reduces primary database load by orders of magnitude for read-heavy paths.",
                prereqs: ["sd-capacity-lb"],
              },
              {
                slug: "sd-sharding-replication",
                title: "Replication, Sharding & Consistent Hashing",
                summary: "Leader-follower lag, partition keys, cross-shard joins, and virtual nodes.",
                whyItMatters: "Prevents rebalancing storms when adding or losing storage nodes.",
                prereqs: ["sd-capacity-lb"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Distributed Systems & LLD",
        description: "Event streams, consensus, rate limiters, and SOLID/LLD design patterns.",
        milestoneTitle: "End-to-End HLD + LLD Mastery",
        modules: [
          {
            title: "Consensus, Case Studies & LLD",
            description: "CAP/PACELC, Raft intuition, idempotency, Parking Lot / Rate Limiter LLD.",
            nodes: [
              {
                slug: "sd-queues-consensus",
                title: "Message Brokers, CAP & Consensus",
                summary: "At-least-once delivery, outbox pattern, Saga compensations, and Raft basics.",
                whyItMatters: "Distributed state changes cannot rely on single-node ACID locks.",
                prereqs: ["sd-sharding-replication", "sd-caching-cdn"],
              },
              {
                slug: "sd-lld-patterns",
                title: "LLD Design Patterns & Case Studies",
                summary: "Strategy, Factory, Observer, Rate Limiter, Notification Engine, and Chat HLD.",
                whyItMatters: "Connects high-level box diagrams to clean, testable object design.",
                prereqs: ["sd-queues-consensus"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "languages",
      title: "Programming Languages Mastery",
      subtitle: "Deep idioms across C++, Java, Python & TypeScript: memory, types & concurrency",
      category: "languages",
      difficulty: "medium",
      estHours: 70,
      description:
        "Go beyond syntax: understand stack vs heap memory models, smart pointers/GC pauses, generics/type inference, and concurrency primitives across core interview languages.",
      objectives: [
        "Write idiomatic, bug-free solutions in your primary interview language",
        "Understand memory allocation, references, iterators, and Big-O library guarantees",
        "Reason accurately about threads, async coroutines, and race prevention",
      ],
      prerequisites: ["Basic loops and functions in any language"],
      tags: ["C++", "Java", "Python", "TypeScript", "Concurrency"],
      isFeatured: false,
      displayOrder: 11,
    },
    [
      {
        title: "Stage 1 · Memory & Type Systems",
        description: "Value vs reference semantics, pointers/RAII, generics, and collections.",
        milestoneTitle: "Idiomatic Language Fluency",
        modules: [
          {
            title: "Runtime, Memory & Standard Libraries",
            description: "STL/Collections complexities, generics, closures, and error handling.",
            nodes: [
              {
                slug: "lang-memory-types",
                title: "Memory Models, Stack/Heap & Types",
                summary: "Pass-by-value vs reference, RAII/GC behavior, generics, and variance.",
                whyItMatters: "Explains subtle mutation and memory bugs during timed interviews.",
              },
              {
                slug: "lang-collections-stl",
                title: "Standard Collections & Concurrency",
                summary: "HashMap/unordered_map load factors, heaps, mutexes, channels, and async runtimes.",
                whyItMatters: "Choosing the wrong container turns O(N log N) into TLE.",
                prereqs: ["lang-memory-types"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),

  buildRoadmapFromStages(
    {
      slug: "cs-fundamentals",
      title: "CS Fundamentals",
      subtitle: "Operating Systems, DBMS internals, Computer Networks & OOP architecture",
      category: "cs-fundamentals",
      difficulty: "medium",
      estHours: 75,
      description:
        "Build the bedrock demanded by technical interviews: OS scheduling & virtual memory, ACID/MVCC database internals, TCP/IP & DNS, and SOLID OOP.",
      objectives: [
        "Explain processes, threads, deadlocks, and page faults concisely",
        "Analyze SQL isolation anomalies, B+ trees, and write-ahead logging",
        "Trace packets across DNS, TCP congestion control, TLS, and HTTP",
      ],
      prerequisites: ["Basic programming familiarity"],
      tags: ["OS", "DBMS", "Networks", "OOP", "Interviews"],
      isFeatured: false,
      displayOrder: 12,
    },
    [
      {
        title: "Stage 1 · Systems & Storage Core",
        description: "OS concurrency, virtual memory, and DBMS storage/ACID.",
        milestoneTitle: "Systems Foundations Ready",
        modules: [
          {
            title: "OS & DBMS",
            description: "Mutexes, semaphores, paging, B+ trees, WAL, and isolation levels.",
            nodes: [
              {
                slug: "cs-os-concurrency",
                title: "OS Processes, Threads & Deadlocks",
                summary: "CPU scheduling, context switches, Coffman deadlock conditions, and virtual memory.",
                whyItMatters: "Core technical round favorite explaining every runtime bottleneck.",
              },
              {
                slug: "cs-dbms-internals",
                title: "DBMS B+ Trees, WAL & MVCC",
                summary: "Normal forms, MVCC snapshots, dirty/phantom reads, and buffer pools.",
                whyItMatters: "Directly informs schema and transaction correctness in real apps.",
                prereqs: ["cs-os-concurrency"],
              },
            ],
          },
        ],
      },
      {
        title: "Stage 2 · Networking & OOP Design",
        description: "TCP/UDP/HTTP stack and OOP SOLID principles.",
        milestoneTitle: "CS Interview Mastery",
        modules: [
          {
            title: "Networks & Clean OOP",
            description: "3-way handshake, congestion windows, polymorphism, and SOLID.",
            nodes: [
              {
                slug: "cs-networks-tcp",
                title: "Computer Networks: TCP, DNS & HTTP",
                summary: "DNS resolution, TCP flow/congestion control, QUIC, and TLS handshakes.",
                whyItMatters: "Essential for diagnosing slow API requests and connection drops.",
                prereqs: ["cs-os-concurrency"],
              },
              {
                slug: "cs-oop-solid",
                title: "OOP Pillars & SOLID Design",
                summary: "Interfaces vs inheritance, dependency inversion, and extensible abstractions.",
                whyItMatters: "Demonstrates clean code maturity in machine-coding rounds.",
                prereqs: ["cs-dbms-internals", "cs-networks-tcp"],
                nodeKind: "milestone",
              },
            ],
          },
        ],
      },
    ]
  ),
];

export const ACHIEVEMENTS_CATALOG = [
  {
    slug: "first-steps",
    title: "First Steps",
    description: "Complete your first roadmap topic on KAMISH.",
    category: "roadmap" as const,
    tier: "standard" as const,
    xpReward: 50,
    ruleType: "roadmap_topics_completed",
    ruleTarget: 1,
    iconName: "Compass",
  },
  {
    slug: "streak-3",
    title: "3-Day Momentum",
    description: "Stay active across 3 consecutive calendar days.",
    category: "streak" as const,
    tier: "standard" as const,
    xpReward: 75,
    ruleType: "streak_days",
    ruleTarget: 3,
    iconName: "Flame",
  },
  {
    slug: "streak-7",
    title: "Consistent Engineer",
    description: "Maintain a verified 7-day learning & practice streak.",
    category: "streak" as const,
    tier: "rare" as const,
    xpReward: 150,
    ruleType: "streak_days",
    ruleTarget: 7,
    iconName: "Flame",
  },
  {
    slug: "problem-solver-10",
    title: "Problem Solver",
    description: "Log 10 practice problems or coding attempts.",
    category: "dsa" as const,
    tier: "standard" as const,
    xpReward: 100,
    ruleType: "practice_problems_solved",
    ruleTarget: 10,
    iconName: "Code2",
  },
  {
    slug: "problem-solver-25",
    title: "Pattern Architect",
    description: "Solve 25 verified practice problems across DSA & Core CS.",
    category: "dsa" as const,
    tier: "epic" as const,
    xpReward: 225,
    ruleType: "practice_problems_solved",
    ruleTarget: 25,
    iconName: "Cpu",
  },
  {
    slug: "deep-thinker",
    title: "Deep Thinker",
    description: "Complete 3 System Design & Architecture roadmap topics.",
    category: "system_design" as const,
    tier: "rare" as const,
    xpReward: 150,
    ruleType: "system_design_topics",
    ruleTarget: 3,
    iconName: "Network",
  },
  {
    slug: "builder",
    title: "Builder",
    description: "Complete your first real-world portfolio project milestone.",
    category: "projects" as const,
    tier: "standard" as const,
    xpReward: 100,
    ruleType: "project_milestones_completed",
    ruleTarget: 1,
    iconName: "FolderGit2",
  },
  {
    slug: "revision-master",
    title: "Revision Master",
    description: "Complete 10 spaced-repetition flashcard reviews.",
    category: "revision" as const,
    tier: "rare" as const,
    xpReward: 120,
    ruleType: "flashcard_reviews",
    ruleTarget: 10,
    iconName: "Layers",
  },
  {
    slug: "polyglot-explorer",
    title: "Polyglot Explorer",
    description: "Complete topics across 3 or more engineering roadmaps.",
    category: "roadmap" as const,
    tier: "rare" as const,
    xpReward: 160,
    ruleType: "distinct_roadmaps_progressed",
    ruleTarget: 3,
    iconName: "Sparkles",
  },
  {
    slug: "mock-challenger",
    title: "Interview Ready",
    description: "Complete an AI mock interview evaluation.",
    category: "interview" as const,
    tier: "rare" as const,
    xpReward: 140,
    ruleType: "mock_interviews_completed",
    ruleTarget: 1,
    iconName: "Mic",
  },
];

export const LEARNING_RESOURCES_CATALOG = [
  {
    slug: "rsc-vs-client-state",
    title: "Server Components vs Client State Boundaries",
    category: "frontend" as const,
    topicSlug: "fe-nextjs-rsc",
    resourceType: "comparison" as const,
    difficulty: "medium" as const,
    summary: "Deciding where data fetching, mutations, and interactive UI state belong in Next.js App Router.",
    contentMarkdown:
      "Push data fetching, authorization checks, and database queries into Server Components and Route Handlers. Keep Client Components lean around interactive controls, forms, timers, and animations.",
    comparisons: [
      { aspect: "Database & Secrets", optionA: "Direct Drizzle queries safe on server", optionB: "Never access secrets; call validated API routes" },
      { aspect: "Bundle Weight", optionA: "Zero JS shipped for pure server markup", optionB: "Hydrated JS included in client bundle" },
      { aspect: "Interactivity", optionA: "Props & initial snapshots only", optionB: "Hooks, local timers, canvas & keyboard events" },
    ],
    checklist: [
      "Audit secrets so only NEXT_PUBLIC_* reaches client components",
      "Pass serialized snapshots from Server Component down to Client Component",
      "Use revalidate or router.refresh() after mutations",
    ],
    codeSnippet: `export default async function DashboardPage() {\n  const user = await getAuthenticatedUser();\n  if (!user) redirect("/login");\n  const summary = await loadCareerDashboard(user.id);\n  return <DashboardClient initialSummary={summary} />;\n}`,
    estMinutes: 18,
  },
  {
    slug: "rest-vs-graphql-vs-trpc",
    title: "REST vs GraphQL vs Type-Safe RPC",
    category: "backend" as const,
    topicSlug: "be-http-rest",
    resourceType: "comparison" as const,
    difficulty: "medium" as const,
    summary: "Choosing the right API boundary style for public APIs, mobile clients, and TypeScript monorepos.",
    contentMarkdown:
      "Public third-party APIs benefit from predictable HTTP caching and resource-oriented REST. Complex federated graphs benefit from GraphQL query shaping, while internal TypeScript full-stack apps ship faster with Zod-validated JSON/RPC endpoints.",
    comparisons: [
      { aspect: "HTTP Caching", optionA: "Native CDN & ETag caching (REST)", optionB: "Requires persisted queries / custom headers (GraphQL)" },
      { aspect: "Schema Contract", optionA: "OpenAPI / Zod DTOs", optionB: "Introspectable SDL type graph" },
      { aspect: "Complexity", optionA: "Minimal runtime overhead", optionB: "Needs N+1 DataLoader & depth limits" },
    ],
    checklist: [
      "Use cursor-based pagination for unbounded activity feeds",
      "Enforce Zod validation on every mutation body",
      "Return consistent HTTP 401/403/404/422/500 responses",
    ],
    codeSnippet: `const parsed = CreateTaskSchema.safeParse(await req.json());\nif (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });`,
    estMinutes: 20,
  },
  {
    slug: "postgres-indexing-playbook",
    title: "PostgreSQL Indexing & Query Plan Checklist",
    category: "databases" as const,
    topicSlug: "be-postgres-indexing",
    resourceType: "checklist" as const,
    difficulty: "medium" as const,
    summary: "Practical B-Tree, composite key ordering, partial indexes, and PgBouncer transaction pool safety.",
    contentMarkdown:
      "Index every foreign key, match multi-column index order to equality predicates before range columns, and disable prepared statements (`prepare: false`) when connecting through Supabase's PgBouncer port 6543.",
    comparisons: [
      { aspect: "Single B-Tree", optionA: "Fast point & range lookups", optionB: "High write overhead if over-indexed" },
      { aspect: "Composite (user_id, created_at)", optionA: "Serves user-scoped timelines in one scan", optionB: "Not used if queries filter only on created_at" },
    ],
    checklist: [
      "Index all foreign keys used in joins and cascades",
      "Run EXPLAIN ANALYZE on slow list queries before shipping",
      "Use prepare: false on transaction-mode connection poolers",
    ],
    codeSnippet: `CREATE INDEX CONCURRENTLY idx_xp_user_created ON xp_transactions (user_id, created_at DESC);`,
    estMinutes: 22,
  },
  {
    slug: "consistent-hashing-and-caching",
    title: "Consistent Hashing & Distributed Cache Invalidation",
    category: "system_design" as const,
    topicSlug: "sd-sharding-replication",
    resourceType: "architecture" as const,
    difficulty: "hard" as const,
    summary: "Minimizing key movement across cluster scaling using virtual nodes and protecting against hot-key stampedes.",
    contentMarkdown:
      "Modulo hashing (`hash(k) % N`) remaps nearly every key whenever node count `N` changes. Placing nodes multiple times (virtual nodes) along a `0..2^32-1` hash ring bounds data movement to `~1/N` while smoothing load variance.",
    comparisons: [
      { aspect: "Modulo Hashing", optionA: "O(1) arithmetic, simple", optionB: "Rehashes ~90%+ keys when resizing" },
      { aspect: "Consistent Hash Ring", optionA: "Rehashes only ~1/N keys", optionB: "Requires O(log V) ring search & vnodes" },
    ],
    checklist: [
      "Add 100–200 virtual nodes per physical shard for uniform distribution",
      "Apply TTL jitter (+/- 15%) to prevent synchronized cache stampedes",
      "Use request coalescing (singleflight) for hot celebrity keys",
    ],
    codeSnippet: `// Jittered cache TTL prevents thundering herd expiration\nconst ttlSeconds = baseTtl + Math.floor(Math.random() * baseTtl * 0.15);`,
    estMinutes: 25,
  },
  {
    slug: "sliding-window-and-monotonic-patterns",
    title: "Sliding Window & Monotonic Queue Patterns",
    category: "dsa" as const,
    topicSlug: "dsa-two-pointers-sliding-window",
    resourceType: "pattern" as const,
    difficulty: "medium" as const,
    summary: "Amortized O(N) pointer invariants for subarray optimization, frequency maps, and sliding maximums.",
    contentMarkdown:
      "Whenever contiguous subarrays satisfy a monotonic expand/shrink property (non-negative sums, bounded distinct counts, or character frequencies), maintain a valid window invariant `[left..right]` so each pointer advances at most N times.",
    comparisons: [
      { aspect: "Fixed Window", optionA: "Window size K stays constant", optionB: "Slide left and right together" },
      { aspect: "Variable Window", optionA: "Expand right, shrink left while invalid", optionB: "Update best answer on valid invariant" },
    ],
    checklist: [
      "Verify monotonicity (does adding an element only worsen/improve validity?)",
      "Update window state cleanly on both right-push and left-pop",
      "Check edge cases with negative numbers (switch to prefix sum + hashmap!)",
    ],
    codeSnippet: `let left = 0, best = 0;\nfor (let right = 0; right < nums.length; right++) {\n  windowSum += nums[right];\n  while (windowSum > target) windowSum -= nums[left++];\n  best = Math.max(best, right - left + 1);\n}`,
    estMinutes: 20,
  },
  {
    slug: "docker-kubernetes-readiness",
    title: "Container Hardening & Kubernetes Probe Checklist",
    category: "devops" as const,
    topicSlug: "do-k8s-terraform",
    resourceType: "checklist" as const,
    difficulty: "medium" as const,
    summary: "Separating liveness from readiness probes, graceful SIGTERM draining, and non-root container builds.",
    contentMarkdown:
      "Never point a liveness probe at external database dependencies — a temporary DB blip would trigger cascading pod restarts. Use readiness probes to pause ingress traffic while keeping liveness focused on process event-loop responsiveness.",
    comparisons: [
      { aspect: "Readiness Probe", optionA: "Removes pod from Service endpoints", optionB: "Safe to check DB & Redis dependencies" },
      { aspect: "Liveness Probe", optionA: "Kills & restarts container", optionB: "Must check local process health only" },
    ],
    checklist: [
      "Run containers as non-root UID with multi-stage slim/distroless base",
      "Handle SIGTERM to close HTTP servers and flush DB pools cleanly",
      "Define explicit CPU/memory requests & limits on every Pod spec",
    ],
    codeSnippet: `readinessProbe:\n  httpGet: { path: /api/health, port: 3000 }\n  initialDelaySeconds: 5\n  periodSeconds: 10`,
    estMinutes: 18,
  },
];

export const PROJECTS_CATALOG = [
  {
    slug: "distributed-rate-limiter-proxy",
    title: "Distributed Rate Limiter & Telemetry Gateway",
    tagline: "Build a fault-tolerant API gateway enforcing token-bucket quotas with Redis Lua scripts.",
    difficulty: "hard" as const,
    category: "Backend & Systems",
    techStack: ["TypeScript", "Redis Lua", "PostgreSQL", "Prometheus", "Docker"],
    estHours: 24,
    skillsCovered: ["Token Bucket / Sliding Window", "Atomic Lua Scripts", "OpenTelemetry", "Fail-Open Safety"],
    architectureNotes:
      "Uses atomic Redis Lua scripts to read/refill per-tenant token buckets without race conditions, backed by PostgreSQL policy rules and graceful fail-open circuit breaking.",
    githubChecklist: [
      "Clean README with architecture diagram & load-test benchmarks (k6)",
      "Unit + integration tests verifying burst capacity & concurrent safety",
      "Docker Compose one-command startup script",
    ],
    isFeatured: true,
    milestones: [
      {
        stepOrder: 1,
        title: "HTTP Reverse Proxy & Policy Loader",
        description: "Forward incoming requests, identify API keys/IPs, and cache route quota limits.",
        deliverables: ["Config schema with Zod validation", "Reverse proxy routing layer"],
        xpReward: 60,
      },
      {
        stepOrder: 2,
        title: "Atomic Token Bucket in Redis",
        description: "Implement race-free token refill + decrement using an atomic script and X-RateLimit-* headers.",
        deliverables: ["Lua token bucket script", "429 Retry-After responses"],
        xpReward: 80,
      },
      {
        stepOrder: 3,
        title: "Fail-Open Circuit Breaker & Benchmark Report",
        description: "Fallback cleanly if Redis stalls and document p99 overhead under load.",
        deliverables: ["k6 benchmark results in README", "Unit & concurrency tests"],
        xpReward: 90,
      },
    ],
  },
  {
    slug: "ai-rag-codebase-workbench",
    title: "AI Technical Docs & Codebase RAG Workbench",
    tagline: "Hybrid BM25 + vector retrieval pipeline with inline citations and automated eval harness.",
    difficulty: "hard" as const,
    category: "AI & Full-Stack",
    techStack: ["Next.js", "PostgreSQL pgvector", "Groq API", "Zod", "TypeScript"],
    estHours: 26,
    skillsCovered: ["AST/Markdown Chunking", "Hybrid Retrieval", "Structured Citations", "Eval Harness"],
    architectureNotes:
      "Parses markdown & code AST blocks into overlapping semantic chunks, combines pgvector cosine similarity with full-text search (RRF), and enforces citation grounding.",
    githubChecklist: [
      "Golden evaluation dataset measuring groundedness & retrieval recall@5",
      "Deterministic citation verifier highlighting unsupported claims",
      "Responsive streaming UI with keyboard source inspection",
    ],
    isFeatured: true,
    milestones: [
      {
        stepOrder: 1,
        title: "Ingestion & Semantic Chunker",
        description: "Split markdown headers & code blocks cleanly while preserving file/line metadata.",
        deliverables: ["Chunker pipeline", "pgvector schema & HNSW index"],
        xpReward: 65,
      },
      {
        stepOrder: 2,
        title: "Hybrid Search + Citation Prompting",
        description: "Fuse keyword + semantic scores with Reciprocal Rank Fusion and Zod-verified citations.",
        deliverables: ["Hybrid search endpoint", "Cited answer UI"],
        xpReward: 85,
      },
      {
        stepOrder: 3,
        title: "Automated Quality Eval Suite",
        description: "Run scripted regression questions asserting retrieval recall and hallucination rate.",
        deliverables: ["Eval script & metrics report"],
        xpReward: 80,
      },
    ],
  },
  {
    slug: "offline-first-flutter-tracker",
    title: "Offline-First Mobile Habit & Study Sync Engine",
    tagline: "Flutter client with local SQLite outbox queue, optimistic updates, and conflict resolution.",
    difficulty: "medium" as const,
    category: "Flutter & Mobile",
    techStack: ["Flutter", "Dart", "Riverpod", "Drift SQLite", "REST Sync"],
    estHours: 20,
    skillsCovered: ["Offline Outbox", "Optimistic UI", "Riverpod State", "Conflict Resolution"],
    architectureNotes:
      "Writes mutations locally into Drift SQLite immediately and flushes an idempotent outbox queue asynchronously when connectivity returns.",
    githubChecklist: [
      "Offline airplane-mode demo GIF in README",
      "Repository & sync controller unit tests",
      "Adaptive Material/Cupertino responsive layouts",
    ],
    isFeatured: true,
    milestones: [
      {
        stepOrder: 1,
        title: "Local Drift Schema & Riverpod UI",
        description: "Build reactive screens reading directly from local SQLite streams.",
        deliverables: ["Drift tables", "Reactive home & detail views"],
        xpReward: 60,
      },
      {
        stepOrder: 2,
        title: "Idempotent Mutation Outbox & Sync Worker",
        description: "Queue creates/edits offline with UUID idempotency keys and exponential backoff.",
        deliverables: ["Outbox table", "Connectivity-aware sync engine"],
        xpReward: 75,
      },
    ],
  },
  {
    slug: "collaborative-kanban-realtime",
    title: "Full-Stack Sprint Board with Optimistic Drag & Audit Log",
    tagline: "Keyboard-first issue tracker with Drizzle transactions, drag-reorder, and live filter views.",
    difficulty: "medium" as const,
    category: "Full-Stack Product",
    techStack: ["Next.js", "TypeScript", "PostgreSQL", "Drizzle ORM", "Tailwind CSS"],
    estHours: 18,
    skillsCovered: ["LexoRank Ordering", "Optimistic Rollbacks", "Audit Trails", "A11y Keyboard Nav"],
    architectureNotes:
      "Supports optimistic column reordering with server transactional verification, filter URL state, and immutable event history.",
    githubChecklist: [
      "Accessible keyboard shortcuts & focus restoration",
      "Transactional reorder API with authorization tests",
      "Clean screenshot walkthrough and DB schema docs",
    ],
    isFeatured: false,
    milestones: [
      {
        stepOrder: 1,
        title: "Relational Schema & Auth Workspace",
        description: "Build project/board/issue models with ownership checks and migrations.",
        deliverables: ["Drizzle schema", "Protected API routes"],
        xpReward: 55,
      },
      {
        stepOrder: 2,
        title: "Optimistic Reorder & Audit History",
        description: "Implement instant client moves with error rollback and activity feed.",
        deliverables: ["Reorder controller", "Audit log timeline"],
        xpReward: 70,
      },
    ],
  },
];

export const PLACEMENT_TRACKS_CATALOG = [
  {
    slug: "quantitative-aptitude",
    title: "Quantitative Aptitude Core",
    trackKind: "quant" as const,
    description:
      "Speed math, permutations & combinations, probability, time/work/pipes, profit/loss, ratios, and data interpretation drills for campus & off-campus screening rounds.",
    disclaimer: "Curriculum focus compiled from general industry placement assessment patterns; not affiliated with any specific employer.",
    sections: [
      {
        title: "Numbers, Percentages & Ratios",
        focus: "Mental estimation, percentage multipliers, and mixture problems under 60s.",
        drills: ["Percentage change & compound growth", "Ratio mixtures & weighted averages"],
      },
      {
        title: "Permutations, Combinations & Probability",
        focus: "Counting principles, conditional probability, and Bayes shortcuts.",
        drills: ["Circular seating & distribution", "Conditional & independent events"],
      },
      {
        title: "Time, Work, Speed & Distance",
        focus: "Relative velocity, LCM work units, and downstream/upstream equations.",
        drills: ["Combined efficiency rates", "Relative trains & meeting points"],
      },
    ],
    estHours: 14,
  },
  {
    slug: "logical-reasoning",
    title: "Logical Reasoning & Analytical Puzzles",
    trackKind: "logical" as const,
    description:
      "Syllogisms, seating arrangements, blood relations, coding-decoding, series analysis, and algorithmic deduction puzzles.",
    disclaimer: "Curated general analytical reasoning drills for software engineering screening tests.",
    sections: [
      {
        title: "Arrangements & Deduction",
        focus: "Multi-constraint grid diagrams and elimination tables.",
        drills: ["Linear & circular seating constraints", "Scheduling & floor puzzles"],
      },
      {
        title: "Syllogisms & Data Sufficiency",
        focus: "Venn overlap checks and minimum-data sufficiency evaluation.",
        drills: ["Venn statements vs conclusions", "Two-statement sufficiency traps"],
      },
    ],
    estHours: 10,
  },
  {
    slug: "technical-interview-mastery",
    title: "Technical Interview Problem-Solving & CS",
    trackKind: "technical" as const,
    description:
      "Structuring live coding rounds: clarifying constraints, brute-to-optimal reasoning, dry-running edge cases, and articulating OS/DBMS/CN fundamentals.",
    disclaimer: "General software engineering interview preparation framework.",
    sections: [
      {
        title: "Live Coding Protocol",
        focus: "Communicating invariants before typing, testing boundary cases, and complexity proof.",
        drills: ["Brute force -> optimization narration", "Null/empty/overflow dry runs"],
      },
      {
        title: "Core CS Rapid Fire",
        focus: "Concise 90-second answers on indexing, deadlocks, virtual memory, and TCP/HTTP.",
        drills: ["Explain ACID & MVCC", "Trace what happens when typing a URL"],
      },
    ],
    estHours: 20,
  },
  {
    slug: "hr-behavioral-star",
    title: "Behavioral & HR Interviews (STAR Method)",
    trackKind: "hr" as const,
    description:
      "Craft authentic engineering stories covering ownership, conflict resolution, technical failure recovery, tight deadlines, and mentorship.",
    disclaimer: "Structured behavioral communication toolkit.",
    sections: [
      {
        title: "Story Bank Construction",
        focus: "Situation, Task, Action (your specific contribution), and measurable Result.",
        drills: ["Production bug postmortem story", "Cross-team disagreement story", "Ambiguous scope delivery"],
      },
    ],
    estHours: 6,
  },
  {
    slug: "resume-portfolio-prep",
    title: "Resume & GitHub Portfolio Engineering",
    trackKind: "resume" as const,
    description:
      "Transform generic task descriptions into impact-first bullet points (`Action + Metric + Architecture`), optimize ATS readability, and polish GitHub repositories.",
    disclaimer: "Independent resume & portfolio review standards; use AI Resume Feedback for tailored line-by-line suggestions.",
    sections: [
      {
        title: "XYZ Impact Formula",
        focus: "Quantify latency drops, cost savings, test coverage, and user throughput cleanly.",
        drills: ["Rewrite passive duties into quantified engineering impact", "Audit top 2 GitHub READMEs"],
      },
    ],
    estHours: 5,
  },
  {
    slug: "product-engineering-style-prep",
    title: "High-Bar Product & Cloud Engineering Prep",
    trackKind: "company_style" as const,
    description:
      "Focused practice across medium/hard graph & DP patterns, practical machine coding/LLD rounds, and scalable system design trade-offs common in product engineering loops.",
    disclaimer:
      "Track focuses on publicly known industry skill patterns for product & cloud engineering interviews; KAMISH is not officially affiliated with or endorsed by any employer.",
    sections: [
      {
        title: "Round 1: Algorithmic Fluency",
        focus: "Sliding window, binary search on answer, graphs, and 1D/2D DP under 45 minutes.",
        drills: ["2-problem timed set", "Complexity optimization drill"],
      },
      {
        title: "Round 2 & 3: LLD + System Design",
        focus: "Clean modular interfaces paired with database & caching scalability.",
        drills: ["Design a Rate Limiter", "Design a URL Shortener / Notification Pipeline"],
      },
    ],
    estHours: 28,
  },
];
