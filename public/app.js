import {
    DP_LIMIT,
    FCFS,
    MAX_ARRIVAL,
    MAX_BURST,
    MAX_PRIORITY,
    MAX_PROCESSES,
    PriorityAging,
    RoundRobin,
    SJF,
    SRTF,
    createProcess,
    eligibleCount,
    multiCoreOptimizer,
} from "./scheduler.js";

const PALETTE = [
    "#60a5fa",
    "#34d399",
    "#fbbf24",
    "#f472b6",
    "#a78bfa",
    "#fb923c",
    "#2dd4bf",
    "#f87171",
    "#c084fc",
    "#4ade80",
];

const PRESETS = {
    standard: [
        createProcess(1, 0, 7, 2),
        createProcess(2, 2, 4, 1),
        createProcess(3, 4, 1, 3),
        createProcess(4, 5, 4, 2),
    ],
    aging: [
        createProcess(1, 0, 2, 3),
        createProcess(2, 0, 5, 1),
        createProcess(3, 5, 5, 1),
        createProcess(4, 10, 5, 1),
    ],
    idle: [
        createProcess(1, 2, 4, 2),
        createProcess(2, 2, 3, 1),
        createProcess(3, 10, 2, 1),
    ],
    multicore: [
        createProcess(1, 0, 4, 1),
        createProcess(2, 0, 6, 1),
        createProcess(3, 0, 5, 1),
        createProcess(4, 0, 12, 2),
        createProcess(5, 1, 3, 2),
    ],
};

const state = {
    preset: "standard",
    processes: PRESETS.standard.map((p) => ({ ...p })),
    mode: "fcfs",
    quantum: 2,
    timeLimit: 10,
    cores: 2,
};

const tbody = document.getElementById("process-tbody");
const presetSelect = document.getElementById("preset-select");
const addBtn = document.getElementById("add-process-btn");
const resetBtn = document.getElementById("reset-btn");
const errorBanner = document.getElementById("input-error");
const modeParamsEl = document.getElementById("mode-params");
const outputArea = document.getElementById("output-area");
const tabButtons = Array.from(document.querySelectorAll(".tab"));

function pidColor(pid) {
    if (pid < 0) return "#334155";
    return PALETTE[(pid - 1) % PALETTE.length];
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
}

function nextPid() {
    let maxPid = 0;
    for (const p of state.processes) {
        if (p.pid > maxPid) maxPid = p.pid;
    }
    return maxPid + 1;
}

function showError(msg) {
    if (!msg) {
        errorBanner.hidden = true;
        errorBanner.textContent = "";
    } else {
        errorBanner.hidden = false;
        errorBanner.textContent = msg;
    }
}

function validateProcesses() {
    if (state.processes.length === 0) {
        return "Add at least one process to run a simulation.";
    }
    for (const p of state.processes) {
        if (!Number.isInteger(p.arrival) || p.arrival < 0 || p.arrival > MAX_ARRIVAL) {
            return `P${p.pid}: arrival must be an integer between 0 and ${MAX_ARRIVAL}.`;
        }
        if (!Number.isInteger(p.burst) || p.burst < 1 || p.burst > MAX_BURST) {
            return `P${p.pid}: burst must be an integer between 1 and ${MAX_BURST}.`;
        }
        if (!Number.isInteger(p.priority) || p.priority < 0 || p.priority > MAX_PRIORITY) {
            return `P${p.pid}: priority must be an integer between 0 and ${MAX_PRIORITY}.`;
        }
    }
    return null;
}

function makeNumberInput(value, min, max, onChange) {
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.value = String(value);
    input.addEventListener("input", () => {
        const parsed = Number(input.value);
        onChange(Number.isFinite(parsed) && input.value.trim() !== "" ? Math.trunc(parsed) : NaN);
        renderOutput();
    });
    return input;
}

