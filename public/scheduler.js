export const MAX_PROCESSES = 100;
export const MAX_ARRIVAL = 10000;
export const MAX_BURST = 1000;
export const MAX_PRIORITY = 100;
export const AGING_INTERVAL = 5;
export const DP_LIMIT = 20;

export function createProcess(pid, arrival, burst, priority) {
    return {
        pid,
        arrival,
        burst,
        remaining: burst,
        priority,
        start: -1,
        completion: 0,
        waiting: 0,
        turnaround: 0,
    };
}

function cloneProcesses(processes) {
    return processes.map((p) => createProcess(p.pid, p.arrival, p.burst, p.priority));
}

function arrivesFirst(a, b) {
    if (a.arrival !== b.arrival) return a.arrival - b.arrival;
    return a.pid - b.pid;
}

function addSlice(gantt, pid, from, to) {
    if (from >= to) return;
    if (gantt.length > 0) {
        const last = gantt[gantt.length - 1];
        if (last.pid === pid && last.to === from) {
            last.to = to;
            return;
        }
    }
    gantt.push({ pid, from, to });
}

function finishProcess(p, time) {
    p.remaining = 0;
    p.completion = time;
    p.turnaround = time - p.arrival;
    p.waiting = p.turnaround - p.burst;
}

function nextArrival(processes, time) {
    let best = Number.POSITIVE_INFINITY;
    for (const pr of processes) {
        if (pr.remaining > 0 && pr.arrival > time) {
            best = Math.min(best, pr.arrival);
        }
    }
    return best;
}

function buildReport(name, processes, gantt) {
    const procs = [...processes].sort((a, b) => a.pid - b.pid);
    let wt = 0;
    let tat = 0;
    for (const pr of procs) {
        wt += pr.waiting;
        tat += pr.turnaround;
    }
    return {
        name,
        procs,
        gantt,
        avgWT: procs.length > 0 ? wt / procs.length : 0,
        avgTAT: procs.length > 0 ? tat / procs.length : 0,
    };
}

function agedPriority(pr, lastRan, time) {
    const boost = Math.floor((time - lastRan) / AGING_INTERVAL);
    return Math.max(0, pr.priority - boost);
}

export function FCFS(processes) {
    const p = cloneProcesses(processes).sort(arrivesFirst);
    const gantt = [];
    let time = 0;

    for (const pr of p) {
        if (time < pr.arrival) {
            addSlice(gantt, -1, time, pr.arrival);
            time = pr.arrival;
        }
        pr.start = time;
        addSlice(gantt, pr.pid, time, time + pr.burst);
        time += pr.burst;
        finishProcess(pr, time);
    }

    return buildReport("FCFS", p, gantt);
}

export function SJF(processes) {
    const p = cloneProcesses(processes);
    const n = p.length;
    const gantt = [];
    let done = 0;
    let time = 0;

    while (done < n) {
        let idx = -1;
        for (let i = 0; i < n; i++) {
            if (p[i].remaining === 0 || p[i].arrival > time) continue;
            if (
                idx === -1 ||
                p[i].burst < p[idx].burst ||
                (p[i].burst === p[idx].burst && arrivesFirst(p[i], p[idx]) < 0)
            ) {
                idx = i;
            }
        }

        if (idx === -1) {
            const nx = nextArrival(p, time);
            addSlice(gantt, -1, time, nx);
            time = nx;
            continue;
        }

        p[idx].start = time;
        addSlice(gantt, p[idx].pid, time, time + p[idx].burst);
        time += p[idx].burst;
        finishProcess(p[idx], time);
        done++;
    }

    return buildReport("SJF (Non-Preemptive)", p, gantt);
}

export function SRTF(processes) {
    const p = cloneProcesses(processes);
    const n = p.length;
    const gantt = [];
    let done = 0;
    let time = 0;

    while (done < n) {
        let idx = -1;
        for (let i = 0; i < n; i++) {
            if (p[i].remaining === 0 || p[i].arrival > time) continue;
            if (
                idx === -1 ||
                p[i].remaining < p[idx].remaining ||
                (p[i].remaining === p[idx].remaining && arrivesFirst(p[i], p[idx]) < 0)
            ) {
                idx = i;
            }
        }

        if (idx === -1) {
            const nx = nextArrival(p, time);
            addSlice(gantt, -1, time, nx);
            time = nx;
            continue;
        }

        if (p[idx].start === -1) p[idx].start = time;
        addSlice(gantt, p[idx].pid, time, time + 1);
        p[idx].remaining--;
        time++;

        if (p[idx].remaining === 0) {
            finishProcess(p[idx], time);
            done++;
        }
    }

    return buildReport("SRTF (Preemptive SJF)", p, gantt);
}

