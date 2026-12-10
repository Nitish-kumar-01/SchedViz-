#pragma once

#include "process.h"

inline constexpr int DP_LIMIT = 20;

/// Result of the bitmask-DP multi-core process assignment.
struct DPResult {
    int count = 0;
    std::vector<std::vector<int>> cores;
    std::vector<int> skipped;
};

/// Returns the number of processes whose burst fits within time limit T.
int eligibleCount(const std::vector<Process> &p, int T);

/// Finds the maximum number of processes completable on `cores` cores within time `T`.
DPResult multiCoreOptimizer(const std::vector<Process> &p, int T, int cores);
