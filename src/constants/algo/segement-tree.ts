import type { AlgoImplementations } from '../algoInfo';

export const segmentTreeImpl: AlgoImplementations = {
  python: `class SegmentTree:
    def __init__(self, arr):
        self.n = len(arr)
        self.tree = [0] * (2 * self.n)
        for i in range(self.n):
            self.tree[self.n + i] = arr[i]
        for i in range(self.n - 1, 0, -1):
            self.tree[i] = self.tree[i << 1] + self.tree[i << 1 | 1]

    def update(self, pos, value):
        pos += self.n
        self.tree[pos] = value
        while pos > 1:
            self.tree[pos >> 1] = self.tree[pos] + self.tree[pos ^ 1]
            pos >>= 1

    def query(self, left, right):
        res = 0
        left += self.n
        right += self.n + 1
        while left < right:
            if left & 1:
                res += self.tree[left]
                left += 1
            if right & 1:
                right -= 1
                res += self.tree[right]
            left >>= 1
            right >>= 1
        return res`,

  java: `class SegmentTree {
    int[] tree;
    int n;

    SegmentTree(int[] arr) {
        n = arr.length;
        tree = new int[2 * n];
        for (int i = 0; i < n; i++) tree[n + i] = arr[i];
        for (int i = n - 1; i > 0; --i) tree[i] = tree[i << 1] + tree[i << 1 | 1];
    }

    void update(int pos, int val) {
        for (tree[pos += n] = val; pos > 1; pos >>= 1)
            tree[pos >> 1] = tree[pos] + tree[pos ^ 1];
    }

    int query(int l, int r) {
        int res = 0;
        for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) {
            if ((l & 1) == 1) res += tree[l++];
            if ((r & 1) == 1) res += tree[--r];
        }
        return res;
    }
}`,

  cpp: `class SegmentTree {
    int n;
    vector<int> tree;
public:
    SegmentTree(const vector<int>& arr) : n(arr.size()), tree(2 * arr.size()) {
        for (int i = 0; i < n; i++) tree[n + i] = arr[i];
        for (int i = n - 1; i > 0; --i) tree[i] = tree[i << 1] + tree[i << 1 | 1];
    }

    void update(int pos, int val) {
        for (tree[pos += n] = val; pos > 1; pos >>= 1)
            tree[pos >> 1] = tree[pos] + tree[pos ^ 1];
    }

    int query(int l, int r) {
        int res = 0;
        for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) {
            if (l & 1) res += tree[l++];
            if (r & 1) res += tree[--r];
        }
        return res;
    }
};`,

  javascript: `class SegmentTree {
  constructor(arr) {
    this.n = arr.length;
    this.tree = new Array(2 * this.n).fill(0);
    for (let i = 0; i < this.n; i++) this.tree[this.n + i] = arr[i];
    for (let i = this.n - 1; i > 0; --i) this.tree[i] = this.tree[i << 1] + this.tree[i << 1 | 1];
  }

  update(pos, val) {
    pos += this.n;
    this.tree[pos] = val;
    while (pos > 1) {
      this.tree[pos >> 1] = this.tree[pos] + this.tree[pos ^ 1];
      pos >>= 1;
    }
  }

  query(l, r) {
    let res = 0;
    for (l += this.n, r += this.n + 1; l < r; l >>= 1, r >>= 1) {
      if (l & 1) res += this.tree[l++];
      if (r & 1) res += this.tree[--r];
    }
    return res;
  }
}`,

  golang: `type SegmentTree struct {
    n    int
    tree []int
}

func NewSegmentTree(arr []int) *SegmentTree {
    n := len(arr)
    tree := make([]int, 2*n)
    for i := 0; i < n; i++ {
        tree[n+i] = arr[i]
    }
    for i := n - 1; i > 0; i-- {
        tree[i] = tree[i<<1] + tree[i<<1|1]
    }
    return &SegmentTree{n: n, tree: tree}
}

func (st *SegmentTree) Update(pos, val int) {
    pos += st.n
    st.tree[pos] = val
    for pos > 1 {
        st.tree[pos>>1] = st.tree[pos] + st.tree[pos^1]
        pos >>= 1
    }
}

func (st *SegmentTree) Query(l, r int) int {
    res := 0
    for l, r = l+st.n, r+st.n+1; l < r; l, r = l>>1, r>>1 {
        if l&1 == 1 {
            res += st.tree[l]
            l++
        }
        if r&1 == 1 {
            r--
            res += st.tree[r]
        }
    }
    return res
}`,
};
