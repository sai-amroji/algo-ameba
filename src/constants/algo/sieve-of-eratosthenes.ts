import type { AlgoImplementations } from '../algoInfo';

export const sieveOfEratosthenesImpl: AlgoImplementations = {
  python: `def sieve(n: int) -> list[int]:
    primes = [True] * (n + 1)
    primes[0] = primes[1] = False
    for p in range(2, int(n**0.5) + 1):
        if primes[p]:
            for i in range(p * p, n + 1, p):
                primes[i] = False
    return [p for p in range(2, n + 1) if primes[p]]`,
  java: `public static List<Integer> sieve(int n) {
    boolean[] primes = new boolean[n + 1];
    Arrays.fill(primes, true);
    primes[0] = primes[1] = false;
    for (int p = 2; p * p <= n; p++) {
        if (primes[p]) {
            for (int i = p * p; i <= n; i += p) primes[i] = false;
        }
    }
    List<Integer> res = new ArrayList<>();
    for (int i = 2; i <= n; i++) if (primes[i]) res.add(i);
    return res;
}`,
  cpp: `vector<int> sieve(int n) {
    vector<bool> primes(n + 1, true);
    primes[0] = primes[1] = false;
    for (int p = 2; p * p <= n; p++) {
        if (primes[p]) {
            for (int i = p * p; i <= n; i += p) primes[i] = false;
        }
    }
    vector<int> res;
    for (int i = 2; i <= n; i++) if (primes[i]) res.push_back(i);
    return res;
}`,
  javascript: `function sieve(n) {
  const primes = new Array(n + 1).fill(true);
  primes[0] = primes[1] = false;
  for (let p = 2; p * p <= n; p++) {
    if (primes[p]) {
      for (let i = p * p; i <= n; i += p) primes[i] = false;
    }
  }
  return primes.map((isPrime, i) => isPrime ? i : -1).filter(i => i !== -1);
}`,
  golang: `func sieve(n int) []int {
    primes := make([]bool, n+1)
    for i := 2; i <= n; i++ { primes[i] = true }
    for p := 2; p*p <= n; p++ {
        if primes[p] {
            for i := p * p; i <= n; i += p { primes[i] = false }
        }
    }
    res := []int{}
    for i := 2; i <= n; i++ { if primes[i] { res = append(res, i) } }
    return res
}`,
};
