import User from '../models/User.js';
import Submission from '../models/Submission.js';
import DebuggingAttempt from '../models/DebuggingAttempt.js';
import ProjectSubmission from '../models/ProjectSubmission.js';
import CodingProblem from '../models/CodingProblem.js';

/**
 * Strip comments and string literals while preserving line breaks and indentation
 * so structural and complexity heuristics never match words inside comments/strings.
 */
function stripCommentsAndStrings(code, lang) {
  let out = '';
  let i = 0;
  const n = code.length;
  const isPython = lang === 'python';

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // Python triple-quoted strings
    if (isPython && (code.startsWith('"""', i) || code.startsWith("'''", i))) {
      const quote = code.slice(i, i + 3);
      out += '   ';
      i += 3;
      while (i < n && !code.startsWith(quote, i)) {
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += '   ';
        i += 3;
      }
      continue;
    }

    // Single-line comments
    if ((isPython && ch === '#') || (!isPython && ch === '/' && next === '/')) {
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i++;
      }
      continue;
    }

    // Block comments (JS/Java/C++)
    if (!isPython && ch === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
      continue;
    }

    // String / template / char literals
    if (ch === '"' || ch === "'" || (!isPython && ch === '`')) {
      const quote = ch;
      out += quote;
      i++;
      while (i < n && code[i] !== quote) {
        if (code[i] === '\\' && i + 1 < n) {
          out += code[i + 1] === '\n' ? '\n' : '  ';
          i += 2;
          continue;
        }
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += quote;
        i++;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Extract functions with their parameter lists and isolated bodies.
 */
function extractFunctions(code, sanitized, lang) {
  const lines = sanitized.split(/\r?\n/);
  const fns = [];

  if (lang === 'python') {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:/);
      if (!m) continue;
      const baseIndent = m[1].length;
      const name = m[2];
      const params = m[3]
        .split(',')
        .map((p) => p.trim())
        .filter((p) => p && p !== 'self' && p !== 'cls');

      const bodyLines = [];
      for (let j = i + 1; j < lines.length; j++) {
        const t = lines[j].trim();
        if (!t) continue;
        const ind = lines[j].match(/^(\s*)/)[1].length;
        if (ind <= baseIndent) break;
        bodyLines.push(lines[j]);
      }
      fns.push({ name, params, body: bodyLines.join('\n'), startLine: i });
    }
    return fns;
  }

  // Brace-based languages (JS, Java, C++)
  const patterns = [
    /(?:async\s+)?function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g,
    /(?:const|let|var)\s+([A-Za-z_]\w*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>\s*\{/g,
    /(?:public|private|protected)?\s*(?:static\s+)?[\w<>\[\]]+\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g,
  ];
  const seenOffsets = new Set();

  for (const regex of patterns) {
    let m;
    while ((m = regex.exec(sanitized)) !== null) {
      const name = m[1];
      if (['if', 'for', 'while', 'switch', 'catch', 'else'].includes(name)) continue;
      const openBraceIdx = m.index + m[0].length - 1;
      if (seenOffsets.has(openBraceIdx)) continue;
      seenOffsets.add(openBraceIdx);

      const params = m[2]
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      // Walk balanced braces to isolate this function's exact body
      let depth = 0;
      let endIdx = sanitized.length;
      for (let k = openBraceIdx; k < sanitized.length; k++) {
        if (sanitized[k] === '{') depth++;
        else if (sanitized[k] === '}') {
          depth--;
          if (depth === 0) {
            endIdx = k;
            break;
          }
        }
      }
      const body = sanitized.slice(openBraceIdx + 1, endIdx);
      const startLine = sanitized.slice(0, m.index).split(/\r?\n/).length - 1;
      fns.push({ name, params, body, startLine });
    }
  }

  return fns;
}

/**
 * Parse a loop header line to determine loop variables, constant iteration counts,
 * and whether it steps logarithmically.
 */
function parseLoopHeader(trimmedLine, lang) {
  let vars = [];
  let isConstant = false;
  let count = null;
  let isLogarithmic = false;

  if (lang === 'python') {
    const forMatch = trimmedLine.match(/^(?:async\s+)?for\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s+in\s+(.+?):/);
    if (forMatch) {
      vars = forMatch[1].split(',').map((v) => v.trim());
      const iterable = forMatch[2].trim();
      const rangeMatch = iterable.match(/^range\(\s*([^)]+)\s*\)$/);
      if (rangeMatch) {
        const args = rangeMatch[1].split(',').map((a) => a.trim());
        if (args.every((a) => /^-?\d+$/.test(a))) {
          const nums = args.map(Number);
          let start = 0;
          let stop = nums[0];
          let step = 1;
          if (nums.length >= 2) {
            start = nums[0];
            stop = nums[1];
          }
          if (nums.length === 3) {
            step = nums[2];
          }
          if (step !== 0) {
            const rawCount = step > 0 ? Math.ceil((stop - start) / step) : Math.ceil((start - stop) / Math.abs(step));
            count = Math.max(0, rawCount);
            isConstant = true;
          }
        }
      }
    }
    return { vars, isConstant, count, isLogarithmic };
  }

  // Brace-based `for (...)`
  const cFor = trimmedLine.match(/^for\s*\(([^;]*);([^;]*);([^)]*)\)/);
  if (cFor) {
    const init = cFor[1].trim();
    const cond = cFor[2].trim();
    const step = cFor[3].trim();

    const varMatch = init.match(/(?:let|var|int|size_t|long|auto)?\s*([A-Za-z_]\w*)\s*=\s*(-?\d+)/);
    if (varMatch) {
      vars.push(varMatch[1]);
      const start = Number(varMatch[2]);
      const condMatch = cond.match(new RegExp(`^${varMatch[1]}\\s*(<=|<|>=|>)\\s*(-?\\d+)$`));
      if (condMatch) {
        const bound = Number(condMatch[2]);
        const op = condMatch[1];
        if ((op === '<' || op === '<=') && /\+\+|(\+=\s*1\b)/.test(step)) {
          count = Math.max(0, op === '<' ? bound - start : bound - start + 1);
          isConstant = true;
        } else if ((op === '>' || op === '>=') && /--|(-=\s*1\b)/.test(step)) {
          count = Math.max(0, op === '>' ? start - bound : start - bound + 1);
          isConstant = true;
        }
      }
    } else {
      const anyVar = init.match(/(?:let|var|const|int|auto)\s+([A-Za-z_]\w*)/);
      if (anyVar) vars.push(anyVar[1]);
    }

    if (/(\*=|\/=|>>=|<<=)\s*2\b/.test(step)) {
      isLogarithmic = true;
    }
    return { vars, isConstant, count, isLogarithmic };
  }

  // JS `for (const x of arr)` / Java `for (int x : arr)`
  const forEachMatch = trimmedLine.match(/^for\s*\(\s*(?:const|let|var|[\w<>\[\]]+)?\s*([A-Za-z_]\w*)\s+(?:of|in|:)\s+/);
  if (forEachMatch) {
    vars.push(forEachMatch[1]);
  }

  return { vars, isConstant, count, isLogarithmic };
}

/**
 * Analyze true loop nesting depth, constant vs variable bounds, and unused loop variables.
 */
function analyzeLoopStructure(sanitized, lang) {
  const lines = sanitized.split(/\r?\n/);
  let loopCount = 0;
  let maxDepth = 0;
  let deepestChain = [];
  let hasLogLoop = false;
  const allLoops = [];

  if (lang === 'python') {
    const stack = [];

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const indent = raw.match(/^(\s*)/)[1].length;

      while (stack.length > 0 && indent <= stack[stack.length - 1].indent) {
        const finished = stack.pop();
        finished.endLine = i - 1;
      }

      if (/^(?:async\s+)?(?:for|while)\b/.test(trimmed)) {
        loopCount++;
        const info = parseLoopHeader(trimmed, lang);
        const frame = {
          indent,
          startLine: i,
          endLine: lines.length - 1,
          ...info,
        };
        stack.push(frame);
        allLoops.push(frame);
        if (stack.length > maxDepth) {
          maxDepth = stack.length;
          deepestChain = [...stack];
        }
      } else if (stack.length > 0) {
        // Detect logarithmic division/multiplication inside while loops
        if (/(\/\/=|\/=|\*=|>>=|<<=)\s*2\b/.test(trimmed) || /\bmid\s*=/.test(trimmed)) {
          stack[stack.length - 1].isLogarithmic = true;
          hasLogLoop = true;
        }
      }
    }
  } else {
    // Brace-aware stack for JS, Java, C++
    const stack = [];
    let braceDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;

      // Close single-statement (braceless) loops before handling new line if not starting another loop
      const leadingCloseBraces = (trimmed.match(/^\}+/) || [''])[0].length;
      if (leadingCloseBraces > 0) {
        const tempDepth = braceDepth - leadingCloseBraces;
        while (stack.length > 0 && stack[stack.length - 1].hasBraces && tempDepth <= stack[stack.length - 1].braceDepthAtHeader) {
          const finished = stack.pop();
          finished.endLine = i - 1;
        }
      }

      const isLoopStart = /^(?:for|while)\s*\(/.test(trimmed);
      const opensBraceOnLine = /\{/.test(trimmed);

      if (isLoopStart) {
        loopCount++;
        const info = parseLoopHeader(trimmed, lang);
        if (info.isLogarithmic) hasLogLoop = true;
        const frame = {
          braceDepthAtHeader: braceDepth,
          hasBraces: opensBraceOnLine,
          startLine: i,
          endLine: lines.length - 1,
          ...info,
        };
        stack.push(frame);
        allLoops.push(frame);
        if (stack.length > maxDepth) {
          maxDepth = stack.length;
          deepestChain = [...stack];
        }
      } else if (stack.length > 0) {
        if (/(\/=|\*=|>>=|<<=)\s*2\b/.test(trimmed) || /\bmid\s*=/.test(trimmed)) {
          stack[stack.length - 1].isLogarithmic = true;
          hasLogLoop = true;
        }
      }

      // Update brace depth for the whole line
      for (const ch of trimmed) {
        if (ch === '{') braceDepth++;
        else if (ch === '}') {
          braceDepth--;
          while (stack.length > 0 && stack[stack.length - 1].hasBraces && braceDepth <= stack[stack.length - 1].braceDepthAtHeader) {
            const finished = stack.pop();
            finished.endLine = i;
          }
        }
      }

      // If previous line was a braceless loop and this line finished a single non-loop statement
      if (!isLoopStart && !opensBraceOnLine) {
        while (stack.length > 0 && !stack[stack.length - 1].hasBraces) {
          const finished = stack.pop();
          finished.endLine = i;
        }
      }
    }
  }

  // Identify unused loop variables (ignoring conventional `_`)
  const unusedLoopVars = [];
  for (const loop of allLoops) {
    const bodyText = lines.slice(loop.startLine + 1, loop.endLine + 1).join('\n');
    for (const v of loop.vars) {
      if (!v || v === '_') continue;
      if (!new RegExp(`\\b${v}\\b`).test(bodyText)) {
        unusedLoopVars.push(v);
      }
    }
  }

  const allDeepestConstant = deepestChain.length > 0 && deepestChain.every((l) => l.isConstant && l.count !== null);
  const totalConstantIterations = allDeepestConstant
    ? deepestChain.reduce((acc, l) => acc * l.count, 1)
    : null;

  return {
    loopCount,
    maxDepth,
    deepestChain,
    allDeepestConstant,
    totalConstantIterations,
    hasLogLoop,
    unusedLoopVars: [...new Set(unusedLoopVars)],
  };
}

/**
 * Detect obvious language mismatches or invalid/non-code input.
 */
