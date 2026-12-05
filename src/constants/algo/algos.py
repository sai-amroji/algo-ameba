




def solve(n):
    high = 100 
    low = 0 
    num = str(n)
    len_n = len(num)


    def dp(idx,low,high,lz,tight):

        if idx == len_n:
            return 1 
        

        curr = int(num[idx])
        low = 0 
        high = curr if tight else 9 
        res = 0 
        for dig in range(low,high):
            nz = lz and curr == 0
            ntight = tight and curr == high 
            res += dp(idx+1,low,high,nz,ntight)
        

        return res 


    return solve(high)-solve(low)


# Max sub arr length with sum <= k 
def sliding_window(arr,k,n):
    left = 0 
    right = 0 
    curr = 0
    max_len = 0 
    while right < n:
        
        curr += arr[right]

        while left <= right and  curr > k:
            curr -= arr[left]
            left += 1

        max_len = max(max_len,right-left+1)
        right += 1 
    
    return max_len


def prefix_hashmap(arr,n):

    mp = {0:-1}
    max_len = 0 
    curr = 0 
    for right in range(n):
        
        curr += arr[right]

        if -curr in mp:
            max_len = max(max_len,right-mp[-curr]+1)
             
        mp[curr] = right 
    
    return max_len



def kandes_algo(arr,n):

    curr_max = 0
    maxi = 0 

    for num in arr:
        curr_max = max(num,curr_max+num) 
        maxi = max(curr_max,maxi)

    return maxi 

import math 

def sieve(n):

    primes = [True]*n 
    primes[0] = False 
    primes[1] = False 
    
    for p in range(2,n):
        if primes[p]:
            for div in range(p*p,math.sqrt(n)+1,p):
                primes[div] = False 

    ps = {pidx for pidx,prime in enumerate(primes) if primes[prime]}


    return ps 


class SegementTree:

    def __init__(self,arr,n):
        self.n = n 
        self.tree = [0]*2*n

        for i in range(n):
            self.tree[n+i] = arr[i]

        for i in range(n-1,0,-1):
            self.tree[i] = arr[2*i] + arr[2*i+1]
        

    def query(self,l,r):
        
        l = self.n + l 
        r = self.n + r 

        res  = 0
        while l <= r:

            if l%2 == 1:
                res += self.tree[l]
                l += 1
            
            if r%2 == 0:
                res += self.tree[r]
                r -= 1
            
            l = l//2 
            r = r//2
             
        return res



    def update(self,idx,val):
        

        actual_idx = self.n + idx 
        self.tree[actual_idx] = val 
       
        while idx > 0:
            self.tree[idx] = self.tree[2*idx] + self.tree[2*idx+1] 
            idx = idx//2 
        
    
st = SegementTree()
print(st.update(0,10))
print(st.query(2,9))


def tarjian(grpah):


    time = 0 
    stack = []
    on_stack = set()
    discovery = dict()
    low = dict()
    result = []


    def dfs(node):
        nonlocal time 

        discovery[node] = low[node] = time 
        time += 1

        stack.append(node)
        on_stack.add(node)

        for child in grpah[node]:

            if child not in discovery:
                dfs(child)
                low[child] = min(low[child],low[node])
            elif child in on_stack:
                low[child] = min(low[node],discovery[child])
        
        if low[node] == discovery[node]:
            component = []

            while True:
                child = stack.pop()
                on_stack.remove(child)
                component.append(child)
            
                if node == child:
                    break 
            
            result.append(component)
    
    for node in grpah:
        if node not in discovery:
            dfs(node)
    

    


def tabular_dp(grid):
    rows = len(grid)
    cols = len(grid[0])
    dp = [[0]*rows for _ in range(cols)]

    for r in range(rows):
        dp[r][0] = grid[r][0]

    for c in range(cols):
        dp[0][c] = grid[0][c]

    for r in range(1,rows):
        for c in range(1,cols):
            prev_row = dp[r-1][c]
            prev_col = dp[r][c-1]
            prev_dig = dp[r-1][c-1]
            dp[r][c] = min(prev_col,prev_col,prev_dig)+grid[r][c]
    
    return dp[-1][-1]


def memo_dp(grid):


    rows = len(grid)
    cols = len(grid[0])

    memo = dict()
    
    dirs = [
        (1,0),
        (0,1),
        (-1,0),
        (0,-1)
    ]

    def dp(r,c):
        
        if r == rows and c == cols:
            return 0
        
        if (r,c) in memo:
            return memo[(r,c)]

        ans = float('inf')
        for dr,dc in dirs:
            nr,nc = dr + r , dc + c
            if 0 <= nr < rows and 0 <= nc < cols:
                ans = min(ans,dp(nr,nc))+grid[r][c]
        
        return ans 

    return dp(0,0)


def space_optimization_dp():
    pass 




class FenwikTree:


    def __init__(self,arr,n):
        self.n = n 
        self.tree = [0]*2*n 

        for i in range(n):
            self.tree[n+i] = arr[i]

        for i in range(n):
            self.tree[i] = self.tree[i >> 1] + self.tree[i >> 1 +1]

    def query(self,l,r):
        pass 

    def update(self,idx,val):
        pass 

