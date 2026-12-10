#include "scheduler.h"
#include <algorithm>
#include <climits>
#include <queue>
#include <stdexcept>

using namespace std;

static bool arrivesFirst(const Process &a, const Process &b) {
    if (a.arrival != b.arrival) return a.arrival < b.arrival;
    return a.pid < b.pid;
}

static void addSlice(vector<Slice> &g, int pid, int from, int to) {
    if (from >= to) return;
    if (!g.empty() && g.back().pid == pid && g.back().to == from) {
        g.back().to = to;
        return;
    }
    g.push_back({pid, from, to});
}

static void finish(Process &p, int time) {
    p.remaining = 0;
    p.completion = time;
    p.turnaround = time - p.arrival;
    p.waiting = p.turnaround - p.burst;
}

static int nextArrival(const vector<Process> &p, int time) {
    int best = INT_MAX;
    for (const auto &pr : p) {
        if (pr.remaining > 0 && pr.arrival > time)
            best = min(best, pr.arrival);
    }
    return best;
}

static Report buildReport(const string &name, vector<Process> &p, vector<Slice> &g) {
    Report r;
    r.name = name;
    r.procs = p;
    r.gantt = g;
    sort(r.procs.begin(), r.procs.end(), [](const Process &a, const Process &b) {
        return a.pid < b.pid;
    });

    double wt = 0, tat = 0;
    for (const auto &pr : r.procs) {
        wt += pr.waiting;
        tat += pr.turnaround;
    }
    if (!r.procs.empty()) {
        r.avgWT = wt / r.procs.size();
        r.avgTAT = tat / r.procs.size();
    }
    return r;
}

static int agedPriority(const Process &pr, int lastRan, int time) {
    int boost = (time - lastRan) / AGING_INTERVAL;
    return max(0, pr.priority - boost);
}

Report FCFS(vector<Process> p) {
    sort(p.begin(), p.end(), arrivesFirst);

    vector<Slice> g;
    int time = 0;
    for (auto &pr : p) {
        if (time < pr.arrival) {
            addSlice(g, -1, time, pr.arrival);
            time = pr.arrival;
        }
        pr.start = time;
        addSlice(g, pr.pid, time, time + pr.burst);
        time += pr.burst;
        finish(pr, time);
    }
    return buildReport("FCFS", p, g);
}

Report SJF(vector<Process> p) {
    int n = p.size();
    int done = 0, time = 0;
    vector<Slice> g;

    while (done < n) {
        int idx = -1;
        for (int i = 0; i < n; i++) {
            if (p[i].remaining == 0 || p[i].arrival > time) continue;
            if (idx == -1 || p[i].burst < p[idx].burst ||
                (p[i].burst == p[idx].burst && arrivesFirst(p[i], p[idx])))
                idx = i;
        }

        if (idx == -1) {
            int nx = nextArrival(p, time);
            addSlice(g, -1, time, nx);
            time = nx;
            continue;
        }

        p[idx].start = time;
        addSlice(g, p[idx].pid, time, time + p[idx].burst);
        time += p[idx].burst;
        finish(p[idx], time);
        done++;
    }
    return buildReport("SJF (Non-Preemptive)", p, g);
}

Report SRTF(vector<Process> p) {
    int n = p.size();
    int done = 0, time = 0;
    vector<Slice> g;

    while (done < n) {
        int idx = -1;
        for (int i = 0; i < n; i++) {
            if (p[i].remaining == 0 || p[i].arrival > time) continue;
            if (idx == -1 || p[i].remaining < p[idx].remaining ||
                (p[i].remaining == p[idx].remaining && arrivesFirst(p[i], p[idx])))
                idx = i;
        }

        if (idx == -1) {
            int nx = nextArrival(p, time);
            addSlice(g, -1, time, nx);
            time = nx;
            continue;
        }

        if (p[idx].start == -1) p[idx].start = time;

        addSlice(g, p[idx].pid, time, time + 1);
        p[idx].remaining--;
        time++;

        if (p[idx].remaining == 0) {
            finish(p[idx], time);
            done++;
        }
    }
    return buildReport("SRTF (Preemptive SJF)", p, g);
}

Report RoundRobin(vector<Process> p, int quantum) {
    if (quantum <= 0) {
        throw invalid_argument("Round Robin time quantum must be positive");
    }
    int n = p.size();
    vector<int> order(n);
    for (int i = 0; i < n; i++) order[i] = i;
    sort(order.begin(), order.end(), [&](int a, int b) {
        return arrivesFirst(p[a], p[b]);
    });

    queue<int> q;
    vector<Slice> g;
    int next = 0, done = 0, time = 0;

    while (done < n) {
        // Enqueue newly arrived processes before re-queueing the preempted one.
        while (next < n && p[order[next]].arrival <= time)
            q.push(order[next++]);

        if (q.empty()) {
            int at = p[order[next]].arrival;
            addSlice(g, -1, time, at);
            time = at;
            continue;
        }

        int i = q.front();
        q.pop();

        if (p[i].start == -1) p[i].start = time;

        int run = min(quantum, p[i].remaining);
        addSlice(g, p[i].pid, time, time + run);
        time += run;
        p[i].remaining -= run;

        // Enqueue newly arrived processes before re-queueing the preempted one.
        while (next < n && p[order[next]].arrival <= time)
            q.push(order[next++]);

        if (p[i].remaining > 0) {
            q.push(i);
        } else {
            finish(p[i], time);
            done++;
        }
    }
    return buildReport("Round Robin (Q=" + to_string(quantum) + ")", p, g);
}

Report PriorityAging(vector<Process> p) {
    int n = p.size();
    int done = 0, time = 0;
    vector<Slice> g;
    vector<int> lastRan(n);
    for (int i = 0; i < n; i++) lastRan[i] = p[i].arrival;

    while (done < n) {
        int idx = -1, best = INT_MAX;
        for (int i = 0; i < n; i++) {
            if (p[i].remaining == 0 || p[i].arrival > time) continue;
            int eff = agedPriority(p[i], lastRan[i], time);
            if (idx == -1 || eff < best ||
                (eff == best && arrivesFirst(p[i], p[idx]))) {
                idx = i;
                best = eff;
            }
        }

        if (idx == -1) {
            int nx = nextArrival(p, time);
            addSlice(g, -1, time, nx);
            time = nx;
            continue;
        }

        if (p[idx].start == -1) p[idx].start = time;

        addSlice(g, p[idx].pid, time, time + 1);
        p[idx].remaining--;
        time++;
        lastRan[idx] = time;

        if (p[idx].remaining == 0) {
            finish(p[idx], time);
            done++;
        }
    }
    return buildReport("Priority (Preemptive + Aging)", p, g);
}
