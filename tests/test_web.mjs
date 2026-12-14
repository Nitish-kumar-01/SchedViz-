import assert from "node:assert/strict";
import {
    FCFS,
    PriorityAging,
    RoundRobin,
    SJF,
    SRTF,
    createProcess,
    eligibleCount,
    multiCoreOptimizer,
} from "../public/scheduler.js";

function approxEqual(a, b, eps = 1e-6) {
    assert.ok(Math.abs(a - b) < eps, `Expected ${a} ≈ ${b}`);
}

// 1. FCFS with idle gap and tie-breaking
{
    const p = [
        createProcess(2, 2, 3, 1),
        createProcess(1, 2, 4, 2),
        createProcess(3, 10, 2, 1),
    ];
    const r = FCFS(p);
    assert.equal(r.procs.length, 3);
    assert.deepEqual(
        [r.procs[0].start, r.procs[0].completion, r.procs[0].waiting, r.procs[0].turnaround],
        [2, 6, 0, 4]
    );
    assert.deepEqual(
        [r.procs[1].start, r.procs[1].completion, r.procs[1].waiting, r.procs[1].turnaround],
        [6, 9, 4, 7]
    );
    assert.deepEqual(
        [r.procs[2].start, r.procs[2].completion, r.procs[2].waiting, r.procs[2].turnaround],
        [10, 12, 0, 2]
    );
    approxEqual(r.avgWT, 4 / 3);
    approxEqual(r.avgTAT, 13 / 3);
    assert.equal(r.gantt.length, 5);
    assert.deepEqual(r.gantt[0], { pid: -1, from: 0, to: 2 });
    assert.deepEqual(r.gantt[3], { pid: -1, from: 9, to: 10 });
}

// 2. SJF (Non-preemptive)
{
    const p = [
        createProcess(1, 0, 7, 1),
        createProcess(2, 2, 4, 1),
        createProcess(3, 4, 1, 1),
        createProcess(4, 5, 4, 1),
    ];
    const r = SJF(p);
    assert.deepEqual(
        r.procs.map((pr) => pr.completion),
        [7, 12, 8, 16]
    );
    approxEqual(r.avgWT, 4.0);
}

// 3. SRTF (Preemptive)
{
    const p = [
        createProcess(1, 0, 8, 1),
        createProcess(2, 1, 4, 1),
        createProcess(3, 2, 9, 1),
        createProcess(4, 3, 5, 1),
    ];
    const r = SRTF(p);
    assert.deepEqual(
        r.procs.map((pr) => pr.completion),
        [17, 5, 26, 10]
    );
    approxEqual(r.avgWT, 6.5);
}

// 4. Round Robin
{
    const p = [
        createProcess(1, 0, 5, 1),
        createProcess(2, 1, 3, 1),
        createProcess(3, 2, 1, 1),
    ];
    const r = RoundRobin(p, 2);
    assert.deepEqual(
        r.procs.map((pr) => pr.completion),
        [9, 8, 5]
    );
    approxEqual(r.avgWT, 10 / 3);
    assert.throws(() => RoundRobin(p, 0));
}

// 5. Priority with Aging
{
    const p = [
        createProcess(1, 0, 2, 3),
        createProcess(2, 0, 5, 1),
        createProcess(3, 5, 5, 1),
        createProcess(4, 10, 5, 1),
    ];
    const r = PriorityAging(p);
    assert.equal(r.procs[0].pid, 1);
    assert.equal(r.procs[0].start, 10);
    assert.equal(r.procs[0].completion, 17);
}

// 6. DP Multi-Core Optimizer
{
    const p = [
        createProcess(1, 0, 4, 1),
        createProcess(2, 0, 6, 1),
        createProcess(3, 0, 5, 1),
        createProcess(4, 0, 12, 1),
    ];
    assert.equal(eligibleCount(p, 10), 3);
    const res = multiCoreOptimizer(p, 10, 2);
    assert.equal(res.count, 3);
    assert.deepEqual(res.skipped, [4]);
    assert.ok(res.cores.length >= 1 && res.cores.length <= 2);

    assert.equal(multiCoreOptimizer(p, 10, 0).count, 0);
    assert.equal(multiCoreOptimizer(p, 0, 2).count, 0);
}

// 7. Empty input safety
{
    const r = FCFS([]);
    assert.equal(r.procs.length, 0);
    assert.equal(r.gantt.length, 0);
    assert.equal(r.avgWT, 0);
    assert.equal(r.avgTAT, 0);
}

console.log("All web engine tests passed!");
