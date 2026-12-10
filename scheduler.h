#pragma once

#include "process.h"

/// First-Come, First-Served (non-preemptive).
Report FCFS(std::vector<Process> p);

/// Shortest Job First (non-preemptive).
Report SJF(std::vector<Process> p);

/// Shortest Remaining Time First (preemptive SJF).
Report SRTF(std::vector<Process> p);

/// Round Robin with the given positive time quantum.
Report RoundRobin(std::vector<Process> p, int quantum);

/// Preemptive Priority Scheduling with aging to prevent starvation.
Report PriorityAging(std::vector<Process> p);
