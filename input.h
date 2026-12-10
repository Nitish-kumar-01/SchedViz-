#pragma once

#include "process.h"

/// Reads an integer in [lo, hi] from stdin; returns false on EOF.
bool readInt(const std::string &prompt, int lo, int hi, int &out);

/// Interactively reads a set of processes from stdin; returns false on EOF.
bool readProcesses(std::vector<Process> &p);