function checkLanguageAndSyntax(code, sanitized, lang) {
  const issues = [];
  const suggestions = [];
  let penalty = 0;

  // Balanced delimiter check
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const openStack = [];
  let mismatch = false;
  for (const ch of sanitized) {
    if (ch === '(' || ch === '[' || ch === '{') openStack.push(ch);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (openStack.pop() !== pairs[ch]) {
        mismatch = true;
        break;
      }
    }
  }
  if (mismatch || openStack.length > 0) {
    penalty += 14;
    issues.push('Unbalanced parentheses, brackets, or braces detected (possible syntax error)');
    suggestions.push('Verify all opening `(`, `[`, `{` delimiters have matching closing tokens');
  }

  // Python indentation block check
  if (lang === 'python') {
    const lines = sanitized.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (!t || !t.endsWith(':')) continue;
      if (/^(?:def|class|for|while|if|elif|else|try|except|finally|with)\b/.test(t)) {
        const headerIndent = lines[i].match(/^(\s*)/)[1].length;
        // Find next non-empty line
        let nextLine = null;
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim()) {
            nextLine = lines[j];
            break;
          }
        }
        if (!nextLine || nextLine.match(/^(\s*)/)[1].length <= headerIndent) {
          penalty += 14;
          issues.push(`Expected an indented block after \`${t}\` (line ${i + 1})`);
          suggestions.push('Indent block bodies consistently (4 spaces per level in Python)');
          break;
        }
      }
    }
  }

  // Language mismatch heuristics
  const looksPython = /\bdef\s+\w+\s*\([^)]*\)\s*:|\belif\b|\bprint\s*\(|\brange\s*\(/.test(sanitized);
  const looksJS = /\b(const|let|var)\s+\w+\s*=|\bfunction\s+\w+\s*\(|=>|console\.log\s*\(|===/.test(sanitized);
  const looksJava = /\bpublic\s+(class|static)\b|System\.out\.print/.test(sanitized);
  const looksCpp = /#include\s*<|std::|\bcout\s*<</.test(sanitized);

  if (lang === 'python' && !looksPython && (looksJS || looksJava || looksCpp)) {
    penalty += 10;
    issues.push('Snippet syntax appears to be JavaScript/Java/C++, but language is set to Python');
    suggestions.push('Switch the language selector to match your code snippet for accurate linting');
  } else if (lang === 'javascript' && !looksJS && (looksPython || looksJava || looksCpp)) {
    penalty += 10;
    issues.push('Snippet syntax does not match JavaScript — check the selected language dropdown');
  } else if (lang === 'java' && !looksJava && (looksPython || looksJS || looksCpp)) {
    penalty += 10;
    issues.push('Snippet syntax does not match Java — check the selected language dropdown');
  } else if (lang === 'cpp' && !looksCpp && (looksPython || looksJS)) {
    penalty += 10;
    issues.push('Snippet syntax does not match C++ — check the selected language dropdown');
  }

  // Non-code plain-text check
  const hasCodeConstructs = /[=+\-*/%<>(){}[\]:;.]|\b(def|function|class|for|while|if|return|import|print|console)\b/.test(code);
  if (!hasCodeConstructs) {
    penalty += 35;
    issues.push('Input does not appear to contain executable code constructs');
    suggestions.push('Paste a function, class, or code block to evaluate complexity and structure');
  }

  return { issues, suggestions, penalty };
}

/**
 * Static code analyzer for Code Auditor when external LLM API is not configured.
 */
export function analyzeCodeReview({ code, language, problemTitle = '' }) {
  const lines = code.split(/\r?\n/);
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  const lang = (language || 'javascript').toLowerCase();
  const sanitized = stripCommentsAndStrings(code, lang);

  const functions = extractFunctions(code, sanitized, lang);
  const uniqueFns = [...new Set(functions.map((f) => f.name))];
  const hasParameterizedFn = functions.some((f) => f.params.length > 0);

  const loopInfo = analyzeLoopStructure(sanitized, lang);

  // Accurate per-function recursion check (checks each function's own body only)
  const hasRecursion = functions.some((fn) => new RegExp(`\\b${fn.name}\\s*\\(`).test(fn.body));

  const usesSort = /\.(sort|sorted)\s*\(|sorted\s*\(|Arrays\.sort|std::sort/.test(sanitized);
  const usesHash =
    /\b(Map|Set|dict|HashMap|HashSet|unordered_map|unordered_set|defaultdict|Counter)\b|\bnew\s+(Map|Set)\b|set\(\)|dict\(\)|[=:]\s*\{\s*\}/.test(
      sanitized
    );
  const usesDP = /\bdp\b|memo|@lru_cache|@cache/.test(sanitized);
  const hasGuard = /if\s*\(?\s*(!|not\s+|len\(|.*===\s*null|.*==\s*null|.*is\s+None|.*length\s*===?\s*0|.*\.empty\(\)|.*\.size\(\)\s*==\s*0)/.test(
    sanitized
  );
  const hasTryCatch = /\b(try|except|catch)\b/.test(sanitized);
  const hasStub = /\b(pass|TODO|FIXME)\b/.test(code) && nonEmptyLines.length <= 5;
  const hasPrintInLoop =
    loopInfo.loopCount > 0 && /\b(print|console\.log|System\.out\.print|printf|cout)\b/.test(sanitized);

  // Derive accurate Big-O time complexity
  let timeComplexity = 'O(1)';
  if (hasRecursion && !usesDP && !loopInfo.hasLogLoop) {
    timeComplexity = 'O(2^N) (exponential without memoization)';
  } else if (loopInfo.maxDepth >= 2) {
    const symbolicPower =
      loopInfo.maxDepth === 2 ? 'O(N²)' : loopInfo.maxDepth === 3 ? 'O(N³)' : `O(N^${loopInfo.maxDepth})`;
    if (loopInfo.allDeepestConstant) {
      timeComplexity = `O(1) (${loopInfo.totalConstantIterations.toLocaleString()} fixed iterations; ${symbolicPower} if bounds scale with N)`;
    } else if (loopInfo.hasLogLoop && loopInfo.maxDepth === 2) {
      timeComplexity = 'O(N log N)';
    } else {
      timeComplexity = symbolicPower;
    }
  } else if (usesSort) {
    timeComplexity = 'O(N log N)';
  } else if (loopInfo.maxDepth === 1) {
    if (loopInfo.hasLogLoop) {
      timeComplexity = 'O(log N)';
    } else if (loopInfo.allDeepestConstant) {
      timeComplexity = `O(1) (${loopInfo.totalConstantIterations.toLocaleString()} fixed iterations; O(N) if scaled to N)`;
    } else {
      timeComplexity = 'O(N)';
    }
  }

  const spaceComplexity = usesHash || usesDP || hasRecursion ? 'O(N)' : 'O(1)';

  let score = 86;
  const strengths = [];
  const weaknesses = [];
  const suggestions = [];
  const security = [];
  const cleanCode = [];

  const syntaxCheck = checkLanguageAndSyntax(code, sanitized, lang);
  score -= syntaxCheck.penalty;
  weaknesses.push(...syntaxCheck.issues);
  suggestions.push(...syntaxCheck.suggestions);

  if (uniqueFns.length > 0) {
    strengths.push(`Modular structure defining ${uniqueFns.slice(0, 3).map((n) => `\`${n}\``).join(', ')}`);
  } else if (nonEmptyLines.length > 0) {
    weaknesses.push('Logic is not encapsulated inside named functions or classes');
    suggestions.push('Extract core logic into small, testable functions with clear parameters');
    score -= 8;
  }

  if (usesHash) {
    strengths.push('Uses hash-based lookups (Map/Set/dict) for O(1) average access');
    score += 4;
  }

  if (hasGuard && hasParameterizedFn) {
    strengths.push('Includes upfront boundary/null guard clauses');
    score += 3;
  } else if (hasParameterizedFn && !hasGuard) {
    weaknesses.push('Missing explicit guard clauses for empty, null, or boundary inputs');
    suggestions.push('Validate empty collections or null inputs at the top of the function (early return)');
    score -= 5;
  }

  if (loopInfo.maxDepth >= 2) {
    const symbolicPower =
      loopInfo.maxDepth === 2 ? 'O(N²)' : loopInfo.maxDepth === 3 ? 'O(N³)' : `O(N^${loopInfo.maxDepth})`;
    score -= Math.min(24, 6 * loopInfo.maxDepth);

    if (loopInfo.allDeepestConstant) {
      weaknesses.push(
        `${loopInfo.maxDepth}-level nested loops detected with hardcoded bounds (${loopInfo.totalConstantIterations.toLocaleString()} total iterations) — scales at ${symbolicPower} if bounds become input-dependent`
      );
      suggestions.push(
        `Replace nested fixed loops with a single loop, mathematical formula, or parameterized helper if ${loopInfo.totalConstantIterations.toLocaleString()} iterations aren't strictly required`
      );
    } else {
      weaknesses.push(
        `${loopInfo.maxDepth}-level nested loops detected, leading to ${symbolicPower} scaling`
      );
      suggestions.push(
        'Consider indexing seen elements in a Hash Map/Set, precomputing prefix sums, or sorting + Two Pointers to reduce loop nesting'
      );
    }
  } else if (loopInfo.loopCount >= 2 && loopInfo.maxDepth === 1) {
    strengths.push(`Uses ${loopInfo.loopCount} sequential (non-nested) loops, keeping runtime linear`);
  }

  if (loopInfo.unusedLoopVars.length > 0) {
    score -= 4;
    const varList = loopInfo.unusedLoopVars.map((v) => `\`${v}\``).join(', ');
    weaknesses.push(`Loop variable${loopInfo.unusedLoopVars.length > 1 ? 's' : ''} ${varList} ${loopInfo.unusedLoopVars.length > 1 ? 'are' : 'is'} never referenced inside the loop body`);
    cleanCode.push(`Use \`_\` for intentionally unused loop counters (or reference ${varList} meaningfully)`);
  }

  if (hasPrintInLoop && loopInfo.maxDepth >= 2) {
    score -= 5;
    const iterNote = loopInfo.allDeepestConstant
      ? ` (${loopInfo.totalConstantIterations.toLocaleString()} stdout calls)`
      : '';
    weaknesses.push(`Repeated stdout I/O inside nested loops${iterNote} creates significant I/O overhead`);
    suggestions.push('Buffer output or return a data structure from a pure function instead of printing inside inner loops');
  }

  if (hasRecursion && !usesDP && !/if\s*\(?.*(<=|==|===|<|>|not\s)/.test(sanitized)) {
    score -= 15;
    weaknesses.push('Recursive call detected without an obvious base-case guard — risk of stack overflow');
    suggestions.push('Ensure a clear base case terminates recursion before recursive branching');
  }

  if (hasStub) {
    score -= 25;
    weaknesses.push('Implementation appears incomplete (`pass`, `TODO`, or `FIXME` placeholder found)');
    suggestions.push('Replace placeholder stubs with full implementation and test against edge cases');
  }

  // Language-specific checks & security
  if (/\beval\s*\(|\bexec\s*\(|new\s+Function\s*\(/.test(sanitized)) {
    score -= 18;
    security.push('Avoid `eval()` / `exec()` / `new Function()` — arbitrary code execution vulnerability');
  }
  if (/innerHTML|dangerouslySetInnerHTML/.test(sanitized)) {
    score -= 12;
    security.push('Direct DOM HTML injection (`innerHTML`) risks Cross-Site Scripting (XSS); sanitize or use `textContent`');
  }
  if (/(password|secret|api_key|apiKey|token)\s*=\s*['"][^'"]{4,}['"]/i.test(code)) {
    score -= 15;
    security.push('Potential hardcoded credential/secret detected — load secrets from environment variables instead');
  }
  if (/(SELECT|INSERT|UPDATE|DELETE)\s+.*(\+|\$\{|\bf["'])/i.test(code)) {
    score -= 15;
    security.push('String-interpolated SQL query detected — use parameterized/prepared statements to prevent SQL injection');
  }

  if (lang === 'python') {
    if (/def\s+\w+\([^)]*=\s*(\[\]|\{\})/.test(sanitized)) {
      score -= 8;
      weaknesses.push('Mutable default argument (`[]` or `{}`) in Python function signature shares state across calls');
      suggestions.push('Use `None` as the default value and initialize inside the function (`if arg is None: arg = []`)');
    }
    if (/except\s*:/.test(sanitized)) {
      score -= 6;
      weaknesses.push('Bare `except:` catches SystemExit/KeyboardInterrupt; catch specific exception classes instead');
    }
  } else if (lang === 'javascript') {
    if (/[^=!]==[^=]/.test(sanitized)) {
      score -= 4;
      cleanCode.push('Prefer strict equality (`===` / `!==`) over loose `==` / `!=` to avoid type coercion bugs');
    }
    if (/\bvar\s+/.test(sanitized)) {
      score -= 4;
      cleanCode.push('Replace function-scoped `var` with block-scoped `const` or `let`');
    }
    if (/async\s+function[\s\S]*fetch\s*\(/.test(sanitized) && !/\bawait\b/.test(sanitized)) {
      score -= 10;
      weaknesses.push('Async call (`fetch`) appears unawaited inside an `async` function');
    }
  } else if (lang === 'java') {
    if (/String\s+\w+[\s\S]*==\s*"/.test(code)) {
      score -= 8;
      weaknesses.push('Comparing Java Strings with `==` checks reference equality instead of `.equals()`');
    }
  }

  if (!hasTryCatch && /JSON\.parse|fetch\(|open\(|requests\.|axios\./.test(sanitized)) {
    weaknesses.push('I/O or parsing call lacks `try/catch` (or `try/except`) error handling');
    suggestions.push('Wrap external I/O or JSON parsing in explicit error handling');
  }

  if (strengths.length === 0) {
    strengths.push(
      loopInfo.loopCount > 0
        ? `Clear ${nonEmptyLines.length}-line ${language} control flow with straightforward iteration`
        : `Concise ${nonEmptyLines.length}-line ${language} snippet`
    );
  }
  if (weaknesses.length === 0) {
    weaknesses.push('No critical structural defects detected; verify behavior on empty and extreme inputs');
  }
  if (suggestions.length === 0) {
    suggestions.push('Add unit tests covering empty input, single element, and large-input performance');
  }
  if (security.length === 0) {
    security.push('No obvious injection, XSS, or hardcoded-secret patterns detected in static scan');
  }
  if (cleanCode.length === 0) {
    cleanCode.push('Keep helper functions small and single-purpose with early returns');
    cleanCode.push(`Follow standard ${language} naming conventions and document non-obvious invariants`);
  }

  const boundedScore = Math.max(15, Math.min(98, score));
  const targetLabel = problemTitle ? ` for "${problemTitle}"` : '';

  return {
    overallScore: boundedScore,
    summary: `Analyzed ${nonEmptyLines.length} line${nonEmptyLines.length === 1 ? '' : 's'} of ${language}${targetLabel}${uniqueFns.length ? ` (${uniqueFns.join(', ')})` : ''}. Estimated time complexity: ${timeComplexity}; auxiliary space: ${spaceComplexity}.`,
    strengths,
    weaknesses,
    suggestions,
    complexity: {
      time: timeComplexity,
      space: spaceComplexity,
    },
    security,
    cleanCode,
  };
}

function normalizeLevel(level) {
  return level === 'beginner' || level === 'advanced' ? level : 'intermediate';
}

function buildConceptResponse(levels, rawLevel) {
  const level = normalizeLevel(rawLevel);
  const chosen = levels[level] || levels.intermediate;
  return {
    level,
    summary: chosen.summary,
    explanation: chosen.explanation,
    codeExample: chosen.codeExample || null,
    breakdown: chosen.breakdown || [],
    commonPitfalls: chosen.commonPitfalls || [],
    keyConcepts: chosen.keyConcepts || [],
  };
}

const CONCEPT_KB = [
  {
    match: /decorator/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A decorator is a wrapper function that adds extra behavior (like logging or timing) around an existing function without changing its code.',
            explanation: `Think of a Python decorator like gift-wrapping a present: the gift inside (your original function) stays the same, while the wrapper adds something extra around it.\n\nBecause functions in Python are regular objects, you can pass one function into another function, run extra steps before or after it, and return the wrapped version.\n\nWriting \`@log_call\` directly above \`def greet():\` is simply a clean shortcut for writing \`greet = log_call(greet)\`.`,
            codeExample: {
              language: 'python',
              title: 'Basic Logging Decorator',
              code: `from functools import wraps

def log_call(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        print(f"Calling {func.__name__}...")
        result = func(*args, **kwargs)
        print(f"Finished {func.__name__}")
        return result
    return wrapper

@log_call
def add(a, b):
    return a + b

print(add(2, 3))  # Logs before & after, then prints 5`,
            },
            breakdown: [
              {
                lineOrBlock: 'Functions as Values',
                explanation: 'In Python, you can pass a function like `add` as an argument to `log_call(func)` just like a number or string.',
              },
              {
                lineOrBlock: 'Inner Wrapper Function',
                explanation: 'The nested `wrapper(*args, **kwargs)` runs your extra code before and after calling `func(*args, **kwargs)`.',
              },
              {
                lineOrBlock: 'The @ Decorator Shortcut',
                explanation: 'Putting `@log_call` above `def add(a, b):` automatically replaces `add` with the wrapped version.',
              },
              {
                lineOrBlock: 'Return the Result',
                explanation: 'Remembering `return result` inside `wrapper` ensures `add(2, 3)` still gives back `5` to the caller.',
              },
            ],
            commonPitfalls: [
              'Forgetting `return func(*args, **kwargs)` inside `wrapper`, which makes the decorated function silently return `None`.',
              'Forgetting to return `wrapper` itself from the outer decorator function (or accidentally calling `return wrapper()` with parentheses).',
            ],
            keyConcepts: ['Functions as Objects', 'Wrapper Function', '@ Syntax Sugar', '*args and **kwargs'],
          },
          intermediate: {
            summary:
              'Decorators intercept function or class definitions at import/definition time using closures, argument forwarding, and metadata preservation.',
            explanation: `A Python decorator transforms a target callable at definition time: \`@dec\` above \`def fn():\` immediately evaluates \`fn = dec(fn)\`.\n\nHow the pattern works in practice:\n1. **Outer Decorator**: Accepts \`func\` and defines an inner closure \`wrapper(*args, **kwargs)\`.\n2. **Lexical Closure**: \`wrapper\` retains a reference to \`func\` even after the outer decorator finishes returning.\n3. **Metadata Preservation**: Applying \`@functools.wraps(func)\` copies \`__name__\`, \`__doc__\`, \`__annotations__\`, and sets \`__wrapped__\` so debugging, logging, and frameworks like FastAPI/pytest inspect the real signature.\n4. **Parameterized Decorators**: When a decorator takes arguments (e.g. \`@retry(times=3)\`), wrap the decorator in one extra factory function.`,
            codeExample: {
              language: 'python',
              title: 'Parameterized Retry Decorator with @wraps',
              code: `from functools import wraps
import time

def retry(times=3, delay=0.1):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except RuntimeError:
                    if attempt == times:
                        raise
                    time.sleep(delay)
        return wrapper
    return decorator

@retry(times=2)
def fetch_data(endpoint):
    """Fetch JSON payload from a remote endpoint."""
    return f"ok:{endpoint}"`,
            },
            breakdown: [
              {
                lineOrBlock: 'Definition-Time Binding',
                explanation: '`@retry(times=2)` executes once when `def fetch_data` is defined, returning `decorator`, which then receives `fetch_data`.',
              },
              {
                lineOrBlock: '3-Level Nesting for Arguments',
                explanation: '`retry(times)` -> `decorator(func)` -> `wrapper(*args, **kwargs)` separates config args from the target function.',
              },
              {
                lineOrBlock: 'functools.wraps(func)',
                explanation: 'Preserves `fetch_data.__name__`, docstring, and `inspect.signature()` instead of exposing `"wrapper"`.',
              },
              {
                lineOrBlock: 'Argument Forwarding',
                explanation: '`*args, **kwargs` lets one decorator work cleanly with any positional or keyword signature.',
              },
            ],
            commonPitfalls: [
              'Omitting `@functools.wraps(func)` breaks stack traces, Sphinx/Swagger docs, and `functools.singledispatch` or FastAPI dependency injection.',
              'Mutating shared state inside the decorator body (outside `wrapper`) causes leaks across unrelated calls.',
            ],
            keyConcepts: ['Lexical Closures', 'functools.wraps', 'Decorator Factories', 'Definition-Time Evaluation', 'Cross-Cutting Concerns'],
          },
          advanced: {
            summary:
              'In Python, decorators are definition-time callable transformations governed by closures, the descriptor protocol (`__get__`), and bottom-up composition order.',
            explanation: `Formally, a decorator \`D\` is any callable accepting a function or class \`F\` and returning a replacement object (\`F = D(F)\`) evaluated at module load / class creation time.\n\nKey internals & architectural considerations:\n1. **Stacking Order (Composition vs Execution)**: Stacking \`@A\` above \`@B\` compiles bottom-up as \`f = A(B(f))\`, while runtime invocation runs top-down (\`A\`'s wrapper executes before \`B\`'s wrapper).\n2. **Descriptor Protocol on Methods**: A function-based wrapper automatically binds \`self\` via \`FunctionType.__get__\`. A **class-based** decorator implementing \`__call__\` does NOT bind \`self\` on instance methods unless it also implements \`__get__(self, instance, owner)\` returning \`types.MethodType(self, instance)\`.\n3. **Introspection & Unwrapping**: \`@functools.wraps\` sets \`__wrapped__\`, allowing \`inspect.signature()\` and test mocks to pierce multiple decorator layers.\n4. **Async Support**: Decorating \`async def\` functions requires an \`async def wrapper\` that \`await\`s \`func(*args, **kwargs)\` (or inspecting \`inspect.iscoroutinefunction(func)\` to support both).`,
            codeExample: {
              language: 'python',
              title: 'Class-Based Descriptor Decorator & Stacked Order',
              code: `from functools import update_wrapper
import types

class CountCalls:
    def __init__(self, func):
        update_wrapper(self, func)
        self.func = func
        self.calls = 0

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return types.MethodType(self, instance)

    def __call__(self, *args, **kwargs):
        self.calls += 1
        return self.func(*args, **kwargs)

class Service:
    @CountCalls
    def handle(self, req_id):
        return f"handled-{req_id}"

# Stacking: @A over @B compiles as fn = A(B(fn)); A runs first at call time`,
            },
            breakdown: [
              {
                lineOrBlock: 'Bottom-Up Binding / Top-Down Execution',
                explanation: '`@A` over `@B` transforms `fn` via `A(B(fn))`, so `A` wraps `B`, meaning `A` intercepts calls before `B`.',
              },
              {
                lineOrBlock: 'Descriptor Binding (__get__)',
                explanation: 'Implementing `__get__` with `types.MethodType` ensures decorated class methods still receive `self` as their first argument.',
              },
              {
                lineOrBlock: 'functools.update_wrapper',
                explanation: 'Equivalent to `@wraps` for class-based decorators; copies metadata and sets `__wrapped__`.',
              },
              {
                lineOrBlock: 'Sync vs Async Detection',
                explanation: 'Production decorators inspecting `inspect.iscoroutinefunction(func)` avoid accidentally returning an unawaited coroutine.',
              },
            ],
            commonPitfalls: [
              'Class-based decorators without `__get__` fail with `TypeError: missing 1 required positional argument: "self"` when applied to class methods.',
              'Applying a synchronous decorator to an `async def` function executes the wrapper synchronously and breaks `await` unless handled explicitly.',
              'Heavy side effects inside the outer decorator run at import time even if the decorated function is never called.',
            ],
            keyConcepts: ['Descriptor Protocol (__get__)', 'Stacking Semantics', 'MethodType Binding', '__wrapped__ Introspection', 'Async-Aware Wrappers'],
          },
        },
        level
      ),
  },
  {
    match: /\b(async|await|event\s*loop|promises?)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              '`async` and `await` let your program wait for slow tasks (like API calls or database queries) without freezing everything else.',
            explanation: `Imagine ordering food at a cafe: instead of staring at the counter doing nothing until your coffee is ready (blocking), you take a buzzer and check your messages until it rings (non-blocking).\n\n- Marking a function \`async\` tells the language: "This function can pause while waiting for slow work."\n- Putting \`await\` in front of a slow task pauses **only that function** until the result arrives, so the rest of your app stays responsive.\n- Always wrap \`await\` in \`try / catch\` (JS) or \`try / except\` (Python) so network errors don't crash your flow.`,
            codeExample: {
              language: 'javascript',
              title: 'Waiting Safely Without Freezing',
              code: `async function loadUserProfile(userId) {
  try {
    const response = await fetch(\`/api/users/\${userId}\`);
    const user = await response.json();
    return user;
  } catch (error) {
    console.error("Could not load user:", error);
    return null;
  }
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'async Function',
                explanation: 'Declares an asynchronous function that automatically returns a Promise (in JS) or coroutine (in Python).',
              },
              {
                lineOrBlock: 'await Keyword',
                explanation: 'Pauses the current function until the operation finishes, then hands back the resolved value.',
              },
              {
                lineOrBlock: 'try / catch Error Handling',
                explanation: 'Catches failed network requests or rejected Promises just like regular synchronous exceptions.',
              },
            ],
            commonPitfalls: [
              'Calling an `async` function without `await` gives you a pending Promise/coroutine object instead of the actual data.',
              'Using `await` outside an `async` function (except top-level ES modules) causes a syntax error.',
            ],
            keyConcepts: ['Non-Blocking I/O', 'async Function', 'await Keyword', 'Promises / Coroutines'],
          },
          intermediate: {
            summary:
              '`async/await` suspends individual coroutines on the event loop during I/O wait, while `Promise.all` / `asyncio.gather` unlock concurrent execution.',
            explanation: `Under the hood, \`async/await\` is structured syntax over Promises (JavaScript) or Coroutines/Futures (Python \`asyncio\`) scheduled on a single-threaded **Event Loop**.\n\n1. When \`await\` hits an unresolved I/O operation, the function frame suspends and yields control back to the event loop.\n2. Other ready callbacks or tasks run while the OS/network handles the pending I/O.\n3. **Sequential vs Concurrent Awaits**: Writing \`const a = await getA(); const b = await getB();\` waits for \`a\` before starting \`b\`. When tasks are independent, launch them together with \`Promise.all([getA(), getB()])\` or \`asyncio.gather(getA(), getB())\`.`,
            codeExample: {
              language: 'javascript',
              title: 'Concurrent Fetching with Promise.all',
              code: `async function loadDashboard(userId) {
  // Runs both network requests concurrently instead of sequentially
  const [user, orders] = await Promise.all([
    fetch(\`/api/users/\${userId}\`).then((r) => r.json()),
    fetch(\`/api/orders?user=\${userId}\`).then((r) => r.json()),
  ]);
  return { user, orders };
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Event Loop Yielding',
                explanation: '`await` suspends only the current async call stack, freeing the thread for other tasks.',
              },
              {
                lineOrBlock: 'Promise.all / asyncio.gather',
                explanation: 'Starts independent I/O calls simultaneously, cutting total latency from `T1 + T2` down to `max(T1, T2)`.',
              },
              {
                lineOrBlock: 'Error Propagation',
                explanation: 'In `Promise.all`, one rejection fails fast; use `Promise.allSettled` when partial results are acceptable.',
              },
            ],
            commonPitfalls: [
              'Using `await` inside `Array.prototype.forEach(...)` does not wait for iterations; use `for...of` (sequential) or `Promise.all(items.map(...))` (concurrent).',
              'Running heavy CPU loops inside an `async` function still blocks the single-threaded event loop.',
            ],
            keyConcepts: ['Event Loop', 'Sequential vs Concurrent', 'Promise.all / asyncio.gather', 'Promise.allSettled'],
          },
          advanced: {
            summary:
              'Event-loop concurrency optimizes I/O throughput via microtask/callback queues, but requires bounding concurrency, cancellation (`AbortController`), and offloading CPU-bound work.',
            explanation: `At scale, \`async/await\` is cooperative multitasking: tasks only yield at \`await\` boundaries.\n\nCritical production internals:\n1. **Microtask Queue Starvation (JS)**: Resolving Promises schedules continuations on the **microtask queue**, which drains completely before the next macrotask (timers, I/O callbacks, UI paints). Recursive microtask scheduling starves I/O and rendering.\n2. **Unbounded Concurrency**: Running \`Promise.all(10_000_items.map(fetchItem))\` can exhaust socket pools, DB connections, or trigger 429 rate limits; use a semaphore / worker pool (e.g. \`p-limit\` or \`asyncio.Semaphore\`).\n3. **Cancellation & Timeouts**: Always wire \`AbortController\` (JS) or \`asyncio.wait_for\` / task cancellation (Python) so timed-out requests don't leak background work.\n4. **CPU-Bound Offloading**: Move cryptographic hashing, compression, or heavy parsing to Worker Threads / ProcessPoolExecutor.`,
            codeExample: {
              language: 'javascript',
              title: 'Bounded Concurrency + Timeout Cancellation',
              code: `async function fetchWithTimeout(url, ms = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Microtask vs Macrotask Priority',
                explanation: 'Promise `.then`/`await` continuations run in the microtask queue immediately after the call stack clears, before timers or I/O ticks.',
              },
              {
                lineOrBlock: 'Concurrency Limiting',
                explanation: 'A semaphore or fixed-size worker queue prevents connection-pool exhaustion under fan-out workloads.',
              },
              {
                lineOrBlock: 'Structured Cancellation',
                explanation: '`AbortController` + `finally` cleanup prevents dangling timers and wasted downstream work after timeouts.',
              },
            ],
            commonPitfalls: [
              'Fire-and-forget async calls without `.catch()` produce `UnhandledPromiseRejection` crashes or silent data loss.',
              'Assuming `async` makes CPU-heavy code parallel — single-threaded event loops only parallelize waiting, not computation.',
            ],
            keyConcepts: ['Microtask Queue', 'Backpressure & Semaphores', 'AbortController Cancellation', 'Event-Loop Blocking'],
          },
        },
        level
      ),
  },
  {
    match: /\b(closures?|lexical\s*scope)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A closure is an inner function that remembers variables from its outer function even after the outer function has finished running.',
            explanation: `Normally, a function's local variables disappear as soon as the function returns. However, if you define an inner function inside it and return that inner function, the inner function carries a "backpack" containing the outer variables it uses.\n\nThat combination of the function plus its remembered outer variables is called a **closure**.`,
            codeExample: {
              language: 'javascript',
              title: 'Simple Counter Using a Closure',
              code: `function createCounter() {
  let count = 0; // Private variable remembered by the inner function
  return function increment() {
    count += 1;
    return count;
  };
}

const counter = createCounter();
console.log(counter()); // 1
console.log(counter()); // 2`,
            },
            breakdown: [
              {
                lineOrBlock: 'Outer Scope Variable',
                explanation: '`count` lives inside `createCounter`, so outside code cannot overwrite it directly.',
              },
              {
                lineOrBlock: 'Inner Function Backpack',
                explanation: '`increment` remembers `count` even after `createCounter()` finishes executing.',
              },
            ],
            commonPitfalls: [
              'Creating two separate counters (`createCounter()`) creates two independent `count` variables — they do not share state.',
            ],
            keyConcepts: ['Inner Functions', 'Private State', 'Lexical Scope'],
          },
          intermediate: {
            summary:
              'Closures bind a function to its lexical environment, enabling private encapsulation, function factories, memoization, and React hooks.',
            explanation: `**Lexical scoping** means variable resolution is determined by where a function is *written* in source code, not where it is *called*.\n\nWhen an outer function returns an inner function, the inner function retains a live reference (not a frozen copy) to the outer environment record. Because the reference stays alive, closures power:\n- **Private state / module encapsulation** without classes.\n- **Function factories** (e.g., \`makeMultiplier(factor)\`).\n- **Memoization caches** and **debounce/throttle** wrappers.`,
            codeExample: {
              language: 'javascript',
              title: 'Memoization Cache via Closure',
              code: `function memoize(fn) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Live Environment Reference',
                explanation: 'Closures capture variable bindings (references), so mutations inside the closure persist across calls.',
              },
              {
                lineOrBlock: 'Encapsulated Cache',
                explanation: '`cache` stays private to the returned wrapper and cannot be corrupted externally.',
              },
            ],
            commonPitfalls: [
              'In JavaScript loops using `var`, all loop closures share one function-scoped variable; use `let` (block-scoped) or Python default args (`lambda x=i: x`) to capture per-iteration values.',
            ],
            keyConcepts: ['Lexical Environment', 'Live Binding vs Value Copy', 'Memoization', 'Function Factories'],
          },
          advanced: {
            summary:
              'Closures retain heap-allocated environment records; understanding shared scope contexts, late binding, and GC retention avoids subtle memory leaks.',
            explanation: `In V8/SpiderMonkey/CPython, variables captured by an inner function cannot live solely on the call stack — they are promoted to a heap-allocated closure environment (or \`cell\` objects in Python's \`__closure__\`).\n\nEngineering subtleties:\n1. **Late Binding in Loops**: Python closures look up free variables at *call time*, not *definition time* (\`[lambda: i for i in range(3)]\` all return \`2\`). Bind eagerly via default arg \`lambda i=i: i\` or a factory.\n2. **Shared Context Retention (JS)**: Multiple closures created in the same outer scope can share a single context object; if one long-lived closure survives, large objects referenced by a sibling closure in the same scope can remain pinned in memory.\n3. **Stale Closures in React**: Event handlers or \`useEffect\` callbacks capture props/state from the render in which they were created unless included in dependency arrays or read via a ref.`,
            codeExample: {
              language: 'python',
              title: 'Inspecting Python Cell Variables & Fixing Late Binding',
              code: `# Buggy late binding: all lambdas read the final value i == 2
funcs_buggy = [lambda: i for i in range(3)]

# Fixed: default argument captures each iteration's value at creation time
funcs_fixed = [lambda i=i: i for i in range(3)]
print([f() for f in funcs_fixed])  # [0, 1, 2]

# Inspecting closure cells on a wrapper:
def outer(x):
    def inner():
        return x
    return inner

fn = outer(42)
print(fn.__closure__[0].cell_contents)  # 42`,
            },
            breakdown: [
              {
                lineOrBlock: 'Heap Promotion & Cell Objects',
                explanation: 'Captured locals move from stack frames to heap cells (`__closure__` in Python) so they outlive the outer call.',
              },
              {
                lineOrBlock: 'Late Binding Hazard',
                explanation: 'Free variables resolve dynamically when invoked; loop variables must be bound per iteration if snapshots are needed.',
              },
              {
                lineOrBlock: 'Memory Retention',
                explanation: 'Long-lived closures (timers, listeners) keep their captured environment alive until the listener itself is garbage-collected.',
              },
            ],
            commonPitfalls: [
              'Retaining huge buffers or DOM nodes in an outer scope shared with an event listener closure causes silent memory leaks.',
              'Mutating a rebound outer variable in Python requires `nonlocal`; otherwise assignment creates a new local variable.',
            ],
            keyConcepts: ['Heap Scope Contexts', 'Late Binding', 'Python Cell Objects', 'Stale Closures', 'GC Retention'],
          },
        },
        level
      ),
  },
  {
    match: /\b(redis|distributed\s*locks?|redlock|mutex(?:es)?|race\s*conditions?)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A distributed lock makes sure only one server at a time can modify a shared resource (like charging a wallet or booking the last seat).',
            explanation: `When you have multiple backend servers running at the same time, two requests might try to update the exact same item simultaneously (a **race condition**).\n\nA **Redis distributed lock** works like a shared "talking stick" stored in Redis:\n1. Server A asks Redis to create a lock key *only if it doesn't exist yet* (\`NX\`), with an expiration timer (\`PX\`) so the lock auto-unlocks if Server A crashes.\n2. Server B sees the key already exists and waits or retries.\n3. When Server A finishes its work, it deletes the lock key so the next server can proceed.`,
            codeExample: {
              language: 'javascript',
              title: 'Acquiring and Releasing a Lock Conceptually',
              code: `// 1. Try to acquire lock for 5000ms only if key does not exist (NX)
const token = crypto.randomUUID();
const acquired = await redis.set("lock:seat:42", token, "NX", "PX", 5000);

if (!acquired) {
  throw new Error("Seat is currently being booked, please retry.");
}

try {
  await bookSeat(42);
} finally {
  // 2. Release lock only if we still own it
  await releaseLockIfOwner("lock:seat:42", token);
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'NX (Set if Not Exists)',
                explanation: 'Guarantees only one server wins the race to create the lock key.',
              },
              {
                lineOrBlock: 'PX (Expiration Timer / TTL)',
                explanation: 'Automatically deletes the lock after a timeout so a crashed server never blocks everyone forever.',
              },
              {
                lineOrBlock: 'Unique Owner Token',
                explanation: 'Proves which server owns the lock so one server cannot accidentally delete another server’s lock.',
              },
            ],
            commonPitfalls: [
              'Setting a lock without a TTL (expiration) causes a permanent deadlock if the worker crashes before unlocking.',
            ],
            keyConcepts: ['Race Condition', 'Mutual Exclusion', 'Atomic SET NX PX', 'Lock Expiration (TTL)'],
          },
          intermediate: {
            summary:
              'Safe Redis locking combines atomic `SET key token NX PX ttl` acquisition with an atomic Lua script unlock that verifies ownership.',
            explanation: `A naive \`SETNX\` followed by \`EXPIRE\` is unsafe: if the client crashes between those two commands, the lock never expires. Redis solves this with a single atomic command:\n\`SET lock:resource <unique_token> NX PX <ttl_ms>\`\n\nWhy the **owner token + Lua unlock** matters:\nIf Worker A's lock expires (e.g., due to a slow DB call), Worker B acquires a fresh lock. If Worker A later runs a blind \`DEL lock:resource\`, it would delete **Worker B's** lock! Using an atomic Lua script ensures Redis only deletes the key if \`GET key == token\`.`,
            codeExample: {
              language: 'javascript',
              title: 'Atomic Lua Unlock Script',
              code: `const UNLOCK_LUA = \`
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
\`;

await redis.eval(UNLOCK_LUA, 1, "lock:order:123", ownerToken);`,
            },
            breakdown: [
              {
                lineOrBlock: 'Atomic Acquisition (SET NX PX)',
                explanation: 'Combines existence check and lease expiration into one indivisible Redis operation.',
              },
              {
                lineOrBlock: 'Lua Script Verification',
                explanation: 'Redis executes Lua scripts atomically, preventing check-then-delete race conditions on unlock.',
              },
              {
                lineOrBlock: 'Lease Renewal (Watchdog)',
                explanation: 'Long tasks periodically extend the TTL before it expires, or fail safely if renewal is lost.',
              },
            ],
            commonPitfalls: [
              'Calling `GET` then `DEL` in application code (two round-trips) is NOT atomic; the lock can expire between the `GET` and the `DEL`.',
              'Using a fixed string like `"locked"` instead of a unique UUID token lets stale workers delete active locks.',
            ],
            keyConcepts: ['Atomic SET NX PX', 'Lua Unlock Script', 'Owner Token', 'Check-Then-Act Race'],
          },
          advanced: {
            summary:
              'Under GC pauses, clock drift, or network partitions, Redis locks provide efficiency—not strict correctness—unless paired with monotonic fencing tokens at the storage layer.',
            explanation: `Distributed locks must survive **asynchronous network delays**, **stop-the-world GC pauses**, and **split-brain / failover**.\n\n1. **GC Pause / Stale Writer Hazard**: Worker A acquires lock (lease 5s), freezes for 6s in GC, and wakes up thinking it still holds the lock—while Worker B already acquired the lock and wrote newer state. Even a Lua unlock cannot stop A from writing stale data to downstream storage.\n2. **Fencing Tokens (Kleppmann's solution)**: The lock service issues a monotonically increasing token (\`token = 33\`, then \`34\`). Downstream storage rejects any write whose token is \`<= last_seen_token\`.\n3. **Replication & Redlock Trade-offs**: Async primary-replica Redis replication can lose a newly acquired lock during failover. Redlock attempts quorum across \`N\` independent Redis masters, but still relies on bounded clock drift; for strict consensus, prefer Raft/ZooKeeper/etcd leases with fencing.`,
            codeExample: {
              language: 'sql',
              title: 'Storage-Layer Fencing Token Guard',
              code: `-- Downstream DB rejects stale writes from paused lock holders
UPDATE inventory
SET stock = stock - 1,
    last_fence_token = :fence_token
WHERE product_id = :product_id
  AND last_fence_token < :fence_token;`,
            },
            breakdown: [
              {
                lineOrBlock: 'Fencing Token Monotonicity',
                explanation: 'Every lock acquisition increments a sequence number; storage enforces `token > last_token` to reject zombie writers.',
              },
              {
                lineOrBlock: 'Async Replication Gap',
                explanation: 'A Redis primary may crash before replicating a `SET NX` key to its replica, allowing two clients to hold the lock after failover.',
              },
              {
                lineOrBlock: 'Redlock vs Consensus (etcd/ZK)',
                explanation: 'Use Redis locks for best-effort deduplication; use Raft/Paxos + fencing when correctness is critical (e.g., ledger updates).',
              },
            ],
            commonPitfalls: [
              'Assuming Redlock guarantees safety without fencing tokens when process pauses exceed lease TTL.',
              'Relying on wall-clock time across nodes where NTP jumps can prematurely expire or extend leases.',
            ],
            keyConcepts: ['Fencing Tokens', 'Zombie Writers & GC Pauses', 'Async Failover Split-Brain', 'Redlock vs Raft/etcd'],
          },
        },
        level
      ),
  },
  {
    match: /\b(binary\s*search|bisect)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Binary search finds an item in a sorted list by repeatedly checking the middle element and cutting the remaining search area in half.',
            explanation: `Think of looking up a word in a paper dictionary: you open to the middle, see if your word comes before or after that page, and throw away the half you don't need.\n\nInstead of checking every item one by one (**O(N)**), binary search cuts the list in half each step (**O(log N)**)—so searching 1,000,000 sorted items takes at most ~20 checks!`,
            codeExample: {
              language: 'python',
              title: 'Classic Binary Search',
              code: `def binary_search(nums, target):
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = (left + right) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            left = mid + 1   # Target must be in the right half
        else:
            right = mid - 1  # Target must be in the left half
    return -1`,
            },
            breakdown: [
              {
                lineOrBlock: 'Sorted Requirement',
                explanation: 'The array must be sorted so comparing with the middle safely rules out half the elements.',
              },
              {
                lineOrBlock: 'left and right Pointers',
                explanation: 'Track the start and end indices of the slice we are still searching.',
              },
              {
                lineOrBlock: 'Halving the Range',
                explanation: 'Moving `left = mid + 1` or `right = mid - 1` shrinks the search space by half every loop.',
              },
            ],
            commonPitfalls: [
              'Running binary search on an unsorted list gives wrong answers.',
              'Writing `left = mid` instead of `left = mid + 1` can cause an infinite loop.',
            ],
            keyConcepts: ['Sorted Array', 'Divide & Conquer', 'O(log N) Time', 'Midpoint Check'],
          },
          intermediate: {
            summary:
              'Binary search enforces a strict loop invariant over `[left, right]` in O(log N) time and O(1) space, and adapts cleanly to lower/upper-bound queries.',
            explanation: `The secret to bug-free binary search is choosing a **clear interval invariant** and sticking to it:\n- **Closed interval \`[left, right]\`**: Initialize \`left = 0, right = n - 1\`, loop \`while (left <= right)\`, and update \`left = mid + 1\` or \`right = mid - 1\`.\n- **Overflow-safe midpoint**: Use \`left + Math.floor((right - left) / 2)\` in fixed-width integer languages (Java/C++) to prevent \`(left + right)\` overflow.\n- **Boundary variants**: For duplicates, find the *first* occurrence (\`lower_bound\`) by recording \`ans = mid\` and continuing left (\`right = mid - 1\`).`,
            codeExample: {
              language: 'javascript',
              title: 'Lower Bound (First Index >= Target)',
              code: `function lowerBound(nums, target) {
  let left = 0, right = nums.length - 1;
  let ans = nums.length;
  while (left <= right) {
    const mid = left + ((right - left) >> 1);
    if (nums[mid] >= target) {
      ans = mid;
      right = mid - 1; // Keep searching left for an earlier match
    } else {
      left = mid + 1;
    }
  }
  return ans;
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Loop Invariant ([left, right])',
                explanation: 'Using `while (left <= right)` ensures the 1-element interval `left === right` is always checked.',
              },
              {
                lineOrBlock: 'Overflow-Safe Midpoint',
                explanation: '`left + (right - left) // 2` avoids 32-bit signed integer overflow when `left + right > 2^31 - 1`.',
              },
              {
                lineOrBlock: 'First/Last Occurrence',
                explanation: 'Instead of returning immediately on match, narrow `right` (for first) or `left` (for last).',
              },
            ],
            commonPitfalls: [
              'Off-by-one errors from mixing closed `[left, right]` and half-open `[left, right)` invariants.',
              'Using `while (left < right)` without checking the final `left` element after the loop exits.',
            ],
            keyConcepts: ['Loop Invariants', 'Lower / Upper Bound', 'Overflow-Safe Midpoint', 'O(log N) / O(1)'],
          },
          advanced: {
            summary:
              'Beyond sorted arrays, binary search applies to any **monotonic predicate** `P(x)` over an answer space ("Binary Search on Answer") in O(log(Range) * Cost(P)).',
            explanation: `Binary search generalizes to **any domain where a boolean predicate \`P(x)\` transitions monotonically** from \`False...False\` to \`True...True\` (or vice versa).\n\nAdvanced patterns:\n1. **Binary Search on Answer**: Minimize capacity/speed/time \`x\` (e.g., Koko Eating Bananas, Ship Packages Within D Days) by checking feasibility \`canFinish(mid)\` in O(N), yielding **O(N log M)** total time.\n2. **Half-Open \`[lo, hi)\` Template**: \`lo = 0, hi = n; while lo < hi: mid = lo + (hi - lo) // 2; if ok(mid): hi = mid else: lo = mid + 1\` converges cleanly to the minimal \`True\` index without extra \`ans\` state.\n3. **Rotated / Bitonic Arrays**: Restore monotonicity locally by checking which half around \`mid\` is sorted (\`nums[lo] <= nums[mid]\`).`,
            codeExample: {
              language: 'python',
              title: 'Monotonic Predicate Template (Binary Search on Answer)',
              code: `def min_valid_value(lo, hi, is_feasible):
    """Find smallest x in [lo, hi] where is_feasible(x) is True."""
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if is_feasible(mid):
            hi = mid       # mid works; try smaller values
        else:
            lo = mid + 1   # mid too small; discard [lo, mid]
    return lo`,
            },
            breakdown: [
              {
                lineOrBlock: 'Monotonicity Requirement',
                explanation: 'If `is_feasible(x)` is True implies `is_feasible(x + 1)` is True, the boundary can be found in O(log Range).',
              },
              {
                lineOrBlock: 'Midpoint Bias & Termination',
                explanation: 'Flooring `mid` pairs with `lo = mid + 1, hi = mid`; maximizing with `lo = mid` requires ceiling `(lo + hi + 1) // 2` to prevent 2-element infinite loops.',
              },
              {
                lineOrBlock: 'Real-Valued Bisection',
                explanation: 'For continuous floats, iterate a fixed 60–100 iterations instead of `hi - lo > eps` to avoid floating-point precision stalls.',
              },
            ],
            commonPitfalls: [
              'Setting `lo = mid` with a floored midpoint `(lo + hi) // 2` causes an infinite loop when `hi == lo + 1`.',
              'Floating-point `while (hi - lo > 1e-9)` can hang indefinitely when `hi - lo` falls below float64 ULP.',
            ],
            keyConcepts: ['Monotonic Predicate', 'Binary Search on Answer', 'Midpoint Ceiling vs Floor', 'Fixed-Iteration Float Bisection'],
          },
        },
        level
      ),
  },
  {
    match: /\b(dynamic\s*programming|memoization|tabulation|dp)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Dynamic Programming (DP) speeds up slow recursive problems by saving answers to smaller subproblems so you never compute the same thing twice.',
            explanation: `Imagine computing Fibonacci numbers \`fib(5)\`: naive recursion calculates \`fib(2)\` and \`fib(3)\` over and over again, exploding into exponential work.\n\n**Dynamic Programming** fixes this with one simple idea: **remember past answers**.\n- **Memoization (Top-Down)**: Keep your recursive function, just store each computed answer in a dictionary/map.\n- **Tabulation (Bottom-Up)**: Fill a simple array from \`0\` up to \`n\` using a \`for\` loop.`,
            codeExample: {
              language: 'python',
              title: 'Climbing Stairs / Fibonacci with Memoization',
              code: `def fib(n, memo=None):
    if memo is None:
        memo = {}
    if n <= 1:
        return n
    if n in memo:
        return memo[n]  # Reuse saved answer!
    memo[n] = fib(n - 1, memo) + fib(n - 2, memo)
    return memo[n]`,
            },
            breakdown: [
              {
                lineOrBlock: 'Base Case',
                explanation: 'Handles the smallest inputs (`n == 0` or `n == 1`) directly without recursing.',
              },
              {
                lineOrBlock: 'Cache Lookup (memo)',
                explanation: 'Before doing work, check if we already solved `n`; if so, return it in O(1).',
              },
              {
                lineOrBlock: 'Save Before Returning',
                explanation: 'Store `memo[n]` once computed so future branches reuse it.',
              },
            ],
            commonPitfalls: [
              'Using a mutable default `memo={}` in Python shares cache across unrelated calls if mutated incorrectly; use `memo=None` or `@functools.lru_cache`.',
            ],
            keyConcepts: ['Caching Subproblems', 'Base Cases', 'Top-Down Memoization', 'Bottom-Up Loops'],
          },
          intermediate: {
            summary:
              'DP applies when a problem has **overlapping subproblems** and **optimal substructure**, turning exponential recursion into polynomial time.',
            explanation: `Every Dynamic Programming solution boils down to four steps:\n1. **Define the State**: Decide what \`dp[i]\` (or \`dp[i][j]\`) represents unambiguously.\n2. **Transition Relation**: Express \`dp[i]\` using smaller solved states (e.g., \`dp[i] = min(dp[i-1], dp[i-2]) + cost[i]\`).\n3. **Base Cases**: Initialize the starting states (\`dp[0]\`, \`dp[1]\`).\n4. **Evaluation Order**: Top-down (recursion + cache) computes only reachable states; bottom-up (iteration) avoids recursion stack overhead.`,
            codeExample: {
              language: 'javascript',
              title: 'Bottom-Up Tabulation (House Robber)',
              code: `function rob(nums) {
  if (nums.length === 0) return 0;
  if (nums.length === 1) return nums[0];
  const dp = new Array(nums.length).fill(0);
  dp[0] = nums[0];
  dp[1] = Math.max(nums[0], nums[1]);
  for (let i = 2; i < nums.length; i++) {
    dp[i] = Math.max(dp[i - 1], dp[i - 2] + nums[i]);
  }
  return dp[nums.length - 1];
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'State Definition',
                explanation: '`dp[i]` represents the maximum money robbable from houses `0..i` without triggering adjacent alarms.',
              },
              {
                lineOrBlock: 'Transition Choice',
                explanation: 'At house `i`, take the best of skipping it (`dp[i-1]`) or robbing it (`dp[i-2] + nums[i]`).',
              },
              {
                lineOrBlock: 'Complexity',
                explanation: 'Each of the `N` states is computed once in O(1), giving O(N) time and O(N) space.',
              },
            ],
            commonPitfalls: [
              'Choosing an ambiguous state definition (e.g. forgetting whether index `i` is included or exclusive).',
              'Iterating in the wrong order in 2D DP (reading a cell before it has been computed).',
            ],
            keyConcepts: ['Overlapping Subproblems', 'Optimal Substructure', 'State & Transition', 'Tabulation'],
          },
          advanced: {
            summary:
              'Advanced DP compresses space via rolling arrays (`O(N) -> O(1)`), enforces DAG topological order, and recognizes 0/1 vs unbounded knapsack iteration directions.',
            explanation: `Once the recurrence is correct, senior DP optimization focuses on **memory layout**, **iteration direction**, and **state minimization**:\n1. **Space Compression (Rolling Window)**: When \`dp[i]\` only depends on \`dp[i-1]\` and \`dp[i-2]\` (or previous row \`dp[r-1]\`), collapse the table to two variables or a single 1D array.\n2. **0/1 vs Unbounded Knapsack Direction**: Updating a 1D \`dp[w]\` **backwards** (\`w = W .. weight\`) prevents reusing the same item twice (0/1 Knapsack), whereas iterating **forwards** (\`w = weight .. W\`) allows unlimited reuse (Unbounded Knapsack).\n3. **Bitmask / Interval / Tree DP**: Encode small subset states (\`N <= 20\`) as integers (\`mask | (1 << i)\`) or evaluate intervals by increasing length.`,
            codeExample: {
              language: 'python',
              title: 'O(W) Space-Compressed 0/1 Knapsack',
              code: `def knapsack_01(weights, values, capacity):
    dp = [0] * (capacity + 1)
    for w, val in zip(weights, values):
        # Iterate backwards so item (w, val) is used at most once
        for cap in range(capacity, w - 1, -1):
            dp[cap] = max(dp[cap], dp[cap - w] + val)
    return dp[capacity]`,
            },
            breakdown: [
              {
                lineOrBlock: 'Backward Inner Loop',
                explanation: 'Reading `dp[cap - w]` guarantees we read values from the *previous* item row, enforcing 0/1 usage.',
              },
              {
                lineOrBlock: 'Cache Locality',
                explanation: 'A contiguous 1D array outperforms hash-map memoization in both memory footprint and CPU cache hits.',
              },
              {
                lineOrBlock: 'DAG Dependency Graph',
                explanation: 'Every valid DP recurrence forms a Directed Acyclic Graph; cycles mean your state needs an extra dimension.',
              },
            ],
            commonPitfalls: [
              'Iterating forward in a 1D 0/1 Knapsack silently turns it into an Unbounded Knapsack.',
              'Memoizing with large tuple/string keys or unhashable lists causes hidden O(K) hashing overhead per state.',
            ],
            keyConcepts: ['Rolling Space Compression', '0/1 vs Unbounded Direction', 'State DAG', 'Bitmask DP'],
          },
        },
        level
      ),
  },
  {
    match: /\b(jwts?|authentication|refresh\s*tokens?|oauth)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A JWT (JSON Web Token) is a digitally signed digital ID card that proves who a user is on every API request without checking a session table every time.',
            explanation: `When a user logs in, the server creates a signed **JWT** containing basic user info (like \`userId\` and \`role\`) and sends it back.\n\nOn later requests, the client sends that token along. The server checks the cryptographic signature using its secret key—if nobody tampered with it, the server knows the user is authentic.\n\nImportant: JWTs are **signed, not encrypted**! Anyone can decode the middle section (Base64), so never put passwords or secrets inside a JWT.`,
            codeExample: {
              language: 'javascript',
              title: 'Signing and Verifying a JWT',
              code: `import jwt from 'jsonwebtoken';

// 1. After verifying password on login:
const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, {
  expiresIn: '15m',
});

// 2. On protected routes:
const payload = jwt.verify(token, process.env.JWT_SECRET);`,
            },
            breakdown: [
              {
                lineOrBlock: 'Header.Payload.Signature',
                explanation: 'Three Base64URL parts separated by dots: algorithm metadata, user claims, and the tamper-proof signature.',
              },
              {
                lineOrBlock: 'Short Expiration (expiresIn)',
                explanation: 'Limits damage if a token is ever leaked.',
              },
            ],
            commonPitfalls: [
              'Putting sensitive data (passwords, PII, secret keys) inside the JWT payload—Base64 is trivial to decode.',
            ],
            keyConcepts: ['Signed Claims', 'Stateless Auth', 'Base64URL vs Encryption', 'Token Expiry'],
          },
          intermediate: {
            summary:
              'Production JWT auth pairs short-lived Access Tokens with revocable, rotating Refresh Tokens stored in `HttpOnly; Secure; SameSite` cookies.',
            explanation: `Because pure stateless JWTs cannot be revoked before they expire, production systems split tokens into two roles:\n1. **Access Token (short-lived, ~15 min)**: Sent with API requests and verified statelessly.\n2. **Refresh Token (long-lived, ~7–30 days)**: Stored in a database/Redis allowlist and placed in an \`HttpOnly; Secure; SameSite=Lax\` cookie so browser JS cannot steal it via XSS.\n3. **Refresh Rotation**: Whenever \`/refresh\` is called, issue a brand-new refresh token and invalidate the old one immediately.`,
            codeExample: {
              language: 'javascript',
              title: 'Setting Secure HttpOnly Refresh Cookie',
              code: `res.cookie('refreshToken', refreshToken, {
  httpOnly: true,   // Blocks document.cookie access (XSS protection)
  secure: true,     // HTTPS only in production
  sameSite: 'lax',  // Mitigates CSRF
  maxAge: 7 * 24 * 60 * 60 * 1000,
});`,
            },
            breakdown: [
              {
                lineOrBlock: 'Access vs Refresh Separation',
                explanation: 'Balances stateless speed on normal routes with immediate revocation on logout or password change.',
              },
              {
                lineOrBlock: 'HttpOnly Cookie Storage',
                explanation: 'Safer than `localStorage` because malicious scripts injected via XSS cannot read `HttpOnly` cookies.',
              },
              {
                lineOrBlock: 'Token Rotation',
                explanation: 'Single-use refresh tokens limit the lifetime of any intercepted token.',
              },
            ],
            commonPitfalls: [
              'Storing long-lived JWTs in `localStorage`, exposing them to any third-party script or XSS vulnerability.',
              'Not pinning expected signing algorithms (e.g. `algorithms: ["HS256"]`) during `jwt.verify()`.',
            ],
            keyConcepts: ['Access vs Refresh Tokens', 'HttpOnly Cookies', 'Refresh Rotation', 'Algorithm Pinning'],
          },
          advanced: {
            summary:
              'Hardened JWT architectures enforce `alg` pinning, key rotation (`kid`/JWKS), refresh-token reuse detection (token families), and CSRF defense.',
            explanation: `At scale and under adversarial threat models, JWT security hinges on cryptographic validation and revocation boundaries:\n1. **Reuse Detection (Token Families)**: Store refresh tokens as hashed values (\`SHA-256\`) linked to a family ID. If an already-rotated refresh token is presented again, treat it as theft and **revoke the entire token family** immediately.\n2. **Asymmetric Signing & Key Rotation**: Use \`RS256\`/\`EdDSA\` with a \`kid\` (Key ID) header and a \`/.well-known/jwks.json\` endpoint so microservices verify tokens with public keys without sharing a single symmetric secret.\n3. **Algorithm Confusion Prevention**: Always pass explicit \`algorithms\` to \`jwt.verify()\` to block \`alg: "none"\` or \`RS256 -> HS256\` public-key confusion attacks.\n4. **Cookie CSRF Defense**: Cookie-carried refresh endpoints still require \`SameSite=Strict/Lax\`, origin checks, or anti-CSRF tokens.`,
            codeExample: {
              language: 'javascript',
              title: 'Strict Verification & Reuse Detection Pattern',
              code: `const payload = jwt.verify(token, publicKey, {
  algorithms: ['RS256'],       // Prevents alg=none & HS256 confusion
  issuer: 'https://auth.app',  // Validates iss claim
  audience: 'api.app',         // Validates aud claim
});

// Refresh reuse check:
if (storedToken.revokedAt) {
  await RefreshToken.updateMany({ familyId: storedToken.familyId }, { revokedAt: new Date() });
  throw new Error('Refresh token reuse detected — session family revoked');
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Token Family Revocation',
                explanation: 'Detects silent token theft when either the attacker or legitimate user replays an already-rotated token.',
              },
              {
                lineOrBlock: 'JWKS & Asymmetric Keys',
                explanation: 'Only the auth server holds the private signing key; resource servers verify via rotated public keys.',
              },
              {
                lineOrBlock: 'Strict Claim Validation',
                explanation: 'Enforcing `algorithms`, `iss`, and `aud` prevents cross-service token replay.',
              },
            ],
            commonPitfalls: [
              'Storing raw refresh tokens in the database instead of cryptographic hashes (if the DB leaks, attackers gain active sessions).',
              'Multi-tab race conditions where two tabs refresh simultaneously trigger false-positive reuse revocation unless a brief grace window (~5–10s) is handled.',
            ],
            keyConcepts: ['Token Family Reuse Detection', 'JWKS Key Rotation', 'Algorithm Confusion Defense', 'Hashed Token Storage'],
          },
        },
        level
      ),
  },
  {
    match: /\b(lru\s*caches?|cache\s*eviction)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'An LRU (Least Recently Used) Cache has a fixed size and automatically throws out the item you haven’t touched for the longest time when it gets full.',
            explanation: `Think of a small desk that can only hold 3 books. Whenever you open a book, you place it on the front of the desk. When a 4th book arrives, you remove the book at the very back because you haven't read it in the longest time.\n\nIn code, we need two fast abilities:\n1. Find a book quickly by name (**Hash Map**).\n2. Move a book to the front or remove the oldest book at the back (**Ordered List**).`,
            codeExample: {
              language: 'python',
              title: 'Simple LRU Cache Using Python OrderedDict',
              code: `from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.cache = OrderedDict()
        self.capacity = capacity

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)  # Mark as most recently used
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.capacity:
            self.cache.popitem(last=False)  # Evict oldest item`,
            },
            breakdown: [
              {
                lineOrBlock: 'Fixed Capacity',
                explanation: 'Prevents the cache from growing forever and running out of memory.',
              },
              {
                lineOrBlock: 'Move to Front on Access',
                explanation: 'Both `get` and `put` refresh an item so it won’t be evicted soon.',
              },
              {
                lineOrBlock: 'Evict Oldest (LRU)',
                explanation: 'When full, `popitem(last=False)` drops the least recently used entry.',
              },
            ],
            commonPitfalls: [
              'Forgetting that `get(key)` must also mark the key as recently used—not just `put(key, value)`.',
            ],
            keyConcepts: ['Cache Capacity', 'Recency Ordering', 'Eviction Policy', 'O(1) Operations'],
          },
          intermediate: {
            summary:
              'Achieving **O(1)** for both `get` and `put` combines a **Hash Map** (key -> node) with a **Doubly Linked List** (MRU head <-> LRU tail).',
            explanation: `Neither data structure alone gives O(1) for everything:\n- A **Hash Map** looks up keys in O(1), but has no ordering for eviction.\n- A **Linked List** removes/inserts at ends in O(1), but takes O(N) to search.\n\nPairing them solves both: the Hash Map stores \`key -> Node\`, and the **Doubly Linked List** links nodes from Most Recently Used (head) to Least Recently Used (tail). Using **dummy head and tail sentinel nodes** eliminates null-pointer edge cases during insertion and deletion.`,
            codeExample: {
              language: 'javascript',
              title: 'O(1) LRU Cache Using JS Map Insertion Order',
              code: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map(); // Preserves insertion order in JS
  }

  get(key) {
    if (!this.map.has(key)) return -1;
    const val = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, val); // Move to end (MRU)
    return val;
  }

  put(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
    }
  }
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Hash Map (O(1) Lookup)',
                explanation: 'Jumps directly to the node/entry without scanning the list.',
              },
              {
                lineOrBlock: 'Doubly Linked List (O(1) Unlink)',
                explanation: 'With `prev` and `next` pointers, detaching a node from the middle takes O(1) time.',
              },
              {
                lineOrBlock: 'Update Existing Key Order',
                explanation: 'Updating an existing key in `put` must refresh its position without shrinking capacity prematurely.',
              },
            ],
            commonPitfalls: [
              'Using a singly linked list instead of doubly linked list makes middle removal O(N) because you lack the `prev` pointer.',
              'Evicting before checking if `key` already exists in `put` when at full capacity.',
            ],
            keyConcepts: ['Hash Map + Doubly Linked List', 'Sentinel Nodes', 'O(1) Get & Put', 'Insertion-Ordered Map'],
          },
          advanced: {
            summary:
              'Production LRU caches address thread-safety (sharded locks), scan resistance (2Q / W-TinyLFU), and memory fragmentation.',
            explanation: `While textbook Hash Map + Doubly Linked List gives **O(1)** time, real-world systems (Redis, Caffeine, Linux page cache) address three limitations of pure LRU:\n1. **Sequential Scan Pollution**: A single one-time table scan of \`N\` items flushes the entire hot working set out of a pure LRU cache. Algorithms like **LRU-K**, **2Q**, or **W-TinyLFU** admit new items into a probation queue and promote only on repeat hits.\n2. **Lock Contention**: Because even \`get()\` mutates the linked list order, a single global mutex bottlenecks multi-core reads. Production caches use **lock striping (sharding)** or **approximate/batched promotion** (e.g. Redis approximated LRU sampling 5 keys).\n3. **Memory Overhead**: Doubly linked list nodes incur 2 extra pointers per entry plus allocator fragmentation; slab/ring-buffer arenas reduce pointer chasing.`,
            codeExample: {
              language: 'python',
              title: 'Sentinel-Based Doubly Linked List Node Primitives',
              code: `class Node:
    __slots__ = ("key", "val", "prev", "next")
    def __init__(self, key=0, val=0):
        self.key, self.val = key, val
        self.prev = self.next = None

def remove(node):
    node.prev.next = node.next
    node.next.prev = node.prev

def insert_after(head, node):
    node.next = head.next
    node.prev = head
    head.next.prev = node
    head.next = node`,
            },
            breakdown: [
              {
                lineOrBlock: 'Python __slots__ Optimization',
                explanation: 'Eliminates per-node `__dict__` hash tables, cutting memory overhead per cached node substantially.',
              },
              {
                lineOrBlock: 'Scan Resistance (2Q / W-TinyLFU)',
                explanation: 'Protects frequently accessed items from being evicted by one-off bulk scans.',
              },
              {
                lineOrBlock: 'Read Lock Contention',
                explanation: 'Sharding keys across `K` independent LRU segments reduces mutex contention on concurrent reads.',
              },
            ],
            commonPitfalls: [
              'Forgetting to remove the evicted node’s key from the Hash Map in custom DLL implementations causes stale pointers / memory leaks.',
              'Ignoring TTL alongside LRU lets stale cache entries survive indefinitely if they are frequently read.',
            ],
            keyConcepts: ['Scan Resistance (W-TinyLFU)', 'Lock Striping / Sharding', 'Approximated LRU', '__slots__ Memory Layout'],
          },
        },
        level
      ),
  },
  {
    match: /\b(hash\s*maps?|hash\s*tables?|dictionar(?:y|ies)|collisions?)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A Hash Map stores key-value pairs (like a phonebook) so you can look up any value almost instantly in **O(1)** average time.',
            explanation: `If you store items in a list and want to find \`"Alice"\`, you might have to scan the whole list one by one (**O(N)**).\n\nA **Hash Map** (called \`dict\` in Python, \`Map\`/object in JS, \`HashMap\` in Java) converts the key \`"Alice"\` into an array index using a **hash function** and jumps straight to that slot in **O(1)** average time!`,
            codeExample: {
              language: 'python',
              title: 'Counting Frequencies in O(N) with a Hash Map',
              code: `counts = {}
for word in ["apple", "banana", "apple", "orange"]:
    counts[word] = counts.get(word, 0) + 1

print(counts["apple"])  # 2 (instant O(1) lookup)`,
            },
            breakdown: [
              {
                lineOrBlock: 'Key -> Hash -> Index',
                explanation: 'A hash function turns your key into a bucket number in an internal array.',
              },
              {
                lineOrBlock: 'O(1) Average Lookup',
                explanation: 'Whether the map holds 10 items or 10 million, reading `counts["apple"]` stays nearly instant.',
              },
            ],
            commonPitfalls: [
              'Using mutable objects (like Python lists) as dictionary keys raises `TypeError: unhashable type` because keys must never change their hash.',
            ],
            keyConcepts: ['Key-Value Pairs', 'Hash Function', 'O(1) Average Lookup', 'Frequency Counting'],
          },
          intermediate: {
            summary:
              'Hash Tables combine a hash function, **collision resolution** (chaining or open addressing), and **load-factor rehashing** for O(1) amortized operations.',
            explanation: `Because an infinite number of keys map to a finite array of buckets, two different keys can produce the same index—a **collision**.\n\n1. **Separate Chaining**: Each bucket holds a linked list (or balanced tree in Java 8 \`HashMap\` when bucket length > 8) of entries.\n2. **Open Addressing**: Probe alternative slots in the same array (linear probing, quadratic probing, or Robin Hood hashing).\n3. **Load Factor & Rehashing**: When \`size / capacity\` exceeds a threshold (e.g., \`0.75\`), the table allocates a larger bucket array (~2x) and rehashes entries to keep collisions rare.`,
            codeExample: {
              language: 'javascript',
              title: 'Two-Sum Complement Lookup in O(N)',
              code: `function twoSum(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Collision Resolution',
                explanation: 'Chaining links colliding entries in a bucket; open addressing probes nearby slots for better cache locality.',
              },
              {
                lineOrBlock: 'Load Factor (~0.75)',
                explanation: 'Triggers resizing before buckets grow long, keeping operations O(1) amortized.',
              },
              {
                lineOrBlock: 'Hashable Key Contract',
                explanation: 'Equal keys (`a == b`) must always produce identical hash codes (`hash(a) == hash(b)`).',
              },
            ],
            commonPitfalls: [
              'Overriding `equals()` in Java without overriding `hashCode()` breaks `HashMap` / `HashSet` lookups.',
              'Expecting worst-case O(1): pathological collisions degrade lookup to O(N) (or O(log N) in treeified buckets).',
            ],
            keyConcepts: ['Hash Collisions', 'Chaining vs Open Addressing', 'Load Factor & Rehashing', 'equals/hashCode Contract'],
          },
          advanced: {
            summary:
              'Modern hash tables optimize cache lines (SwissTable/compact dicts), defend against HashDoS via SipHash randomization, and bound worst-case latency.',
            explanation: `At systems scale, theoretical O(1) hides dramatic constant-factor and tail-latency differences:\n1. **Cache Locality & Compact Layout**: Python 3.7+ \`dict\` separates a compact dense entry array from a sparse index array, cutting memory ~20% while preserving insertion order. SwissTable / \`absl::flat_hash_map\` packs 1-byte metadata fingerprints to probe 16 slots per SIMD instruction.\n2. **HashDoS Defense**: Predictable hashes (like naive polynomial rolling hashes) let attackers craft keys that all collide into one bucket, degrading O(N) inserts into **O(N²)** CPU DoS. Python/Rust randomize hashes per process using **SipHash**.\n3. **Resize Tail Latency**: Synchronous 2x rehashing pauses a single insert for O(N). Real-time systems (e.g., Redis) use **incremental rehashing**, migrating a few buckets per operation across two tables.`,
            codeExample: {
              language: 'python',
              title: 'Custom Hashable Key Contract in Python',
              code: `class Point:
    __slots__ = ("x", "y")
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __eq__(self, other):
        return isinstance(other, Point) and (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))  # Immutable fields only`,
            },
            breakdown: [
              {
                lineOrBlock: 'SIMD Probing (SwissTable)',
                explanation: 'Stores 7-bit hash tags in control bytes to filter empty/matching slots in parallel CPU registers.',
              },
              {
                lineOrBlock: 'Per-Process Hash Seed (SipHash)',
                explanation: 'Prevents attackers from precomputing colliding keys to trigger O(N²) hash flooding.',
              },
              {
                lineOrBlock: 'Incremental Rehashing',
                explanation: 'Spreads O(N) table migration across subsequent reads/writes to eliminate latency spikes.',
              },
            ],
            commonPitfalls: [
              'Mutating a key field used in `__hash__` after insertion leaves the entry stranded in the wrong bucket.',
              'High load factors (>0.85) in open-addressed tables cause severe primary clustering and probe-length spikes.',
            ],
            keyConcepts: ['SwissTable / SIMD Probing', 'SipHash & HashDoS', 'Incremental Rehashing', 'Cache-Line Locality'],
          },
        },
        level
      ),
  },
  {
    match: /\b(big[\s-]?o|time\s*complexity|space\s*complexity|asymptotic)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Big-O notation measures how much slower or more memory-hungry your code gets as the input size `N` grows huge.',
            explanation: `Timing code in milliseconds depends on your laptop speed. **Big-O** instead counts how the number of steps scales as the input size \`N\` grows (e.g., 10 items vs 10,000,000 items).\n\nCommon speeds from fastest to slowest:\n- **O(1)** Constant: Grabbing \`arr[0]\` — same speed regardless of size.\n- **O(log N)** Logarithmic: Binary search — cuts work in half each step.\n- **O(N)** Linear: One \`for\` loop over \`N\` items.\n- **O(N log N)**: Fast sorting (\`.sort()\`).\n- **O(N²)** Quadratic: A loop inside a loop over \`N\` items.\n- **O(2^N)** Exponential: Trying every subset / unmemoized recursion.`,
            codeExample: {
              language: 'python',
              title: 'Comparing O(N) vs O(N²) Scaling',
              code: `# O(N): one pass -> ~1,000 steps for N=1,000
def find_max(nums):
    best = nums[0]
    for x in nums:
        if x > best:
            best = x
    return best

# O(N^2): nested pass -> ~1,000,000 steps for N=1,000
def has_duplicate_slow(nums):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False`,
            },
            breakdown: [
              {
                lineOrBlock: 'Drop Constants',
                explanation: 'Doing `2N` steps or `N + 5` steps is still written as `O(N)` because both grow in a straight line.',
              },
              {
                lineOrBlock: 'Keep the Biggest Term',
                explanation: '`N² + N` simplifies to `O(N²)` because `N²` dominates when `N` becomes large.',
              },
              {
                lineOrBlock: 'Space Complexity',
                explanation: 'Counts extra memory you allocate (like a new list or hash map), not the input itself.',
              },
            ],
            commonPitfalls: [
              'Assuming two sequential loops (`for` then `for`) are O(N²); sequential loops add (`N + N = O(N)`), whereas nested loops multiply (`N * N = O(N²)`).',
            ],
            keyConcepts: ['Input Scaling (N)', 'Time vs Space Complexity', 'Sequential vs Nested Loops', 'Dropping Constants'],
          },
          intermediate: {
            summary:
              'Asymptotic analysis evaluates worst-case, average-case, and auxiliary space (including recursion call frames) across multi-variable inputs.',
            explanation: `When analyzing real functions, look past simple loop counts:\n1. **Hidden Inner Work**: Calling \`arr.includes(x)\` or string concatenation \`s += ch\` inside a loop adds an implicit **O(N)** per iteration, turning a single loop into **O(N²)**!\n2. **Recursion Stack Space**: Even without allocating arrays, a recursive function of depth \`D\` uses **O(D)** auxiliary stack space.\n3. **Multi-Variable Bounds**: Don't collapse distinct dimensions into \`N\`—graph traversal is **O(V + E)**, matrix traversal is **O(R * C)**, and sorting \`K\` strings of length \`L\` is **O(K log K * L)**.`,
            codeExample: {
              language: 'javascript',
              title: 'Hidden O(N²) String Concatenation vs O(N) Join',
              code: `// Hidden O(N^2) in languages with immutable strings if not optimized:
let out = "";
for (const word of words) out += word;

// Explicit O(N) linear buffer:
const parts = [];
for (const word of words) parts.push(word);
const fastOut = parts.join("");`,
            },
            breakdown: [
              {
                lineOrBlock: 'Hidden O(N) Operations',
                explanation: 'Array `shift()`, `splice(0)`, or `in list` inside a loop quietly multiplies complexity by `N`.',
              },
              {
                lineOrBlock: 'Call Stack Frames',
                explanation: 'Balanced binary tree recursion uses `O(log N)` stack space; skewed tree recursion uses `O(N)`.',
              },
              {
                lineOrBlock: 'Multi-Parameter Notation',
                explanation: 'Keep independent variables separate (`O(V + E)`, `O(M * N)`) for accurate scaling predictions.',
              },
            ],
            commonPitfalls: [
              'Forgetting that slicing an array/string (`arr[1:]`) inside recursion copies `O(N)` elements per level, inflating `O(N)` to `O(N²)`.',
              'Counting only heap allocations and forgetting recursion stack depth in space complexity.',
            ],
            keyConcepts: ['Hidden Inner Complexity', 'Recursion Stack Space', 'Multi-Variable Big-O', 'Worst vs Average Case'],
          },
          advanced: {
            summary:
              'Senior complexity analysis distinguishes amortized bounds (potential/aggregate method), cache-oblivious constant factors, and Big-O vs Tight Θ bounds.',
            explanation: `Beyond textbook worst-case Big-O, production performance engineering examines:\n1. **Amortized Analysis**: Dynamic array \`push()\` occasionally triggers an **O(N)** resize, yet across \`N\` appends the total work is \`N + N/2 + N/4 + ... < 2N\`, giving **O(1) amortized** per push.\n2. **O vs Ω vs Θ**: Big-O is an *upper bound* (an O(1) algorithm is technically also O(N²)); **Θ (Big-Theta)** denotes a *tight* upper+lower bound.\n3. **Hardware & Constant Factors**: An O(N log N) contiguous array sort often beats an O(N) pointer-chasing linked structure for practical \`N\` because of CPU L1/L2 cache prefetching and branch prediction.\n4. **Output-Sensitive & Parameterized Complexity**: Algorithms like QuickHull or K-way merge scale with output size or \`k\` (\`O(N log K)\`).`,
            codeExample: {
              language: 'python',
              title: 'Amortized O(1) Two-Stack Queue',
              code: `class Queue:
    def __init__(self):
        self.in_stack = []
        self.out_stack = []

    def push(self, x):
        self.in_stack.append(x)  # O(1)

    def pop(self):
        if not self.out_stack:
            # O(N) worst case once, but each element moves at most once -> O(1) amortized
            while self.in_stack:
                self.out_stack.append(self.in_stack.pop())
        return self.out_stack.pop()`,
            },
            breakdown: [
              {
                lineOrBlock: 'Amortized Potential',
                explanation: 'Each element is pushed to `in_stack`, moved once to `out_stack`, and popped once—3 O(1) ops total per element.',
              },
              {
                lineOrBlock: 'Big-O vs Tight Theta (Θ)',
                explanation: 'Use Θ when upper and lower bounds match; note best/average/worst cases when input distribution matters (e.g., QuickSort).',
              },
              {
                lineOrBlock: 'Memory Hierarchy Effects',
                explanation: 'Contiguous memory beats pointer-heavy structures due to spatial locality and hardware prefetchers.',
              },
            ],
            commonPitfalls: [
              'Using amortized O(1) structures in hard real-time systems without accounting for the occasional O(N) resize spike.',
              'Confusing worst-case input complexity with randomized expected complexity (e.g., randomized QuickSelect O(N) expected vs O(N²) worst).',
            ],
            keyConcepts: ['Amortized Analysis', 'Big-O vs Big-Theta (Θ)', 'CPU Cache Locality', 'Output-Sensitive Bounds'],
          },
        },
        level
      ),
  },
  {
    match: /\b(bfs|dfs|breadth[\s-]?first|depth[\s-]?first|graph\s*traversal)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              '**BFS** explores a graph or tree level-by-level like ripples in a pond; **DFS** explores one path all the way to the end before backing up.',
            explanation: `Both **BFS** and **DFS** visit every reachable node in **O(V + E)** time (vertices + edges), but in different orders:\n- **BFS (Breadth-First Search)** uses a **Queue** (first-in, first-out). It visits all neighbors at distance 1, then distance 2, etc. — making it great for finding the **shortest path** in unweighted mazes.\n- **DFS (Depth-First Search)** uses **Recursion** (or a **Stack**). It dives as deep as possible down one branch before backtracking — great for exploring all paths or checking connected islands.`,
            codeExample: {
              language: 'python',
              title: 'BFS vs DFS Side-by-Side',
              code: `from collections import deque

def bfs(graph, start):
    visited = {start}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for nxt in graph[node]:
            if nxt not in visited:
                visited.add(nxt)
                queue.append(nxt)

def dfs(graph, node, visited=None):
    if visited is None:
        visited = set()
    visited.add(node)
    for nxt in graph[node]:
        if nxt not in visited:
            dfs(graph, nxt, visited)`,
            },
            breakdown: [
              {
                lineOrBlock: 'Visited Set',
                explanation: 'Remembers nodes we have already seen so cycles don’t cause infinite loops.',
              },
              {
                lineOrBlock: 'BFS Queue (deque.popleft)',
                explanation: 'Processes closer nodes before farther nodes, exploring layer by layer.',
              },
              {
                lineOrBlock: 'DFS Recursion / Stack',
                explanation: 'Follows one path completely before returning to try the next neighbor.',
              },
            ],
            commonPitfalls: [
              'Using `list.pop(0)` instead of `collections.deque.popleft()` in Python makes BFS O(N²) instead of O(V + E).',
              'Forgetting a `visited` set on graphs with cycles causes infinite recursion or loops.',
            ],
            keyConcepts: ['O(V + E) Traversal', 'Queue (FIFO) vs Stack (LIFO)', 'Visited Set', 'Shortest Path (Unweighted)'],
          },
          intermediate: {
            summary:
              'BFS guarantees minimum-hop shortest paths in O(V + E) time; DFS powers cycle detection, topological sorting, and backtracking.',
            explanation: `**BFS** and **DFS** both run in **O(V + E)** time and **O(V)** space, yet solve distinct problem classes:\n- **BFS**: Mark nodes visited **when pushing to the queue** (not when popping!)—otherwise the same neighbor gets enqueued multiple times, blowing up memory.\n- **Multi-Source BFS**: Seed the queue with all starting nodes at distance 0 simultaneously (e.g., Rotting Oranges, nearest 0 in matrix).\n- **DFS**: Tracks entry/exit state cleanly for **topological sort**, **connected components**, and **3-color cycle detection** in directed graphs.`,
            codeExample: {
              language: 'javascript',
              title: 'BFS Shortest Path Length (Level-Order)',
              code: `function shortestPath(graph, start, target) {
  if (start === target) return 0;
  const visited = new Set([start]);
  const queue = [[start, 0]];
  let head = 0;

  while (head < queue.length) {
    const [node, dist] = queue[head++];
    for (const next of graph[node] || []) {
      if (next === target) return dist + 1;
      if (!visited.has(next)) {
        visited.add(next); // Mark BEFORE enqueueing!
        queue.push([next, dist + 1]);
      }
    }
  }
  return -1;
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Mark Visited on Enqueue',
                explanation: 'Marking when pushing prevents duplicate queue entries on diamond-shaped graphs.',
              },
              {
                lineOrBlock: 'O(V + E) Runtime',
                explanation: 'Each vertex is enqueued once and every edge is inspected at most twice (undirected) or once (directed).',
              },
              {
                lineOrBlock: 'Head Index Queue in JS',
                explanation: 'Advancing `head++` avoids O(N) `Array.shift()` overhead in JavaScript BFS.',
              },
            ],
            commonPitfalls: [
              'Marking `visited.add(node)` on pop instead of push causes duplicate enqueues and Memory Limit Exceeded on dense grids.',
              'Using BFS on weighted graphs with unequal positive weights—use Dijkstra’s algorithm instead.',
            ],
            keyConcepts: ['O(V + E) Complexity', 'Enqueue-Time Visited', 'Multi-Source BFS', 'Backtracking & Cycle Detection'],
          },
          advanced: {
            summary:
              'At scale, DFS uses 3-color states for directed cycles/SCCs and risks stack overflow, while Bidirectional BFS cuts search from `O(b^d)` to `O(b^(d/2))`.',
            explanation: `In deep or massive graphs, basic BFS/DFS hit memory, stack, and branching-factor limits:\n1. **3-Color Directed Cycle Detection**: Unlike undirected graphs, a visited node in a directed graph is only a cycle if it is currently **on the active recursion stack** (GRAY / \`visiting\`), not merely finished (BLACK / \`visited\`).\n2. **Iterative DFS & Stack Overflow**: Recursive DFS on a chain of \`10^5\` nodes overflows CPython's 1000-frame limit or Node's ~10k call stack; convert to an explicit stack with state tags.\n3. **Bidirectional BFS**: Searching simultaneously from \`start\` and \`target\` (always expanding the smaller frontier) reduces exponential state space from \`O(b^d)\` to \`O(b^(d/2))\`.`,
            codeExample: {
              language: 'python',
              title: '3-Color Directed Graph Cycle Detection',
              code: `def has_directed_cycle(n, adj):
    WHITE, GRAY, BLACK = 0, 1, 2
    color = [WHITE] * n

    def dfs(u):
        color[u] = GRAY  # Active on current DFS path
        for v in adj[u]:
            if color[v] == GRAY:
                return True
            if color[v] == WHITE and dfs(v):
                return True
        color[u] = BLACK  # Fully explored; safe from future paths
        return False

    return any(color[i] == WHITE and dfs(i) for i in range(n))`,
            },
            breakdown: [
              {
                lineOrBlock: 'GRAY vs BLACK Distinction',
                explanation: 'GRAY identifies back-edges (true cycles); BLACK identifies harmless cross/forward edges in DAGs.',
              },
              {
                lineOrBlock: 'Bidirectional Search',
                explanation: 'Expanding the smaller frontier meets in the middle, drastically cutting memory in high-branching graphs.',
              },
              {
                lineOrBlock: 'Space Profile Trade-off',
                explanation: 'BFS memory scales with graph width (`O(b^d)`), whereas DFS memory scales with depth (`O(H)`).',
              },
            ],
            commonPitfalls: [
              'Using a single boolean `visited` set for directed cycle detection falsely flags diamond DAGs (`A -> B -> D`, `A -> C -> D`) as cycles.',
              'Recursive DFS on large graphs without `sys.setrecursionlimit` or an iterative stack crashes with `RecursionError`.',
            ],
            keyConcepts: ['3-Color Cycle Detection', 'Bidirectional BFS', 'Iterative DFS Stack', 'Frontier Width vs Depth'],
          },
        },
        level
      ),
  },
  {
    match: /\b(two\s*pointers|sliding\s*window)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Two Pointers and Sliding Window solve array/string problems in one pass (**O(N)**) by moving two index markers instead of using slow nested loops.',
            explanation: `When a brute-force solution checks every pair or subarray with two nested loops (**O(N²)**), **Two Pointers** or **Sliding Window** often solves it in **O(N)**:\n- **Opposite-End Two Pointers**: Put \`left\` at the start and \`right\` at the end of a sorted array, then move them inward based on the sum.\n- **Sliding Window**: Keep a stretch \`[left .. right]\` of elements. Expand \`right\` to add new items, and slide \`left\` forward when the window breaks a rule.`,
            codeExample: {
              language: 'python',
              title: 'Two Sum on a Sorted Array (Opposite Pointers)',
              code: `def two_sum_sorted(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        s = nums[left] + nums[right]
        if s == target:
            return [left, right]
        elif s < target:
            left += 1   # Need a larger sum
        else:
            right -= 1  # Need a smaller sum
    return []`,
            },
            breakdown: [
              {
                lineOrBlock: 'Two Index Markers',
                explanation: '`left` and `right` track boundaries without copying subarrays.',
              },
              {
                lineOrBlock: 'O(N) Single Pass',
                explanation: 'Because the pointers only move toward each other (or forward), each element is touched at most once or twice.',
              },
            ],
            commonPitfalls: [
              'Trying opposite-end Two Pointers on an *unsorted* array when the logic assumes sorted order.',
            ],
            keyConcepts: ['O(N) Linear Pass', 'O(1) Extra Space', 'Opposite Pointers', 'Sliding Window'],
          },
          intermediate: {
            summary:
              'Sliding Window maintains an incremental window invariant (sum, frequency map, distinct count) in **O(N)** amortized time.',
            explanation: `Both **Two Pointers** and **Sliding Window** achieve **O(N)** time because neither pointer ever moves backward.\n\n**Variable Sliding Window Recipe**:\n1. Expand \`right\` by adding \`nums[right]\` to your window state.\n2. \`while\` the window violates the constraint (e.g., duplicate char or sum > target), remove \`nums[left]\` and increment \`left++\`.\n3. Update the best answer using the now-valid window \`[left, right]\` (length \`right - left + 1\`).`,
            codeExample: {
              language: 'javascript',
              title: 'Longest Substring Without Repeating Characters',
              code: `function lengthOfLongestSubstring(s) {
  const seen = new Set();
  let left = 0, best = 0;

  for (let right = 0; right < s.length; right++) {
    while (seen.has(s[right])) {
      seen.delete(s[left]);
      left++;
    }
    seen.add(s[right]);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Amortized O(N) Inner While',
                explanation: 'Even though there is a `while` inside a `for`, `left` increments at most `N` times across the entire run.',
              },
              {
                lineOrBlock: 'Window Invariant',
                explanation: 'After the `while` loop finishes, `[left, right]` is guaranteed to contain unique characters.',
              },
            ],
            commonPitfalls: [
              'Using `if` instead of `while` when shrinking the window—multiple invalid elements may need to leave before the invariant holds.',
              'Confusing `right - left` with `right - left + 1` for inclusive window length.',
            ],
            keyConcepts: ['Amortized Pointer Movement', 'Window Invariant', 'Expand-Shrink Loop', 'Inclusive Length'],
          },
          advanced: {
            summary:
              'Sliding Window requires **monotonicity**: shrinking `left` must preserve validity for negative numbers, or else switch to Prefix Sums + Hash Map / Monotonic Deque.',
            explanation: `Knowing when Sliding Window **breaks** is as important as knowing how to write it:\n1. **Negative Numbers Break Monotonicity**: In "Subarray Sum Equals K" with negative integers, expanding \`right\` doesn't monotonically increase the sum and shrinking \`left\` doesn't monotonically decrease it. Use **Prefix Sum + Hash Map** instead!\n2. **Sliding Window Maximum / Minimum**: Tracking the max of a fixed window \`k\` in O(N) requires a **Monotonic Deque** (decreasing order of indices), evicting out-of-window front indices and smaller back indices.\n3. **At-Most-K Trick**: Counting exact \`K\` distinct subarrays is non-monotonic directly, but equals \`atMost(K) - atMost(K - 1)\`, where \`atMost(K)\` IS monotonic.`,
            codeExample: {
              language: 'python',
              title: 'O(N) Sliding Window Maximum via Monotonic Deque',
              code: `from collections import deque

def max_sliding_window(nums, k):
    dq = deque()  # Stores indices with decreasing values
    out = []
    for i, x in enumerate(nums):
        if dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out`,
            },
            breakdown: [
              {
                lineOrBlock: 'Monotonicity Check',
                explanation: 'Sliding Window only works if validity is monotonic as `left` and `right` advance.',
              },
              {
                lineOrBlock: 'Monotonic Deque',
                explanation: 'Maintains candidate maxima in O(1) amortized per element for fixed-window extrema.',
              },
              {
                lineOrBlock: 'atMost(K) - atMost(K-1)',
                explanation: 'Reduces exact-K subarray counting problems into two standard monotonic sliding windows.',
              },
            ],
            commonPitfalls: [
              'Applying Sliding Window to subarray-sum problems that allow negative numbers.',
              'Storing values instead of indices in a Monotonic Deque prevents O(1) expiration of elements leaving the left edge.',
            ],
            keyConcepts: ['Monotonicity Precondition', 'Monotonic Deque', 'Prefix Sum Fallback', 'At-Most-K Decomposition'],
          },
        },
        level
      ),
  },
  {
    match: /\b(sql\s*index(?:es|ing)?|database\s*index(?:es|ing)?|b-?trees?|query\s*optimization)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A database index works like a book’s index at the back: instead of reading every row in a table (**full table scan**), the database jumps straight to matching rows.',
            explanation: `Without an index, a query like \`WHERE email = 'a@b.com'\` forces the database to check every single row in the table one by one (**O(N)**).\n\nWhen you add an **index** on \`email\`, the database keeps a sorted lookup structure (usually a **B+ Tree**) alongside the table so it can find the row in **O(log N)** steps.\n\nThe trade-off: **reads get much faster**, while **writes (\`INSERT\`, \`UPDATE\`, \`DELETE\`) get slightly slower** because the index must be updated too.`,
            codeExample: {
              language: 'sql',
              title: 'Creating an Index for Fast Lookups',
              code: `-- Speeds up WHERE email = '...' and JOIN ON email
CREATE INDEX idx_users_email ON users (email);

SELECT id, name FROM users WHERE email = 'dev@codebridge.io';`,
            },
            breakdown: [
              {
                lineOrBlock: 'Full Table Scan vs Index Seek',
                explanation: 'Indexes skip scanning millions of unrelated rows.',
              },
              {
                lineOrBlock: 'Read vs Write Trade-off',
                explanation: 'Every extra index speeds up matching `SELECT`s but adds work to `INSERT`/`UPDATE`/`DELETE`.',
              },
            ],
            commonPitfalls: [
              'Adding indexes to every column slows down writes and wastes disk/RAM.',
            ],
            keyConcepts: ['Index Seek vs Table Scan', 'Sorted Lookup (B+ Tree)', 'Read vs Write Trade-off'],
          },
          intermediate: {
            summary:
              'B+ Tree indexes accelerate `WHERE`, `JOIN`, `ORDER BY`, and range queries via sorted leaf pointers and the **leftmost prefix rule**.',
            explanation: `Relational databases (PostgreSQL, MySQL/InnoDB) primarily use **B+ Trees** because their high branching factor keeps tree height tiny (3–4 disk/page hops for tens of millions of rows) and linked leaf pages make range scans fast.\n\n**Key Composite Index Rule (Leftmost Prefix)**:\nAn index on \`(user_id, status, created_at)\` accelerates queries filtering on:\n- \`user_id\`\n- \`user_id, status\`\n- \`user_id, status, created_at\`\n...but **cannot** efficiently seek on \`created_at\` alone!`,
            codeExample: {
              language: 'sql',
              title: 'Composite Index Matching Equality Before Range',
              code: `-- Equality column first (user_id), range/sort column second (created_at)
CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC);

-- Uses the index cleanly for both filtering and pre-sorted LIMIT:
SELECT id, total FROM orders
WHERE user_id = 42 AND created_at >= '2026-01-01'
ORDER BY created_at DESC
LIMIT 20;`,
            },
            breakdown: [
              {
                lineOrBlock: 'B+ Tree Leaf Links',
                explanation: 'Doubly linked leaf pages let range scans (`>=`, `BETWEEN`, `ORDER BY`) stream sequentially.',
              },
              {
                lineOrBlock: 'Equality -> Range Column Order',
                explanation: 'Place high-selectivity equality columns before range (`>`, `<`) columns in composite indexes.',
              },
              {
                lineOrBlock: 'Sargable Predicates',
                explanation: 'Wrapping indexed columns in functions like `LOWER(email)` or `YEAR(created_at)` prevents index usage unless an expression index exists.',
              },
            ],
            commonPitfalls: [
              'Leading wildcard `LIKE "%term%"` cannot use a standard B+ Tree index.',
              'Low-cardinality boolean indexes alone are often ignored by the query planner in favor of a sequential scan.',
            ],
            keyConcepts: ['B+ Tree', 'Leftmost Prefix Rule', 'Equality Before Range', 'Sargable Queries'],
          },
          advanced: {
            summary:
              'Query optimization leverages **covering indexes (Index-Only Scans)**, **partial indexes**, **write amplification**, and **`EXPLAIN (ANALYZE, BUFFERS)`** cost estimation.',
            explanation: `At high throughput, the difference between a fast query and a production bottleneck often comes down to **random heap fetches** and **B+ Tree page splits**:\n1. **Covering Indexes (\`INCLUDE\`)**: Including non-key projected columns lets Postgres/SQL Server satisfy the query via an **Index-Only Scan** without touching table heap pages.\n2. **Clustered vs Non-Clustered**: InnoDB clusters rows inside the Primary Key B+ Tree—secondary indexes store the PK, so wide random UUIDv4 PKs inflate every secondary index and cause random page splits (prefer UUIDv7 or monotonic IDs).\n3. **Partial Indexes**: Indexing \`WHERE status = 'PENDING'\` keeps index size tiny in memory when 99% of rows are archived.\n4. **Verify with \`EXPLAIN ANALYZE\`**: Always inspect actual vs estimated rows, buffer hits, and whether a Sort or Heap Fetch occurred.`,
            codeExample: {
              language: 'sql',
              title: 'Covering Partial Index (PostgreSQL)',
              code: `-- Small hot index that supports Index-Only Scans for active jobs
CREATE INDEX idx_jobs_pending_cover
ON jobs (queue_name, run_at)
INCLUDE (payload_size)
WHERE status = 'PENDING';

EXPLAIN (ANALYZE, BUFFERS)
SELECT run_at, payload_size
FROM jobs
WHERE status = 'PENDING' AND queue_name = 'emails'
ORDER BY run_at ASC
LIMIT 10;`,
            },
            breakdown: [
              {
                lineOrBlock: 'Index-Only Scan (INCLUDE)',
                explanation: 'Eliminates random disk I/O to table heap pages when the visibility map confirms pages are all-visible.',
              },
              {
                lineOrBlock: 'Page Splits & Write Amplification',
                explanation: 'Random keys (UUIDv4) insert into arbitrary leaf pages, fragmenting B+ Tree pages and hurting buffer-pool hit rates.',
              },
              {
                lineOrBlock: 'Partial Indexes',
                explanation: 'Shrinks index footprint so the hot working set stays pinned in RAM.',
              },
            ],
            commonPitfalls: [
              'Using random UUIDv4 as a clustered primary key causes severe B+ Tree fragmentation and write amplification.',
              'Stale table statistics (`ANALYZE`) mislead the query planner into picking nested loops over hash joins.',
            ],
            keyConcepts: ['Covering Index (INCLUDE)', 'Index-Only Scan', 'Page Splits & UUIDv7', 'Partial Indexes', 'EXPLAIN ANALYZE'],
          },
        },
        level
      ),
  },
  {
    match: /\b(recursion|recursive|call\s*stack|base\s*case)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Recursion is when a function solves a big problem by calling itself on a smaller piece until it hits a simple stopping point (base case).',
            explanation: `Think of opening nested Russian dolls: you open a doll, find a smaller doll inside, and keep opening until you reach the tiniest solid doll that cannot open anymore.\n\nEvery recursive function needs **two parts**:\n1. **Base Case**: The stopping condition so it doesn't call itself forever.\n2. **Recursive Step**: Calling itself with a smaller or simpler input.`,
            codeExample: {
              language: 'python',
              title: 'Recursive Factorial',
              code: `def factorial(n):
    if n <= 1:        # Base case: stop here
        return 1
    return n * factorial(n - 1)  # Smaller subproblem

print(factorial(4))  # 4 * 3 * 2 * 1 = 24`,
            },
            breakdown: [
              {
                lineOrBlock: 'Base Case (n <= 1)',
                explanation: 'Stops recursion and returns `1` so the waiting calls can multiply back up.',
              },
              {
                lineOrBlock: 'Recursive Call (n - 1)',
                explanation: 'Each call moves strictly closer to the base case.',
              },
            ],
            commonPitfalls: [
              'Forgetting the base case (or not shrinking the input) triggers a `RecursionError` / Stack Overflow.',
            ],
            keyConcepts: ['Base Case', 'Recursive Step', 'Call Stack', 'Subproblems'],
          },
          intermediate: {
            summary:
              'Each recursive call pushes a frame onto the **call stack**, using O(D) space for recursion depth `D` before unwinding.',
            explanation: `When a function calls itself, the runtime pauses the current frame (saving local variables and return address) onto the **Call Stack**.\n\n1. **Winding Down**: Frames stack up until a base case returns.\n2. **Unwinding Up**: Each waiting frame resumes, combines the returned value, and pops off the stack.\n3. **Tree / Branching Recursion**: Making 2+ recursive calls per frame (like naive Fibonacci or tree traversals) creates a recursion tree whose space equals **tree height**, while time equals **total nodes visited**.`,
            codeExample: {
              language: 'javascript',
              title: 'Tree Depth via Recursive DFS',
              code: `function maxDepth(root) {
  if (!root) return 0; // Base case: empty subtree
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Stack Frame Allocation',
                explanation: 'Depth `D` requires `O(D)` stack memory—important when trees or graphs can be skewed.',
              },
              {
                lineOrBlock: 'Post-Order Aggregation',
                explanation: '`1 + Math.max(...)` runs during the unwinding phase after both child calls return.',
              },
            ],
            commonPitfalls: [
              'Slicing arrays inside recursion (`arr.slice(1)`) adds O(N) time and memory per frame; pass index bounds `(arr, i)` instead.',
            ],
            keyConcepts: ['Call Stack Frames', 'O(Depth) Space', 'Recursion Tree', 'Index Passing'],
          },
          advanced: {
            summary:
              'Deep recursion risks stack overflow (~1k frames in Python, ~10k in V8); production code converts tail/deep recursion to explicit stacks or trampolines.',
            explanation: `Most mainstream runtimes (Python, JVM, V8/Node) do **not** guarantee **Tail Call Optimization (TCO)**, meaning even tail-recursive functions consume **O(N)** stack frames.\n\nEngineering alternatives:\n1. **Iterative Explicit Stack**: Replace the runtime call stack with a heap-allocated array/stack to handle \`10^6+\` depth safely.\n2. **Memoization / DAG Pruning**: Eliminate exponential branching when subproblems overlap.\n3. **Backtracking State Mutation**: Mutate and undo a single shared path (\`path.push(x); dfs(); path.pop();\`) instead of cloning arrays at every branch.`,
            codeExample: {
              language: 'python',
              title: 'Converting Deep Recursion to an Explicit Stack',
              code: `def tree_sum_iterative(root):
    if not root:
        return 0
    total = 0
    stack = [root]
    while stack:
        node = stack.pop()
        total += node.val
        if node.right:
            stack.append(node.right)
        if node.left:
            stack.append(node.left)
    return total`,
            },
            breakdown: [
              {
                lineOrBlock: 'Lack of TCO',
                explanation: 'CPython intentionally preserves every stack frame for clean tracebacks, capping recursion near ~1,000 frames.',
              },
              {
                lineOrBlock: 'Heap Stack Safety',
                explanation: 'Moving state onto a heap list removes stack-size limits while keeping identical traversal order.',
              },
            ],
            commonPitfalls: [
              'Bumping `sys.setrecursionlimit(10**6)` can segfault CPython when the OS C-stack overflows.',
            ],
            keyConcepts: ['Tail Call Optimization', 'Iterative Stack Conversion', 'In-Place Backtracking', 'C-Stack Limits'],
          },
        },
        level
      ),
  },
  {
    match: /\b(generators?|yield|iterators?|iterables?)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A generator produces values **one at a time on demand** using `yield`, instead of building a giant list in memory all at once.',
            explanation: `A normal function builds the whole result list, returns it, and finishes. A **generator function** uses \`yield\` instead of \`return\` to pause and hand back one item at a time.\n\nNext time you ask for the next item (e.g. in a \`for\` loop), it picks up right where it paused—using **O(1)** memory even for millions of items!`,
            codeExample: {
              language: 'python',
              title: 'Counting Lazily with yield',
              code: `def count_up_to(n):
    i = 1
    while i <= n:
        yield i   # Pauses here and hands out i
        i += 1

for num in count_up_to(3):
    print(num)    # Prints 1, 2, 3 without storing a list`,
            },
            breakdown: [
              {
                lineOrBlock: 'yield Keyword',
                explanation: 'Sends back a value and freezes local variables until the next item is requested.',
              },
              {
                lineOrBlock: 'O(1) Memory',
                explanation: 'Only one item is in memory at a time instead of the entire sequence.',
              },
            ],
            commonPitfalls: [
              'A generator can only be looped over **once**—trying a second `for` loop on the same generator yields nothing.',
            ],
            keyConcepts: ['Lazy Evaluation', 'yield Keyword', 'O(1) Memory Streaming', 'Single-Pass Exhaustion'],
          },
          intermediate: {
            summary:
              'Generators implement the **Iterator Protocol** (`__iter__` / `__next__` in Python, `[Symbol.iterator]` / `next()` in JS) for composable streaming pipelines.',
            explanation: `Calling a generator function doesn't run its body immediately—it returns a **generator iterator** object.\n\n- **Iterable vs Iterator**: An *iterable* (like a \`list\`) produces a fresh iterator via \`iter()\`. An *iterator* tracks its own cursor via \`next()\` and raises \`StopIteration\` (or \`{ done: true }\` in JS) when exhausted.\n- **Generator Pipelines**: Chaining generators (\`parse -> filter -> transform\`) processes multi-gigabyte log files line-by-line with constant RAM.`,
            codeExample: {
              language: 'python',
              title: 'Constant-Memory Streaming Pipeline',
              code: `def read_non_empty(lines):
    for line in lines:
        stripped = line.strip()
        if stripped:
            yield stripped

def error_lines(lines):
    for line in lines:
        if "ERROR" in line:
            yield line

# Nothing runs until iterated; processes 1 line at a time
pipeline = error_lines(read_non_empty([" info ", "ERROR db timeout", ""]))
print(list(pipeline))`,
            },
            breakdown: [
              {
                lineOrBlock: 'Iterator Protocol',
                explanation: '`next(gen)` advances execution to the next `yield` and returns `{ value, done }` or raises `StopIteration`.',
              },
              {
                lineOrBlock: 'Pull-Based Backpressure',
                explanation: 'Downstream consumers pull items at their own pace, naturally bounding memory.',
              },
            ],
            commonPitfalls: [
              'Passing a generator to `len(gen)` or indexing `gen[0]` fails because generators don’t materialize random-access storage.',
            ],
            keyConcepts: ['Iterable vs Iterator', 'Streaming Pipelines', 'StopIteration', 'Generator Expressions'],
          },
          advanced: {
            summary:
              'Generators preserve heap-allocated execution frames across suspensions and support bidirectional communication (`send`, `throw`, `yield from`) and async streams.',
            explanation: `At the VM level, a generator is a **resumable stackless coroutine** whose instruction pointer and local frame live on the heap rather than the C/JS stack.\n\nAdvanced mechanics:\n1. **Delegation (\`yield from\` / \`yield*\`)**: Transparently delegates iteration, \`.send(val)\`, and \`.throw(err)\` to a sub-generator.\n2. **Resource Cleanup (\`finally\` & \`.close()\`)**: If a consumer breaks early out of a \`for\` loop, closing the generator triggers \`GeneratorExit\` so \`with\` / \`try...finally\` blocks release file handles.\n3. **Async Generators**: \`async def\` + \`yield\` (\`async for\`) powers paginated API cursors and LLM token streaming.`,
            codeExample: {
              language: 'python',
              title: 'Safe Resource Management & yield from',
              code: `def stream_chunks(source_a, source_b):
    try:
        yield from source_a
        yield from source_b
    finally:
        # Runs even if consumer breaks early or calls gen.close()
        cleanup_resources()`,
            },
            breakdown: [
              {
                lineOrBlock: 'yield from / yield*',
                explanation: 'Flattens nested generators without an inner loop and forwards exceptions/values cleanly.',
              },
              {
                lineOrBlock: 'GeneratorExit Cleanup',
                explanation: 'Explicitly calling `.close()` or GC finalization executes `finally` blocks safely.',
              },
            ],
            commonPitfalls: [
              'Swallowing `GeneratorExit` in a bare `except:` and trying to `yield` again raises `RuntimeError: generator ignored GeneratorExit`.',
              'Opening a resource in a generator that is never iterated or closed delays cleanup until GC.',
            ],
            keyConcepts: ['Resumable Heap Frames', 'yield from / yield*', 'GeneratorExit Cleanup', 'Async Generators'],
          },
        },
        level
      ),
  },
  {
    match: /\b(quicksort|mergesort|merge\s*sort|quick\s*sort|sorting)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'Fast sorting algorithms like **Merge Sort** and **Quick Sort** split a list into smaller pieces to sort in **O(N log N)** time instead of **O(N²)**.',
            explanation: `Simple sorts (like Bubble Sort) compare neighbors repeatedly and take **O(N²)** time—way too slow for large lists.\n\n- **Merge Sort**: Splits the list in half over and over until pieces have size 1, then **merges** sorted halves back together.\n- **Quick Sort**: Picks a **pivot** element, puts smaller items on the left and larger items on the right, and repeats on both sides.`,
            codeExample: {
              language: 'python',
              title: 'Clean Merge Sort',
              code: `def merge_sort(nums):
    if len(nums) <= 1:
        return nums
    mid = len(nums) // 2
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])
    return merge(left, right)

def merge(a, b):
    res, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            res.append(a[i]); i += 1
        else:
            res.append(b[j]); j += 1
    return res + a[i:] + b[j:]`,
            },
            breakdown: [
              {
                lineOrBlock: 'Divide & Conquer',
                explanation: 'Splitting in half `log N` times and merging `N` items per level produces `O(N log N)`.',
              },
              {
                lineOrBlock: 'Stability (a[i] <= b[j])',
                explanation: 'Using `<=` keeps equal items in their original relative order.',
              },
            ],
            commonPitfalls: [
              'Writing your own O(N²) sort in production instead of built-in `.sort()` / `sorted()`.',
            ],
            keyConcepts: ['Divide & Conquer', 'O(N log N) Time', 'Merge vs Pivot', 'Stable Sorting'],
          },
          intermediate: {
            summary:
              'Merge Sort guarantees O(N log N) worst-case stability with O(N) auxiliary space; Quick Sort sorts in-place with O(log N) stack on average.',
            explanation: `Choosing between sorting algorithms depends on **stability**, **memory**, and **worst-case guarantees**:\n- **Merge Sort**: Guaranteed **O(N log N)** worst-case and **stable**, making it ideal for linked lists and external disk sorting, at the cost of **O(N)** extra buffer space.\n- **Quick Sort**: **In-place** and cache-friendly (**O(N log N)** average), but degrades to **O(N²)** on already-sorted input if a fixed first/last pivot is chosen (mitigate with **randomized** or **median-of-three** pivots).`,
            codeExample: {
              language: 'javascript',
              title: 'In-Place Quick Sort with Randomized Pivot',
              code: `function quickSort(arr, lo = 0, hi = arr.length - 1) {
  if (lo >= hi) return arr;
  const pivotIdx = lo + Math.floor(Math.random() * (hi - lo + 1));
  [arr[pivotIdx], arr[hi]] = [arr[hi], arr[pivotIdx]];
  const p = partition(arr, lo, hi);
  quickSort(arr, lo, p - 1);
  quickSort(arr, p + 1, hi);
  return arr;
}`,
            },
            breakdown: [
              {
                lineOrBlock: 'Randomized Pivot',
                explanation: 'Prevents adversarial sorted/reverse-sorted inputs from triggering O(N²) worst-case recursion.',
              },
              {
                lineOrBlock: 'Stability Trade-off',
                explanation: 'Merge Sort preserves tie order (critical for multi-column UI sorting); standard Quick Sort is unstable.',
              },
            ],
            commonPitfalls: [
              'JS `Array.prototype.sort()` without a comparator sorts numbers **lexicographically** (`[10, 2]` stays `[10, 2]`)! Always pass `(a, b) => a - b`.',
            ],
            keyConcepts: ['Worst-Case vs Average', 'In-Place Partitioning', 'Randomized Pivot', 'JS Numeric Comparator'],
          },
          advanced: {
            summary:
              'Production runtimes use hybrids—**Timsort** (Python/Java objects) and **Introsort** (C++ `std::sort`)—to exploit pre-sorted runs and guarantee O(N log N) worst-case.',
            explanation: `Real standard libraries rarely ship textbook QuickSort or MergeSort alone:\n1. **Timsort** (CPython, Java \`Arrays.sort(Object[])\`, V8): Detects naturally ascending/descending "runs" in real-world data (sorting nearly-sorted arrays in **O(N)**!), sorts small runs with binary insertion sort, and merges runs using galloping.\n2. **Introsort** (C++ \`std::sort\`): Starts with QuickSort for cache locality, switches to **HeapSort** if recursion depth exceeds \`2 * log2(N)\` (guaranteeing **O(N log N)** worst-case), and finishes small partitions with Insertion Sort.\n3. **Comparison Lower Bound**: Any comparison-based sort requires **Ω(N log N)** comparisons; beat it only with non-comparison sorts (Counting/Radix Sort in **O(N + K)**) when keys are bounded integers/strings.`,
            codeExample: {
              language: 'python',
              title: 'Non-Comparison Counting Sort (O(N + K))',
              code: `def counting_sort_nonneg(nums):
    if not nums:
        return []
    max_val = max(nums)
    counts = [0] * (max_val + 1)
    for x in nums:
        counts[x] += 1
    out = []
    for val, freq in enumerate(counts):
        out.extend([val] * freq)
    return out`,
            },
            breakdown: [
              {
                lineOrBlock: 'Timsort Adaptive Runs',
                explanation: 'Real data often contains partially ordered runs; Timsort turns those into O(N) best-case merges.',
              },
              {
                lineOrBlock: 'Introsort Depth Guard',
                explanation: 'Falls back to HeapSort to eliminate QuickSort’s O(N²) vulnerability without losing cache speed.',
              },
              {
                lineOrBlock: 'Ω(N log N) Lower Bound',
                explanation: 'Decision-tree leaf count `N!` requires `log2(N!) = Θ(N log N)` comparisons.',
              },
            ],
            commonPitfalls: [
              'Lomuto partition loops degrade to O(N²) when all elements are equal unless using 3-way (Dutch National Flag) or Hoare partitioning.',
            ],
            keyConcepts: ['Timsort & Adaptive Runs', 'Introsort (Quick+Heap+Insertion)', 'Ω(N log N) Lower Bound', '3-Way Partitioning'],
          },
        },
        level
      ),
  },
  {
    match: /\b(rest\s*apis?|restful|http\s*methods?|idempoten\w*)\b/i,
    build: (level) =>
      buildConceptResponse(
        {
          beginner: {
            summary:
              'A REST API uses standard HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) and URLs representing resources so clients and servers communicate predictably.',
            explanation: `In a **REST API**, URLs name **things (resources)** like \`/users\` or \`/orders/42\`, and the HTTP method says **what action** to take:\n- \`GET\`: Read data (never changes anything).\n- \`POST\`: Create a new item.\n- \`PUT\` / \`PATCH\`: Replace or partially update an existing item.\n- \`DELETE\`: Remove an item.\n\nThe server responds with an **HTTP status code** like \`200 OK\`, \`201 Created\`, \`400 Bad Request\`, \`401 Unauthorized\`, or \`404 Not Found\`.`,
            codeExample: {
              language: 'javascript',
              title: 'Resource-Oriented REST Routes',
              code: `GET    /api/v1/problems        // List problems (200)
POST   /api/v1/problems        // Create problem (201)
GET    /api/v1/problems/123    // Fetch one problem (200 or 404)
PATCH  /api/v1/problems/123    // Update fields (200)
DELETE /api/v1/problems/123    // Delete problem (200 or 204)`,
            },
            breakdown: [
              {
                lineOrBlock: 'Nouns in URLs, Verbs in Methods',
                explanation: 'Prefer `DELETE /orders/5` over `POST /deleteOrder?id=5`.',
              },
              {
                lineOrBlock: 'Meaningful Status Codes',
                explanation: 'Use `2xx` for success, `4xx` for client mistakes, and `5xx` for server crashes.',
              },
            ],
            commonPitfalls: [
              'Returning `200 OK` with `{ error: "Not found" }` instead of `404` confuses browsers, caches, and HTTP clients.',
            ],
            keyConcepts: ['HTTP Methods', 'Resource URLs', 'Status Codes (2xx/4xx/5xx)', 'Statelessness'],
          },
          intermediate: {
            summary:
              'Well-designed REST APIs honor **safety** and **idempotency** semantics, cursor/offset pagination, schema validation, and consistent error envelopes.',
            explanation: `Two core HTTP guarantees drive reliable API clients and retries:\n1. **Safe Methods (\`GET\`, \`HEAD\`)**: Must not mutate server state.\n2. **Idempotent Methods (\`GET\`, \`PUT\`, \`DELETE\`)**: Repeating the exact same request 1 time or 5 times leaves the server in the same final state—so clients can safely retry on network timeouts. \`POST\` is *not* idempotent by default.\n\n**Production Essentials**:\n- Validate payloads at the boundary (e.g., \`zod\`) and return \`400\`/\`422\`.\n- Paginate list endpoints (\`?page=1&limit=20\` or cursor-based) so responses never explode in size.`,
            codeExample: {
              language: 'javascript',
              title: 'Idempotent PUT vs Non-Idempotent POST',
              code: `// PUT replaces resource state -> safe to retry
PUT /api/v1/users/42/preferences  { "theme": "dark" }

// POST creates a new record each time -> needs an Idempotency-Key for retries
POST /api/v1/payments  Headers: { "Idempotency-Key": "uuid-abc-123" }`,
            },
            breakdown: [
              {
                lineOrBlock: 'Idempotency & Retries',
                explanation: 'Gateways only auto-retry idempotent requests unless an explicit `Idempotency-Key` is supported.',
              },
              {
                lineOrBlock: 'Boundary Validation',
                explanation: 'Reject malformed types/bounds before touching the database.',
              },
            ],
            commonPitfalls: [
              'Mutating state inside a `GET` endpoint (e.g. `/logout` or `/approve?id=5`) breaks link prefetching and invites CSRF.',
            ],
            keyConcepts: ['Safety vs Idempotency', 'Pagination', 'Boundary Validation', 'Idempotency-Key'],
          },
          advanced: {
            summary:
              'Resilient REST services implement atomic `Idempotency-Key` deduplication, optimistic concurrency (`ETag` / `If-Match`), keyset pagination, and rate limiting.',
            explanation: `At distributed scale, network timeouts leave clients unsure whether a \`POST\` succeeded:\n1. **Idempotency Keys**: Clients send \`Idempotency-Key: <uuid>\`. The server atomically records \`(user_id, key, payload_hash)\` in Redis/DB—returning the cached response on retries and \`409 Conflict\` if the same key is reused with different parameters.\n2. **Optimistic Concurrency (\`ETag\` / \`If-Match\`)**: Return \`ETag: "v3"\` on \`GET\`; require \`If-Match: "v3"\` on \`PUT/PATCH\` and return \`412 Precondition Failed\` on concurrent edits instead of silently overwriting.\n3. **Keyset (Cursor) Pagination**: Offset \`SKIP 100000\` scans and discards 100k rows; cursor pagination (\`WHERE id < last_id LIMIT 20\`) stays **O(log N)** at any depth.`,
            codeExample: {
              language: 'javascript',
              title: 'Optimistic Concurrency with ETag / If-Match',
              code: `// Client sends If-Match header from previous GET's ETag
app.patch('/api/v1/docs/:id', async (req, res) => {
  const expectedVersion = req.headers['if-match'];
  const updated = await Doc.findOneAndUpdate(
    { _id: req.params.id, version: Number(expectedVersion) },
    { $set: req.body, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) return res.status(412).json({ message: 'Resource modified concurrently' });
  res.set('ETag', String(updated.version)).json({ success: true, data: updated });
});`,
            },
            breakdown: [
              {
                lineOrBlock: 'ETag / If-Match (412)',
                explanation: 'Prevents the "lost update" anomaly when two users edit the same record concurrently.',
              },
              {
                lineOrBlock: 'Keyset vs Offset Pagination',
                explanation: 'Cursor pagination avoids O(offset) table scans and duplicate/skipped items when rows insert mid-scroll.',
              },
            ],
            commonPitfalls: [
              'Storing idempotency state only in-memory fails across multi-instance load balancers.',
              'Ignoring `429 Too Many Requests` + `Retry-After` headers during client retry loops causes retry storms.',
            ],
            keyConcepts: ['Idempotency-Key Deduplication', 'Optimistic Concurrency (ETag)', 'Keyset Pagination', 'Retry Storms'],
          },
        },
        level
      ),
  },
];

