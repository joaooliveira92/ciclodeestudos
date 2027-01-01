# Study Cycle

[![Test](https://github.com/joaooliveira92/ciclodeestudos/actions/workflows/test.yml/badge.svg)](https://github.com/joaooliveira92/ciclodeestudos/actions/workflows/test.yml)
[![Feature requests](https://img.shields.io/github/issues/joaooliveira92/ciclodeestudos/enhancement.svg)](https://github.com/joaooliveira92/ciclodeestudos/issues?q=is%3Aopen+is%3Aissue+label%3Aenhancement+sort%3Areactions-%2B1-desc)
[![Bugs](https://img.shields.io/github/issues/joaooliveira92/ciclodeestudos/bug.svg)](https://github.com/joaooliveira92/ciclodeestudos/issues?q=is%3Aopen+is%3Aissue+label%3Abug)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## The repository

This repository is where Study Cycle is developed. Besides the code, it holds the [roadmap](docs/ROADMAP.md), the
[invariants the code relies on](docs/INVARIANTS.md) and the [issues](https://github.com/joaooliveira92/ciclodeestudos/issues).
The source is available under the [MIT license](LICENSE).

## Study Cycle

![Weekly availability, cycle duration and the generated study cycle](docs/screenshots/study-cycle.png)

Study Cycle is a study cycle planner that runs entirely in your browser. It turns your weekly hours and subjects into a
study cycle, then helps you follow it:

- **Plan** the cycle and see what to study today.
- **Time** each session, and look back by day, week, month or year.
- **Review** topics on a spaced schedule, and record questions and mock exams.
- **Measure** progress against the plan, with a projected score.

Your data stays on your device, in SQLite stored by the browser, and the built app opens without a connection. Export a
backup to keep a copy or move it elsewhere. It is available in English and Portuguese.

The [user guide](docs/USER_GUIDE.md) covers every feature, with more screenshots (the data shown is made up).

## Getting started

With Node.js 22:

```bash
npm install
npm run dev
```

Built with Vite, TypeScript, Preact, Tailwind CSS and SQLite Wasm persisted to OPFS.

## Contributing

There are many ways to take part:

- [Submit bugs and feature requests](https://github.com/joaooliveira92/ciclodeestudos/issues)
- Review [source code changes](https://github.com/joaooliveira92/ciclodeestudos/pulls)
- Improve the documentation, from typos to new content

To change the code, see [How to contribute](CONTRIBUTING.md), which covers:

- [How to build and run from source](CONTRIBUTING.md#build-and-run)
- [Running the tests](CONTRIBUTING.md#tests)
- [Coding guidelines](CONTRIBUTING.md#coding-guidelines)
- [Submitting pull requests](CONTRIBUTING.md#pull-requests)

## Feedback

- [File an issue](https://github.com/joaooliveira92/ciclodeestudos/issues/new)
- Upvote [popular feature requests](https://github.com/joaooliveira92/ciclodeestudos/issues?q=is%3Aopen+is%3Aissue+label%3Aenhancement+sort%3Areactions-%2B1-desc)

## Documentation

| Document | What is in it |
|---|---|
| [User guide](docs/USER_GUIDE.md) | Every feature, backup, offline use, language and keyboard |
| [Contributing](CONTRIBUTING.md) | Setup, tests, coding guidelines and pull requests |
| [Architecture](docs/ARCHITECTURE.md) | Layers, storage, loading and the service worker |
| [Invariants](docs/INVARIANTS.md) | What the code relies on, proved or disproved |
| [Roadmap](docs/ROADMAP.md) | What comes next |

## License

Licensed under the [MIT](LICENSE) license.
