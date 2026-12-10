#include "optimizer.h"
#include <algorithm>
#include <climits>

using namespace std;

int eligibleCount(const vector<Process> &p, int T) {
    int fits = 0;
    for (const auto &pr : p)
        if (pr.burst <= T) fits++;
    return fits;
}

DPResult multiCoreOptimizer(const vector<Process> &p, int T, int cores) {
    DPResult res;
    if (T <= 0 || cores <= 0) return res;

    vector<int> id;
    for (int i = 0; i < (int)p.size(); i++) {
        if (p[i].burst <= T) id.push_back(i);
        else res.skipped.push_back(p[i].pid);
    }

    sort(id.begin(), id.end(), [&](int a, int b) {
        if (p[a].burst != p[b].burst) return p[a].burst < p[b].burst;
        return p[a].pid < p[b].pid;
    });

    int m = id.size();
    if (m == 0 || m > DP_LIMIT) return res;

    // dp[mask] = {minimum cores used, load on the last core} for subset `mask`.
    const int INF = INT_MAX / 2;
    int full = 1 << m;
    vector<pair<int, int>> dp(full, make_pair(INF, INF));
    vector<int> last(full, -1);
    vector<int> cnt(full, 0);
    dp[0] = make_pair(1, 0);

    for (int mask = 0; mask < full; mask++) {
        if (mask) cnt[mask] = cnt[mask >> 1] + (mask & 1);
        if (dp[mask].first > cores) continue;

        for (int i = 0; i < m; i++) {
            if (mask & (1 << i)) continue;
            int b = p[id[i]].burst;

            pair<int, int> nxt;
            if (dp[mask].second + b <= T)
                nxt = make_pair(dp[mask].first, dp[mask].second + b);
            else
                nxt = make_pair(dp[mask].first + 1, b);

            int nm = mask | (1 << i);
            if (nxt < dp[nm]) {
                dp[nm] = nxt;
                last[nm] = i;
            }
        }
    }

    int bestMask = 0, bestTotal = 0;
    for (int mask = 1; mask < full; mask++) {
        if (dp[mask].first > cores) continue;
        int total = 0;
        for (int i = 0; i < m; i++)
            if (mask & (1 << i)) total += p[id[i]].burst;

        if (cnt[mask] > cnt[bestMask] ||
            (cnt[mask] == cnt[bestMask] && cnt[mask] > 0 && total < bestTotal)) {
            bestMask = mask;
            bestTotal = total;
        }
    }

    vector<int> order;
    for (int mask = bestMask; mask; mask ^= (1 << last[mask]))
        order.push_back(last[mask]);
    reverse(order.begin(), order.end());

    res.count = cnt[bestMask];
    res.cores.push_back(vector<int>());
    int load = 0;
    for (int i : order) {
        int b = p[id[i]].burst;
        if (load + b > T) {
            res.cores.push_back(vector<int>());
            load = 0;
        }
        res.cores.back().push_back(p[id[i]].pid);
        load += b;
    }

    if (res.count == 0) res.cores.clear();
    return res;
}
