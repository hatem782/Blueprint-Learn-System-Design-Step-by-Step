# Blueprint — Learn System Design, Step by Step

An interactive, visual system design course where every concept is taught through step-by-step animated architecture diagrams, live packet flows, and end-of-lesson quizzes.

## Features

- **Animated SVG Diagrams:** Step through architectures incrementally with highlighted nodes, status badges, metrics, and animated request/data flows.
- **Zero Dependencies & No Build Step:** Built with plain HTML, CSS, and vanilla ES2017 JavaScript—works straight from disk with no backend required.
- **Interactive Learning:** Includes per-lesson quizzes, expandable "Go deeper" explanations, a built-in glossary, search, dark mode, and local progress tracking (`localStorage`).
- **Extensible Lesson Format:** Add new modules and lessons using plain JavaScript objects (see [AUTHORING.md](AUTHORING.md)) and validate layouts with `tools/validate.js`.

## Getting Started

Open `index.html` directly in your browser, or use `start.bat` on Windows:

```bat
:: Open directly from disk
start.bat

:: Or serve on http://localhost:4000 (requires Python or Node.js)
start.bat serve
```

## Modules

| Module | File | Topic |
| --- | --- | --- |
| 01 | `lessons/01-foundations.js` | Foundations |
| 02 | `lessons/02-networking.js` | Networking & APIs |
| 05 | `lessons/05-databases.js` | Databases |
| 06 | `lessons/06-distributed.js` | Distributed Systems Theory |
| 08 | `lessons/08-storage.js` | Storage, Search & Data Platforms |
| 10 | `lessons/10-reliability.js` | Reliability & Operations |
| 12 | `lessons/12-case-studies-1.js` | Case Studies I: Classic Designs |
| 13 | `lessons/13-case-studies-2.js` | Case Studies II: Large-Scale Platforms |
| 14 | `lessons/14-interview.js` | The Design Interview Playbook |

## Authoring & Validation

See [AUTHORING.md](AUTHORING.md) for the module, lesson, diagram, and quiz schema.

To validate lesson files and check diagram layout constraints (requires Node.js):

```bash
# Validate all lessons
node tools/validate.js

# Validate specific lesson files
node tools/validate.js lessons/05-databases.js
```

## Project Structure

```text
├── index.html          # App entry point (loads engine and lesson scripts)
├── start.bat           # Windows launcher (direct open or local server)
├── AUTHORING.md        # Lesson authoring guide
├── css/
│   └── style.css       # Styles & dark theme
├── js/
│   ├── engine.js       # Course UI, SVG diagram renderer, quizzes & state
│   └── icons.js        # Built-in SVG icon definitions
├── lessons/            # Course modules (one script per module)
└── tools/
    └── validate.js     # Node.js validator for lesson schemas & layouts
```
