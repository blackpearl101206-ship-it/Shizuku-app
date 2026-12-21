import type { CourseInfo } from '../types/app.ts';

export const DEFAULT_COURSES: CourseInfo[] = [
  {
    id: 'html',
    pageNumber: 4,
    title: 'HTML Course',
    subtitle: 'Semantic markup, accessibility & modern web structure',
    badge: 'Foundation • Page 04',
    accentFrom: '#f97316',
    accentTo: '#ef4444',
    glowColor: 'rgba(249, 115, 22, 0.28)',
    iconKey: 'html',
    videos: [
      {
        id: 'html-core-1',
        videoId: 'kUMe1FH4CDg',
        title: 'HTML Full Course for Beginners — Complete Semantic Guide',
        instructor: 'Dave Gray • freeCodeCamp',
        duration: '4:07:30',
        level: 'Beginner',
        summaryLetters: [
          'Dear Learner, welcome to the architectural skeleton of the World Wide Web. In this video, you learn that HTML is not merely about putting text on a screen—it is about giving every piece of content clear meaning through semantic elements such as <header>, <nav>, <main>, <article>, <section>, and <footer>.',
          'The lesson walks carefully from setting up your first index.html document with proper <!DOCTYPE html> metadata, viewport tags, and favicon links, all the way through headings hierarchy, accessible hyperlinks, responsive <figure> captions, structured data tables, and validation-ready <form> controls.',
          'By mastering landmarks, ARIA-friendly labels, and clean nesting early, your pages automatically become easier for screen readers to navigate, faster for search engines to index, and effortless to style in your upcoming CSS Course.'
        ],
        keyTakeaways: [
          'Document head metadata, UTF-8 encoding & responsive viewport setup',
          'Semantic landmarks (<main>, <article>, <aside>, <section>) over raw <div> soup',
          'Accessible forms with <label>, fieldset, required patterns & input types',
          'Structured tables (<thead>, <tbody>, scope) and media figures'
        ],
        referenceApp: {
          name: 'Semantic Portfolio & Resume Vault',
          tagline: 'A zero-JavaScript, 100% accessible personal showcase site',
          stack: ['HTML5', 'Semantic Landmarks', 'ARIA Attributes', 'Native Forms'],
          description:
            'Built directly with the patterns taught in the video: a multi-section semantic portfolio featuring accessible skip-links, structured project tables, responsive <picture> imagery, and a native contact inquiry form with built-in browser validation.',
          liveFeatures: [
            'Screen-reader friendly heading outline (H1 → H2 → H3)',
            'Native <details>/<summary> FAQ accordion without JS',
            'Validated Gmail & message contact form'
          ],
          codeLanguage: 'html',
          codeSnippet: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Semantic Portfolio Vault</title>
  </head>
  <body>
    <header>
      <nav aria-label="Primary">
        <a href="#projects">Projects</a>
        <a href="#contact">Contact</a>
      </nav>
    </header>
    <main id="projects">
      <article>
        <h1>Aetheris Developer Portfolio</h1>
        <p>Crafted with pure semantic HTML5 landmarks.</p>
      </article>
    </main>
    <footer><small>&copy; 2026 Aetheris Studio</small></footer>
  </body>
</html>`
        }
      }
    ]
  },
  {
    id: 'css',
    pageNumber: 5,
    title: 'CSS Course',
    subtitle: 'Glassmorphism, Flexbox, Grid, animations & responsive craft',
    badge: 'Visual Craft • Page 05',
    accentFrom: '#0ea5e9',
    accentTo: '#6366f1',
    glowColor: 'rgba(14, 165, 233, 0.28)',
    iconKey: 'css',
    videos: [
      {
        id: 'css-core-1',
        videoId: '1Rs2ND1icYc',
        title: 'CSS Tutorial — Zero to Hero Complete Styling System',
        instructor: 'freeCodeCamp.org',
        duration: '6:18:37',
        level: 'Beginner',
        summaryLetters: [
          'Dear Designer-Developer, CSS transforms raw HTML skeletons into tactile, luminous interfaces. This lesson demystifies the cascade, selector specificity, box-model spacing (margin, border, padding), and custom CSS variables (--tokens) so your stylesheets stay predictable at any scale.',
          'You then step into modern layout engines: Flexbox for fluid one-dimensional alignment and CSS Grid for architectural two-dimensional dashboards, paired with clamp() typography and media queries that adapt gracefully from mobile phones to ultrawide monitors.',
          'Finally, the video explores visual polish—gradients, backdrop-filter blur, multi-layered box shadows, smooth cubic-bezier transitions, and @keyframes micro-animations—the exact toolkit powering modern glassmorphic apps like this studio.'
        ],
        keyTakeaways: [
          'Specificity rules, CSS custom properties & clean color theming',
          'Flexbox alignment vs. CSS Grid template areas for modern layouts',
          'Fluid typography, glass cards (backdrop-filter) & layered depth shadows',
          'Hardware-accelerated transitions and keyframe motion choreography'
        ],
        referenceApp: {
          name: 'Aurora Glass Weather & Focus Dashboard',
          tagline: 'Responsive bento-grid UI with light/night CSS token themes',
          stack: ['CSS Grid', 'Flexbox', 'CSS Variables', 'Backdrop Blur'],
          description:
            'A production-inspired weather and productivity bento dashboard demonstrating how CSS custom properties switch effortlessly between daylight clarity and night-mode neon depth using glass cards and floating action controls.',
          liveFeatures: [
            '12-column responsive CSS Grid bento layout',
            'Frosted glass cards with subtle specular borders',
            'Smooth hover elevation & theme transition tokens'
          ],
          codeLanguage: 'css',
          codeSnippet: `:root {
  --glass-bg: rgba(255, 255, 255, 0.65);
  --glass-border: rgba(255, 255, 255, 0.45);
  --shadow-float: 0 20px 50px rgba(15, 23, 42, 0.14);
}

.glass-card {
  background: var(--glass-bg);
  backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid var(--glass-border);
  border-radius: 24px;
  box-shadow: var(--shadow-float);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.glass-card:hover {
  transform: translateY(-4px);
}`
        }
      }
    ]
  },
  {
    id: 'javascript',
    pageNumber: 6,
    title: 'Java Script Course',
    subtitle: 'DOM mastery, async APIs, closures & interactive web logic',
    badge: 'Interactivity • Page 06',
    accentFrom: '#eab308',
    accentTo: '#f97316',
    glowColor: 'rgba(234, 179, 8, 0.28)',
    iconKey: 'javascript',
    videos: [
      {
        id: 'js-core-1',
        videoId: 'lfTvC34auho',
        title: 'JavaScript Full Course — Interactive Logic, DOM & Async JS',
        instructor: 'Bro Code',
        duration: '12:00:00',
        level: 'Intermediate',
        summaryLetters: [
          'Dear Builder, JavaScript is the living nervous system of the browser. This comprehensive guide covers variables (let/const), arrow functions, array transformations (.map, .filter, .reduce), objects, destructuring, and ES6 modules with crisp, practical examples.',
          'Once the core language clicks, you connect logic directly to the browser Document Object Model (DOM): listening to user events, updating UI state dynamically, validating forms in real time, and persisting user data inside localStorage.',
          'The final arc unlocks asynchronous JavaScript—Promises, async/await, and the Fetch API—empowering you to consume live REST APIs, handle errors gracefully, and build responsive single-page applications.'
        ],
        keyTakeaways: [
          'Lexical scope, closures, ES6+ destructuring & immutable array helpers',
          'Event delegation, DOM state updates & localStorage persistence',
          'Asynchronous workflows using Promises, async/await & fetch()',
          'Clean error handling and modular application structure'
        ],
        referenceApp: {
          name: 'PulseTask Live Kanban & Pomodoro Engine',
          tagline: 'Zero-framework interactive productivity workspace in ES6+',
          stack: ['ES6 Modules', 'DOM API', 'LocalStorage', 'Fetch / Async'],
          description:
            'A real-time task board and focus timer written in modern JavaScript. Users create, filter, and persist tasks locally, trigger focus timers with Web Audio chimes, and fetch daily motivational quotes asynchronously.',
          liveFeatures: [
            'Instant search & category filtering with Array.prototype.filter',
            'Debounced auto-save to browser localStorage',
            'Async quote loader with graceful fallback state'
          ],
          codeLanguage: 'javascript',
          codeSnippet: `export async function fetchDailyInsight(endpoint) {
  try {
    const response = await fetch(endpoint);
    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
    const data = await response.json();
    return { ok: true, quote: data.content, author: data.author };
  } catch (err) {
    return {
      ok: false,
      quote: 'Small consistent commits build extraordinary systems.',
      author: 'Aetheris Studio',
    };
  }
}`
        }
      }
    ]
  },
  {
    id: 'java',
    pageNumber: 7,
    title: 'Java Course',
    subtitle: 'Object-Oriented architecture, JVM mastery & enterprise patterns',
    badge: 'Enterprise OOP • Page 07',
    accentFrom: '#ef4444',
    accentTo: '#ec4899',
    glowColor: 'rgba(239, 68, 68, 0.26)',
    iconKey: 'java',
    videos: [
      {
        id: 'java-core-1',
        videoId: 'eIrMbAQSU34',
        title: 'Java Full Course for Beginners — OOP & Clean Architecture',
        instructor: 'Programming with Mosh',
        duration: '2:30:47',
        level: 'Beginner',
        summaryLetters: [
          'Dear Engineer, Java powers banking ledgers, Android applications, and high-throughput cloud microservices around the world. This course introduces the Java Virtual Machine (JVM), strict static typing, primitive vs. reference memory models, and clean control flow.',
          'You step thoughtfully into Object-Oriented Programming (OOP): designing classes with encapsulated fields, constructors, method overloading, inheritance hierarchies, interfaces, and polymorphism so large codebases stay maintainable across teams.',
          'Throughout the tutorial, you apply each concept inside practical console projects—like mortgage calculators and input-validated financial estimators—cementing clean naming conventions and defensive exception handling.'
        ],
        keyTakeaways: [
          'Strong static typing, JVM bytecode compilation & memory references',
          'Encapsulation, constructors, interfaces & polymorphic class design',
          'Collections framework, generics & exception safety patterns',
          'Clean OOP refactoring from procedural code into modular classes'
        ],
        referenceApp: {
          name: 'VaultLedger Banking & Mortgage Simulator',
          tagline: 'Object-oriented financial calculation & account ledger engine',
          stack: ['Java 21', 'OOP Interfaces', 'BigDecimal', 'JUnit-ready'],
          description:
            'A strongly-typed Java reference application modeling multi-tier accounts, transaction histories, and amortized mortgage schedules using encapsulated service classes and currency-safe BigDecimal arithmetic.',
          liveFeatures: [
            'Immutable transaction records with timestamp auditing',
            'Polymorphic Account interface (Savings vs. Checking)',
            'Precision interest calculation without floating-point drift'
          ],
          codeLanguage: 'java',
          codeSnippet: `import java.math.BigDecimal;
import java.math.RoundingMode;

public record LoanPlan(BigDecimal principal, double annualRate, int years) {
    public BigDecimal monthlyPayment() {
        double monthlyRate = (annualRate / 100.0) / 12.0;
        int months = years * 12;
        double factor = Math.pow(1 + monthlyRate, months);
        double payment = principal.doubleValue() * (monthlyRate * factor) / (factor - 1);
        return BigDecimal.valueOf(payment).setScale(2, RoundingMode.HALF_UP);
    }
}`
        }
      }
    ]
  },
  {
    id: 'phyton',
    pageNumber: 8,
    title: 'Phyton Course',
    subtitle: 'Rapid scripting, clean syntax, automation & AI foundations',
    badge: 'Versatile Core • Page 08',
    accentFrom: '#10b981',
    accentTo: '#06b6d4',
    glowColor: 'rgba(16, 185, 129, 0.28)',
    iconKey: 'phyton',
    videos: [
      {
        id: 'phyton-core-1',
        videoId: 'rfscVS0vtbw',
        title: 'Learn Python — Full Course for Beginners (Phyton Track)',
        instructor: 'Mike Dane • freeCodeCamp',
        duration: '4:26:52',
        level: 'Beginner',
        summaryLetters: [
          'Dear Innovator, Python (often searched as Phyton) is celebrated for English-like readability that lets ideas go from notebook to production in minutes. This tutorial walks through strings, lists, tuples, dictionaries, conditionals, and loops with zero fluff.',
          'As your confidence grows, you master reusable functions, file I/O (reading and appending structured logs safely), try/except error recovery, modular imports, and Python classes/objects for clean modeling.',
          'Whether your next destination is backend APIs with FastAPI, data analysis with Pandas, or training neural networks, the foundations covered in this video are the exact launchpad used by modern AI engineers.'
        ],
        keyTakeaways: [
          'Readable indentation-based syntax, list slicing & dictionary lookups',
          'File handling with context managers (with open) & safe exception guards',
          'Building interactive CLI utilities, text tools & quiz engines',
          'Object-oriented Python classes and reusable module imports'
        ],
        referenceApp: {
          name: 'SmartNote CLI & Expense Digest Automator',
          tagline: 'Lightweight Python automation tool for CSV & JSON workflows',
          stack: ['Python 3.12', 'Dataclasses', 'Pathlib', 'JSON/CSV'],
          description:
            'A clean Python reference application that parses daily expense records, categorizes spending via dictionaries, computes monthly totals, and exports a formatted JSON summary report automatically.',
          liveFeatures: [
            'Type-annotated dataclasses for clean expense records',
            'Zero-dependency standard library CSV & JSON processing',
            'Graceful error handling for malformed rows'
          ],
          codeLanguage: 'python',
          codeSnippet: `from dataclasses import dataclass, asdict
from collections import defaultdict
import json

@dataclass
class Expense:
    category: str
    amount: float

def summarize_expenses(items: list[Expense]) -> str:
    totals: dict[str, float] = defaultdict(float)
    for item in items:
        totals[item.category] += item.amount
    return json.dumps({"summary": dict(totals)}, indent=2)`
        }
      }
    ]
  },
  {
    id: 'cpp',
    pageNumber: 9,
    title: 'C++ Course',
    subtitle: 'High-performance memory control, pointers & systems engineering',
    badge: 'Systems Power • Page 09',
    accentFrom: '#6366f1',
    accentTo: '#a855f7',
    glowColor: 'rgba(99, 102, 241, 0.3)',
    iconKey: 'cpp',
    videos: [
      {
        id: 'cpp-core-1',
        videoId: 'vLnPwxZdW4Y',
        title: 'C++ Tutorial for Beginners — Full Systems & OOP Course',
        instructor: 'Mike Dane • freeCodeCamp',
        duration: '4:01:18',
        level: 'Intermediate',
        summaryLetters: [
          'Dear Systems Architect, C++ sits close to the silicon—driving game engines, operating systems, real-time audio synthesizers, and high-frequency trading platforms. This video builds your mastery from compiler setup and data types to precision control structures.',
          'You uncover what makes C++ uniquely powerful: understanding memory addresses, pointers, references, stack vs. heap allocation, and deterministic object lifetimes so you know exactly what the CPU and RAM are doing at every instruction.',
          'Combining raw performance with abstraction, the final chapters teach classes, constructors, getters/setters, and inheritance—equipping you to write fast, structured native software.'
        ],
        keyTakeaways: [
          'Compiled native execution speed, types, arrays & nested loops',
          'Memory addresses, pointers (& and *) & zero-overhead abstractions',
          'Functions, header separation & deterministic object construction',
          'Object-oriented C++ encapsulation and inheritance hierarchies'
        ],
        referenceApp: {
          name: 'HyperParticle 2D Physics & Telemetry Engine',
          tagline: 'High-speed C++ vector math & fixed-timestep simulation core',
          stack: ['Modern C++17', 'STL Vectors', 'RAII', 'Fixed Timestep'],
          description:
            'A compact C++ reference application simulating real-time particle motion and boundary collisions using cache-friendly contiguous std::vector storage and deterministic physics updates.',
          liveFeatures: [
            'Contiguous memory layout for maximum CPU cache hits',
            'Clean RAII struct/class lifecycle with zero memory leaks',
            'Sub-millisecond frame step integration'
          ],
          codeLanguage: 'cpp',
          codeSnippet: `#include <iostream>
#include <vector>

struct Particle {
    float x, y, vx, vy;
    void step(float dt) {
        x += vx * dt;
        y += vy * dt;
    }
};

int main() {
    std::vector<Particle> cloud{{0.0f, 0.0f, 1.5f, 2.0f}};
    cloud[0].step(0.016f);
    std::cout << "Pos: (" << cloud[0].x << ", " << cloud[0].y << ")\\n";
    return 0;
}`
        }
      }
    ]
  },
  {
    id: 'database',
    pageNumber: 10,
    title: 'Database Course',
    subtitle: 'Relational modeling, SQL queries, joins, indexing & data integrity',
    badge: 'Data Mastery • Page 10',
    accentFrom: '#ec4899',
    accentTo: '#8b5cf6',
    glowColor: 'rgba(236, 72, 153, 0.28)',
    iconKey: 'database',
    videos: [
      {
        id: 'db-core-1',
        videoId: 'HXV3zeQKqGY',
        title: 'SQL Tutorial — Full Relational Database Course for Beginners',
        instructor: 'Mike Dane • freeCodeCamp',
        duration: '4:20:38',
        level: 'Beginner',
        summaryLetters: [
          'Dear Data Architect, every memorable application relies on trustworthy, well-structured data. This course teaches you how relational databases organize information into normalized tables linked by primary keys and foreign keys to eliminate duplication.',
          'Through clear hands-on SQL queries, you master schema creation (CREATE TABLE, constraints, auto-increment keys), full CRUD operations (INSERT, SELECT, UPDATE, DELETE), filtering, wildcards, aggregations (COUNT, SUM, GROUP BY), and nested subqueries.',
          'Finally, you unlock relational superpowers: INNER, LEFT, and RIGHT JOINs, UNIONs, triggers, and Entity-Relationship (ER) modeling—enabling you to design scalable backends for e-commerce, analytics, and multi-user apps.'
        ],
        keyTakeaways: [
          'Relational schema design, Primary Keys, Foreign Keys & normalization',
          'Expressive SQL querying with WHERE, ORDER BY, GROUP BY & HAVING',
          'Multi-table INNER / LEFT JOINs, UNIONs & correlated subqueries',
          'Database triggers, constraints & ER diagram translation'
        ],
        referenceApp: {
          name: 'Aetheris Academy Enrollment & Analytics Schema',
          tagline: 'Normalized PostgreSQL/MySQL schema powering course tracking',
          stack: ['SQL', 'Relational Schema', 'Foreign Keys', 'JOIN Analytics'],
          description:
            'A real-world database reference application modeling learners, courses, video lessons, and completion progress—complete with foreign-key integrity constraints and an analytics query calculating per-course completion rates.',
          liveFeatures: [
            'Referential integrity with ON DELETE CASCADE',
            'Composite unique constraints preventing duplicate enrollments',
            'Single-query learner progress dashboard using LEFT JOIN'
          ],
          codeLanguage: 'sql',
          codeSnippet: `CREATE TABLE learners (
  learner_id SERIAL PRIMARY KEY,
  gmail VARCHAR(160) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE enrollments (
  enrollment_id SERIAL PRIMARY KEY,
  learner_id INT REFERENCES learners(learner_id) ON DELETE CASCADE,
  course_slug VARCHAR(40) NOT NULL,
  progress_pct INT DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100)
);

SELECT l.gmail, e.course_slug, e.progress_pct
FROM learners l
LEFT JOIN enrollments e ON l.learner_id = e.learner_id
ORDER BY e.progress_pct DESC;`
        }
      }
    ]
  }
];
