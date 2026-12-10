#include "display.h"
#include <algorithm>
#include <iomanip>
#include <iostream>

using namespace std;

const int GANTT_WIDTH = 70;

static int findBurst(const vector<Process> &p, int pid) {
    for (const auto &pr : p) {
        if (pr.pid == pid) return pr.burst;
    }
    return 0;
}

static string label(int pid) {
    if (pid < 0) return "IDLE";
    return "P" + to_string(pid);
}

static void printRow(const string &border, const string &cells, const string &times) {
    cout << border << "\n" << cells << "\n" << border << "\n" << times << "\n";
}

static void printGantt(const vector<Slice> &g) {
    cout << "\nGantt Chart:\n";
    if (g.empty()) {
        cout << "(empty)\n";
        return;
    }

    string border = "+", cells = "|", times;
    for (size_t k = 0; k < g.size(); k++) {
        int dur = g[k].to - g[k].from;
        string text = label(g[k].pid);
        string t = to_string(g[k].from);

        int w = min(max(dur * 2, 6), 16);
        w = max(w, (int)t.size() + 1);
        w = max(w, (int)text.size() + 2);

        if (border.size() > 1 && (int)border.size() + w + 1 > GANTT_WIDTH) {
            times += to_string(g[k - 1].to);
            printRow(border, cells, times);
            cout << "\n";
            border = "+";
            cells = "|";
            times = "";
        }

        int left = (w - (int)text.size()) / 2;
        int right = w - (int)text.size() - left;
        cells += string(left, ' ') + text + string(right, ' ') + "|";
        border += string(w, '-') + "+";
        times += t + string(w + 1 - t.size(), ' ');
    }
    times += to_string(g.back().to);
    printRow(border, cells, times);
}

void printMenu() {
    cout << "\n------ CPU SCHEDULING ANALYZER ------";
    cout << "\n1. FCFS";
    cout << "\n2. SJF (Non-Preemptive)";
    cout << "\n3. SRTF (Preemptive SJF)";
    cout << "\n4. Round Robin";
    cout << "\n5. Priority Scheduling (with Aging)";
    cout << "\n6. DP Multi-Core Optimizer";
    cout << "\n7. Compare All Algorithms";
    cout << "\n8. Show Process Table";
    cout << "\n9. Enter New Process Set";
    cout << "\n0. Exit\n";
}

void printInput(const vector<Process> &p) {
    cout << "\n" << left << setw(6) << "PID" << setw(9) << "Arrival"
         << setw(8) << "Burst" << setw(9) << "Priority" << "\n";
    cout << string(32, '-') << "\n";
    for (const auto &pr : p) {
        cout << left << setw(6) << label(pr.pid) << setw(9) << pr.arrival
             << setw(8) << pr.burst << setw(9) << pr.priority << "\n";
    }
}

void printReport(const Report &r) {
    cout << "\n=== " << r.name << " ===\n";

    cout << "\n" << left << setw(6) << "PID" << setw(6) << "AT" << setw(6) << "BT"
         << setw(6) << "ST" << setw(6) << "CT" << setw(6) << "WT" << setw(6) << "TAT" << "\n";
    cout << string(42, '-') << "\n";
    for (const auto &pr : r.procs) {
        cout << left << setw(6) << label(pr.pid) << setw(6) << pr.arrival
             << setw(6) << pr.burst << setw(6) << pr.start << setw(6) << pr.completion
             << setw(6) << pr.waiting << setw(6) << pr.turnaround << "\n";
    }

    cout << fixed << setprecision(2);
    cout << "\nAverage Waiting Time    = " << r.avgWT;
    cout << "\nAverage Turnaround Time = " << r.avgTAT << "\n";

    printGantt(r.gantt);
}

void printComparison(const vector<Report> &reports) {
    if (reports.empty()) return;
    cout << "\n=== Comparative Analysis ===\n\n";
    cout << left << setw(32) << "Algorithm" << setw(12) << "Avg WT" << setw(12) << "Avg TAT" << "\n";
    cout << string(56, '-') << "\n";

    cout << fixed << setprecision(2);
    for (const auto &r : reports) {
        cout << left << setw(32) << r.name << setw(12) << r.avgWT << setw(12) << r.avgTAT << "\n";
    }

    double bestWT = reports[0].avgWT, bestTAT = reports[0].avgTAT;
    for (const auto &r : reports) {
        bestWT = min(bestWT, r.avgWT);
        bestTAT = min(bestTAT, r.avgTAT);
    }

    string wtNames, tatNames;
    for (const auto &r : reports) {
        if (r.avgWT == bestWT) wtNames += (wtNames.empty() ? "" : ", ") + r.name;
        if (r.avgTAT == bestTAT) tatNames += (tatNames.empty() ? "" : ", ") + r.name;
    }

    cout << "\nLowest Avg WT  : " << wtNames << " (" << bestWT << ")";
    cout << "\nLowest Avg TAT : " << tatNames << " (" << bestTAT << ")\n";
}

void printOptimizer(const DPResult &res, int T, int cores, const vector<Process> &p) {
    cout << "\n=== DP Multi-Core Optimizer ===\n";
    cout << "Time limit per core = " << T << ", cores = " << cores << "\n";
    cout << "Max processes completed = " << res.count << "\n\n";

    if (res.count == 0) {
        cout << "No processes can fit within the given cores and time limit.\n";
    } else {
        for (size_t c = 0; c < res.cores.size(); c++) {
            int load = 0;
            cout << "Core " << c + 1 << ": ";
            for (int pid : res.cores[c]) {
                int burst = findBurst(p, pid);
                load += burst;
                cout << label(pid) << "(" << burst << ") ";
            }
            cout << "-> busy " << load << "/" << T << "\n";
        }
    }

    if (!res.skipped.empty()) {
        cout << "\nBurst longer than time limit, cannot run: ";
        for (int pid : res.skipped) cout << label(pid) << " ";
        cout << "\n";
    }
}
