import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_TIMEOUT_MS = 3500;
const COMPILE_TIMEOUT_MS = 10000;

/**
 * Run a child process with optional stdin and strict timeout.
 */
function runProcess(command, args, { cwd, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;

    const child = spawn(command, args, {
      cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore kill error
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < 256 * 1024) stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      if (stderr.length < 256 * 1024) stderr += chunk.toString();
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: -1,
        stdout,
        stderr: err.code === 'ENOENT' ? `Runtime '${command}' is not installed on this server.` : err.message,
        timedOut: false,
        notFound: err.code === 'ENOENT',
        durationSec: Number(((Date.now() - start) / 1000).toFixed(3)),
      });
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: code ?? 1,
        stdout,
        stderr,
        timedOut,
        notFound: false,
        durationSec: Number(((Date.now() - start) / 1000).toFixed(3)),
      });
    });

    try {
      if (stdin) child.stdin.write(stdin);
      child.stdin.end();
    } catch {
      // ignore broken pipe if process exited early
    }
  });
}

function extractJavaClassName(code) {
  const pubMatch = code.match(/public\s+class\s+([A-Za-z_]\w*)/);
  if (pubMatch) return pubMatch[1];
  const anyMatch = code.match(/class\s+([A-Za-z_]\w*)/);
  return anyMatch ? anyMatch[1] : 'Main';
}

/**
 * Execute arbitrary user code locally using Python, Node.js, or Java.
 */
