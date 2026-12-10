# Process Scheduling Analyzer (C++17)

A console-based CPU scheduling simulator and multi-core resource optimizer built with C++17 and the STL. Designed to visualize scheduling behavior, compare latency metrics across algorithms, and pack processes onto multiple cores using bitmask dynamic programming.

## Features

- **FCFS** (First-Come, First-Served)
- **SJF** (Non-preemptive Shortest Job First)
- **SRTF** (Preemptive Shortest Remaining Time First)
- **Round Robin** with a configurable time quantum
- **Priority Scheduling with Aging** to prevent starvation
- **DP Multi-Core Optimizer** to maximize completed processes within a per-core time limit
- **ASCII Gantt Chart** for every schedule, including idle CPU gaps and automatic line wrapping
- **Comparative Analysis** table of Average Waiting Time (AWT) and Average Turnaround Time (TAT)

## Quick Start

### Build and Run with `make`

```bash
make
./scheduler
```

Or build and run in one step:

```bash
make run
```

### Run the Test Suite

```bash
make test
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
main.cpp                 Interactive CLI menu loop
process.h                Process, Slice, Report structs and limits
scheduler.h / .cpp       FCFS, SJF, SRTF, Round Robin, Priority with Aging
optimizer.h / .cpp       Bitmask-DP multi-core optimizer
display.h / .cpp         Process tables, ASCII Gantt chart, comparison view
input.h / .cpp           Validated stdin readers
tests/test_scheduler.cpp Unit and edge-case test suite
Makefile                 Build, run, test, and clean targets
.gitignore               Ignores compiled binaries and build artifacts
```