/**
 * Determine whether input text is source code or a natural-language question/topic.
 */
function isCodeInput(trimmed) {
  if (/```/.test(trimmed)) return true;
  if (/[{};]|=>|\bdef\s+\w+\s*\(|\bfunction\s+\w+\s*\(|\bclass\s+\w+|#include\b|\bimport\s+\w+/.test(trimmed)) {
    return true;
  }
  if (/^\s*(?:for|while|if|elif)\s*(?:\(|.*:\s*$)/m.test(trimmed)) {
    return true;
  }
  if (/^\s*(?:else|try|finally)\s*[:{]/m.test(trimmed) || /^\s*except\b.*:/m.test(trimmed)) {
    return true;
  }
  if (/^\s*(?:print|console\.log)\s*\(/m.test(trimmed)) {
    return true;
  }
  if (/^\s*return\s+(?!vs\b|statement\b|value\b|type\b)[A-Za-z0-9_"'\[{(]/m.test(trimmed) && (/\n/.test(trimmed) || /[=+\-*/()[\].0-9]/.test(trimmed))) {
    return true;
  }
  if (/^\s*[A-Za-z_]\w*\s*=\s*[^=]/m.test(trimmed) && !/\?$/.test(trimmed)) {
    return true;
  }
  return false;
}

function buildLineExplanation(t, idx, mentionedLang, level) {
  const isBeginner = level === 'beginner';
  const isAdvanced = level === 'advanced';

  if (/^(import|from|#include)\b/.test(t)) {
    return {
      concept: 'Module Imports',
      explanation: isBeginner
        ? 'Loads ready-made tools or libraries from another file so you can use them below.'
        : isAdvanced
        ? 'Binds external module symbols into the current namespace at load/compile time.'
        : 'Imports external modules or standard library utilities needed by this unit.',
    };
  }
  if (/^@\w+/.test(t)) {
    return {
      concept: 'Decorators',
      explanation: isBeginner
        ? 'Adds a wrapper around the function right below it to give it extra behavior.'
        : isAdvanced
        ? 'Applies a definition-time decorator callable (`fn = dec(fn)`); ensure metadata and method binding are preserved.'
        : 'Applies a decorator wrapper to augment the following function or class.',
    };
  }
  if (/^(?:export\s+)?(?:async\s+)?(?:def|function)\s+([A-Za-z_]\w*)/.test(t)) {
    const name = t.match(/(?:def|function)\s+([A-Za-z_]\w*)/)[1];
    const isAsync = /\basync\b/.test(t);
    return {
      concept: isAsync ? 'Async / Await' : 'Modular Functions',
      explanation: isBeginner
        ? `Defines a reusable block of code named \`${name}\`${isAsync ? ' that can pause while waiting for slow tasks' : ''}.`
        : isAdvanced
        ? `Declares ${isAsync ? 'an asynchronous coroutine/Promise-returning ' : ''}callable \`${name}\`; verify boundary guards and parameter defaults.`
        : `Declares function \`${name}\` encapsulating a reusable computation.`,
    };
  }
  if (/^class\s+([A-Za-z_]\w*)/.test(t)) {
    const name = t.match(/^class\s+([A-Za-z_]\w*)/)[1];
    return {
      concept: 'Object-Oriented Design',
      explanation: isBeginner
        ? `Creates a blueprint named \`${name}\` to group related data and actions together.`
        : isAdvanced
        ? `Defines class \`${name}\` with its own namespace and method resolution order (MRO) / prototype chain.`
        : `Defines class \`${name}\` grouping state and behavior.`,
    };
  }
  if (/^(for|while)\b/.test(t)) {
    const loopMeta = parseLoopHeader(t, mentionedLang);
    const kind = t.startsWith('for') ? 'for' : 'while';
    const countNote = loopMeta.isConstant
      ? ` (runs ${loopMeta.count} fixed iteration${loopMeta.count === 1 ? '' : 's'})`
      : '';
    return {
      concept: 'Iteration / Loops',
      explanation: isBeginner
        ? `Starts a \`${kind}\` loop that repeats the indented code underneath${countNote}.`
        : isAdvanced
        ? `Initiates a \`${kind}\` loop${countNote}; verify termination invariants and whether inner lookups can be hoisted or vectorized.`
        : `Starts a \`${kind}\` loop${countNote}.`,
    };
  }
  if (/^(if|elif|else)\b/.test(t)) {
    return {
      concept: 'Conditional Branching',
      explanation: isBeginner
        ? 'Checks a true/false question to decide which branch of code should run.'
        : isAdvanced
        ? 'Branches control flow; keep guard clauses early to flatten nesting and reduce cyclomatic complexity.'
        : 'Evaluates a conditional branch or fallback path.',
    };
  }
  if (/^(try|except|catch|finally)\b/.test(t)) {
    return {
      concept: 'Exception Handling',
      explanation: isBeginner
        ? 'Protects risky code so errors can be caught gracefully instead of crashing.'
        : isAdvanced
        ? 'Establishes an exception-handling boundary; catch narrow exception types and avoid swallowing cancellation/system errors.'
        : 'Handles runtime exceptions safely.',
    };
  }
  if (/\breturn\b/.test(t)) {
    return {
      concept: null,
      explanation: isBeginner
        ? 'Sends the final answer back out of the function and stops running that function.'
        : isAdvanced
        ? 'Returns the result and unwinds the current stack frame immediately.'
        : 'Returns the computed value and exits the current function frame.',
    };
  }
  if (/\b(print|console\.log|System\.out\.print|cout)\b/.test(t)) {
    return {
      concept: 'Standard Output (I/O)',
      explanation: isBeginner
        ? 'Prints a message or value to the screen so you can see what is happening.'
        : isAdvanced
        ? 'Performs synchronous stdout I/O—if placed inside tight loops, buffering or returning values is far faster.'
        : 'Writes output to standard output (stdout).',
    };
  }
  if (/=/.test(t)) {
    return {
      concept: 'State / Variable Assignment',
      explanation: isBeginner
        ? 'Stores or updates a value in a named variable for use in later lines.'
        : isAdvanced
        ? 'Binds or mutates local/object state; watch for shared references on mutable containers.'
        : 'Assigns or updates a variable in the current scope.',
    };
  }
  return {
    concept: null,
    explanation: isBeginner
      ? 'Runs this instruction and moves on to the next line.'
      : 'Executes expression/statement sequentially.',
  };
}

