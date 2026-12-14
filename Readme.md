# SchedViz — Process Scheduling Analyzer (C++17 & Web UI)

A CPU scheduling simulator and bitmask-DP multi-core resource optimizer available both as a **C++17 console application** and a **Vercel-ready interactive web visualizer** (`public/`).

## Features

- **FCFS** (First-Come, First-Served)
- **SJF** (Non-preemptive Shortest Job First)
- **SRTF** (Preemptive Shortest Remaining Time First)
- **Round Robin** with a configurable time quantum
- **Priority Scheduling with Aging** to prevent starvation
- **DP Multi-Core Optimizer** to maximize completed processes within a per-core time limit
- **Gantt Chart Visualization** (ASCII in CLI, proportional color-coded timeline in Web UI), including idle CPU gaps
- **Comparative Analysis** of Average Waiting Time (AWT) and Average Turnaround Time (TAT)

## Deploy on Vercel

This repository includes [vercel.json](vercel.json) configured with `"outputDirectory": "public"` so Vercel serves the static web app directly with zero build dependencies:

1. Push to GitHub (already configured at `Nitish-kumar-01/SchedViz-`).
2. Go to [vercel.com/new](https://vercel.com/new), import `Nitish-kumar-01/SchedViz-`, and click **Deploy** (leave Framework Preset as **Other**).
3. Or deploy via the Vercel CLI:

```bash
npx vercel --prod
```

To preview the web UI locally:

```bash
npx serve public
```

## Quick Start (C++17 CLI)

### Build and Run with `make`

```bash
make
./scheduler
```

Or build and run in one step:

```bash
make run
```

### Run the Test Suites

```bash
make test       # C++17 unit tests
make test-web   # Web JS engine tests (requires Node.js)
```

### Clean Build Artifacts

```bash
make clean
```

### Direct Compilation (without `make`)

```bash
g++ -std=c++17 -Wall -Wextra -Wpedantic -O2 *.cpp -o scheduler
./scheduler
```

## Algorithm Details

### Priority Scheduling and Aging

- Lower priority numbers represent higher priority (`0` is highest).
- Every `AGING_INTERVAL` (`5`) time units a ready process waits without running, its effective priority improves by `1` level (`max(0, priority - boost)`).
- The wait timer resets whenever the process executes, preventing indefinite starvation.

### DP Multi-Core Optimizer

- Given a per-core time budget `T` and `C` cores, finds the maximum number of processes that can run to completion (each process assigned to a single core).
- Uses bitmask DP over subsets of eligible processes (`burst <= T`), tracking `(minimum cores used, load on last core)` and breaking ties by minimum total burst time.
- Supports up to `DP_LIMIT` (`20`) eligible processes; processes with `burst > T` are listed as unschedulable.

## Input Constraints & Edge Cases

- `MAX_PROCESSES`: `100`
- `MAX_ARRIVAL`: `10000`
- `MAX_BURST`: `1000`
- `MAX_PRIORITY`: `100`
- Handles idle CPU gaps, arbitrary input arrival order, and deterministic tie-breaking (by arrival time, then PID).
- Validates numeric and range input, rejects trailing non-numeric characters, and exits cleanly on EOF.
- Simulates on copies of the process list so runs remain isolated.

## Project Structure

```text
public/                  Vercel-ready static web app
  index.html             Web UI layout
  styles.css             Responsive dark theme & Gantt/core styles
  scheduler.js           ES module port of scheduling & DP algorithms
  app.js                 Interactive state, presets, tables, and charts
vercel.json              Vercel static deployment config (outputDirectory: public)
main.cpp                 Interactive C++ CLI menu loop
process.h                Process, Slice, Report structs and limits
scheduler.h / .cpp       FCFS, SJF, SRTF, Round Robin, Priority with Aging
optimizer.h / .cpp       Bitmask-DP multi-core optimizer
display.h / .cpp         Process tables, ASCII Gantt chart, comparison view
input.h / .cpp           Validated stdin readers
tests/test_scheduler.cpp C++17 unit and edge-case test suite
tests/test_web.mjs       Node.js verification tests for public/scheduler.js
Makefile                 Build, run, test, test-web, and clean targets
.gitignore               Ignores compiled binaries and build artifacts
```