export async function executeCodeLocally({ code, language, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codebridge-'));
  try {
    if (language === 'python') {
      const filePath = path.join(tmpDir, 'main.py');
      await fs.writeFile(filePath, code, 'utf8');
      const res = await runProcess('python', ['-u', filePath], { cwd: tmpDir, stdin, timeoutMs });
      return formatExecResult(res);
    }

    if (language === 'javascript') {
      const filePath = path.join(tmpDir, 'main.cjs');
      await fs.writeFile(filePath, code, 'utf8');
      const res = await runProcess('node', [filePath], { cwd: tmpDir, stdin, timeoutMs });
      return formatExecResult(res);
    }

    if (language === 'java') {
      const className = extractJavaClassName(code);
      const filePath = path.join(tmpDir, `${className}.java`);
      await fs.writeFile(filePath, code, 'utf8');

      const compileRes = await runProcess('javac', [filePath], {
        cwd: tmpDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (compileRes.notFound) {
        return {
          status: 'FAILED',
          stdout: '',
          stderr: compileRes.stderr,
          compileOutput: compileRes.stderr,
          executionTime: 0,
          memoryUsed: null,
        };
      }
      if (compileRes.exitCode !== 0) {
        return {
          status: 'COMPILATION_ERROR',
          stdout: '',
          stderr: compileRes.stderr || compileRes.stdout,
          compileOutput: compileRes.stderr || compileRes.stdout,
          executionTime: compileRes.durationSec,
          memoryUsed: null,
        };
      }

      const runRes = await runProcess('java', ['-cp', tmpDir, className], {
        cwd: tmpDir,
        stdin,
        timeoutMs,
      });
      return formatExecResult(runRes);
    }

    if (language === 'cpp') {
      const srcPath = path.join(tmpDir, 'main.cpp');
      const binPath = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main');
      await fs.writeFile(srcPath, code, 'utf8');

      const compileRes = await runProcess('g++', ['-std=c++17', '-O2', srcPath, '-o', binPath], {
        cwd: tmpDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (compileRes.notFound) {
        return {
          status: 'FAILED',
          stdout: '',
          stderr: 'C++ compiler (g++) is not installed on this host and Judge0 is not configured. Please use Python, JavaScript, or Java.',
          compileOutput: null,
          executionTime: 0,
          memoryUsed: null,
        };
      }
      if (compileRes.exitCode !== 0) {
        return {
          status: 'COMPILATION_ERROR',
          stdout: '',
          stderr: compileRes.stderr,
          compileOutput: compileRes.stderr,
          executionTime: compileRes.durationSec,
          memoryUsed: null,
        };
      }

      const runRes = await runProcess(binPath, [], { cwd: tmpDir, stdin, timeoutMs });
      return formatExecResult(runRes);
    }

    return {
      status: 'FAILED',
      stdout: '',
      stderr: `Unsupported language: ${language}`,
      compileOutput: null,
      executionTime: 0,
      memoryUsed: null,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function formatExecResult(res) {
  if (res.notFound) {
    return {
      status: 'FAILED',
      stdout: res.stdout.trimEnd(),
      stderr: res.stderr,
      compileOutput: null,
      executionTime: res.durationSec,
      memoryUsed: null,
    };
  }
  if (res.timedOut) {
    return {
      status: 'TIME_LIMIT_EXCEEDED',
      stdout: res.stdout.trimEnd(),
      stderr: 'Execution timed out (limit exceeded). Check for infinite loops or missing base cases.',
      compileOutput: null,
      executionTime: res.durationSec,
      memoryUsed: null,
    };
  }
  if (res.exitCode !== 0) {
    return {
      status: 'RUNTIME_ERROR',
      stdout: res.stdout.trimEnd(),
      stderr: res.stderr.trimEnd() || `Process exited with code ${res.exitCode}`,
      compileOutput: null,
      executionTime: res.durationSec,
      memoryUsed: null,
    };
  }
  return {
    status: 'ACCEPTED',
    stdout: res.stdout.trimEnd(),
    stderr: res.stderr.trimEnd(),
    compileOutput: null,
    executionTime: res.durationSec,
    memoryUsed: 1480,
  };
}

/**
 * Detect if user code already reads stdin and writes stdout on its own.
 */
function codeHandlesOwnIO(code, language) {
  if (language === 'python') {
    return /\binput\s*\(|sys\.stdin/.test(code) && /\bprint\s*\(/.test(code);
  }
  if (language === 'javascript') {
    return /(fs\.readFileSync|process\.stdin|readline)/.test(code) && /console\.log\s*\(/.test(code);
  }
  if (language === 'java') {
    return /public\s+static\s+void\s+main\s*\(/.test(code);
  }
  if (language === 'cpp') {
    return /\bint\s+main\s*\(/.test(code);
  }
  return true;
}

/**
 * Prepare user Java snippet so it compiles cleanly inside Main.java with common imports.
 */
function prepareJavaUserCode(code, { wrapInSolutionIfBare = true } = {}) {
  let body = code.replace(/\bpublic\s+(class|interface|enum)\b/g, '$1');
  if (wrapInSolutionIfBare && !/\bclass\s+Solution\b/.test(body) && !/\bclass\s+\w+/.test(body)) {
    body = `class Solution {\n${body}\n}`;
  }
  const stdImports = 'import java.util.*;\nimport java.io.*;\n';
  const pkgMatch = body.match(/^\s*package\s+[^;]+;/);
  if (pkgMatch) {
    return body.replace(pkgMatch[0], `${pkgMatch[0]}\n${stdImports}`);
  }
  return `${stdImports}${body}`;
}

/**
 * Wraps LeetCode-style function/class starter code with a stdin/stdout test driver
 * for seeded problems so students can submit directly without boilerplate I/O.
 */
export function wrapProblemDriver(slug, code, language) {
  if (codeHandlesOwnIO(code, language)) return code;

  if (language === 'python') {
    const pyDrivers = {
      'two-sum': `
import re, sys
_raw = sys.stdin.read().strip()
_lines = [l.strip() for l in _raw.splitlines() if l.strip()]
if len(_lines) >= 2:
    _nums = [int(x) for x in re.findall(r'-?\\d+', _lines[0])]
    _target = int(re.findall(r'-?\\d+', _lines[1])[0])
else:
    _all = [int(x) for x in re.findall(r'-?\\d+', _raw)]
    _nums, _target = _all[:-1], _all[-1]
_res = two_sum(_nums, _target)
print(' '.join(map(str, _res)) if _res is not None else '')
`,
      'reverse-a-string': `
import sys
_s = list(sys.stdin.read().strip())
_ret = reverse_string(_s)
if isinstance(_ret, (list, str)):
    print(''.join(_ret) if isinstance(_ret, list) else _ret)
else:
    print(''.join(_s))
`,
      'valid-parentheses': `
import sys
_s = sys.stdin.read().strip()
print('true' if is_valid(_s) else 'false')
`,
      'fibonacci-number': `
import sys
_n = int(sys.stdin.read().strip())
print(fib(_n))
`,
      'binary-search': `
import sys
_lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]
_nums = [int(x) for x in _lines[0].split()]
_target = int(_lines[1])
print(search(_nums, _target))
`,
      'maximum-subarray': `
import sys
_nums = [int(x) for x in sys.stdin.read().strip().split()]
print(max_subarray(_nums))
`,
      'linked-list-cycle': `
import sys
class _ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
_lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]
_mode = _lines[0]
_vals = [int(x) for x in _lines[1].split()] if len(_lines) > 1 else []
_nodes = [_ListNode(v) for v in _vals]
for _i in range(len(_nodes) - 1):
    _nodes[_i].next = _nodes[_i + 1]
if _mode == 'cycle' and _nodes:
    _nodes[-1].next = _nodes[0]
_head = _nodes[0] if _nodes else None
print('true' if has_cycle(_head) else 'false')
`,
      'merge-sort': `
import sys
_arr = [int(x) for x in sys.stdin.read().strip().split()]
_res = merge_sort(_arr)
if _res is None:
    _res = _arr
print(' '.join(map(str, _res)))
`,
      'number-of-islands': `
import sys
_grid = [l.strip().split() for l in sys.stdin.read().splitlines() if l.strip()]
print(num_islands(_grid))
`,
      'longest-common-subsequence': `
import sys
_lines = [l.strip() for l in sys.stdin.read().splitlines()]
_t1 = _lines[0] if len(_lines) > 0 else ''
_t2 = _lines[1] if len(_lines) > 1 else ''
print(longest_common_subsequence(_t1, _t2))
`,
      'binary-tree-inorder-traversal': `
import sys
class _TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
_tokens = sys.stdin.read().strip().split()
if not _tokens:
    _root = None
else:
    _nodes = [None if t == 'null' else _TreeNode(int(t)) for t in _tokens]
    for _i, _node in enumerate(_nodes):
        if _node is not None:
            _l = 2 * _i + 1
            _r = 2 * _i + 2
            if _l < len(_nodes): _node.left = _nodes[_l]
            if _r < len(_nodes): _node.right = _nodes[_r]
    _root = _nodes[0]
_res = inorder_traversal(_root) or []
print(' '.join(map(str, _res)))
`,
      'find-duplicate-in-array': `
import sys
_nums = [int(x) for x in sys.stdin.read().strip().split()]
print(find_duplicate(_nums))
`,
      'queue-using-stacks': `
import sys
_q = MyQueue()
_out = []
for _line in sys.stdin.read().splitlines():
    _parts = _line.strip().split()
    if not _parts: continue
    if _parts[0] == 'push': _q.push(int(_parts[1]))
    elif _parts[0] == 'pop': _out.append(str(_q.pop()))
    elif _parts[0] == 'peek': _out.append(str(_q.peek()))
    elif _parts[0] == 'empty': _out.append('true' if _q.empty() else 'false')
print('\\n'.join(_out))
`,
      'climbing-stairs': `
import sys
_n = int(sys.stdin.read().strip())
print(climb_stairs(_n))
`,
      'lru-cache': `
import sys
_lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]
_cap = int(_lines[0])
_cache = LRUCache(_cap)
_out = []
for _line in _lines[1:]:
    _p = _line.split()
    if _p[0] == 'put': _cache.put(int(_p[1]), int(_p[2]))
    elif _p[0] == 'get': _out.append(str(_cache.get(int(_p[1]))))
print('\\n'.join(_out))
`,
    };
    if (pyDrivers[slug]) return `${code}\n\n${pyDrivers[slug]}`;
  }

  if (language === 'javascript') {
    const jsDrivers = {
      'two-sum': `
const _fs = require('fs');
const _raw = _fs.readFileSync(0, 'utf8').trim();
const _lines = _raw.split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
let _nums, _target;
if (_lines.length >= 2) {
  _nums = (_lines[0].match(/-?\\d+/g) || []).map(Number);
  _target = Number((_lines[1].match(/-?\\d+/) || [0])[0]);
} else {
  const _all = (_raw.match(/-?\\d+/g) || []).map(Number);
  _target = _all.pop();
  _nums = _all;
}
const _res = twoSum(_nums, _target);
console.log(Array.isArray(_res) ? _res.join(' ') : '');
`,
      'reverse-a-string': `
const _fs = require('fs');
const _arr = _fs.readFileSync(0, 'utf8').trim().split('');
const _ret = reverseString(_arr);
if (Array.isArray(_ret)) console.log(_ret.join(''));
else if (typeof _ret === 'string') console.log(_ret);
else console.log(_arr.join(''));
`,
      'valid-parentheses': `
const _fs = require('fs');
const _s = _fs.readFileSync(0, 'utf8').trim();
console.log(isValid(_s) ? 'true' : 'false');
`,
      'fibonacci-number': `
const _fs = require('fs');
const _n = Number(_fs.readFileSync(0, 'utf8').trim());
console.log(fib(_n));
`,
      'binary-search': `
const _fs = require('fs');
const _lines = _fs.readFileSync(0, 'utf8').split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
const _nums = _lines[0].split(/\\s+/).map(Number);
const _target = Number(_lines[1]);
console.log(search(_nums, _target));
`,
      'maximum-subarray': `
const _fs = require('fs');
const _nums = _fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);
console.log(maxSubArray(_nums));
`,
      'linked-list-cycle': `
const _fs = require('fs');
function _ListNode(val, next) { this.val = val; this.next = next || null; }
const _lines = _fs.readFileSync(0, 'utf8').split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
const _mode = _lines[0];
const _vals = _lines[1] ? _lines[1].split(/\\s+/).map(Number) : [];
const _nodes = _vals.map(v => new _ListNode(v));
for (let i = 0; i < _nodes.length - 1; i++) _nodes[i].next = _nodes[i + 1];
if (_mode === 'cycle' && _nodes.length) _nodes[_nodes.length - 1].next = _nodes[0];
console.log(hasCycle(_nodes[0] || null) ? 'true' : 'false');
`,
      'merge-sort': `
const _fs = require('fs');
const _arr = _fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);
const _res = mergeSort(_arr) || _arr;
console.log(_res.join(' '));
`,
      'number-of-islands': `
const _fs = require('fs');
const _grid = _fs.readFileSync(0, 'utf8').split(/\\r?\\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/\\s+/));
console.log(numIslands(_grid));
`,
      'longest-common-subsequence': `
const _fs = require('fs');
const _lines = _fs.readFileSync(0, 'utf8').split(/\\r?\\n/);
console.log(longestCommonSubsequence((_lines[0] || '').trim(), (_lines[1] || '').trim()));
`,
      'binary-tree-inorder-traversal': `
const _fs = require('fs');
function _TreeNode(val, left, right) { this.val = val; this.left = left || null; this.right = right || null; }
const _raw = _fs.readFileSync(0, 'utf8').trim();
let _root = null;
if (_raw) {
  const _tokens = _raw.split(/\\s+/);
  const _nodes = _tokens.map(t => (t === 'null' ? null : new _TreeNode(Number(t))));
  for (let i = 0; i < _nodes.length; i++) {
    if (_nodes[i]) {
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < _nodes.length) _nodes[i].left = _nodes[l];
      if (r < _nodes.length) _nodes[i].right = _nodes[r];
    }
  }
  _root = _nodes[0];
}
console.log((inorderTraversal(_root) || []).join(' '));
`,
      'find-duplicate-in-array': `
const _fs = require('fs');
const _nums = _fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);
console.log(findDuplicate(_nums));
`,
      'queue-using-stacks': `
const _fs = require('fs');
const _q = new MyQueue();
const _out = [];
for (const _line of _fs.readFileSync(0, 'utf8').split(/\\r?\\n/)) {
  const _p = _line.trim().split(/\\s+/);
  if (!_p[0]) continue;
  if (_p[0] === 'push') _q.push(Number(_p[1]));
  else if (_p[0] === 'pop') _out.push(String(_q.pop()));
  else if (_p[0] === 'peek') _out.push(String(_q.peek()));
  else if (_p[0] === 'empty') _out.push(_q.empty() ? 'true' : 'false');
}
console.log(_out.join('\\n'));
`,
      'climbing-stairs': `
const _fs = require('fs');
const _n = Number(_fs.readFileSync(0, 'utf8').trim());
console.log(climbStairs(_n));
`,
      'lru-cache': `
const _fs = require('fs');
const _lines = _fs.readFileSync(0, 'utf8').split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
const _cache = new LRUCache(Number(_lines[0]));
const _out = [];
for (const _line of _lines.slice(1)) {
  const _p = _line.split(/\\s+/);
  if (_p[0] === 'put') _cache.put(Number(_p[1]), Number(_p[2]));
  else if (_p[0] === 'get') _out.push(String(_cache.get(Number(_p[1]))));
}
console.log(_out.join('\\n'));
`,
    };
    if (jsDrivers[slug]) return `${code}\n\n${jsDrivers[slug]}`;
  }

  if (language === 'java') {
    const isClassDesign = slug === 'queue-using-stacks' || slug === 'lru-cache';
    const prepared = prepareJavaUserCode(code, { wrapInSolutionIfBare: !isClassDesign });
    const hasListNode = /\bclass\s+ListNode\b/.test(prepared);
    const hasTreeNode = /\bclass\s+TreeNode\b/.test(prepared);

    const javaDrivers = {
      'two-sum': `
public class Main {
    private static int[] parseInts(String text) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("-?\\\\d+").matcher(text);
        List<Integer> list = new ArrayList<>();
        while (m.find()) list.add(Integer.parseInt(m.group()));
        int[] arr = new int[list.size()];
        for (int i = 0; i < list.size(); i++) arr[i] = list.get(i);
        return arr;
    }

    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<String> lines = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            if (!line.trim().isEmpty()) lines.add(line.trim());
        }
        int[] nums;
        int target;
        if (lines.size() >= 2) {
            nums = parseInts(lines.get(0));
            target = parseInts(lines.get(1))[0];
        } else {
            int[] all = parseInts(String.join(" ", lines));
            nums = Arrays.copyOf(all, all.length - 1);
            target = all[all.length - 1];
        }
        int[] res = new Solution().twoSum(nums, target);
        if (res != null && res.length > 0) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < res.length; i++) {
                if (i > 0) sb.append(' ');
                sb.append(res[i]);
            }
            System.out.println(sb.toString());
        }
    }
}
`,
      'reverse-a-string': `
public class Main {
    public static void main(String[] args) throws Exception {
        String raw = new String(System.in.readAllBytes()).trim();
        char[] arr = raw.toCharArray();
        new Solution().reverseString(arr);
        System.out.println(new String(arr));
    }
}
`,
      'valid-parentheses': `
public class Main {
    public static void main(String[] args) throws Exception {
        String s = new String(System.in.readAllBytes()).trim();
        System.out.println(new Solution().isValid(s) ? "true" : "false");
    }
}
`,
      'fibonacci-number': `
public class Main {
    public static void main(String[] args) throws Exception {
        int n = Integer.parseInt(new String(System.in.readAllBytes()).trim());
        System.out.println(new Solution().fib(n));
    }
}
`,
      'binary-search': `
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<String> lines = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            if (!line.trim().isEmpty()) lines.add(line.trim());
        }
        String[] parts = lines.get(0).split("\\\\s+");
        int[] nums = new int[parts.length];
        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);
        int target = Integer.parseInt(lines.get(1));
        System.out.println(new Solution().search(nums, target));
    }
}
`,
      'maximum-subarray': `
public class Main {
    public static void main(String[] args) throws Exception {
        String[] parts = new String(System.in.readAllBytes()).trim().split("\\\\s+");
        int[] nums = new int[parts.length];
        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);
        System.out.println(new Solution().maxSubArray(nums));
    }
}
`,
      'linked-list-cycle': `${hasListNode ? '' : `
class ListNode {
    int val;
    ListNode next;
    ListNode(int x) { val = x; next = null; }
}
`}
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<String> lines = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            if (!line.trim().isEmpty()) lines.add(line.trim());
        }
        String mode = lines.get(0);
        ListNode head = null;
        if (lines.size() > 1) {
            String[] parts = lines.get(1).split("\\\\s+");
            ListNode[] nodes = new ListNode[parts.length];
            for (int i = 0; i < parts.length; i++) nodes[i] = new ListNode(Integer.parseInt(parts[i]));
            for (int i = 0; i < nodes.length - 1; i++) nodes[i].next = nodes[i + 1];
            if ("cycle".equals(mode) && nodes.length > 0) nodes[nodes.length - 1].next = nodes[0];
            if (nodes.length > 0) head = nodes[0];
        }
        System.out.println(new Solution().hasCycle(head) ? "true" : "false");
    }
}
`,
      'merge-sort': `
public class Main {
    public static void main(String[] args) throws Exception {
        String[] parts = new String(System.in.readAllBytes()).trim().split("\\\\s+");
        int[] arr = new int[parts.length];
        for (int i = 0; i < parts.length; i++) arr[i] = Integer.parseInt(parts[i]);
        int[] res = new Solution().mergeSort(arr);
        if (res == null) res = arr;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < res.length; i++) {
            if (i > 0) sb.append(' ');
            sb.append(res[i]);
        }
        System.out.println(sb.toString());
    }
}
`,
      'number-of-islands': `
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<char[]> rows = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            if (!line.trim().isEmpty()) {
                String[] parts = line.trim().split("\\\\s+");
                char[] row = new char[parts.length];
                for (int i = 0; i < parts.length; i++) row[i] = parts[i].charAt(0);
                rows.add(row);
            }
        }
        char[][] grid = rows.toArray(new char[0][]);
        System.out.println(new Solution().numIslands(grid));
    }
}
`,
      'longest-common-subsequence': `
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        String t1 = br.readLine();
        String t2 = br.readLine();
        System.out.println(new Solution().longestCommonSubsequence(t1 == null ? "" : t1.trim(), t2 == null ? "" : t2.trim()));
    }
}
`,
      'binary-tree-inorder-traversal': `${hasTreeNode ? '' : `
class TreeNode {
    int val;
    TreeNode left;
    TreeNode right;
    TreeNode() {}
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; }
}
`}
public class Main {
    public static void main(String[] args) throws Exception {
        String raw = new String(System.in.readAllBytes()).trim();
        TreeNode root = null;
        if (!raw.isEmpty()) {
            String[] tokens = raw.split("\\\\s+");
            TreeNode[] nodes = new TreeNode[tokens.length];
            for (int i = 0; i < tokens.length; i++) {
                nodes[i] = "null".equals(tokens[i]) ? null : new TreeNode(Integer.parseInt(tokens[i]));
            }
            for (int i = 0; i < nodes.length; i++) {
                if (nodes[i] != null) {
                    int l = 2 * i + 1, r = 2 * i + 2;
                    if (l < nodes.length) nodes[i].left = nodes[l];
                    if (r < nodes.length) nodes[i].right = nodes[r];
                }
            }
            root = nodes[0];
        }
        List<Integer> res = new Solution().inorderTraversal(root);
        if (res != null) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < res.size(); i++) {
                if (i > 0) sb.append(' ');
                sb.append(res.get(i));
            }
            System.out.println(sb.toString());
        }
    }
}
`,
      'find-duplicate-in-array': `
public class Main {
    public static void main(String[] args) throws Exception {
        String[] parts = new String(System.in.readAllBytes()).trim().split("\\\\s+");
        int[] nums = new int[parts.length];
        for (int i = 0; i < parts.length; i++) nums[i] = Integer.parseInt(parts[i]);
        System.out.println(new Solution().findDuplicate(nums));
    }
}
`,
      'queue-using-stacks': `
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        MyQueue q = new MyQueue();
        List<String> out = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            String[] p = line.trim().split("\\\\s+");
            if (p.length == 0 || p[0].isEmpty()) continue;
            if ("push".equals(p[0])) q.push(Integer.parseInt(p[1]));
            else if ("pop".equals(p[0])) out.add(String.valueOf(q.pop()));
            else if ("peek".equals(p[0])) out.add(String.valueOf(q.peek()));
            else if ("empty".equals(p[0])) out.add(q.empty() ? "true" : "false");
        }
        System.out.println(String.join("\\n", out));
    }
}
`,
      'climbing-stairs': `
public class Main {
    public static void main(String[] args) throws Exception {
        int n = Integer.parseInt(new String(System.in.readAllBytes()).trim());
        System.out.println(new Solution().climbStairs(n));
    }
}
`,
      'lru-cache': `
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        List<String> lines = new ArrayList<>();
        String line;
        while ((line = br.readLine()) != null) {
            if (!line.trim().isEmpty()) lines.add(line.trim());
        }
        LRUCache cache = new LRUCache(Integer.parseInt(lines.get(0)));
        List<String> out = new ArrayList<>();
        for (int i = 1; i < lines.size(); i++) {
            String[] p = lines.get(i).split("\\\\s+");
            if ("put".equals(p[0])) cache.put(Integer.parseInt(p[1]), Integer.parseInt(p[2]));
            else if ("get".equals(p[0])) out.add(String.valueOf(cache.get(Integer.parseInt(p[1]))));
        }
        System.out.println(String.join("\\n", out));
    }
}
`,
    };
    if (javaDrivers[slug]) return `${prepared}\n\n${javaDrivers[slug]}`;
  }

  if (language === 'cpp') {
    const cppDrivers = {
      'two-sum': `
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string raw((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());
    vector<int> vals;
    long long sign = 1, cur = 0;
    bool inNum = false;
    for (size_t i = 0; i < raw.size(); i++) {
        char c = raw[i];
        if (c == '-' && !inNum && i + 1 < raw.size() && isdigit((unsigned char)raw[i + 1])) {
            sign = -1; cur = 0; inNum = true;
        } else if (isdigit((unsigned char)c)) {
            if (!inNum) { sign = 1; cur = 0; inNum = true; }
            cur = cur * 10 + (c - '0');
        } else if (inNum) {
            vals.push_back((int)(sign * cur));
            inNum = false;
        }
    }
    if (inNum) vals.push_back((int)(sign * cur));
    if (vals.size() < 2) return 0;
    int target = vals.back();
    vals.pop_back();
    vector<int> res = twoSum(vals, target);
    for (size_t i = 0; i < res.size(); i++) {
        if (i > 0) cout << ' ';
        cout << res[i];
    }
    cout << '\\n';
    return 0;
}
`,
    };
    if (cppDrivers[slug]) return `${code}\n\n${cppDrivers[slug]}`;
  }

  return code;
}

/**
 * Evaluate a single CodingProblem test case against local runtime.
 */
export async function runProblemTestCase({ code, language, problemSlug, stdin, expectedOutput }) {
  const executable = wrapProblemDriver(problemSlug, code, language);
  const res = await executeCodeLocally({ code: executable, language, stdin });

  if (res.status !== 'ACCEPTED') {
    return {
      passed: false,
      actualOutput: res.stdout,
      errorMessage: res.compileOutput || res.stderr || res.status,
      executionTime: res.executionTime,
      memoryUsed: res.memoryUsed,
      isCompileError: res.status === 'COMPILATION_ERROR',
    };
  }

  const normalize = (s) => String(s ?? '').replace(/\r\n/g, '\n').trim();
  const actual = normalize(res.stdout);
  const expected = normalize(expectedOutput);

  return {
    passed: actual === expected,
    actualOutput: actual,
    errorMessage: null,
    executionTime: res.executionTime,
    memoryUsed: res.memoryUsed,
    isCompileError: false,
  };
}

/**
 * Run real regression tests for Debugging Arena exercises.
 */
export async function runDebuggingSuite({ code, language, exercise }) {
  const title = exercise.title;
  const results = [];

  if (title === 'Supermarket Inventory Bug' && language === 'python') {
    const driver = `${code.replace(/^\s*print\s*\(.*\)\s*$/gm, '')}\nimport json\nprint(json.dumps([update_stock(100, 25), update_stock(50, 10)]))`;
    const res = await executeCodeLocally({ code: driver, language: 'python' });
    const cases = [
      { input: 'update_stock(100, 25)', expected: '75' },
      { input: 'update_stock(50, 10)', expected: '40' },
    ];
    let parsed = null;
    if (res.status === 'ACCEPTED') {
      try { parsed = JSON.parse(res.stdout.split('\n').pop()); } catch {}
    }
    cases.forEach((c, idx) => {
      const actual = parsed ? String(parsed[idx]) : res.stderr || res.stdout;
      results.push({
        input: c.input,
        expectedOutput: c.expected,
        actualOutput: actual,
        passed: res.status === 'ACCEPTED' && actual === c.expected,
      });
    });
    return results;
  }

  if (title === 'Off-by-One in Loop' && language === 'python') {
    const driver = `${code.replace(/^\s*print_all_scores\s*\(.*\)\s*$/gm, '')}\nprint_all_scores([85, 92, 78, 95, 88])`;
    const res = await executeCodeLocally({ code: driver, language: 'python' });
    const expected = 'Student 1: 85\nStudent 2: 92\nStudent 3: 78\nStudent 4: 95\nStudent 5: 88';
    const actual = res.status === 'ACCEPTED' ? res.stdout.replace(/\r\n/g, '\n').trim() : res.stderr;
    results.push({
      input: 'scores = [85, 92, 78, 95, 88]',
      expectedOutput: expected,
      actualOutput: actual,
      passed: res.status === 'ACCEPTED' && actual === expected,
    });
    return results;
  }

  if (title === 'Infinite Recursion in Factorial' && language === 'python') {
    const driver = `${code.replace(/^\s*print\s*\(.*\)\s*$/gm, '')}\nimport json\nprint(json.dumps([factorial(5), factorial(0)]))`;
    const res = await executeCodeLocally({ code: driver, language: 'python' });
    const cases = [
      { input: 'factorial(5)', expected: '120' },
      { input: 'factorial(0)', expected: '1' },
    ];
    let parsed = null;
    if (res.status === 'ACCEPTED') {
      try { parsed = JSON.parse(res.stdout.split('\n').pop()); } catch {}
    }
    cases.forEach((c, idx) => {
      const actual = parsed ? String(parsed[idx]) : res.stderr || res.stdout;
      results.push({
        input: c.input,
        expectedOutput: c.expected,
        actualOutput: actual,
        passed: res.status === 'ACCEPTED' && actual === c.expected,
      });
    });
    return results;
  }

  if (title === 'Null Reference in Bank Transfer' && language === 'javascript') {
    const driver = `
${code}
const _accounts = [{ id: 1, balance: 500 }, { id: 2, balance: 200 }];
const r1 = transferFunds(JSON.parse(JSON.stringify(_accounts)), 1, 2, 100);
const r2 = transferFunds(JSON.parse(JSON.stringify(_accounts)), 1, 999, 50);
const r3 = transferFunds(JSON.parse(JSON.stringify(_accounts)), 1, 2, 1000);
console.log(JSON.stringify({ r1: r1?.success, r2: r2?.success, r3: r3?.success }));
`;
    const res = await executeCodeLocally({ code: driver, language: 'javascript' });
    let out = null;
    if (res.status === 'ACCEPTED') {
      try { out = JSON.parse(res.stdout.split('\n').pop()); } catch {}
    }
    results.push(
      {
        input: 'Valid transfer (from=1, to=2, amount=100)',
        expectedOutput: 'success: true',
        actualOutput: out ? `success: ${out.r1}` : res.stderr || res.stdout,
        passed: res.status === 'ACCEPTED' && out?.r1 === true,
      },
      {
        input: 'Invalid destination account (from=1, to=999, amount=50)',
        expectedOutput: 'success: false (no crash)',
        actualOutput: out ? `success: ${out.r2}` : res.stderr || res.stdout,
        passed: res.status === 'ACCEPTED' && out?.r2 === false,
      },
      {
        input: 'Insufficient funds (balance=500, amount=1000)',
        expectedOutput: 'success: false',
        actualOutput: out ? `success: ${out.r3}` : res.stderr || res.stdout,
        passed: res.status === 'ACCEPTED' && out?.r3 === false,
      }
    );
    return results;
  }

  if (title === 'Wrong Sorting Direction' && language === 'javascript') {
    const cleaned = code.replace(/console\.log\([\s\S]*?\);?/g, '');
    const driver = `
${cleaned}
const _p = [{ name: 'Alice', score: 95 }, { name: 'Bob', score: 87 }, { name: 'Charlie', score: 99 }];
console.log(rankPlayers(_p).map(p => p.name).join(' '));
`;
    const res = await executeCodeLocally({ code: driver, language: 'javascript' });
    const actual = res.status === 'ACCEPTED' ? res.stdout.split('\n').pop().trim() : res.stderr;
    results.push({
      input: 'Alice(95), Bob(87), Charlie(99)',
      expectedOutput: 'Charlie Alice Bob',
      actualOutput: actual,
      passed: res.status === 'ACCEPTED' && actual === 'Charlie Alice Bob',
    });
    return results;
  }

  if (title === 'Missing Return in Search' && language === 'javascript') {
    const cleaned = code.replace(/const result = findProduct[\s\S]*$/m, '');
    const driver = `
${cleaned}
const _cat = [{ id: 1, name: 'Laptop', price: 999 }, { id: 2, name: 'Phone', price: 699 }];
const _found = findProduct(_cat, 1);
const _missing = findProduct(_cat, 99);
console.log(JSON.stringify({ found: _found, missing: _missing ?? null }));
`;
    const res = await executeCodeLocally({ code: driver, language: 'javascript' });
    let out = null;
    if (res.status === 'ACCEPTED') {
      try { out = JSON.parse(res.stdout.split('\n').pop()); } catch {}
    }
    results.push(
      {
        input: 'findProduct(catalog, 1)',
        expectedOutput: 'id: 1, name: Laptop, price: 999',
        actualOutput: out?.found ? `id: ${out.found.id}, name: ${out.found.name}, price: ${out.found.price}` : (res.stderr || 'undefined'),
        passed: res.status === 'ACCEPTED' && out?.found?.id === 1 && out?.found?.name === 'Laptop',
      },
      {
        input: 'findProduct(catalog, 99)',
        expectedOutput: 'null / undefined',
        actualOutput: out ? String(out.missing) : res.stderr,
        passed: res.status === 'ACCEPTED' && (out?.missing === null || out?.missing === undefined),
      }
    );
    return results;
  }

  if (title === 'Async Without Await' && language === 'javascript') {
    const driver = `
async function fetch(url, opts) {
  await new Promise(r => setTimeout(r, 15));
  return { status: url.includes('fail') ? 500 : 200 };
}
${code}
(async () => {
  const ok = await processPayment('ORD-1', 50);
  console.log(JSON.stringify({ ok }));
})();
`;
    const res = await executeCodeLocally({ code: driver, language: 'javascript' });
    let out = null;
    if (res.status === 'ACCEPTED') {
      try { out = JSON.parse(res.stdout.split('\n').pop()); } catch {}
    }
    results.push({
      input: "processPayment('ORD-1', 50) with async HTTP 200 response",
      expectedOutput: 'true',
      actualOutput: out ? String(out.ok) : res.stderr || res.stdout,
      passed: res.status === 'ACCEPTED' && out?.ok === true,
    });
    return results;
  }

  if (title === 'Index Out of Bounds' && language === 'java') {
    let javaCode = code;
    if (!/public\s+static\s+void\s+main\s*\(/.test(javaCode)) {
      javaCode = javaCode.replace(/\}\s*$/, `
    public static void main(String[] args) {
        int[] scores = {85, 92, 78, 95, 88};
        System.out.println(findTopScore(scores));
    }
}`);
    }
    const res = await executeCodeLocally({ code: javaCode, language: 'java' });
    const actual = res.status === 'ACCEPTED' ? res.stdout.trim() : (res.compileOutput || res.stderr);
    results.push({
      input: 'scores = {85, 92, 78, 95, 88}',
      expectedOutput: '95',
      actualOutput: actual,
      passed: res.status === 'ACCEPTED' && actual === '95',
    });
    return results;
  }

  // Generic fallback for admin-created debugging exercises
  for (const tc of exercise.testCases || []) {
    const res = await executeCodeLocally({ code, language, stdin: tc.input || '' });
    const actual = res.status === 'ACCEPTED' ? res.stdout.trim() : (res.compileOutput || res.stderr);
    const expected = (tc.expectedOutput || '').trim();
    results.push({
      input: tc.input || '(default)',
      expectedOutput: expected,
      actualOutput: actual,
      passed: res.status === 'ACCEPTED' && actual === expected,
    });
  }

  return results;
}