function renderProcessTable() {
    tbody.replaceChildren();
    state.processes.forEach((proc, idx) => {
        const tr = document.createElement("tr");

        const pidTd = document.createElement("td");
        const pill = el("span", "pid-pill", `P${proc.pid}`);
        pill.style.background = pidColor(proc.pid);
        pidTd.appendChild(pill);
        tr.appendChild(pidTd);

        const atTd = document.createElement("td");
        atTd.appendChild(makeNumberInput(proc.arrival, 0, MAX_ARRIVAL, (v) => { proc.arrival = v; }));
        tr.appendChild(atTd);

        const btTd = document.createElement("td");
        btTd.appendChild(makeNumberInput(proc.burst, 1, MAX_BURST, (v) => { proc.burst = v; }));
        tr.appendChild(btTd);

        const prTd = document.createElement("td");
        prTd.appendChild(makeNumberInput(proc.priority, 0, MAX_PRIORITY, (v) => { proc.priority = v; }));
        tr.appendChild(prTd);

        const delTd = document.createElement("td");
        const delBtn = el("button", "btn-icon", "×");
        delBtn.type = "button";
        delBtn.title = `Remove P${proc.pid}`;
        delBtn.addEventListener("click", () => {
            state.processes.splice(idx, 1);
            renderProcessTable();
            renderOutput();
        });
        delTd.appendChild(delBtn);
        tr.appendChild(delTd);

        tbody.appendChild(tr);
    });
}

function renderModeParams() {
    modeParamsEl.replaceChildren();

    if (state.mode === "rr" || state.mode === "compare") {
        modeParamsEl.hidden = false;
        const field = el("label", "param-field");
        field.appendChild(el("span", "", "Round Robin Quantum:"));
        field.appendChild(
            makeNumberInput(state.quantum, 1, MAX_BURST, (v) => {
                state.quantum = v;
            })
        );
        modeParamsEl.appendChild(field);
        return;
    }

    if (state.mode === "optimizer") {
        modeParamsEl.hidden = false;

        const tField = el("label", "param-field");
        tField.appendChild(el("span", "", "Time Limit per Core (T):"));
        tField.appendChild(
            makeNumberInput(state.timeLimit, 1, MAX_ARRIVAL, (v) => {
                state.timeLimit = v;
            })
        );
        modeParamsEl.appendChild(tField);

        const cField = el("label", "param-field");
        cField.appendChild(el("span", "", "Cores:"));
        cField.appendChild(
            makeNumberInput(state.cores, 1, MAX_PROCESSES, (v) => {
                state.cores = v;
            })
        );
        modeParamsEl.appendChild(cField);
        return;
    }

    modeParamsEl.hidden = true;
}

function renderGantt(gantt) {
    const box = el("div", "gantt-box");
    if (gantt.length === 0) {
        box.appendChild(el("div", "empty-state", "No execution slices."));
        return box;
    }

    const totalSpan = Math.max(1, gantt[gantt.length - 1].to - gantt[0].from);
    const track = el("div", "gantt-track");
    const times = el("div", "gantt-times");

    gantt.forEach((slice, idx) => {
        const dur = slice.to - slice.from;
        const pct = (dur / totalSpan) * 100;
        const isIdle = slice.pid < 0;
        const label = isIdle ? "IDLE" : `P${slice.pid}`;

        const block = el("div", isIdle ? "gantt-block idle" : "gantt-block", label);
        block.style.width = `${pct}%`;
        if (!isIdle) block.style.background = pidColor(slice.pid);
        block.title = `${label}: ${slice.from} → ${slice.to} (${dur} units)`;
        track.appendChild(block);

        const tick = el("div", "gantt-tick");
        tick.style.width = `${pct}%`;
        tick.appendChild(el("span", "", slice.from));
        if (idx === gantt.length - 1) {
            tick.appendChild(el("span", "", slice.to));
        }
        times.appendChild(tick);
    });

    box.appendChild(track);
    box.appendChild(times);
    return box;
}

