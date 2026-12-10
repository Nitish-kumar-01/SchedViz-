#include <algorithm>
#include <iostream>
#include "process.h"
#include "scheduler.h"
#include "optimizer.h"
#include "display.h"
#include "input.h"

using namespace std;

int main() {
    vector<Process> p;
    if (!readProcesses(p)) return 0;
    printInput(p);

    while (true) {
        printMenu();

        int ch;
        if (!readInt("Enter choice: ", 0, 9, ch)) break;

        if (ch == 0) {
            cout << "\nThank you!\n";
            break;
        }
        else if (ch == 1) {
            printReport(FCFS(p));
        }
        else if (ch == 2) {
            printReport(SJF(p));
        }
        else if (ch == 3) {
            printReport(SRTF(p));
        }
        else if (ch == 4) {
            int q;
            if (!readInt("Enter time quantum (1-" + to_string(MAX_BURST) + "): ", 1, MAX_BURST, q)) break;
            printReport(RoundRobin(p, q));
        }
        else if (ch == 5) {
            printReport(PriorityAging(p));
        }
        else if (ch == 6) {
            int T, c;
            if (!readInt("Enter time limit per core (1-" + to_string(MAX_ARRIVAL) + "): ", 1, MAX_ARRIVAL, T)) break;
            if (!readInt("Enter number of cores (1-" + to_string(MAX_PROCESSES) + "): ", 1, MAX_PROCESSES, c)) break;

            int fits = eligibleCount(p, T);
            if (fits > DP_LIMIT) {
                cout << "\nOptimizer supports at most " << DP_LIMIT
                     << " eligible processes, found " << fits << ".\n";
            } else {
                c = min(c, max(fits, 1));
                printOptimizer(multiCoreOptimizer(p, T, c), T, c, p);
            }
        }
        else if (ch == 7) {
            int q;
            if (!readInt("Enter time quantum for Round Robin (1-" + to_string(MAX_BURST) + "): ", 1, MAX_BURST, q)) break;

            vector<Report> all;
            all.push_back(FCFS(p));
            all.push_back(SJF(p));
            all.push_back(SRTF(p));
            all.push_back(RoundRobin(p, q));
            all.push_back(PriorityAging(p));
            printComparison(all);
        }
        else if (ch == 8) {
            printInput(p);
        }
        else if (ch == 9) {
            vector<Process> fresh;
            if (!readProcesses(fresh)) break;
            p = fresh;
            printInput(p);
        }
    }
    return 0;
}
