/**
 * CodeBridge Database Seed Script
 * Run: npm run seed (from server/ directory)
 *
 * Creates:
 * - 1 admin account
 * - 15 coding problems
 * - 8 debugging exercises
 * - 4 industry projects
 * - Achievement definitions
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../config/index.js';

import User from '../models/User.js';
import CodingProblem from '../models/CodingProblem.js';
import DebuggingExercise from '../models/DebuggingExercise.js';
import IndustryProject from '../models/IndustryProject.js';
import { Achievement } from '../models/Achievement.js';

const ADMIN_EMAIL = 'admin@codebridge.dev';
const ADMIN_PASSWORD = 'Admin123!';

const achievements = [
  { key: 'FIRST_SOLVE', title: 'First Blood', description: 'Solve your first coding problem.', icon: '🎯', category: 'CODING', xpReward: 50, rarity: 'COMMON', criteria: { type: 'PROBLEMS_SOLVED', threshold: 1 } },
  { key: 'TEN_PROBLEMS', title: 'Problem Slayer', description: 'Solve 10 coding problems.', icon: '⚡', category: 'CODING', xpReward: 100, rarity: 'COMMON', criteria: { type: 'PROBLEMS_SOLVED', threshold: 10 } },
  { key: 'FIFTY_PROBLEMS', title: 'Code Warrior', description: 'Solve 50 coding problems.', icon: '🏆', category: 'CODING', xpReward: 300, rarity: 'RARE', criteria: { type: 'PROBLEMS_SOLVED', threshold: 50 } },
  { key: 'FIRST_DEBUG', title: 'Bug Squasher', description: 'Fix your first debugging exercise.', icon: '🐛', category: 'DEBUGGING', xpReward: 50, rarity: 'COMMON', criteria: { type: 'DEBUGS_SOLVED', threshold: 1 } },
  { key: 'TEN_DEBUGS', title: 'Debugger Pro', description: 'Fix 10 debugging exercises.', icon: '🔧', category: 'DEBUGGING', xpReward: 150, rarity: 'RARE', criteria: { type: 'DEBUGS_SOLVED', threshold: 10 } },
  { key: 'FIRST_PROJECT', title: 'Industry Ready', description: 'Submit your first project task.', icon: '🏗️', category: 'PROJECTS', xpReward: 75, rarity: 'COMMON', criteria: { type: 'PROJECTS_SUBMITTED', threshold: 1 } },
  { key: 'STREAK_7', title: 'Week Warrior', description: 'Maintain a 7-day coding streak.', icon: '🔥', category: 'STREAK', xpReward: 100, rarity: 'RARE', criteria: { type: 'STREAK_DAYS', threshold: 7 } },
  { key: 'STREAK_30', title: 'Consistency King', description: 'Maintain a 30-day coding streak.', icon: '👑', category: 'STREAK', xpReward: 500, rarity: 'LEGENDARY', criteria: { type: 'STREAK_DAYS', threshold: 30 } },
  { key: 'XP_500', title: 'Rising Star', description: 'Earn 500 XP on CodeBridge.', icon: '⭐', category: 'GENERAL', xpReward: 50, rarity: 'COMMON', criteria: { type: 'XP_EARNED', threshold: 500 } },
  { key: 'XP_2000', title: 'Elite Coder', description: 'Earn 2000 XP on CodeBridge.', icon: '💎', category: 'GENERAL', xpReward: 200, rarity: 'EPIC', criteria: { type: 'XP_EARNED', threshold: 2000 } },
];

const problems = [
  {
    title: 'Two Sum',
    description: `Given an array of integers \`nums\` and an integer \`target\`, return **indices** of the two numbers such that they add up to \`target\`.\n\nYou may assume that each input would have **exactly one solution**, and you may not use the same element twice.`,
    difficulty: 'EASY', category: 'Hashing',
    tags: ['array', 'hash-table'],
    examples: [{ input: '[2,7,11,15], target = 9', output: '[0,1]', explanation: 'nums[0] + nums[1] = 2 + 7 = 9' }],
    testCases: [
      { input: '2 7 11 15\n9', expectedOutput: '0 1', isHidden: false },
      { input: '3 2 4\n6', expectedOutput: '1 2', isHidden: false },
      { input: '3 3\n6', expectedOutput: '0 1', isHidden: true },
    ],
    starterCode: {
      python: 'def two_sum(nums, target):\n    # Your solution here\n    pass\n',
      javascript: 'function twoSum(nums, target) {\n    // Your solution here\n}\n',
      java: 'class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Your solution here\n        return new int[]{};\n    }\n}\n',
      cpp: '#include <bits/stdc++.h>\nusing namespace std;\nvector<int> twoSum(vector<int>& nums, int target) {\n    // Your solution here\n}\n',
    },
    xpReward: 10, isPublished: true,
  },
  {
    title: 'Reverse a String',
    description: 'Write a function that reverses a string. The input string is given as an array of characters `s`.\n\nYou must do this by modifying the input array **in-place** with O(1) extra memory.',
    difficulty: 'EASY', category: 'Strings',
    tags: ['string', 'two-pointers'],
    examples: [{ input: '["h","e","l","l","o"]', output: '["o","l","l","e","h"]' }],
    testCases: [
      { input: 'hello', expectedOutput: 'olleh', isHidden: false },
      { input: 'Hannah', expectedOutput: 'hannaH', isHidden: false },
      { input: 'abcde', expectedOutput: 'edcba', isHidden: true },
    ],
    starterCode: {
      python: 'def reverse_string(s):\n    # Your solution here\n    pass\n',
      javascript: 'function reverseString(s) {\n    // Your solution here\n}\n',
    },
    xpReward: 10, isPublished: true,
  },
  {
    title: 'Valid Parentheses',
    description: `Given a string \`s\` containing just the characters \`'('\`, \`')'\`, \`'{'\`, \`'}'\`, \`'['\` and \`']'\`, determine if the input string is valid.\n\nAn input string is valid if:\n- Open brackets must be closed by the same type of brackets.\n- Open brackets must be closed in the correct order.\n- Every close bracket has a corresponding open bracket of the same type.`,
    difficulty: 'EASY', category: 'Stacks',
    tags: ['stack', 'string'],
    examples: [
      { input: '"()"', output: 'true' },
      { input: '"()[]{}"', output: 'true' },
      { input: '"(]"', output: 'false' },
    ],
    testCases: [
      { input: '()', expectedOutput: 'true', isHidden: false },
      { input: '()[]{} ', expectedOutput: 'true', isHidden: false },
      { input: '(]', expectedOutput: 'false', isHidden: false },
      { input: '{[]}', expectedOutput: 'true', isHidden: true },
    ],
    starterCode: {
      python: 'def is_valid(s):\n    # Your solution here\n    pass\n',
      javascript: 'function isValid(s) {\n    // Your solution here\n}\n',
    },
    xpReward: 10, isPublished: true,
  },
  {
    title: 'Fibonacci Number',
    description: 'The **Fibonacci numbers**, commonly denoted `F(n)` form a sequence such that each number is the sum of the two preceding ones, starting from 0 and 1.\n\nGiven `n`, calculate `F(n)`.',
    difficulty: 'EASY', category: 'Recursion',
    tags: ['recursion', 'dynamic-programming', 'memoization'],
    examples: [{ input: 'n = 4', output: '3', explanation: 'F(4) = F(3) + F(2) = 2 + 1 = 3' }],
    testCases: [
      { input: '4', expectedOutput: '3', isHidden: false },
      { input: '10', expectedOutput: '55', isHidden: false },
      { input: '0', expectedOutput: '0', isHidden: true },
    ],
    starterCode: {
      python: 'def fib(n):\n    # Your solution here\n    pass\n',
      javascript: 'function fib(n) {\n    // Your solution here\n}\n',
    },
    xpReward: 10, isPublished: true,
  },
  {
    title: 'Binary Search',
    description: 'Given an array of integers `nums` which is sorted in ascending order, and an integer `target`, write a function to search `target` in `nums`. If `target` exists, then return its index. Otherwise, return `-1`.\n\nYou must write an algorithm with **O(log n)** runtime complexity.',
    difficulty: 'EASY', category: 'Searching',
    tags: ['binary-search', 'array'],
    examples: [{ input: 'nums = [-1,0,3,5,9,12], target = 9', output: '4' }],
    testCases: [
      { input: '-1 0 3 5 9 12\n9', expectedOutput: '4', isHidden: false },
      { input: '-1 0 3 5 9 12\n2', expectedOutput: '-1', isHidden: false },
      { input: '1\n1', expectedOutput: '0', isHidden: true },
    ],
    starterCode: {
      python: 'def search(nums, target):\n    # Your solution here\n    pass\n',
      javascript: 'function search(nums, target) {\n    // Your solution here\n}\n',
    },
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Maximum Subarray',
    description: 'Given an integer array `nums`, find the **subarray** with the largest sum, and return its sum.\n\n**Hint:** Think about Kadane\'s algorithm.',
    difficulty: 'MEDIUM', category: 'Dynamic Programming',
    tags: ['array', 'dynamic-programming', 'divide-and-conquer'],
    examples: [{ input: '[-2,1,-3,4,-1,2,1,-5,4]', output: '6', explanation: 'The subarray [4,-1,2,1] has the largest sum 6.' }],
    testCases: [
      { input: '-2 1 -3 4 -1 2 1 -5 4', expectedOutput: '6', isHidden: false },
      { input: '1', expectedOutput: '1', isHidden: false },
      { input: '5 4 -1 7 8', expectedOutput: '23', isHidden: true },
    ],
    starterCode: {
      python: 'def max_subarray(nums):\n    # Your solution here\n    pass\n',
      javascript: 'function maxSubArray(nums) {\n    // Your solution here\n}\n',
    },
    xpReward: 20, isPublished: true,
  },
  {
    title: 'Linked List Cycle',
    description: 'Given `head`, the head of a linked list, determine if the linked list has a cycle in it.\n\nThere is a cycle if some node can be reached again by continuously following the `next` pointer. Return `true` if there is a cycle, otherwise return `false`.',
    difficulty: 'EASY', category: 'Linked Lists',
    tags: ['linked-list', 'two-pointers', 'hash-table'],
    examples: [{ input: 'head = [3,2,0,-4], pos = 1', output: 'true' }],
    testCases: [
      { input: 'no_cycle\n1 2 3', expectedOutput: 'false', isHidden: false },
      { input: 'cycle\n1', expectedOutput: 'true', isHidden: true },
    ],
    starterCode: {
      python: 'def has_cycle(head):\n    # Use Floyd\'s tortoise and hare algorithm\n    pass\n',
      javascript: 'function hasCycle(head) {\n    // Use Floyd\'s tortoise and hare algorithm\n}\n',
    },
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Merge Sort',
    description: 'Implement the merge sort algorithm to sort an array of integers in ascending order.\n\nMerge sort should have a time complexity of **O(n log n)**.',
    difficulty: 'MEDIUM', category: 'Sorting',
    tags: ['sorting', 'divide-and-conquer', 'recursion'],
    examples: [{ input: '[64, 34, 25, 12, 22, 11, 90]', output: '[11, 12, 22, 25, 34, 64, 90]' }],
    testCases: [
      { input: '64 34 25 12 22 11 90', expectedOutput: '11 12 22 25 34 64 90', isHidden: false },
      { input: '5 1 4 2 8', expectedOutput: '1 2 4 5 8', isHidden: false },
      { input: '1', expectedOutput: '1', isHidden: true },
    ],
    starterCode: {
      python: 'def merge_sort(arr):\n    # Your solution here\n    pass\n',
      javascript: 'function mergeSort(arr) {\n    // Your solution here\n}\n',
    },
    xpReward: 20, isPublished: true,
  },
  {
    title: 'Number of Islands',
    description: 'Given an `m x n` 2D binary grid `grid` which represents a map of `\'1\'`s (land) and `\'0\'`s (water), return the **number of islands**.\n\nAn island is surrounded by water and is formed by connecting adjacent lands horizontally or vertically.',
    difficulty: 'MEDIUM', category: 'Graphs',
    tags: ['graph', 'BFS', 'DFS', 'union-find'],
    examples: [{ input: '[["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]', output: '1' }],
    testCases: [
      { input: '1 1 0\n0 1 0\n0 0 1', expectedOutput: '2', isHidden: false },
      { input: '1 1 1\n1 1 1', expectedOutput: '1', isHidden: true },
    ],
    starterCode: {
      python: 'def num_islands(grid):\n    # Your solution here\n    pass\n',
      javascript: 'function numIslands(grid) {\n    // Your solution here\n}\n',
    },
    xpReward: 25, isPublished: true,
  },
  {
    title: 'Longest Common Subsequence',
    description: 'Given two strings `text1` and `text2`, return the **length of their longest common subsequence**. If there is no common subsequence, return `0`.',
    difficulty: 'MEDIUM', category: 'Dynamic Programming',
    tags: ['dynamic-programming', 'string'],
    examples: [{ input: 'text1 = "abcde", text2 = "ace"', output: '3', explanation: '"ace" is the LCS.' }],
    testCases: [
      { input: 'abcde\nace', expectedOutput: '3', isHidden: false },
      { input: 'abc\nabc', expectedOutput: '3', isHidden: false },
      { input: 'abc\ndef', expectedOutput: '0', isHidden: true },
    ],
    starterCode: {
      python: 'def longest_common_subsequence(text1, text2):\n    # Your solution here\n    pass\n',
      javascript: 'function longestCommonSubsequence(text1, text2) {\n    // Your solution here\n}\n',
    },
    xpReward: 25, isPublished: true,
  },
  {
    title: 'Binary Tree Inorder Traversal',
    description: 'Given the `root` of a binary tree, return the **inorder traversal** of its nodes\' values (left → node → right).',
    difficulty: 'EASY', category: 'Trees',
    tags: ['tree', 'binary-tree', 'DFS', 'stack'],
    examples: [{ input: '[1,null,2,3]', output: '[1,3,2]' }],
    testCases: [
      { input: '1 2 3', expectedOutput: '2 1 3', isHidden: false },
      { input: '', expectedOutput: '', isHidden: true },
    ],
    starterCode: {
      python: 'def inorder_traversal(root):\n    # Your solution here\n    pass\n',
      javascript: 'function inorderTraversal(root) {\n    // Your solution here\n}\n',
    },
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Find Duplicate in Array',
    description: 'Given an array `nums` containing `n + 1` integers where each integer is in the range `[1, n]` inclusive, there is exactly one repeated number. Find and return that number.',
    difficulty: 'MEDIUM', category: 'Hashing',
    tags: ['array', 'hash-table', 'two-pointers', 'sorting'],
    examples: [{ input: '[1,3,4,2,2]', output: '2' }],
    testCases: [
      { input: '1 3 4 2 2', expectedOutput: '2', isHidden: false },
      { input: '3 1 3 4 2', expectedOutput: '3', isHidden: false },
      { input: '1 1', expectedOutput: '1', isHidden: true },
    ],
    starterCode: {
      python: 'def find_duplicate(nums):\n    # Your solution here\n    pass\n',
      javascript: 'function findDuplicate(nums) {\n    // Your solution here\n}\n',
    },
    xpReward: 20, isPublished: true,
  },
  {
    title: 'Queue Using Stacks',
    description: 'Implement a first in first out (FIFO) queue using only two stacks. The implemented queue should support all the functions of a normal queue (`push`, `peek`, `pop`, and `empty`).',
    difficulty: 'EASY', category: 'Queues',
    tags: ['stack', 'queue', 'design'],
    examples: [{ input: 'MyQueue q = new MyQueue(); q.push(1); q.push(2); q.peek(); q.pop(); q.empty();', output: '[null,null,1,1,false]' }],
    testCases: [
      { input: 'push 1\npush 2\npeek\npop\nempty', expectedOutput: '1\n1\nfalse', isHidden: false },
    ],
    starterCode: {
      python: 'class MyQueue:\n    def __init__(self):\n        pass\n    def push(self, x):\n        pass\n    def pop(self):\n        pass\n    def peek(self):\n        pass\n    def empty(self):\n        pass\n',
      javascript: 'class MyQueue {\n    constructor() {}\n    push(x) {}\n    pop() {}\n    peek() {}\n    empty() {}\n}\n',
    },
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Climbing Stairs',
    description: 'You are climbing a staircase. It takes `n` steps to reach the top.\n\nEach time you can either climb `1` or `2` steps. In how many distinct ways can you climb to the top?',
    difficulty: 'EASY', category: 'Dynamic Programming',
    tags: ['dynamic-programming', 'memoization', 'fibonacci'],
    examples: [{ input: 'n = 3', output: '3', explanation: '1+1+1, 1+2, 2+1' }],
    testCases: [
      { input: '3', expectedOutput: '3', isHidden: false },
      { input: '2', expectedOutput: '2', isHidden: false },
      { input: '10', expectedOutput: '89', isHidden: true },
    ],
    starterCode: {
      python: 'def climb_stairs(n):\n    # Your solution here\n    pass\n',
      javascript: 'function climbStairs(n) {\n    // Your solution here\n}\n',
    },
    xpReward: 10, isPublished: true,
  },
  {
    title: 'LRU Cache',
    description: 'Design a data structure that follows the constraints of a **Least Recently Used (LRU) cache**.\n\nImplement the `LRUCache` class with `get(key)` and `put(key, value)` methods, each running in `O(1)` time.',
    difficulty: 'HARD', category: 'Hashing',
    tags: ['hash-table', 'linked-list', 'design'],
    examples: [{ input: 'LRUCache(2); put(1,1); put(2,2); get(1); put(3,3); get(2); put(4,4); get(1); get(3); get(4)', output: '[null,null,null,1,null,-1,null,-1,3,4]' }],
    testCases: [
      { input: '2\nput 1 1\nput 2 2\nget 1\nput 3 3\nget 2\nput 4 4\nget 1\nget 3\nget 4', expectedOutput: '1\n-1\n-1\n3\n4', isHidden: false },
    ],
    starterCode: {
      python: 'class LRUCache:\n    def __init__(self, capacity):\n        pass\n    def get(self, key):\n        pass\n    def put(self, key, value):\n        pass\n',
      javascript: 'class LRUCache {\n    constructor(capacity) {}\n    get(key) {}\n    put(key, value) {}\n}\n',
    },
    xpReward: 40, isPublished: true,
  },
];

const debuggingExercises = [
  {
    title: 'Supermarket Inventory Bug',
    scenario: 'A supermarket inventory system incorrectly calculates remaining stock after a sale. The function should subtract the sold quantity from current stock, but customers are getting wrong numbers at checkout.',
    language: 'python',
    difficulty: 'EASY',
    category: 'Logic Errors',
    tags: ['arithmetic', 'variables'],
    brokenCode: `def update_stock(current_stock, sold_quantity):
    """Update stock after a sale."""
    remaining = current_stock + sold_quantity  # Bug is here
    return remaining

# Test
print(update_stock(100, 25))  # Should print 75`,
    fixedCode: `def update_stock(current_stock, sold_quantity):
    remaining = current_stock - sold_quantity
    return remaining`,
    bugDescription: 'The operator is + instead of -. Stock should decrease after a sale.',
    expectedBehavior: 'Returns 75 when called with (100, 25). Stock decreases after a sale.',
    hints: [
      { level: 1, content: 'Think about what should happen to stock numbers when items are sold.' },
      { level: 2, content: 'Look at the arithmetic operator being used on line 3. Is addition the right operation for a sale?' },
      { level: 3, content: 'Change the `+` to `-`. After selling, remaining = current_stock - sold_quantity.' },
    ],
    testCases: [
      { input: '100\n25', expectedOutput: '75' },
      { input: '50\n10', expectedOutput: '40' },
    ],
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Off-by-One in Loop',
    scenario: 'A grade report generator is supposed to print scores for all 5 students, but it always skips the last student.',
    language: 'python',
    difficulty: 'EASY',
    category: 'Off-by-One Errors',
    tags: ['loops', 'indexing'],
    brokenCode: `scores = [85, 92, 78, 95, 88]

def print_all_scores(scores):
    for i in range(len(scores) - 1):  # Bug is here
        print(f"Student {i+1}: {scores[i]}")

print_all_scores(scores)`,
    fixedCode: `scores = [85, 92, 78, 95, 88]
def print_all_scores(scores):
    for i in range(len(scores)):
        print(f"Student {i+1}: {scores[i]}")`,
    bugDescription: 'range(len(scores) - 1) stops one short. Should be range(len(scores)).',
    expectedBehavior: 'Prints all 5 students including Student 5: 88.',
    hints: [
      { level: 1, content: 'Count how many times the loop actually runs vs how many students there are.' },
      { level: 2, content: 'The `range()` function — does subtracting 1 from the length cover all indices?' },
      { level: 3, content: 'Remove the `- 1` from `range(len(scores) - 1)` to iterate all elements.' },
    ],
    testCases: [
      { input: '', expectedOutput: 'Student 1: 85\nStudent 2: 92\nStudent 3: 78\nStudent 4: 95\nStudent 5: 88' },
    ],
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Null Reference in Bank Transfer',
    scenario: 'A banking application crashes when transferring funds between accounts. The transfer function fails to validate that the destination account exists before attempting the transfer.',
    language: 'javascript',
    difficulty: 'MEDIUM',
    category: 'Null/Undefined Errors',
    tags: ['null-check', 'validation'],
    brokenCode: `function transferFunds(accounts, fromId, toId, amount) {
    const fromAccount = accounts.find(a => a.id === fromId);
    const toAccount = accounts.find(a => a.id === toId);
    
    // Bug: No null check before accessing properties
    fromAccount.balance -= amount;
    toAccount.balance += amount;
    
    return { success: true, message: "Transfer complete" };
}`,
    fixedCode: `function transferFunds(accounts, fromId, toId, amount) {
    const fromAccount = accounts.find(a => a.id === fromId);
    const toAccount = accounts.find(a => a.id === toId);
    if (!fromAccount || !toAccount) {
        return { success: false, message: "Account not found" };
    }
    if (fromAccount.balance < amount) {
        return { success: false, message: "Insufficient funds" };
    }
    fromAccount.balance -= amount;
    toAccount.balance += amount;
    return { success: true, message: "Transfer complete" };
}`,
    bugDescription: 'No null check on fromAccount/toAccount before accessing .balance.',
    expectedBehavior: 'Returns { success: false, message: "Account not found" } for invalid IDs, and validates balance.',
    hints: [
      { level: 1, content: 'What happens if `find()` returns `undefined`? What does accessing `.balance` on undefined cause?' },
      { level: 2, content: 'Add validation after finding the accounts. Check if either account is null/undefined before proceeding.' },
      { level: 3, content: 'Add: `if (!fromAccount || !toAccount) return { success: false, message: "Account not found" };` after finding the accounts.' },
    ],
    testCases: [
      { input: 'valid_accounts', expectedOutput: 'success: true' },
      { input: 'invalid_account', expectedOutput: 'success: false' },
    ],
    xpReward: 20, isPublished: true,
  },
  {
    title: 'Infinite Recursion in Factorial',
    scenario: 'A math utility function for computing factorial is causing a stack overflow. Students must identify the missing base case.',
    language: 'python',
    difficulty: 'EASY',
    category: 'Recursion Errors',
    tags: ['recursion', 'base-case'],
    brokenCode: `def factorial(n):
    """Compute n! recursively."""
    # Missing base case — this will recurse forever!
    return n * factorial(n - 1)

print(factorial(5))  # Should print 120`,
    fixedCode: `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)`,
    bugDescription: 'No base case. The recursion never terminates.',
    expectedBehavior: 'factorial(5) returns 120. Base case returns 1 when n <= 1.',
    hints: [
      { level: 1, content: 'Recursive functions need a stopping condition. What is the factorial of 0 or 1?' },
      { level: 2, content: 'Add an `if` statement at the top of the function that handles the smallest case.' },
      { level: 3, content: 'Add `if n <= 1: return 1` before the recursive return statement.' },
    ],
    testCases: [
      { input: '5', expectedOutput: '120' },
      { input: '0', expectedOutput: '1' },
    ],
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Wrong Sorting Direction',
    scenario: 'A leaderboard system is supposed to show players ranked from highest score to lowest, but it\'s showing them in reverse order.',
    language: 'javascript',
    difficulty: 'EASY',
    category: 'Logic Errors',
    tags: ['sorting', 'comparator'],
    brokenCode: `function rankPlayers(players) {
    // Sort by score — but something is wrong with the direction
    return players.sort((a, b) => a.score - b.score);
}

const players = [
    { name: 'Alice', score: 95 },
    { name: 'Bob', score: 87 },
    { name: 'Charlie', score: 99 },
];
console.log(rankPlayers(players).map(p => p.name));
// Should output: ['Charlie', 'Alice', 'Bob']`,
    fixedCode: `function rankPlayers(players) {
    return players.sort((a, b) => b.score - a.score);
}`,
    bugDescription: 'Comparator `a.score - b.score` sorts ascending. Should be `b.score - a.score` for descending.',
    expectedBehavior: 'Returns players sorted highest score first: Charlie (99), Alice (95), Bob (87).',
    hints: [
      { level: 1, content: 'The comparator function in sort() determines the order. Is ascending or descending needed for a leaderboard?' },
      { level: 2, content: 'A positive comparator result puts `a` after `b`. To sort descending, which should be subtracted from which?' },
      { level: 3, content: 'Change `a.score - b.score` to `b.score - a.score`.' },
    ],
    testCases: [
      { input: '', expectedOutput: 'Charlie Alice Bob' },
    ],
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Missing Return in Search',
    scenario: 'A product search function should return the found product, but always returns undefined even when the product exists in the catalog.',
    language: 'javascript',
    difficulty: 'EASY',
    category: 'Missing Return',
    tags: ['functions', 'return'],
    brokenCode: `function findProduct(catalog, productId) {
    for (let i = 0; i < catalog.length; i++) {
        if (catalog[i].id === productId) {
            console.log("Found:", catalog[i].name);
            // Bug: missing return statement
        }
    }
}

const catalog = [
    { id: 1, name: 'Laptop', price: 999 },
    { id: 2, name: 'Phone', price: 699 },
];
const result = findProduct(catalog, 1);
console.log(result);  // Should print { id: 1, name: 'Laptop', price: 999 }`,
    fixedCode: `function findProduct(catalog, productId) {
    for (let i = 0; i < catalog.length; i++) {
        if (catalog[i].id === productId) {
            return catalog[i];
        }
    }
    return null;
}`,
    bugDescription: 'The function logs the found product but never returns it. The caller receives undefined.',
    expectedBehavior: 'Returns the product object when found, null otherwise.',
    hints: [
      { level: 1, content: 'The function finds the product and logs it, but what does the calling code receive?' },
      { level: 2, content: 'A function without an explicit `return` statement returns `undefined`. You need to return the found item.' },
      { level: 3, content: 'Replace `console.log("Found:", catalog[i].name);` with `return catalog[i];`' },
    ],
    testCases: [
      { input: '', expectedOutput: 'id: 1 name: Laptop price: 999' },
    ],
    xpReward: 15, isPublished: true,
  },
  {
    title: 'Async Without Await',
    scenario: 'An e-commerce checkout process shows "Payment processed" before the payment API actually responds, causing incorrect order confirmations.',
    language: 'javascript',
    difficulty: 'MEDIUM',
    category: 'Async/Await Errors',
    tags: ['async', 'promises', 'await'],
    brokenCode: `async function processPayment(orderId, amount) {
    console.log("Processing payment...");
    
    // Bug: missing await — result is a Promise, not the resolved value
    const result = fetch('/api/payment', {
        method: 'POST',
        body: JSON.stringify({ orderId, amount })
    });
    
    if (result.status === 200) {
        console.log("Payment processed successfully!");
        return true;
    }
    return false;
}`,
    fixedCode: `async function processPayment(orderId, amount) {
    console.log("Processing payment...");
    const result = await fetch('/api/payment', {
        method: 'POST',
        body: JSON.stringify({ orderId, amount })
    });
    if (result.status === 200) {
        console.log("Payment processed successfully!");
        return true;
    }
    return false;
}`,
    bugDescription: 'The fetch call is not awaited. `result` is a Promise object, not the response.',
    expectedBehavior: 'The function waits for the fetch response before checking the status.',
    hints: [
      { level: 1, content: 'This is an async function. What keyword is needed before a Promise-returning call to get its resolved value?' },
      { level: 2, content: '`fetch()` returns a Promise. Without `await`, you get the Promise object itself, not the HTTP response.' },
      { level: 3, content: 'Add `await` before `fetch(...)`: `const result = await fetch(...)`.' },
    ],
    testCases: [
      { input: '', expectedOutput: 'Payment processed with await' },
    ],
    xpReward: 20, isPublished: true,
  },
  {
    title: 'Index Out of Bounds',
    scenario: 'A student grade system crashes when trying to find the highest scorer because it accesses an index beyond the array\'s length.',
    language: 'java',
    difficulty: 'MEDIUM',
    category: 'Array Index Errors',
    tags: ['arrays', 'indexing', 'bounds-checking'],
    brokenCode: `public class GradeSystem {
    public static int findTopScore(int[] scores) {
        int maxScore = 0;
        // Bug: loop condition uses <= instead of <
        for (int i = 0; i <= scores.length; i++) {
            if (scores[i] > maxScore) {
                maxScore = scores[i];
            }
        }
        return maxScore;
    }
    
    public static void main(String[] args) {
        int[] scores = {85, 92, 78, 95, 88};
        System.out.println(findTopScore(scores));  // Should print 95
    }
}`,
    fixedCode: `public class GradeSystem {
    public static int findTopScore(int[] scores) {
        int maxScore = 0;
        for (int i = 0; i < scores.length; i++) {
            if (scores[i] > maxScore) {
                maxScore = scores[i];
            }
        }
        return maxScore;
    }
}`,
    bugDescription: 'Loop uses `i <= scores.length` causing ArrayIndexOutOfBoundsException on last iteration.',
    expectedBehavior: 'Returns 95 for input [85, 92, 78, 95, 88] without throwing an exception.',
    hints: [
      { level: 1, content: 'Java arrays use zero-based indexing. What is the valid index range for an array of length 5?' },
      { level: 2, content: 'Array indices run from 0 to `length - 1`. The loop condition determines the last index accessed.' },
      { level: 3, content: 'Change `i <= scores.length` to `i < scores.length`.' },
    ],
    testCases: [
      { input: '85 92 78 95 88', expectedOutput: '95' },
    ],
    xpReward: 20, isPublished: true,
  },
];

const projects = [
  {
    title: 'Retail Inventory Management System',
    overview: 'Build core backend functionality for a retail store\'s inventory management system. This project simulates real-world backend development tasks at a growing retail company.',
    category: 'Inventory',
    difficulty: 'INTERMEDIATE',
    businessRequirements: `The retail chain needs a backend API to manage product inventory across stores.

Key requirements:
- Products must have a unique SKU, name, category, price, and stock quantity
- Stock can be updated when items are sold or restocked
- Negative stock quantities must be prevented
- Products must be searchable by category and name
- Low-stock alerts should trigger when quantity drops below threshold`,
    technologyRequirements: ['Node.js', 'Express.js', 'MongoDB', 'Mongoose', 'REST API', 'Input Validation'],
    estimatedHours: 20,
    isPublished: true,
    tags: ['backend', 'REST API', 'CRUD', 'validation'],
    tasks: [
      {
        title: 'Implement Product CRUD Endpoints',
        description: 'Create REST API endpoints to create, read, update, and delete products in the inventory.',
        acceptanceCriteria: [
          'POST /products creates a product with SKU, name, price, stock, category',
          'GET /products returns paginated list with optional category filter',
          'GET /products/:id returns single product or 404',
          'PUT /products/:id updates product fields',
          'DELETE /products/:id removes the product',
          'All endpoints return appropriate HTTP status codes',
        ],
        difficulty: 'EASY', estimatedHours: 4, order: 1, xpReward: 30,
      },
      {
        title: 'Stock Update Endpoint with Validation',
        description: 'Build an endpoint to update product stock after sales or restocking events.',
        acceptanceCriteria: [
          'PATCH /products/:id/stock accepts a delta quantity (positive = restock, negative = sale)',
          'Validates that product ID exists — return 404 if not found',
          'Rejects negative stock — return 400 with descriptive error message',
          'Persists valid updates to MongoDB',
          'Returns updated product in response',
          'Includes transaction logging (create a StockEvent record)',
        ],
        difficulty: 'MEDIUM', estimatedHours: 6, order: 2, xpReward: 40,
      },
      {
        title: 'Low Stock Alert System',
        description: 'Implement a system that identifies and reports products below a stock threshold.',
        acceptanceCriteria: [
          'GET /products/low-stock returns products where quantity < threshold (default 10)',
          'Threshold configurable via query parameter',
          'Results include product name, SKU, current stock, and threshold',
          'Sorted by stock quantity ascending (most critical first)',
          'Proper pagination implemented',
        ],
        difficulty: 'MEDIUM', estimatedHours: 4, order: 3, xpReward: 35,
      },
    ],
  },
  {
    title: 'Student Learning Management System',
    overview: 'Build core features for a Learning Management System (LMS) used by a university. This project focuses on RESTful API design and data modelling.',
    category: 'LMS',
    difficulty: 'ADVANCED',
    businessRequirements: `A university needs a backend system to manage courses, enrolments, and assignments.

Requirements:
- Instructors can create and manage courses
- Students can browse and enrol in available courses
- Instructors can create assignments with deadlines
- Students can submit assignments
- Grading system with marks and feedback`,
    technologyRequirements: ['Node.js', 'Express.js', 'MongoDB', 'JWT Authentication', 'File Upload', 'Role-based Access'],
    estimatedHours: 30,
    isPublished: true,
    tags: ['backend', 'auth', 'RBAC', 'data-modelling'],
    tasks: [
      {
        title: 'Course Enrolment API',
        description: 'Create endpoints allowing students to browse and enrol in courses.',
        acceptanceCriteria: [
          'GET /courses returns published courses with title, description, instructor, capacity',
          'POST /courses/:id/enrol adds authenticated student to course',
          'Prevents duplicate enrolment',
          'Validates course capacity is not exceeded',
          'GET /my-courses returns student\'s enrolled courses',
          'Instructor role required to create/delete courses',
        ],
        difficulty: 'MEDIUM', estimatedHours: 8, order: 1, xpReward: 50,
      },
      {
        title: 'Assignment Submission System',
        description: 'Build the assignment creation and submission workflow.',
        acceptanceCriteria: [
          'Instructors can create assignments with title, description, deadline',
          'Students can submit before the deadline',
          'Late submissions are marked but still accepted',
          'Instructors can view all submissions for their assignments',
          'Submission includes student notes and optional file URL',
          'Instructor can add grade and feedback to each submission',
        ],
        difficulty: 'HARD', estimatedHours: 10, order: 2, xpReward: 60,
      },
    ],
  },
  {
    title: 'E-Commerce Order Processing API',
    overview: 'Implement the order management backend for a growing e-commerce platform. Focus on correct business logic, validation, and data integrity.',
    category: 'E-Commerce',
    difficulty: 'INTERMEDIATE',
    businessRequirements: `The e-commerce platform needs a reliable order processing system.

Requirements:
- Customers can place orders with multiple items
- Each order must validate product availability
- Order status transitions: PENDING → CONFIRMED → SHIPPED → DELIVERED
- Customers can cancel orders only if status is PENDING
- Revenue reporting for admin`,
    technologyRequirements: ['Node.js', 'Express.js', 'MongoDB', 'Mongoose Transactions', 'Input Validation'],
    estimatedHours: 25,
    isPublished: true,
    tags: ['e-commerce', 'transactions', 'state-machine'],
    tasks: [
      {
        title: 'Order Placement Endpoint',
        description: 'Build the API endpoint to place a new order with multiple items.',
        acceptanceCriteria: [
          'POST /orders accepts customerId and array of { productId, quantity }',
          'Validates each product exists and has sufficient stock',
          'Calculates total price server-side (not from client)',
          'Decrements stock atomically for all items or rolls back',
          'Returns created order with status PENDING',
          'Returns 400 with specific error if any product is out of stock',
        ],
        difficulty: 'HARD', estimatedHours: 8, order: 1, xpReward: 60,
      },
      {
        title: 'Order Status Management',
        description: 'Implement status transitions and customer cancellation.',
        acceptanceCriteria: [
          'PATCH /orders/:id/status updates order status',
          'Validates status can only move forward in the lifecycle',
          'Customers can only cancel PENDING orders',
          'Cancellation restores product stock',
          'Returns 403 if customer tries to update another customer\'s order',
          'Admin can move order to any valid next status',
        ],
        difficulty: 'MEDIUM', estimatedHours: 6, order: 2, xpReward: 45,
      },
    ],
  },
  {
    title: 'Healthcare Patient Management',
    overview: 'Build a secure patient management system for a small clinic. This project emphasises data security, validation, and medical record integrity.',
    category: 'Healthcare',
    difficulty: 'ADVANCED',
    businessRequirements: `A clinic requires a backend to manage patients, appointments, and records.

Requirements:
- Secure patient registration and record management
- Appointment booking with conflict detection
- Doctor assignment and availability management
- Medical record creation (doctors only)
- Sensitive data handling with proper access control`,
    technologyRequirements: ['Node.js', 'Express.js', 'MongoDB', 'JWT', 'RBAC', 'Data Validation', 'Encryption'],
    estimatedHours: 35,
    isPublished: true,
    tags: ['healthcare', 'security', 'RBAC', 'scheduling'],
    tasks: [
      {
        title: 'Patient Registration and Authentication',
        description: 'Implement secure patient account creation and login.',
        acceptanceCriteria: [
          'POST /patients/register creates account with name, email, DOB, phone',
          'Email must be unique — return 409 if duplicate',
          'Password hashed with bcrypt before storage',
          'JWT issued on successful registration and login',
          'Patient data returned never includes password hash',
          'GET /patients/:id returns patient data (doctor/admin only)',
        ],
        difficulty: 'MEDIUM', estimatedHours: 6, order: 1, xpReward: 40,
      },
      {
        title: 'Appointment Booking with Conflict Detection',
        description: 'Allow patients to book appointments while preventing scheduling conflicts.',
        acceptanceCriteria: [
          'POST /appointments accepts patientId, doctorId, date, time, duration',
          'Validates doctor exists and is available at requested time',
          'Prevents double-booking (conflict detection)',
          'Returns 409 with message if time slot is taken',
          'GET /appointments?doctorId=&date= returns doctor\'s schedule',
          'Patients can only see their own appointments',
        ],
        difficulty: 'HARD', estimatedHours: 10, order: 2, xpReward: 65,
      },
    ],
  },
];

// ── Main seed function ──────────────────────────────────────────────────

async function seed() {
  try {
    await mongoose.connect(config.mongoUri);
    console.log('✅ Connected to MongoDB');

    // Clear existing seed data
    console.log('🗑️  Clearing existing data...');
    await Promise.all([
      User.deleteMany({ email: ADMIN_EMAIL }),
      CodingProblem.deleteMany({}),
      DebuggingExercise.deleteMany({}),
      IndustryProject.deleteMany({}),
      Achievement.deleteMany({}),
    ]);

    // Create admin
    console.log('👤 Creating admin account...');
    const admin = await User.create({
      name: 'CodeBridge Admin',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: 'ADMIN',
    });
    console.log(`   Admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);

    // Create demo student
    console.log('🎓 Creating demo student account...');
    const STUDENT_EMAIL = 'student@codebridge.edu';
    const STUDENT_PASSWORD = 'Password123!';
    await User.deleteMany({ email: STUDENT_EMAIL });
    await User.create({
      name: 'Alex Morgan',
      email: STUDENT_EMAIL,
      password: STUDENT_PASSWORD,
      role: 'STUDENT',
      institution: 'Apex Institute of Technology',
      bio: 'MCA Final Year student specializing in cloud microservices and scalable backends.',
      xp: 320,
      streak: 5,
    });
    console.log(`   Student: ${STUDENT_EMAIL} / ${STUDENT_PASSWORD}`);

    // Create achievements
    console.log('🏆 Creating achievements...');
    await Achievement.insertMany(achievements);
    console.log(`   ${achievements.length} achievements created`);

    // Create problems
    console.log('💻 Creating coding problems...');
    await CodingProblem.create(
      problems.map((p) => ({ ...p, createdBy: admin._id }))
    );
    console.log(`   ${problems.length} problems created`);

    // Create debugging exercises
    console.log('🐛 Creating debugging exercises...');
    await DebuggingExercise.create(
      debuggingExercises.map((e) => ({ ...e, createdBy: admin._id }))
    );
    console.log(`   ${debuggingExercises.length} exercises created`);

    // Create projects
    console.log('🏗️  Creating industry projects...');
    await IndustryProject.create(
      projects.map((p) => ({ ...p, createdBy: admin._id }))
    );
    console.log(`   ${projects.length} projects created`);

    console.log('\n✅ Database seeded successfully!');
    console.log('─────────────────────────────────');
    console.log(`Admin Email    : ${ADMIN_EMAIL}`);
    console.log(`Admin Password : ${ADMIN_PASSWORD}`);
    console.log('─────────────────────────────────');
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seed();
