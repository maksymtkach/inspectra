# Inspectra

An integrated graduation project for test creation, flashcard learning, and AI text detection.

## Navigation

1. [What This Project Is](#what-this-project-is)
2. [How To Read This Repository](#how-to-read-this-repository)
3. [Repository Structure](#repository-structure)
4. [System Architecture](#system-architecture)
5. [Client Application](#client-application)
6. [Server Application](#server-application)
7. [ML Service and Model Layer](#ml-service-and-model-layer)
8. [Research Section](#research-section)
9. [The tools Folder](#the-tools-folder)
10. [The core Folder](#the-core-folder)
11. [What To Run Depending On The Task](#what-to-run-depending-on-the-task)
12. [Primary Docker Setup](#primary-docker-setup)
13. [Typical Workflows](#typical-workflows)
14. [What Matters Before Archiving or Committing](#what-matters-before-archiving-or-committing)

## What This Project Is

Inspectra is not just a small web app. It is a complete graduation-project artifact. The repository contains the product layer, the ML runtime, the research environment, and the local tools that were used to analyze data, compare models, and prepare thesis materials.

The project combines three main directions:

- creating and taking tests
- creating and studying flashcards
- analyzing text for signs of AI generation

Because of that, this repository should be read not as "a site with a few pages", but as a complete system around the thesis topic.

## How To Read This Repository

To avoid getting lost, it helps to divide the repository into four logical layers right away:

- `apps/client`  
  The user interface. This is where you see how the product looks for a student or a teacher.

- `apps/server`  
  Application logic, API, work with users, tests, flashcards, and ML integration.

- `apps/model`  
  A separate runtime layer for inference. This is not where the research was done. This is where the model works as a service.

- `research`  
  The academic and experimental part. This is where datasets, notebooks, ML experiments, preparation scripts, plots, and thesis materials live.

There are also two important supporting areas:

- `core`  
  Shared types, constants, and rules that keep different parts of the system aligned.

- `tools`  
  Supporting local utilities. This is not the core product, but a set of separate tools for verification, comparison, demonstrations, and visualization.

In short:

- if you want to understand the product, start with `apps/client`
- if you want to understand API behavior, inspect `apps/server`
- if you want to understand inference, inspect `apps/model`
- if you want to understand how the model was built and evaluated, inspect `research`

## Repository Structure

The most important top-level directories are:

- `apps/`  
  The main applications of the project.

- `apps/client/`  
  The Next.js frontend.

- `apps/server/`  
  The Node.js and Express backend written in TypeScript.

- `apps/model/`  
  The Python inference service for AI text detection.

- `core/`  
  Shared types, constants, and utilities.

- `research/`  
  The research side of the thesis.

- `tools/`  
  Local tools for separate engineering and research tasks.

- `.vscode/`  
  Local IDE settings.

The repository is large, so it is important not to confuse working code with large artifacts such as `research/data`, `research/outputs`, `.next`, `node_modules`, or `research/.venv`.

## System Architecture

In simplified form, the system works like this:

1. The user interacts with the frontend in `apps/client`.
2. The frontend calls the API in `apps/server`.
3. The backend handles authentication, tests, flashcard sets, submissions, and review flows.
4. When AI detection is needed, the backend calls a separate ML service in `apps/model`.
5. The ML service performs inference and returns the result to the backend.
6. The research section in `research` explains how the models, configurations, data, and evaluation results were obtained.

There is an important boundary here:

- `research/` is the preparation, analysis, and evaluation environment
- `apps/model/` is the practical model-serving environment

## Client Application

Path: `apps/client`

This is a Next.js application that contains the full user interface.

### Main sections in `apps/client/app`

- `app/page.tsx`  
  The main landing page.

- `app/auth/`  
  Login and registration.

- `app/tests/`  
  The full tests module:
  - test list
  - test creation
  - single test page
  - test taking
  - test editing
  - submission list
  - review of a specific submission

- `app/flashcards/`  
  The full flashcards module:
  - set list
  - set creation
  - set import
  - single set page
  - editing
  - `flashcards`, `learn`, `write`, `match`, `test` study modes

- `app/detector/`  
  The interface for AI text detection.

- `app/research/`  
  A product-facing page that explains the research part inside the application.

- `app/experiments/`  
  Separate demonstration or experiment pages.

### How the client is organized after refactoring

A large part of the heavy logic has been moved out of page files into domain modules:

- `components/tests/`  
  Test-session states, test-process UI blocks, and the `use-test-session` hook.

- `components/tests-builder/`  
  The test builder: sidebar, sections, question cards, helpers, and the `use-test-builder` hook.

- `components/tests-edit/`  
  Blocks for editing existing tests.

- `components/test-results/`  
  Submission pages, summaries, and result views.

- `components/flashcards-builder/`  
  Builder and editor for flashcard sets.

- `components/flashcards-list/`  
  Header, tabs, search, empty states, and set list.

- `components/flashcards-set/`  
  The single-set page and related blocks.

- `components/flashcards-study/`  
  The flip-card study mode.

- `components/flashcards-assessment/`  
  Shared blocks for `learn`, `write`, and `test` modes.

- `components/flashcards-match/`  
  The matching mode.

- `components/research/`, `components/detector/`, `components/home/`  
  Separate modules for the research page, the AI detector, and the landing page.

### What matters about the client

- the `page.tsx` files are no longer oversized containers with too many responsibilities
- complex scenarios are now driven by hooks and domain components
- test-taking runtime is concentrated in `components/tests/use-test-session.ts`
- test-builder runtime is concentrated in `components/tests-builder/use-test-builder.ts`

## Server Application

Path: `apps/server`

This is a Node.js and Express backend written in TypeScript.

### Main responsibilities of the server

- authentication and JWT issuing
- user-related flows
- creation, editing, and reading of tests
- submission storage and manual review
- flashcard-set management
- integration with the ML detection service
- database access through Prisma

### Important directories in `apps/server/src`

- `routes/`  
  HTTP routes. This is the entry point into the backend.

- `services/`  
  The core business logic. If you want to understand what the system really does, this is one of the main directories to read.

- `middleware/`  
  Authentication, token checks, and optional-auth handling.

- `validators/`  
  Payload validation.

- `mappers/`  
  Conversion of internal structures into DTOs or response shapes.

- `lib/prisma-client.ts`  
  Prisma initialization.

- `constants/index.ts`  
  Environment configuration, service URLs, ports, and other constants.

### Minimal server configuration

`apps/server/.env.example` already shows the required variables:

- `DATABASE_URL`
- `JWT_SECRET`
- `ML_SERVICE_URL`
- `PORT`

## ML Service and Model Layer

Path: `apps/model`

This directory has a different role from `research`.

### What `apps/model` is

This is the runtime layer for inference. Its job is not to prepare datasets or run academic experiments. Its job is to accept text as input and return a prediction in a format that the backend can consume.

### Main files

- `src/inference_api.py`  
  The central inference logic.

- `src/roberta_inference.py`  
  Loading and using the transformer model.

- `INTERFACE.md`  
  A document that describes the ML service contract and the returned response format.

- `Dockerfile.serve`  
  The Docker image for the inference runtime.

- `compose.yml`  
  A local way to start the model service separately.

- `requirements.serve.txt`  
  Dependencies specifically for the inference service.

### What should not be confused

- `apps/model` is the prediction-serving layer
- `research` is the preparation, analysis, and evidence layer

## Research Section

Path: `research`

This is the largest academic block in the repository. It should be treated as a separate research subsystem.

### Main directories

- `research/notebooks/`  
  Jupyter notebooks for investigation, analysis, evaluation, and summary preparation.

- `research/notebooks/1_pipeline/`  
  Materials about preparation and assembly of the pipeline.

- `research/notebooks/2_eda/`  
  Exploratory data analysis.

- `research/notebooks/3_experiments/`  
  Model comparisons, benchmarks, and final result summaries.

- `research/notebooks/4_transformers/`  
  Transformer-focused experiments.

- `research/data/`  
  Active datasets and derived data.

- `research/outputs/`  
  Versioned outputs such as metrics, plots, checkpoints, and summary files.

- `research/scripts/`  
  Scripts for dataset preparation, split generation, benchmark execution, and summary updates.

- `research/src/`  
  Supporting Python code for the ML pipeline.

- `research/config/`  
  Runtime configuration for active dataset versions, output paths, and run scenarios.

- `research/paper/`  
  Materials for the thesis text, presentation, diagrams, and final artifacts.

- `research/archive/`  
  Historical or inactive materials that should not be mixed with the current pipeline.

### What research means in practice

This is the part that answers:

- what texts the dataset was built from
- which dataset versions existed
- how data leakage was checked
- how classical ML and transformer approaches were compared
- what final conclusions were reached

### Important orientation files

- `research/README.md`
- `research/research_summary.md`
- `research/paper/paper.md`

## The tools Folder

Path: `tools`

This is not one subsystem and not part of the main production runtime. It is a set of separate local tools that were created for specific tasks during research, presentation preparation, and verification work.

The best way to think about `tools` is:

- this is not the product core
- this is not a universal library
- these are local working utilities
- each folder under `tools` has its own separate purpose

### `tools/ensemble_eval`

Main file:

- `tools/ensemble_eval/server.py`

What it is:

- a local Python HTTP server for manual AI detector testing
- a fast way to test ensemble inference without going through the whole web stack

What it actually does:

- changes into `research` if it was started from the wrong location
- wires in code from `research/src` and `apps/model/src`
- loads task bundles for inference
- tries to preload RoBERTa
- runs a warm-up prediction before the server starts
- strips some structural artifacts from input text, such as title blocks or table-of-contents fragments

Why it was needed in this project:

- to debug inference locally
- to test individual texts without the frontend and backend
- to quickly inspect the behavior of the aggregated detector

What it needs:

- a working Python environment in `research/.venv`
- models and dependencies expected by `research` and `apps/model`

Typical run command:

```bash
cd research
.venv/bin/python ../tools/ensemble_eval/server.py
```

The port is currently hardcoded as `3132`.

### `tools/gptzero_experiment`

Main files:

- `server.mjs`
- `experiment_state.json`
- `experiment_log.jsonl`
- `comparison_results.json`

What it is:

- a separate local tool for a GPTZero comparison experiment
- a very small HTTP server that lets you browse texts one by one and keep experiment state

What it actually does:

- reads the corpus from `research/data/datasets/human_extra_100_v2.jsonl`
- stores the current browsing index
- writes progress into `experiment_state.json`
- appends event records into `experiment_log.jsonl`
- serves a static interface from the `public` folder

Why it was needed in this project:

- to run manual or semi-automatic external comparisons
- to avoid losing progress while reviewing texts
- to record a controlled benchmark workflow

What it needs:

- Node.js
- access to the expected dataset in `research/data`

Typical run command:

```bash
cd tools/gptzero_experiment
npm install
npm start
```

The port is currently hardcoded as `3131`.

### `tools/screenshots`

Main files:

- `take_screenshots.js`
- `dump_login.js`
- `login_page.html`
- `package.json`

What it is:

- a set of local Playwright scripts for generating demonstration screenshots of the application

What `take_screenshots.js` does:

- opens the local frontend
- logs in with demo users
- follows teacher and student flows
- captures a sequence of screenshots for tests, submissions, and result pages

What `dump_login.js` does:

- opens the login page
- saves its HTML into `login_page.html`

What matters here:

- these are one-off or narrow-purpose utilities, not a clean universal module
- `take_screenshots.js` currently contains hardcoded demo emails, demo passwords, and a local output path for screenshots
- such scripts usually need adjustment before they are reused on another machine
- they depend on the local application already running

What it needs:

- `apps/client` must already be running locally
- demo accounts must exist in the local database
- Playwright must be installed

Typical run command:

```bash
cd tools/screenshots
npm install
node take_screenshots.js
```

### `tools/visualizer`

Main files:

- `index.html`
- `css/styles.css`
- `js/app.js`
- `js/dataLoader.js`
- `js/filterPanel.js`
- `js/textViewer.js`

What it is:

- a standalone browser-based dataset visualizer
- a small static interface that is not directly tied to the Next.js client

What it actually does:

- shows texts from different sources side by side
- makes it possible to visually compare human, gemini, gpt, paraphrase, and humanized variants
- helps filter data and inspect it as comparative examples

Why it was needed:

- for manual qualitative review of the dataset
- for demonstrating differences between sources
- for presentation purposes

What needs to be understood:

- this is not a production feature of the product
- it is a separate supporting page for working with the dataset
- its purpose is explanation and manual inspection of data, not end-user product interaction

## The core Folder

Path: `core`

This is the shared foundation between system parts.

### What is inside

- `core/types/`  
  Shared types for users, tests, flashcards, answers, and AI detection results.

- `core/constants.ts`  
  Shared domain constants.

- `core/utils/`  
  Shared functions for test logic, validation, and question-type rules.

### Why it exists

Without `core/`, the frontend, backend, and part of the ML integration would quickly diverge in data contracts. This folder reduces the risk of incompatibility between layers.

## What To Run Depending On The Task

If you do not need to start everything at once, use this guide:

- I want to see the product  
  You need `apps/client`, `apps/server`, and the database. For AI detection you also need `apps/model` or an available ML endpoint.

- I want to understand inference  
  You need `apps/model`, part of `research`, and optionally `tools/ensemble_eval`.

- I want to study the dataset and experiments  
  Start with `research/notebooks`, `research/scripts`, `research/research_summary.md`, and `tools/visualizer`.

- I want to understand external comparisons  
  Inspect `tools/gptzero_experiment`.

- I want to prepare screenshots or a demo  
  Inspect `tools/screenshots` and `research/paper`.

## Primary Docker Setup

For this repository, Docker is the primary way to run and develop the system. It matches the current project structure best because it already brings together the frontend, backend, PostgreSQL, and the ML service.

The main orchestration file is:

- `docker-compose.yml`

It starts:

- `postgres`  
  the PostgreSQL database

- `backend`  
  the Express API from `apps/server`

- `frontend`  
  the Next.js client from `apps/client`

- `ml-api`  
  the inference service from `apps/model`

What matters in the current configuration:

- `backend` depends on `postgres` and `ml-api`
- environment values come from the root `.env`, which is created from `.env.example`
- `frontend` uses an explicit `NEXT_PUBLIC_BACKEND_URL`
- `ml-api` mounts `research/outputs` and `research/data`
- `backend` receives `DATABASE_URL`, `JWT_SECRET`, and `ML_SERVICE_URL` through Docker environment variables

Before the first startup:

```bash
cp .env.example .env
```

Typical startup command:

```bash
docker compose up --build
```

After startup, the main endpoints are:

- frontend: `http://localhost:3000`
- backend: `http://localhost:3001`
- ml-api: `http://localhost:8000`
- postgres: `localhost:5432`

If you want detached mode:

```bash
docker compose up --build -d
```

If you want to stop the stack:

```bash
docker compose down
```

If you want to stop the stack and remove the database volume:

```bash
docker compose down -v
```

## Typical Workflows

### If you only need the web application

You need `docker-compose.yml`, which starts:

- `frontend`
- `backend`
- `postgres`
- `ml-api`

In this scenario, `research` is mainly needed as the source of models or academic context.

### If you need to explain the model and results

You need:

- `research`
- `apps/model`
- `tools/ensemble_eval`
- `tools/visualizer`

### If you need to run external comparisons

The most important paths are:

- `tools/gptzero_experiment`
- `research/data`
- `research/research_summary.md`

### If you need presentation or thesis materials

The most common paths are:

- `research/paper`
- `research/research_summary.md`
- `tools/screenshots`
- `tools/visualizer`

### If you need to understand data flow

A practical reading order is:

1. `core/types`
2. `apps/server/src/routes`
3. `apps/server/src/services`
4. `apps/client/app/*`
5. `apps/model/src`

## What Matters Before Archiving or Committing

- `node_modules`, `.next`, `dist`, `.venv`, and similar artifacts are not the meaningful thesis code
- `research/data` and `research/outputs` can be very large, so they should be included in the final archive only by explicit decision
- `tools` should be read as supporting local utilities, not as the central product
- `tools/screenshots` contains flows that are sensitive to the local environment
- `apps/model` and `research` do not duplicate each other, they cover different stages of the model lifecycle
- before the final commit, it is worth reviewing large files under `research/paper`, `research/data`, and `research/outputs` to avoid committing unnecessary artifacts

## Short Conclusion

The shortest useful mental model of this repository is:

- `apps/client` is the interface
- `apps/server` is the application logic and API
- `apps/model` is runtime inference
- `research` is the academic, experimental, and evidence layer
- `tools` are supporting working utilities
- `core` is the shared contract between layers