export function RoundRobin(processes, quantum) {
    if (!Number.isInteger(quantum) || quantum <= 0) {
        throw new Error("Round Robin time quantum must be a positive integer");
    }

    const p = cloneProcesses(processes);
    const n = p.length;
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) =>
        arrivesFirst(p[a], p[b])
    );

    const queue = [];
    const gantt = [];
    let next = 0;
    let done = 0;
    let time = 0;

    while (done < n) {
        while (next < n && p[order[next]].arrival <= time) {
            queue.push(order[next++]);
        }

        if (queue.length === 0) {
            const at = p[order[next]].arrival;
            addSlice(gantt, -1, time, at);
            time = at;
            continue;
        }

        const i = queue.shift();
        if (p[i].start === -1) p[i].start = time;

        const run = Math.min(quantum, p[i].remaining);
        addSlice(gantt, p[i].pid, time, time + run);
        time += run;
        p[i].remaining -= run;

        // Enqueue newly arrived processes before re-queueing the preempted one.
        while (next < n && p[order[next]].arrival <= time) {
            queue.push(order[next++]);
        }

        if (p[i].remaining > 0) {
            queue.push(i);
        } else {
            finishProcess(p[i], time);
            done++;
        }
    }

    return buildReport(`Round Robin (Q=${quantum})`, p, gantt);
}

export function PriorityAging(processes) {
    const p = cloneProcesses(processes);
    const n = p.length;
    const gantt = [];
    const lastRan = p.map((pr) => pr.arrival);
    let done = 0;
    let time = 0;

    while (done < n) {
        let idx = -1;
        let best = Number.POSITIVE_INFINITY;

        for (let i = 0; i < n; i++) {
            if (p[i].remaining === 0 || p[i].arrival > time) continue;
            const eff = agedPriority(p[i], lastRan[i], time);
            if (
                idx === -1 ||
                eff < best ||
                (eff === best && arrivesFirst(p[i], p[idx]) < 0)
            ) {
                idx = i;
                best = eff;
            }
        }

        if (idx === -1) {
            const nx = nextArrival(p, time);
            addSlice(gantt, -1, time, nx);
            time = nx;
            continue;
        }

        if (p[idx].start === -1) p[idx].start = time;
        addSlice(gantt, p[idx].pid, time, time + 1);
        p[idx].remaining--;
        time++;
        lastRan[idx] = time;

        if (p[idx].remaining === 0) {
            finishProcess(p[idx], time);
            done++;
        }
    }

    return buildReport("Priority (Preemptive + Aging)", p, gantt);
}

export function eligibleCount(processes, T) {
    let fits = 0;
    for (const pr of processes) {
        if (pr.burst <= T) fits++;
    }
    return fits;
}

export function multiCoreOptimizer(processes, T, cores) {
    const res = {
        count: 0,
        cores: [],
        skipped: [],
    };
    if (T <= 0 || cores <= 0) return res;

    const id = [];
    for (let i = 0; i < processes.length; i++) {
        if (processes[i].burst <= T) id.push(i);
        else res.skipped.push(processes[i].pid);
    }

    id.sort((a, b) => {
        if (processes[a].burst !== processes[b].burst) {
            return processes[a].burst - processes[b].burst;
        }
        return processes[a].pid - processes[b].pid;
    });

    const m = id.length;
    if (m === 0 || m > DP_LIMIT) return res;

    const INF = 1e9;
    const full = 1 << m;
    const dpCores = new Int32Array(full).fill(INF);
    const dpLoad = new Int32Array(full).fill(INF);
    const last = new Int32Array(full).fill(-1);
    const cnt = new Int32Array(full).fill(0);

    dpCores[0] = 1;
    dpLoad[0] = 0;

    for (let mask = 0; mask < full; mask++) {
        if (mask > 0) cnt[mask] = cnt[mask >> 1] + (mask & 1);
        if (dpCores[mask] > cores) continue;

        for (let i = 0; i < m; i++) {
            if (mask & (1 << i)) continue;
            const b = processes[id[i]].burst;

            let nextCores;
            let nextLoad;
            if (dpLoad[mask] + b <= T) {
                nextCores = dpCores[mask];
                nextLoad = dpLoad[mask] + b;
            } else {
                nextCores = dpCores[mask] + 1;
                nextLoad = b;
            }

            const nm = mask | (1 << i);
            if (
                nextCores < dpCores[nm] ||
                (nextCores === dpCores[nm] && nextLoad < dpLoad[nm])
            ) {
                dpCores[nm] = nextCores;
                dpLoad[nm] = nextLoad;
                last[nm] = i;
            }
        }
    }

    let bestMask = 0;
    let bestTotal = 0;
    for (let mask = 1; mask < full; mask++) {
        if (dpCores[mask] > cores) continue;
        let total = 0;
        for (let i = 0; i < m; i++) {
            if (mask & (1 << i)) total += processes[id[i]].burst;
        }

        if (
            cnt[mask] > cnt[bestMask] ||
            (cnt[mask] === cnt[bestMask] && cnt[mask] > 0 && total < bestTotal)
        ) {
            bestMask = mask;
            bestTotal = total;
        }
    }

    const order = [];
    for (let mask = bestMask; mask > 0; mask ^= 1 << last[mask]) {
        order.push(last[mask]);
    }
    order.reverse();

    res.count = cnt[bestMask];
    if (res.count === 0) return res;

    res.cores.push([]);
    let load = 0;
    for (const i of order) {
        const b = processes[id[i]].burst;
        if (load + b > T) {
            res.cores.push([]);
            load = 0;
        }
        res.cores[res.cores.length - 1].push(processes[id[i]].pid);
        load += b;
    }

    return res;
}