/**
 * Explain either a conceptual engineering question or a source code snippet.
 */
export function explainConceptOrCode({ code, language, level = 'intermediate' }) {
  const normalizedLevel = normalizeLevel(level);
  const trimmed = (code || '').trim();

  const mentionedLang =
    /\bpython\b/i.test(trimmed) ? 'python'
    : /\bjavascript\b|\bjs\b|\bnode\b/i.test(trimmed) ? 'javascript'
    : /\bjava\b/i.test(trimmed) ? 'java'
    : /\bc\+\+\b|\bcpp\b/i.test(trimmed) ? 'cpp'
    : language || 'python';

  if (!isCodeInput(trimmed)) {
    for (const entry of CONCEPT_KB) {
      if (entry.match.test(trimmed)) {
        return entry.build(normalizedLevel);
      }
    }

    return {
      level: normalizedLevel,
      summary: `Offline knowledge base lookup for "${trimmed}".`,
      explanation: `No external LLM key is configured on the server, so open-ended Q&A runs against CodeBridge's built-in engineering knowledge base.\n\nYour question ("${trimmed}") didn't match a built-in topic yet. You can:\n1. Paste the actual ${mentionedLang} code snippet you're studying to get an exact line-by-line execution, loop-nesting, and Big-O breakdown tailored to **${normalizedLevel}** depth.\n2. Ask about built-in topics: **Python decorators**, **async/await & event loop**, **closures**, **recursion**, **generators & yield**, **sorting (QuickSort/MergeSort)**, **binary search**, **dynamic programming**, **two pointers / sliding window**, **BFS/DFS**, **hash maps**, **LRU cache**, **Big-O complexity**, **JWT auth**, **REST APIs**, **Redis distributed locking**, or **SQL indexing**.\n3. Configure \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\` in \`server/.env\` to enable open-ended LLM answers.`,
      breakdown: [
        {
          lineOrBlock: 'Offline Mode Guidance',
          explanation: 'Static analysis handles any pasted code snippet directly; prose Q&A uses the built-in CS & backend knowledge base unless an API key is configured.',
        },
      ],
      commonPitfalls: [],
      keyConcepts: ['Paste Code for Line-by-Line Analysis', 'Built-in CS & Backend KB'],
    };
  }

  // Real structural explanation of actual submitted code
  const lines = trimmed.split(/\r?\n/);
  const breakdown = [];
  const concepts = new Set();
  const fnNames = [];

  lines.forEach((line, idx) => {
    const t = line.trim();
    if (!t || t.startsWith('//') || t.startsWith('#')) return;

    const fnMatch = t.match(/^(?:export\s+)?(?:async\s+)?(?:def|function)\s+([A-Za-z_]\w*)/);
    if (fnMatch) fnNames.push(fnMatch[1]);

    const item = buildLineExplanation(t, idx, mentionedLang, normalizedLevel);
    if (item.concept) concepts.add(item.concept);
    breakdown.push({
      lineOrBlock: `Line ${idx + 1}: ${t}`,
      explanation: item.explanation,
    });
  });

  if (/\bawait\b/.test(trimmed)) concepts.add('Non-Blocking I/O');
  if (/\b(Map|Set|dict|HashMap)\b|[=:]\s*\{\s*\}/.test(trimmed)) concepts.add('Hash-Based Lookup');
  if (/\btry\b|\bexcept\b|\bcatch\b/.test(trimmed)) concepts.add('Exception Handling');

  const review = analyzeCodeReview({ code: trimmed, language: mentionedLang });
  const sanitized = stripCommentsAndStrings(trimmed, mentionedLang);
  const loopInfo = analyzeLoopStructure(sanitized, mentionedLang);
  if (loopInfo.maxDepth >= 2) concepts.add(`${loopInfo.maxDepth}-Level Nested Iteration`);

  const depthSummary =
    loopInfo.maxDepth >= 2 && loopInfo.allDeepestConstant
      ? ` It contains ${loopInfo.maxDepth} nested loops executing ${loopInfo.totalConstantIterations.toLocaleString()} total iterations.`
      : loopInfo.maxDepth >= 2
      ? ` It contains ${loopInfo.maxDepth}-level nested loops.`
      : '';

  const lineLabel = `${lines.length} line${lines.length === 1 ? '' : 's'}`;
  const fnLabel = fnNames.length ? `, defining \`${fnNames.join('`, `')}\`` : '';

  const levelNarrative =
    normalizedLevel === 'beginner'
      ? `**How to read this code**: Start from the top and follow each indented block in order.${depthSummary ? ' Notice that each inner loop finishes all of its repetitions for every single step of the outer loop.' : ''} Check the step-by-step trace below to see what each line does.`
      : normalizedLevel === 'advanced'
      ? `**Engineering & Scaling Notes**:\n- **Strength**: ${review.strengths[0]}\n- **Primary Bottleneck / Risk**: ${review.weaknesses[0]}\n- **Recommended Refactor**: ${review.suggestions[0]}`
      : `**Execution & Complexity Overview**:\n- **Key observation**: ${review.weaknesses[0] || review.strengths[0]}\n- **Next improvement**: ${review.suggestions[0]}`;

  const summary =
    normalizedLevel === 'beginner'
      ? `A ${lineLabel} ${mentionedLang} snippet running in ${review.complexity.time} time and ${review.complexity.space} extra memory.`
      : normalizedLevel === 'advanced'
      ? `${mentionedLang} architectural trace: ${review.complexity.time} time, ${review.complexity.space} auxiliary space (score ${review.overallScore}/100).`
      : `${lineLabel} of ${mentionedLang} (${review.complexity.time} time, ${review.complexity.space} space).`;

  const commonPitfalls =
    normalizedLevel === 'beginner'
      ? [
          ...(loopInfo.maxDepth >= 2
            ? ['Nested loops multiply work quickly—make sure you really need a loop inside a loop.']
            : []),
          'Test your code with empty inputs (`[]`, `""`, or `0`) so it doesn’t crash on edge cases.',
        ]
      : [...review.weaknesses.slice(0, 2), ...review.security.filter((s) => !s.startsWith('No obvious')).slice(0, 1)];

  return {
    level: normalizedLevel,
    summary,
    explanation: `This ${mentionedLang} snippet (${lineLabel}${fnLabel}) has estimated time complexity **${review.complexity.time}** and **${review.complexity.space}** auxiliary space.${depthSummary}\n\n${levelNarrative}`,
    breakdown:
      breakdown.slice(0, 12).length > 0
        ? breakdown.slice(0, 12)
        : [{ lineOrBlock: 'Snippet Evaluation', explanation: `Executes ${lines.length} line(s) of ${mentionedLang} logic sequentially.` }],
    commonPitfalls,
    keyConcepts: Array.from(concepts).length > 0 ? Array.from(concepts) : ['Control Flow', 'Complexity Analysis'],
  };
}