function renderReport(report) {
    const frag = document.createDocumentFragment();

    const startTime = report.gantt.length > 0 ? report.gantt[0].from : 0;
    const endTime = report.gantt.length > 0 ? report.gantt[report.gantt.length - 1].to : 0;
    const makespan = endTime - startTime;
    const busyTime = report.gantt
        .filter((s) => s.pid >= 0)
        .reduce((acc, s) => acc + (s.to - s.from), 0);
    const util = makespan > 0 ? (busyTime / makespan) * 100 : 0;

    const metrics = el("div", "metrics-grid");
    const cards = [
        ["Algorithm", report.name],
        ["Avg Waiting Time", report.avgWT.toFixed(2)],
        ["Avg Turnaround Time", report.avgTAT.toFixed(2)],
        ["CPU Utilization", `${util.toFixed(1)}%`],
    ];
    for (const [label, value] of cards) {
        const card = el("div", "metric-card");
        card.appendChild(el("div", "metric-label", label));
        card.appendChild(el("div", "metric-value", value));
        metrics.appendChild(card);
    }
    frag.appendChild(metrics);

    frag.appendChild(el("h3", "", "Gantt Chart"));
    frag.appendChild(renderGantt(report.gantt));

    frag.appendChild(el("h3", "", "Process Metrics"));
    const wrap = el("div", "table-wrap");
    const table = el("table");
    const thead = el("thead");
    const headRow = el("tr");
    for (const col of ["PID", "AT", "BT", "Prio", "ST", "CT", "WT", "TAT"]) {
        headRow.appendChild(el("th", "mono", col));
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const body = el("tbody");
    for (const pr of report.procs) {
        const tr = el("tr");
        const pidTd = el("td");
        const pill = el("span", "pid-pill", `P${pr.pid}`);
        pill.style.background = pidColor(pr.pid);
        pidTd.appendChild(pill);
        tr.appendChild(pidTd);

        for (const val of [
            pr.arrival,
            pr.burst,
            pr.priority,
            pr.start,
            pr.completion,
            pr.waiting,
            pr.turnaround,
        ]) {
            tr.appendChild(el("td", "mono", val));
        }
        body.appendChild(tr);
    }
    table.appendChild(body);
    wrap.appendChild(table);
    frag.appendChild(wrap);

    return frag;
}

function renderComparison(reports) {
    const frag = document.createDocumentFragment();
    const bestWT = Math.min(...reports.map((r) => r.avgWT));
    const bestTAT = Math.min(...reports.map((r) => r.avgTAT));

    const wrap = el("div", "table-wrap");
    const table = el("table");
    const thead = el("thead");
    const hr = el("tr");
    hr.appendChild(el("th", "", "Algorithm"));
    hr.appendChild(el("th", "mono", "Avg Waiting Time"));
    hr.appendChild(el("th", "mono", "Avg Turnaround Time"));
    thead.appendChild(hr);
    table.appendChild(thead);

    const body = el("tbody");
    for (const r of reports) {
        const tr = el("tr");
        tr.appendChild(el("td", "", r.name));

        const wtTd = el("td", "mono", r.avgWT.toFixed(2));
        if (Math.abs(r.avgWT - bestWT) < 1e-9) {
            wtTd.appendChild(el("span", "best-tag", "BEST"));
        }
        tr.appendChild(wtTd);

        const tatTd = el("td", "mono", r.avgTAT.toFixed(2));
        if (Math.abs(r.avgTAT - bestTAT) < 1e-9) {
            tatTd.appendChild(el("span", "best-tag", "BEST"));
        }
        tr.appendChild(tatTd);

        body.appendChild(tr);
    }
    table.appendChild(body);
    wrap.appendChild(table);
    frag.appendChild(wrap);
    return frag;
}

function renderOptimizer() {
    const frag = document.createDocumentFragment();
    if (!Number.isInteger(state.timeLimit) || state.timeLimit < 1 || state.timeLimit > MAX_ARRIVAL) {
        frag.appendChild(el("p", "error-banner", `Time limit T must be between 1 and ${MAX_ARRIVAL}.`));
        return frag;
    }
    if (!Number.isInteger(state.cores) || state.cores < 1 || state.cores > MAX_PROCESSES) {
        frag.appendChild(el("p", "error-banner", `Cores must be between 1 and ${MAX_PROCESSES}.`));
        return frag;
    }

    const fits = eligibleCount(state.processes, state.timeLimit);
    if (fits > DP_LIMIT) {
        frag.appendChild(
            el(
                "p",
                "error-banner",
                `Optimizer supports at most ${DP_LIMIT} eligible processes, found ${fits}.`
            )
        );
        return frag;
    }

    const clampedCores = Math.min(state.cores, Math.max(fits, 1));
    const res = multiCoreOptimizer(state.processes, state.timeLimit, clampedCores);
    const burstByPid = new Map(state.processes.map((p) => [p.pid, p.burst]));

    const metrics = el("div", "metrics-grid");
    for (const [label, val] of [
        ["Time Limit (T)", state.timeLimit],
        ["Cores Used", `${res.cores.length} / ${clampedCores}`],
        ["Max Completed", `${res.count} / ${state.processes.length}`],
        ["Unschedulable", res.skipped.length],
    ]) {
        const card = el("div", "metric-card");
        card.appendChild(el("div", "metric-label", label));
        card.appendChild(el("div", "metric-value", val));
        metrics.appendChild(card);
    }
    frag.appendChild(metrics);

    frag.appendChild(el("h3", "", "Core Assignments"));
    if (res.count === 0) {
        frag.appendChild(
            el("div", "empty-state", "No processes fit within the given cores and time limit.")
        );
    } else {
        res.cores.forEach((pids, idx) => {
            const load = pids.reduce((sum, pid) => sum + (burstByPid.get(pid) ?? 0), 0);
            const card = el("div", "core-card");
            const header = el("div", "core-header");
            header.appendChild(el("span", "", `Core ${idx + 1}`));
            header.appendChild(el("span", "", `busy ${load}/${state.timeLimit}`));
            card.appendChild(header);

            const bar = el("div", "core-bar");
            for (const pid of pids) {
                const burst = burstByPid.get(pid) ?? 0;
                const seg = el("div", "core-seg", `P${pid}(${burst})`);
                seg.style.width = `${(burst / state.timeLimit) * 100}%`;
                seg.style.background = pidColor(pid);
                seg.title = `P${pid}: burst ${burst}`;
                bar.appendChild(seg);
            }
            card.appendChild(bar);
            frag.appendChild(card);
        });
    }

    if (res.skipped.length > 0) {
        frag.appendChild(
            el(
                "p",
                "error-banner",
                `Burst longer than T=${state.timeLimit}, cannot run: ${res.skipped.map((id) => `P${id}`).join(", ")}`
            )
        );
    }

    return frag;
}

function renderOutput() {
    outputArea.replaceChildren();
    const err = validateProcesses();
    showError(err);
    if (err) {
        outputArea.appendChild(el("div", "empty-state", err));
        return;
    }

    if ((state.mode === "rr" || state.mode === "compare") &&
        (!Number.isInteger(state.quantum) || state.quantum < 1 || state.quantum > MAX_BURST)) {
        outputArea.appendChild(
            el("p", "error-banner", `Time quantum must be between 1 and ${MAX_BURST}.`)
        );
        return;
    }

    switch (state.mode) {
        case "fcfs":
            outputArea.appendChild(renderReport(FCFS(state.processes)));
            break;
        case "sjf":
            outputArea.appendChild(renderReport(SJF(state.processes)));
            break;
        case "srtf":
            outputArea.appendChild(renderReport(SRTF(state.processes)));
            break;
        case "rr":
            outputArea.appendChild(renderReport(RoundRobin(state.processes, state.quantum)));
            break;
        case "priority":
            outputArea.appendChild(renderReport(PriorityAging(state.processes)));
            break;
        case "compare":
            outputArea.appendChild(
                renderComparison([
                    FCFS(state.processes),
                    SJF(state.processes),
                    SRTF(state.processes),
                    RoundRobin(state.processes, state.quantum),
                    PriorityAging(state.processes),
                ])
            );
            break;
        case "optimizer":
            outputArea.appendChild(renderOptimizer());
            break;
    }
}

tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
        renderModeParams();
        renderOutput();
    });
});

presetSelect.addEventListener("change", () => {
    state.preset = presetSelect.value;
    state.processes = PRESETS[state.preset].map((p) => ({ ...p }));
    renderProcessTable();
    renderOutput();
});

resetBtn.addEventListener("click", () => {
    state.processes = PRESETS[state.preset].map((p) => ({ ...p }));
    renderProcessTable();
    renderOutput();
});

addBtn.addEventListener("click", () => {
    if (state.processes.length >= MAX_PROCESSES) {
        showError(`Maximum of ${MAX_PROCESSES} processes reached.`);
        return;
    }
    state.processes.push(createProcess(nextPid(), 0, 4, 1));
    renderProcessTable();
    renderOutput();
});

renderProcessTable();
renderModeParams();
renderOutput();
