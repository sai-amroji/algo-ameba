import type { AlgoImplementations } from '../algoInfo';

export const tarjansImpl: AlgoImplementations = {
  python: `def tarjans_scc(n, adj):
    dfn = [-1] * n
    low = [-1] * n
    in_stack = [False] * n
    stack = []
    timer = 0
    sccs = []

    def dfs(u):
        nonlocal timer
        dfn[u] = low[u] = timer
        timer += 1
        stack.append(u)
        in_stack[u] = True

        for v in adj[u]:
            if dfn[v] == -1:
                dfs(v)
                low[u] = min(low[u], low[v])
            elif in_stack[v]:
                low[u] = min(low[u], dfn[v])

        if dfn[u] == low[u]:
            scc = []
            while True:
                w = stack.pop()
                in_stack[w] = False
                scc.append(w)
                if w == u:
                    break
            sccs.append(scc)

    for i in range(n):
        if dfn[i] == -1:
            dfs(i)
    return sccs`,
  java: `// Tarjan's SCC implementation stub
public class TarjanSCC {}`,
  cpp: `// Tarjan's SCC implementation stub
class TarjanSCC {};`,
  javascript: `// Tarjan's SCC implementation stub
function tarjanSCC() {}`,
  golang: `// Tarjan's SCC implementation stub
func TarjanSCC() {}`,
};