/**
 * Problem- and code-aware progressive hints.
 */
export function generateSmartHint({ currentCode = '', language = 'python', problemTitle = '', problemDescription = '', hintLevel = 1 }) {
  const titleLower = `${problemTitle} ${problemDescription}`.toLowerCase();
  const codeTrim = currentCode.trim();
  const isBareStub = !codeTrim || /\bpass\b/.test(codeTrim) || codeTrim.split('\n').length <= 3;

  const specificHints = [
    {
      match: /two sum/,
      hints: {
        1: { hint: 'Instead of checking every pair with a nested loop, ask: for the current number `x`, what exact value do you need to find (`target - x`)?', thoughtProcess: 'Turn a two-variable search into an O(1) complement lookup.' },
        2: { hint: 'Store each visited number and its index in a Hash Map (`dict` in Python, `Map` or object in JS) as you iterate once through `nums`.', thoughtProcess: 'Check `complement in seen` BEFORE inserting the current index so you never use the same element twice.' },
        3: { hint: 'Loop `for i, num in enumerate(nums): comp = target - num; if comp in seen: return [seen[comp], i]; seen[num] = i`.', thoughtProcess: 'Single-pass Hash Map achieves O(N) time and O(N) space.' },
      },
    },
    {
      match: /valid parentheses/,
      hints: {
        1: { hint: 'The most recently opened bracket must be closed first — which LIFO data structure enforces Last-In, First-Out order?', thoughtProcess: 'Track unmatched opening brackets on a Stack.' },
        2: { hint: 'Map each closing bracket (`)`, `]`, `}`) to its matching opening bracket. Push openers; on a closer, verify the stack is non-empty and its top matches.', thoughtProcess: 'An empty stack when seeing a closer or a non-empty stack at the end means invalid.' },
        3: { hint: 'Use `pairs = {")": "(", "]": "[", "}": "{"}`. Push opening chars; for closing chars pop and check `top == pairs[ch]`. Finally return `len(stack) == 0`.', thoughtProcess: 'O(N) time and O(N) worst-case stack space.' },
      },
    },
    {
      match: /maximum subarray|kadane/,
      hints: {
        1: { hint: 'At each element, you have two choices: extend the previous subarray, or start a brand new subarray at the current element.', thoughtProcess: 'Kadane’s algorithm tracks the best sum ending at index `i`.' },
        2: { hint: 'Maintain `current_sum = max(num, current_sum + num)` and update `best_sum = max(best_sum, current_sum)`.', thoughtProcess: 'If `current_sum` becomes negative before adding `num`, carrying it forward only hurts.' },
        3: { hint: 'Initialize both `current_sum = best_sum = nums[0]` (handles all-negative arrays!) and iterate from `nums[1:]`.', thoughtProcess: 'O(N) time and O(1) extra space.' },
      },
    },
    {
      match: /lru cache/,
      hints: {
        1: { hint: 'To get O(1) lookup AND O(1) eviction order tracking, one data structure isn’t enough — combine a Hash Map with an ordered structure.', thoughtProcess: 'Hash Map gives O(1) key access; Doubly Linked List / OrderedDict tracks recency.' },
        2: { hint: 'On `get(key)`, if found, move that key to the most-recently-used end. On `put(key, val)`, insert/update and move to MRU; if over capacity, pop the least-recently-used key.', thoughtProcess: 'In Python `collections.OrderedDict` has `move_to_end()` and `popitem(last=False)` in O(1); in JS `Map` iterates in insertion order.' },
        3: { hint: 'Remember: updating an existing key in `put` must also mark it most-recently-used without triggering capacity eviction.', thoughtProcess: 'Keep `get` and `put` strictly O(1).' },
      },
    },
  ];

  for (const item of specificHints) {
    if (item.match.test(titleLower)) {
      return item.hints[hintLevel] || item.hints[1];
    }
  }

  if (isBareStub && hintLevel === 1) {
    return {
      hint: `Start by identifying the input/output types for "${problemTitle || 'this problem'}" and handle the smallest edge case (empty input or length 1) first.`,
      thoughtProcess: `Replace the starter stub in ${language} with a clean brute-force or linear pass first, then optimize.`,
    };
  }

  const sanitized = stripCommentsAndStrings(codeTrim, language.toLowerCase());
  const loopInfo = analyzeLoopStructure(sanitized, language.toLowerCase());
  if (loopInfo.maxDepth >= 2) {
    const power = loopInfo.maxDepth === 2 ? 'O(N²)' : loopInfo.maxDepth === 3 ? 'O(N³)' : `O(N^${loopInfo.maxDepth})`;
    return {
      hint: `Your current solution uses ${loopInfo.maxDepth}-level nested loops (${power}). Look for repeated inner lookups that can be replaced by a Hash Map, Set, or Two Pointers.`,
      thoughtProcess: `Trading O(N) space for a lookup table frequently lowers runtime from ${power} to O(N) or O(N log N).`,
    };
  }

  const fallback = {
    1: {
      hint: 'Identify the core data structure (Hash Map, Stack, Queue, Heap, or Two Pointers) that matches the access pattern required.',
      thoughtProcess: 'Match the problem constraint (e.g. O(N) vs O(log N)) to the right data structure.',
    },
    2: {
      hint: 'Trace your loop boundaries and edge cases manually: empty input, single element, duplicate values, or negative numbers.',
      thoughtProcess: 'Most failed hidden test cases come from off-by-one bounds or uninitialized edge states.',
    },
    3: {
      hint: 'Verify your function returns the exact expected type/order (and handles early termination when the target condition is met).',
      thoughtProcess: 'Compare your output on the smallest valid test case step by step.',
    },
  };
  return fallback[hintLevel] || fallback[1];
}

