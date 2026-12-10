#pragma once

#include <string>
#include <vector>

inline constexpr int MAX_PROCESSES = 100;
inline constexpr int MAX_ARRIVAL = 10000;
inline constexpr int MAX_BURST = 1000;
inline constexpr int MAX_PRIORITY = 100;
inline constexpr int AGING_INTERVAL = 5;

/// Represents a single process and its scheduling metrics.
struct Process {
    int pid;
    int arrival;
    int burst;
    int remaining;
    int priority;

    int start = -1;
    int completion = 0;
    int waiting = 0;
    int turnaround = 0;

    Process(int id, int a, int b, int p)
        : pid(id), arrival(a), burst(b), remaining(b), priority(p) {}
};

/// Represents one contiguous execution (or idle, pid == -1) interval on the CPU.
struct Slice {
    int pid;
    int from;
    int to;
};

/// Holds the full simulation output for a scheduling algorithm.
struct Report {
    std::string name;
    std::vector<Process> procs;
    std::vector<Slice> gantt;
    double avgWT = 0.0;
    double avgTAT = 0.0;
};
