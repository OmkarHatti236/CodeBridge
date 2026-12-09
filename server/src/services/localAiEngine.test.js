import { analyzeCodeReview, explainConceptOrCode, generateSmartHint } from './localAiEngine.js';

describe('localAiEngine.analyzeCodeReview', () => {
  test('accurately analyzes 3-level nested Python loop with constant bounds', () => {
    const code = [
      'for i in range(10):',
      '    for j in range(10):',
      '        for k in range(10):',
      '            print("hello")',
    ].join('\n');

    const res = analyzeCodeReview({ code, language: 'python' });

    expect(res.complexity.time).toContain('1,000 fixed iterations');
    expect(res.complexity.time).toContain('O(N³)');
    expect(res.complexity.time).not.toContain('O(N²)');
    expect(res.complexity.space).toBe('O(1)');
    expect(res.weaknesses.some((w) => w.includes('3-level nested loops'))).toBe(true);
    expect(res.weaknesses.some((w) => w.includes('unused') || w.includes('never referenced'))).toBe(true);
    expect(res.weaknesses.some((w) => w.includes('guard clauses'))).toBe(false);
  });

  test('reports O(N³) for variable-bound 3-level nested Python loops', () => {
    const code = [
      'def cube(n):',
      '    if n <= 0:',
      '        return 0',
      '    total = 0',
      '    for i in range(n):',
      '        for j in range(n):',
      '            for k in range(n):',
      '                total += i + j + k',
      '    return total',
    ].join('\n');

    const res = analyzeCodeReview({ code, language: 'python' });

    expect(res.complexity.time).toBe('O(N³)');
    expect(res.weaknesses.some((w) => w.includes('3-level nested loops'))).toBe(true);
  });

  test('treats sequential (non-nested) loops as O(N), not O(N²)', () => {
    const code = [
      'def sum_twice(nums):',
      '    if not nums:',
      '        return 0',
      '    a = 0',
      '    for x in nums:',
      '        a += x',
      '    for y in nums:',
      '        a += y',
      '    return a',
    ].join('\n');

    const res = analyzeCodeReview({ code, language: 'python' });

    expect(res.complexity.time).toBe('O(N)');
    expect(res.strengths.some((s) => s.includes('sequential'))).toBe(true);
  });

  test('ignores loop keywords inside comments and strings', () => {
    const code = [
      '// for every item while processing',
      'function greet(name) {',
      '  if (!name) return "";',
      '  const msg = "for you while waiting";',
      '  return msg + name;',
      '}',
    ].join('\n');

    const res = analyzeCodeReview({ code, language: 'javascript' });

    expect(res.complexity.time).toBe('O(1)');
  });

  test('does not falsely classify a helper called by another function as recursive', () => {
    const code = [
      'def double(x):',
      '    return x * 2',
      '',
      'def compute(nums):',
      '    if not nums:',
      '        return []',
      '    return [double(n) for n in nums]',
    ].join('\n');

    const res = analyzeCodeReview({ code, language: 'python' });

    expect(res.complexity.time).not.toContain('2^N');
    expect(res.weaknesses.some((w) => w.toLowerCase().includes('recursive'))).toBe(false);
  });

  test('flags language mismatch when JS code is reviewed as Python', () => {
    const code = 'function add(a, b) { console.log(a + b); return a + b; }';
    const res = analyzeCodeReview({ code, language: 'python' });

    expect(res.weaknesses.some((w) => w.toLowerCase().includes('language'))).toBe(true);
  });
});

describe('localAiEngine.explainConceptOrCode', () => {
  test('explains short 2-line Python loop as code rather than concept boilerplate', () => {
    const res = explainConceptOrCode({
      code: 'for i in range(5):\n    print(i)',
      language: 'python',
      level: 'intermediate',
    });

    expect(res.explanation).toContain('python snippet');
    expect(res.breakdown.some((b) => b.lineOrBlock.includes('print(i)'))).toBe(true);
  });

  test('explains nested loop iteration count accurately', () => {
    const code = [
      'for i in range(10):',
      '    for j in range(10):',
      '        for k in range(10):',
      '            print("hello")',
    ].join('\n');

    const res = explainConceptOrCode({ code, language: 'python', level: 'beginner' });

    expect(res.explanation).toContain('1,000');
    expect(res.breakdown.length).toBe(4);
  });

  test('returns concrete KB explanation for Big-O and BFS/DFS queries', () => {
    const res = explainConceptOrCode({
      code: 'Explain BFS vs DFS',
      language: 'python',
      level: 'intermediate',
    });

    expect(res.explanation).toContain('O(V + E)');
  });

  test('produces distinct, properly formatted answers for beginner, intermediate, and advanced decorator queries', () => {
    const query = 'explain me about decorator in python';
    const beg = explainConceptOrCode({ code: query, language: 'python', level: 'beginner' });
    const mid = explainConceptOrCode({ code: query, language: 'python', level: 'intermediate' });
    const adv = explainConceptOrCode({ code: query, language: 'python', level: 'advanced' });

    expect(beg.level).toBe('beginner');
    expect(mid.level).toBe('intermediate');
    expect(adv.level).toBe('advanced');

    expect(beg.explanation).not.toBe(mid.explanation);
    expect(mid.explanation).not.toBe(adv.explanation);
    expect(beg.breakdown[0].lineOrBlock).not.toBe(adv.breakdown[0].lineOrBlock);

    for (const res of [beg, mid, adv]) {
      expect(res.summary).toBeTruthy();
      expect(res.codeExample?.code).toBeTruthy();
      expect(res.commonPitfalls?.length).toBeGreaterThan(0);
      expect(res.explanation).not.toContain('\\n');
      for (const step of res.breakdown) {
        expect(step.lineOrBlock.startsWith('`') && step.lineOrBlock.endsWith('`')).toBe(false);
      }
    }
  });

  test('tailors other KB topics and pasted code snippets across all three depths', () => {
    const begSearch = explainConceptOrCode({ code: 'Explain binary search', language: 'python', level: 'beginner' });
    const advSearch = explainConceptOrCode({ code: 'Explain binary search', language: 'python', level: 'advanced' });
    expect(begSearch.explanation).not.toBe(advSearch.explanation);
    expect(advSearch.explanation).toContain('monotonic');

    const snippet = 'def total(nums):\n    s = 0\n    for x in nums:\n        s += x\n    return s';
    const begCode = explainConceptOrCode({ code: snippet, language: 'python', level: 'beginner' });
    const advCode = explainConceptOrCode({ code: snippet, language: 'python', level: 'advanced' });
    expect(begCode.explanation).not.toBe(advCode.explanation);
    expect(begCode.breakdown[0].explanation).not.toBe(advCode.breakdown[0].explanation);
  });
});

describe('localAiEngine.generateSmartHint', () => {
  test('reports accurate nesting depth in generic nested-loop hint', () => {
    const code = [
      'def solve(nums):',
      '    total = 0',
      '    for a in nums:',
      '        for b in nums:',
      '            for c in nums:',
      '                total += a + b + c',
      '    return total',
    ].join('\n');

    const res = generateSmartHint({ currentCode: code, language: 'python', hintLevel: 1 });
    expect(res.hint).toContain('3-level nested loops');
    expect(res.hint).toContain('O(N³)');
  });
});