/**
 * Generate real personalized recommendations from the student's MongoDB history.
 */
export async function generatePersonalizedRecommendations({ userId }) {
  const [user, solvedSubs, debugSolved, projectSubs, allProblems] = await Promise.all([
    User.findById(userId),
    Submission.find({ student: userId, status: 'ACCEPTED', isRun: false }).select('problem'),
    DebuggingAttempt.countDocuments({ student: userId, status: 'PASSED' }),
    ProjectSubmission.countDocuments({ student: userId }),
    CodingProblem.find({ isPublished: true }).select('title difficulty category tags xpReward').lean(),
  ]);

  const solvedIds = new Set(solvedSubs.map((s) => s.problem.toString()));
  const unsolved = allProblems.filter((p) => !solvedIds.has(p._id.toString()));

  const skillsObj = user?.skills ? (user.skills.toObject ? user.skills.toObject() : user.skills) : {};
  const skillLabels = {
    problemSolving: 'Problem Solving & Edge-Case Analysis',
    programmingFundamentals: 'Programming Fundamentals',
    dataStructures: 'Core Data Structures (Trees, Graphs, Hash Maps)',
    algorithms: 'Algorithm Design & Complexity Optimization',
    debugging: 'Production Debugging & Root-Cause Analysis',
    codeQuality: 'Clean Code & Modular Refactoring',
    projectDevelopment: 'End-to-End Industry Micro-Projects',
    apiDevelopment: 'REST API Design & Validation',
    databaseFundamentals: 'Database Modeling & Querying',
    collaboration: 'Git Workflow & PR Documentation',
  };

  const sortedSkills = Object.entries(skillsObj)
    .filter(([k]) => skillLabels[k])
    .sort(([, a], [, b]) => a - b);

  const focusAreas = sortedSkills.slice(0, 3).map(([k, v]) => `${skillLabels[k]} (current score: ${v}/100)`);
  if (debugSolved === 0) {
    focusAreas[1] = 'Interactive Debugging Arena — neutralize your first production bug (+15–20 XP)';
  }
  if (projectSubs === 0) {
    focusAreas[2] = 'Industry Micro-Projects — submit a real backend implementation task';
  }

  const diffOrder = solvedIds.size < 3 ? { EASY: 0, MEDIUM: 1, HARD: 2 } : { MEDIUM: 0, EASY: 1, HARD: 2 };
  const suggestedProblems = [...unsolved]
    .sort((a, b) => (diffOrder[a.difficulty] ?? 9) - (diffOrder[b.difficulty] ?? 9))
    .slice(0, 4);

  const recommendedCategory =
    suggestedProblems[0]?.category ||
    (sortedSkills[0] ? skillLabels[sortedSkills[0][0]] : 'Algorithms & Production Debugging');

  const xp = user?.xp || 0;
  const solvedCount = solvedIds.size;

  const motivation =
    solvedCount === 0 && debugSolved === 0
      ? `You have ${xp} XP and ${allProblems.length} coding challenges waiting. Start with "${suggestedProblems[0]?.title || 'Two Sum'}" (EASY) to build momentum and unlock your First Blood achievement!`
      : `Great momentum — ${solvedCount} coding problem(s) solved, ${debugSolved} bug(s) fixed, and ${xp} total XP! Next milestone: tackle ${suggestedProblems[0]?.title || 'a medium problem'} in ${recommendedCategory}.`;

  return {
    recommendedCategory,
    suggestedProblems,
    focusAreas: focusAreas.length > 0 ? focusAreas : ['Arrays & Hashing', 'Debugging Arena', 'Industry Micro-Projects'],
    motivation,
  };
}
