#pragma once

#include "optimizer.h"
#include "process.h"

void printMenu();
void printInput(const std::vector<Process> &p);
void printReport(const Report &r);
void printComparison(const std::vector<Report> &reports);
void printOptimizer(const DPResult &res, int T, int cores, const std::vector<Process> &p);
