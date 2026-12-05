import type { AlgoImplementations } from '../algoInfo';

export const topologicalSortImpl: AlgoImplementations = {
  python: `from collections import deque

def topological_sort(v, adj):
    indegree = [0] * v
    for u in range(v):
        for neighbor in adj[u]:
            indegree[neighbor] += 1

    queue = deque([i for i in range(v) if indegree[i] == 0])
    result = []

    while queue:
        node = queue.popleft()
        result.append(node)

        for neighbor in adj[node]:
            indegree[neighbor] -= 1
            if indegree[neighbor] == 0:
                queue.append(neighbor)

    if len(result) != v:
        return []  # Cycle detected (graph is not a DAG)

    return result`,

  java: `import java.util.*;

public class Main {
    public static List<Integer> topologicalSort(int v, List<List<Integer>> adj) {
        int[] indegree = new int[v];
        for (int u = 0; u < v; u++) {
            for (int neighbor : adj.get(u)) {
                indegree[neighbor]++;
            }
        }

        Queue<Integer> queue = new LinkedList<>();
        for (int i = 0; i < v; i++) {
            if (indegree[i] == 0) {
                queue.offer(i);
            }
        }

        List<Integer> result = new ArrayList<>();
        while (!queue.isEmpty()) {
            int node = queue.poll();
            result.add(node);

            for (int neighbor : adj.get(node)) {
                indegree[neighbor]--;
                if (indegree[neighbor] == 0) {
                    queue.offer(neighbor);
                }
            }
        }

        if (result.size() != v) {
            return Collections.emptyList(); // Cycle detected
        }

        return result;
    }
}`,

  cpp: `#include <vector>
#include <queue>

using namespace std;

vector<int> topologicalSort(int v, vector<vector<int>>& adj) {
    vector<int> indegree(v, 0);
    for (int u = 0; u < v; u++) {
        for (int neighbor : adj[u]) {
            indegree[neighbor]++;
        }
    }

    queue<int> q;
    for (int i = 0; i < v; i++) {
        if (indegree[i] == 0) {
            q.push(i);
        }
    }

    vector<int> result;
    while (!q.empty()) {
        int node = q.front();
        q.pop();
        result.push_back(node);

        for (int neighbor : adj[node]) {
            indegree[neighbor]--;
            if (indegree[neighbor] == 0) {
                q.push(neighbor);
            }
        }
    }

    if (result.size() != (size_t)v) {
        return {}; // Cycle detected
    }

    return result;
}`,

  javascript: `function topologicalSort(v, adj) {
    const indegree = new Array(v).fill(0);
    for (let u = 0; u < v; u++) {
        for (const neighbor of adj[u] || []) {
            indegree[neighbor]++;
        }
    }

    const queue = [];
    for (let i = 0; i < v; i++) {
        if (indegree[i] === 0) {
            queue.push(i);
        }
    }

    const result = [];
    while (queue.length > 0) {
        const node = queue.shift();
        result.push(node);

        for (const neighbor of adj[node] || []) {
            indegree[neighbor]--;
            if (indegree[neighbor] === 0) {
                queue.push(neighbor);
            }
        }
    }

    if (result.length !== v) {
        return []; // Cycle detected
    }

    return result;
}`,

  golang: `package main

func topologicalSort(v int, adj [][]int) []int {
	indegree := make([]int, v)
	for u := 0; u < v; u++ {
		for _, neighbor := range adj[u] {
			indegree[neighbor]++
		}
	}

	queue := make([]int, 0)
	for i := 0; i < v; i++ {
		if indegree[i] == 0 {
			queue = append(queue, i)
		}
	}

	result := make([]int, 0, v)
	for len(queue) > 0 {
		node := queue[0]
		queue = queue[1:]
		result = append(result, node)

		for _, neighbor := range adj[node] {
			indegree[neighbor]--
			if indegree[neighbor] == 0 {
				queue = append(queue, neighbor)
			}
		}
	}

	if len(result) != v {
		return []int{} // Cycle detected
	}

	return result
}`,
};

export const topologicalSort = topologicalSortImpl;
export default topologicalSortImpl;
