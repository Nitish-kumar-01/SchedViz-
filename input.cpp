#include "input.h"
#include <cctype>
#include <iostream>
#include <limits>

using namespace std;

bool readInt(const string &prompt, int lo, int hi, int &out) {
    while (true) {
        cout << prompt;
        if (cin >> out) {
            int next = cin.peek();
            if (next != EOF && !isspace(static_cast<unsigned char>(next))) {
                cin.ignore(numeric_limits<streamsize>::max(), '\n');
                cout << "That is not a valid integer, try again.\n";
                continue;
            }
            if (out >= lo && out <= hi) return true;
            cout << "Please enter a value between " << lo << " and " << hi << ".\n";
        } else {
            if (cin.eof()) return false;
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            cout << "That is not a number, try again.\n";
        }
    }
}

bool readProcesses(vector<Process> &p) {
    int n;
    if (!readInt("Enter number of processes (1-" + to_string(MAX_PROCESSES) + "): ", 1, MAX_PROCESSES, n))
        return false;

    p.clear();
    for (int i = 1; i <= n; i++) {
        int a, b, pr;
        cout << "\nProcess P" << i << "\n";
        if (!readInt("  Arrival time (0-" + to_string(MAX_ARRIVAL) + "): ", 0, MAX_ARRIVAL, a)) return false;
        if (!readInt("  Burst time (1-" + to_string(MAX_BURST) + "): ", 1, MAX_BURST, b)) return false;
        if (!readInt("  Priority (0-" + to_string(MAX_PRIORITY) + ", lower = higher): ", 0, MAX_PRIORITY, pr)) return false;
        p.push_back(Process(i, a, b, pr));
    }
    return true;
}
