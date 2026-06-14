# RFC-009: Unit Test Suite

**ID:** RFC-009  
**Title:** Unit Test Suite  
**Priority:** Should Have  
**Complexity:** Medium  
**Features:** F065, F066  
**Predecessors:** RFC-008  
**Successors:** RFC-010

---

## Summary

The codebase has `jest-expo` installed but zero real test coverage. Critical parsing utilities, normalization logic, and notification utilities are completely untested. This RFC establishes the test suite, adds tests for all pure functions and utilities, and adds integration-level hook tests for the most critical flows.

---

## Test Infrastructure

### Jest Configuration

Verify `package.json` has the correct jest-expo preset:

```json
{
  "jest": {
    "preset": "jest-expo",
    "setupFilesAfterFramework": ["@testing-library/react-native/extend-expect"],
    "transformIgnorePatterns": [
      "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|nativewind|@sentry/.*)"
    ]
  }
}
```

### Required Test Dependencies

```bash
npx expo install @testing-library/react-native @testing-library/jest-native
```

---

## Test Files to Create

### 1. `lib/__tests__/digest-config-types.test.ts`

Tests for `parseDigestConfigFromMessage()` and `validateDigestConfig()`.

```typescript
describe('parseDigestConfigFromMessage', () => {
  it('extracts config from valid code fence', () => {
    const msg = 'Here is your config:\n```digest_config\n{"topics":["ai"],"tone":"neutral","frequency":"daily"}\n```';
    const result = parseDigestConfigFromMessage(msg);
    expect(result).toEqual({ topics: ['ai'], tone: 'neutral', frequency: 'daily' });
  });

  it('returns null when no digest_config fence found', () => {
    expect(parseDigestConfigFromMessage('no config here')).toBeNull();
  });

  it('returns null for invalid JSON in fence', () => {
    expect(parseDigestConfigFromMessage('```digest_config\n{broken\n```')).toBeNull();
  });

  it('returns null for empty fence', () => {
    expect(parseDigestConfigFromMessage('```digest_config\n\n```')).toBeNull();
  });
});

describe('validateDigestConfig', () => {
  it('passes for valid config', () => {
    const config = { topics: ['ai', 'technology'], tone: 'neutral', frequency: 'daily' };
    expect(validateDigestConfig(config)).toHaveLength(0);
  });

  it('requires at least one topic', () => {
    const errors = validateDigestConfig({ topics: [], tone: 'neutral', frequency: 'daily' });
    expect(errors).toContain(expect.stringMatching(/topic/i));
  });

  it('rejects unknown tone', () => {
    const errors = validateDigestConfig({ topics: ['ai'], tone: 'sarcastic', frequency: 'daily' });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('weekly frequency requires at least one day', () => {
    const errors = validateDigestConfig({ topics: ['ai'], tone: 'neutral', frequency: 'weekly', schedule: { days: [] } });
    expect(errors.length).toBeGreaterThan(0);
  });
});
```

### 2. `lib/__tests__/userPreferences.test.ts`

Tests for `normalizeTopics()`, `normalizeChannels()`, `normalizeTone()`.

```typescript
describe('normalizeTopics', () => {
  it('maps tech alias to technology', () => {
    expect(normalizeTopics(['tech', 'ai'])).toContain('technology');
    expect(normalizeTopics(['tech', 'ai'])).toContain('ai');
  });

  it('filters out invalid slugs', () => {
    expect(normalizeTopics(['ai', 'invalid_category'])).toEqual(['ai']);
  });

  it('deduplicates after alias mapping', () => {
    const result = normalizeTopics(['tech', 'technology']);
    expect(result.filter(t => t === 'technology')).toHaveLength(1);
  });

  it('returns empty array for empty input', () => {
    expect(normalizeTopics([])).toEqual([]);
  });
});

describe('normalizeChannels', () => {
  it('maps app to in_app', () => {
    expect(normalizeChannels(['app'])).toContain('in_app');
  });

  it('preserves push and email', () => {
    const result = normalizeChannels(['push', 'email']);
    expect(result).toContain('push');
    expect(result).toContain('email');
  });
});

describe('normalizeTone', () => {
  it('returns neutral for unknown tone', () => {
    expect(normalizeTone('unknown')).toBe('neutral');
  });

  it('preserves valid tones', () => {
    expect(normalizeTone('casual')).toBe('casual');
    expect(normalizeTone('professional')).toBe('professional');
  });
});
```

### 3. `features/notifications/__tests__/quietHours.test.ts`

```typescript
describe('isInQuietHours', () => {
  it('returns false when quiet hours are disabled', () => {
    expect(isInQuietHours({ enabled: false, start: '22:00', end: '08:00' }, new Date())).toBe(false);
  });

  it('returns true when current time is within quiet hours (same day)', () => {
    const date = new Date('2026-05-18T23:30:00');
    expect(isInQuietHours({ enabled: true, start: '22:00', end: '08:00' }, date)).toBe(true);
  });

  it('returns true when current time is in quiet hours (next-day end)', () => {
    const date = new Date('2026-05-18T07:00:00');
    expect(isInQuietHours({ enabled: true, start: '22:00', end: '08:00' }, date)).toBe(true);
  });

  it('returns false when current time is outside quiet hours', () => {
    const date = new Date('2026-05-18T12:00:00');
    expect(isInQuietHours({ enabled: true, start: '22:00', end: '08:00' }, date)).toBe(false);
  });

  it('handles midnight boundary correctly', () => {
    const midnight = new Date('2026-05-18T00:00:00');
    expect(isInQuietHours({ enabled: true, start: '23:00', end: '06:00' }, midnight)).toBe(true);
  });
});
```

### 4. `features/notifications/__tests__/deepLinking.test.ts`

```typescript
describe('parseDeepLinkUrl', () => {
  it('routes story notification to story detail', () => {
    const payload = { type: 'new_story', data: { story_id: 'abc-123' } };
    expect(parseDeepLinkUrl(payload)).toBe('/story/abc-123');
  });

  it('routes digest notification to archive tab', () => {
    const payload = { type: 'digest_ready', data: {} };
    expect(parseDeepLinkUrl(payload)).toBe('/(tabs)/archive');
  });

  it('returns feed for unknown notification types', () => {
    const payload = { type: 'unknown_type', data: {} };
    expect(parseDeepLinkUrl(payload)).toBe('/(tabs)/');
  });

  it('handles missing data gracefully', () => {
    expect(parseDeepLinkUrl(null)).toBe('/(tabs)/');
    expect(parseDeepLinkUrl(undefined)).toBe('/(tabs)/');
  });
});
```

### 5. `lib/__tests__/store.test.ts`

```typescript
describe('useAppStore', () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState?.() ?? {});
  });

  it('setBookmarks adds and removes correctly', () => {
    const { addBookmark, removeBookmark } = useAppStore.getState();
    addBookmark('story-1');
    expect(useAppStore.getState().bookmarks).toContain('story-1');
    removeBookmark('story-1');
    expect(useAppStore.getState().bookmarks).not.toContain('story-1');
  });

  it('signOut clears auth state', () => {
    useAppStore.setState({ isAuthenticated: true, userName: 'Test', userId: 'abc' });
    useAppStore.getState().signOut();
    const state = useAppStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.userName).toBe('');
    expect(state.userId).toBe('');
  });
});
```

---

## Mock Strategy

### External Module Mocks

Create `__mocks__/` directory (or use `jest.mock()` inline):

```typescript
// __mocks__/expo-secure-store.ts
export const getItemAsync = jest.fn().mockResolvedValue(null);
export const setItemAsync = jest.fn().mockResolvedValue(undefined);
export const deleteItemAsync = jest.fn().mockResolvedValue(undefined);

// __mocks__/@supabase/supabase-js.ts
export const createClient = jest.fn(() => ({
  auth: {
    getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: jest.fn().mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } }),
    signOut: jest.fn(),
  },
  from: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  // ... chain all methods needed
}));
```

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Create | `lib/__tests__/digest-config-types.test.ts` | Core parsing tests |
| Create | `lib/__tests__/userPreferences.test.ts` | Normalization tests |
| Create | `lib/__tests__/store.test.ts` | Zustand store tests |
| Create | `features/notifications/__tests__/quietHours.test.ts` | Utility tests |
| Create | `features/notifications/__tests__/deepLinking.test.ts` | Deep link routing tests |
| Create | `__mocks__/expo-secure-store.ts` | Module mock |
| Modify | `package.json` | Add @testing-library/react-native if needed |

---

## Acceptance Criteria

- [ ] `npm test` runs all tests without error
- [ ] All tests in the 5 test files pass
- [ ] `parseDigestConfigFromMessage` has 100% branch coverage
- [ ] `normalizeTopics`, `normalizeChannels`, `normalizeTone` have 100% coverage
- [ ] `isInQuietHours` covers all time boundary edge cases
- [ ] `parseDeepLinkUrl` covers all notification types + null inputs
- [ ] Zustand store tests verify add/remove bookmark and signOut

---

## Coverage Target

Minimum 80% statement coverage on `lib/` utilities. `npm test -- --coverage` to verify.
