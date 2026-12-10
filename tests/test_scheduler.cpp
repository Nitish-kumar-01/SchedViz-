#include "display.h"
#include "optimizer.h"
#include "process.h"
#include "scheduler.h"

#include <cassert>
#include <cmath>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <vector>

using namespace std;

static bool approxEqual(double a, double b, double eps = 1e-6) {
    return fabs(a - b) < eps;
}

static void testFCFSWithIdleAndTieBreak() {
    // Out-of-order arrivals, initial idle gap [0, 2), and tie at arrival=2 (P1 before P2)
    vector<Process> p = {
        Process(2, 2, 3, 1),
        Process(1, 2, 4, 2),
        Process(3, 10, 2, 1),
    };
    Report r = FCFS(p);
    assert(r.procs.size() == 3);
    // P1 runs [2,6), P2 runs [6,9), IDLE [9,10), P3 runs [10,12)
    assert(r.procs[0].pid == 1 && r.procs[0].start == 2 && r.procs[0].completion == 6);
    assert(r.procs[0].waiting == 0 && r.procs[0].turnaround == 4);
    assert(r.procs[1].pid == 2 && r.procs[1].start == 6 && r.procs[1].completion == 9);
    assert(r.procs[1].waiting == 4 && r.procs[1].turnaround == 7);
    assert(r.procs[2].pid == 3 && r.procs[2].start == 10 && r.procs[2].completion == 12);
    assert(r.procs[2].waiting == 0 && r.procs[2].turnaround == 2);

    assert(approxEqual(r.avgWT, 4.0 / 3.0));
    assert(approxEqual(r.avgTAT, 13.0 / 3.0));
    assert(r.gantt.size() == 5);
    assert(r.gantt[0].pid == -1 && r.gantt[0].from == 0 && r.gantt[0].to == 2);
    assert(r.gantt[3].pid == -1 && r.gantt[3].from == 9 && r.gantt[3].to == 10);
}

static void testSJFNonPreemptive() {
    vector<Process> p = {
        Process(1, 0, 7, 1),
        Process(2, 2, 4, 1),
        Process(3, 4, 1, 1),
        Process(4, 5, 4, 1),
    };
    Report r = SJF(p);
    // P1 [0,7), then P3 [7,8), then P2 [8,12), then P4 [12,16)
    assert(r.procs[0].completion == 7 && r.procs[0].waiting == 0);
    assert(r.procs[1].completion == 12 && r.procs[1].waiting == 6);
    assert(r.procs[2].completion == 8 && r.procs[2].waiting == 3);
    assert(r.procs[3].completion == 16 && r.procs[3].waiting == 7);
    assert(approxEqual(r.avgWT, 4.0));
}

static void testSRTFPreemptive() {
    vector<Process> p = {
        Process(1, 0, 8, 1),
        Process(2, 1, 4, 1),
        Process(3, 2, 9, 1),
        Process(4, 3, 5, 1),
    };
    Report r = SRTF(p);
    // P1 [0,1) rem=7; P2 [1,5) finishes; P4 [5,10) finishes; P1 [10,17) finishes; P3 [17,26) finishes
    assert(r.procs[0].completion == 17 && r.procs[0].waiting == 9);
    assert(r.procs[1].completion == 5 && r.procs[1].waiting == 0);
    assert(r.procs[2].completion == 26 && r.procs[2].waiting == 15);
    assert(r.procs[3].completion == 10 && r.procs[3].waiting == 2);
    assert(approxEqual(r.avgWT, 6.5));
}

static void testRoundRobin() {
    vector<Process> p = {
        Process(1, 0, 5, 1),
        Process(2, 1, 3, 1),
        Process(3, 2, 1, 1),
    };
    Report r = RoundRobin(p, 2);
    // [0,2) P1(rem 3) -> arrives P2,P3 -> [2,4) P2(rem 1) -> [4,5) P3(done) -> [5,7) P1(rem 1) -> [7,8) P2(done) -> [8,9) P1(done)
    assert(r.procs[0].completion == 9 && r.procs[0].waiting == 4);
    assert(r.procs[1].completion == 8 && r.procs[1].waiting == 4);
    assert(r.procs[2].completion == 5 && r.procs[2].waiting == 2);
    assert(approxEqual(r.avgWT, 10.0 / 3.0));

    bool threw = false;
    try {
        RoundRobin(p, 0);
    } catch (const invalid_argument &) {
        threw = true;
    }
    assert(threw);
}

static void testPriorityAging() {
    // Low-priority P1 arrives at 0; high-priority P2..P4 keep arriving, but P1 ages every 5 ticks.
    vector<Process> p = {
        Process(1, 0, 2, 3),
        Process(2, 0, 5, 1),
        Process(3, 5, 5, 1),
        Process(4, 10, 5, 1),
    };
    Report r = PriorityAging(p);
    // At t=0: P2 (prio 1) runs [0,5).
    // At t=5: P1 has waited 5 ticks -> boost = 1 -> eff = 2; P3 arrives with prio 1 -> P3 runs [5,10).
    // At t=10: P1 has waited 10 ticks -> boost = 2 -> eff = 1; P4 arrives prio 1; P1 arrived earlier -> P1 runs [10,11).
    // Running resets P1's aging counter (lastRan=11), so P4 preempts for [11,16), then P1 finishes [16,17).
    assert(r.procs[0].pid == 1);
    assert(r.procs[0].start == 10);
    assert(r.procs[0].completion == 17);
}

static void testMultiCoreOptimizer() {
    vector<Process> p = {
        Process(1, 0, 4, 1),
        Process(2, 0, 6, 1),
        Process(3, 0, 5, 1),
        Process(4, 0, 12, 1), // exceeds T=10
    };
    assert(eligibleCount(p, 10) == 3);

    DPResult res = multiCoreOptimizer(p, 10, 2);
    assert(res.count == 3);
    assert(res.skipped.size() == 1 && res.skipped[0] == 4);
    assert(!res.cores.empty() && res.cores.size() <= 2);

    // Zero cores or zero time limit yields empty result cleanly
    DPResult zeroCores = multiCoreOptimizer(p, 10, 0);
    assert(zeroCores.count == 0 && zeroCores.cores.empty());

    DPResult zeroTime = multiCoreOptimizer(p, 0, 2);
    assert(zeroTime.count == 0 && zeroTime.cores.empty());
}

static void testEmptyAndDisplaySafety() {
    vector<Process> empty;
    Report r = FCFS(empty);
    assert(r.procs.empty() && r.gantt.empty());
    assert(approxEqual(r.avgWT, 0.0));
    assert(approxEqual(r.avgTAT, 0.0));

    // Redirect stdout to ensure display helpers handle empty inputs and non-sequential PIDs safely
    streambuf *oldCout = cout.rdbuf();
    ostringstream sink;
    cout.rdbuf(sink.rdbuf());

    printReport(r);
    printComparison({});

    vector<Process> customPids = {Process(10, 0, 3, 1), Process(25, 0, 4, 1)};
    DPResult res = multiCoreOptimizer(customPids, 5, 2);
    printOptimizer(res, 5, 2, customPids);

    cout.rdbuf(oldCout);
    assert(sink.str().find("P10(3)") != string::npos);
    assert(sink.str().find("P25(4)") != string::npos);
}

int main() {
    testFCFSWithIdleAndTieBreak();
    testSJFNonPreemptive();
    testSRTFPreemptive();
    testRoundRobin();
    testPriorityAging();
    testMultiCoreOptimizer();
    testEmptyAndDisplaySafety();

    cout << "All tests passed!\n";
    return 0;
}
