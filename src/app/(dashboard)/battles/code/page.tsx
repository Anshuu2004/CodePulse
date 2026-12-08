'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, AlertCircle } from 'lucide-react';
import { CodeArenaEditor } from '@/components/battles/code-arena-editor';
import { apiClient, extractData } from '@/lib/api-client';

export interface ArenaChallengeTestCase {
  input: string;
  expected: string;
}

export interface ArenaChallengeSpec {
  id: string;
  title: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  category: string;
  starterCode: string;
  testCases: ArenaChallengeTestCase[];
}

export const DEFAULT_ARENA_CHALLENGES: Record<string, ArenaChallengeSpec> = {
  'two-sum': {
    id: 'two-sum',
    title: 'Two Sum - Target Pair Indices',
    description:
      'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume that each input would have exactly one solution, and you may not use the same element twice.',
    difficulty: 'EASY',
    category: 'Arrays & Hash Maps',
    starterCode: `function twoSum(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (map.has(complement)) {\n      return [map.get(complement), i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
    testCases: [
      { input: '[2,7,11,15], 9', expected: '[0,1]' },
      { input: '[3,2,4], 6', expected: '[1,2]' },
      { input: '[3,3], 6', expected: '[0,1]' },
    ],
  },
  'valid-parentheses': {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    description:
      'Given a string s containing just the characters (, ), {, }, [ and ], determine if the input string is valid. Open brackets must be closed by the same type and in the correct order.',
    difficulty: 'EASY',
    category: 'Stacks & Strings',
    starterCode: `function isValid(s) {\n  const stack = [];\n  const pairs = { ')': '(', '}': '{', ']': '[' };\n  for (const ch of s) {\n    if (ch in pairs) {\n      if (stack.pop() !== pairs[ch]) return false;\n    } else {\n      stack.push(ch);\n    }\n  }\n  return stack.length === 0;\n}`,
    testCases: [
      { input: '"()"', expected: 'true' },
      { input: '"()[]{}"', expected: 'true' },
      { input: '"(]"', expected: 'false' },
    ],
  },
  'lru-cache': {
    id: 'lru-cache',
    title: 'LRU Cache Capacity Engine',
    description:
      'Design a data structure that follows the constraints of a Least Recently Used (LRU) cache with O(1) time complexity for get and put operations.',
    difficulty: 'MEDIUM',
    category: 'Design & Linked Maps',
    starterCode: `class LRUCache {\n  constructor(capacity) {\n    this.capacity = capacity;\n    this.cache = new Map();\n  }\n  get(key) {\n    if (!this.cache.has(key)) return -1;\n    const val = this.cache.get(key);\n    this.cache.delete(key);\n    this.cache.set(key, val);\n    return val;\n  }\n  put(key, value) {\n    if (this.cache.has(key)) this.cache.delete(key);\n    this.cache.set(key, value);\n    if (this.cache.size > this.capacity) {\n      const oldestKey = this.cache.keys().next().value;\n      this.cache.delete(oldestKey);\n    }\n  }\n}`,
    testCases: [
      { input: 'cap=2, put(1,1), put(2,2), get(1)', expected: '1' },
      { input: 'put(3,3), get(2)', expected: '-1' },
    ],
  },
};

function normalizeDifficulty(value?: string): 'EASY' | 'MEDIUM' | 'HARD' {
  const upper = value?.toUpperCase();
  if (upper === 'EASY' || upper === 'MEDIUM' || upper === 'HARD') {
    return upper;
  }
  return 'MEDIUM';
}

export function normalizeChallengePayload(
  raw: Record<string, unknown> | null | undefined,
  fallbackId = 'two-sum',
): ArenaChallengeSpec | null {
  if (!raw || typeof raw !== 'object') return null;

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : null;
  const description =
    typeof raw.description === 'string' && raw.description.trim()
      ? raw.description.trim()
      : null;

  if (!title || !description) return null;

  const fallback =
    DEFAULT_ARENA_CHALLENGES[fallbackId] ?? DEFAULT_ARENA_CHALLENGES['two-sum'];

  const rawCases = Array.isArray(raw.testCases) ? raw.testCases : [];
  const parsedCases: ArenaChallengeTestCase[] = rawCases
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => ({
      input: String(item.input ?? ''),
      expected: String(item.expected ?? item.output ?? ''),
    }))
    .filter((tc) => tc.input.length > 0 || tc.expected.length > 0);

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : fallback.id,
    title,
    description,
    difficulty: normalizeDifficulty(
      typeof raw.difficulty === 'string' ? raw.difficulty : undefined,
    ),
    category:
      typeof raw.category === 'string' && raw.category.trim()
        ? raw.category
        : 'Algorithms & Data Structures',
    starterCode:
      typeof raw.starterCode === 'string' && raw.starterCode.trim()
        ? raw.starterCode
        : typeof raw.initialCode === 'string' && raw.initialCode.trim()
          ? raw.initialCode
          : fallback.starterCode,
    testCases: parsedCases.length > 0 ? parsedCases : fallback.testCases,
  };
}

function CodeArenaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeId = searchParams.get('challengeId')?.trim() || '';
  const battleId = searchParams.get('battleId')?.trim() || '';

  const fallbackSpec = useMemo<ArenaChallengeSpec>(() => {
    if (challengeId && DEFAULT_ARENA_CHALLENGES[challengeId]) {
      return DEFAULT_ARENA_CHALLENGES[challengeId];
    }
    return DEFAULT_ARENA_CHALLENGES['two-sum'];
  }, [challengeId]);

  const [remoteSpec, setRemoteSpec] = useState<ArenaChallengeSpec | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [fetchError, setFetchError] = useState<string | null>(null);

  const requestKey = challengeId
    ? `challenge:${challengeId}`
    : battleId
      ? `battle:${battleId}`
      : '';

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let cancelled = false;

    async function loadChallenge() {
      try {
        let resolved: ArenaChallengeSpec | null = null;

        if (challengeId) {
          try {
            const response = await apiClient.get(
              `/challenges/author/problems/${encodeURIComponent(challengeId)}`,
            );
            const payload = extractData<Record<string, unknown>>(response);
            resolved = normalizeChallengePayload(payload, challengeId);
          } catch {
            const activeRes = await apiClient.get('/challenges/active');
            const activeList = extractData<Array<Record<string, unknown>>>(activeRes);
            if (Array.isArray(activeList)) {
              const matched = activeList.find((item) => item.id === challengeId);
              resolved = normalizeChallengePayload(matched, challengeId);
            }
          }
        } else if (battleId) {
          const response = await apiClient.get(
            `/battles/${encodeURIComponent(battleId)}`,
          );
          const payload = extractData<Record<string, unknown>>(response);
          const embedded =
            payload?.challenge && typeof payload.challenge === 'object'
              ? (payload.challenge as Record<string, unknown>)
              : payload;
          resolved = normalizeChallengePayload(embedded, 'two-sum');
        }

        if (!cancelled) {
          setRemoteSpec(resolved);
          setFetchError(null);
          setLoadedKey(requestKey);
        }
      } catch {
        if (!cancelled) {
          setRemoteSpec(null);
          setFetchError(
            'Unable to load live challenge prompt from server; showing local arena problem.',
          );
          setLoadedKey(requestKey);
        }
      }
    }

    void loadChallenge();
    return () => {
      cancelled = true;
    };
  }, [requestKey, challengeId, battleId]);

  const isLoading = Boolean(requestKey) && loadedKey !== requestKey;
  const activeChallenge =
    requestKey && remoteSpec && loadedKey === requestKey ? remoteSpec : fallbackSpec;

  const handleSelectChallenge = (nextId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('challengeId', nextId);
    params.delete('battleId');
    router.push(`/battles/code?${params.toString()}`);
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground mr-1">
            Arena Prompt:
          </span>
          {Object.values(DEFAULT_ARENA_CHALLENGES).map((item) => {
            const isSelected = activeChallenge.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectChallenge(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {item.title}
              </button>
            );
          })}
        </div>

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Loading challenge prompt...</span>
          </div>
        )}
      </div>

      {fetchError && loadedKey === requestKey && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      <CodeArenaEditor
        key={activeChallenge.id}
        problemTitle={activeChallenge.title}
        problemDescription={activeChallenge.description}
        difficulty={activeChallenge.difficulty}
        category={activeChallenge.category}
        initialCode={activeChallenge.starterCode}
        testCases={activeChallenge.testCases}
      />
    </div>
  );
}

export default function CodeArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto py-8 px-4 max-w-6xl flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading Code Arena...</span>
        </div>
      }
    >
      <CodeArenaContent />
    </Suspense>
  );
}
