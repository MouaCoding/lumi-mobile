# RFC-003: External Source Link in Story Detail

**ID:** RFC-003  
**Title:** External Source Link in Story Detail  
**Priority:** Should Have  
**Complexity:** Low  
**Features:** F036  
**Predecessors:** RFC-002 (adds `expo-web-browser` which is reused here)  
**Successors:** RFC-004

---

## Summary

The story detail screen (`app/story/[id].tsx`) shows citations with source domains but provides no way for users to open the original article. This RFC adds a "Read original" button that opens the primary source URL in an in-app browser via `expo-web-browser`. `expo-web-browser` is already installed as part of RFC-002; this RFC just uses it.

---

## Data Available

Each story has citations fetched by `useCitations(storyId)`. Each citation contains:
- `source_url` — the original article URL
- `source_name` — human-readable publication name
- `citation_order` — 1-based ordering

The primary source is `citation_order = 1`. If citations are unavailable, the story row itself may contain a `source_url` column (verify in types.ts).

---

## Technical Approach

### Opening the Browser

```typescript
import * as WebBrowser from 'expo-web-browser';

async function openSourceUrl(url: string) {
  await WebBrowser.openBrowserAsync(url, {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: '#0f3438',   // primary teal
    toolbarColor: '#faf7f4',    // background cream
    showTitle: true,
  });
}
```

### Placement in Story Detail

Add the button in two places:

**1. Header area (primary CTA):**
```
┌─────────────────────────────────────────────────────────┐
│  ← Back                        [Share] [Bookmark]       │
│─────────────────────────────────────────────────────────│
│  [Category pill]                                        │
│  Story Title                                            │
│  ── by Source Name · 4 min read ──                      │
│  [Read original ↗]  ← NEW small text button             │
└─────────────────────────────────────────────────────────┘
```

**2. Citations section (at bottom of each citation row):**
Each citation row in the existing list gets a small `ExternalLink` icon button aligned to the right.

### Citation Row Enhancement

Current citation row layout (from scan):
```
[SourceBadge] Source Name   (domain text)
```

Enhanced:
```
[SourceBadge] Source Name   [↗ icon]
```

The `↗` icon opens that specific citation's `source_url`.

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Modify | `app/story/[id].tsx` | Add "Read original" header button + citation link icons |
| No new files needed | — | `expo-web-browser` already installed from RFC-002 |

---

## UI Specifications

### "Read original" Header Button

```tsx
<Pressable
  onPress={() => openSourceUrl(primaryCitationUrl)}
  className="flex-row items-center gap-1 active:opacity-70"
>
  <Text className="text-sm text-accent font-medium">Read original</Text>
  <ExternalLink size={14} color="#c47c3a" />
</Pressable>
```

- Color: `accent` (`#c47c3a` copper)
- Size: text-sm (14px)
- Icon: `lucide-react-native` `ExternalLink` (already in dependencies)
- Only shown when at least one citation with a URL exists

### Citation Tappability

Make each citation row a `Pressable` that opens the citation URL, instead of just an icon button. This makes the entire row the tap target for better accessibility.

---

## Interaction Tracking

Fire an interaction event when the user opens an external link:

```typescript
trackInteraction({ storyId, type: 'external_link_open', metadata: { url, source: citation.source_name } });
```

This reuses the existing `useTrackInteraction` hook.

---

## Acceptance Criteria

- [ ] "Read original" button appears below the story title when citations exist
- [ ] Tapping opens the primary citation URL in the in-app browser (not the device browser)
- [ ] Each citation row in the citations list is tappable and opens that citation's URL
- [ ] `ExternalLink` icon visible in each citation row
- [ ] If no citations exist, "Read original" button is not rendered
- [ ] URL opening is tracked via `trackInteraction` with type `external_link_open`
- [ ] Haptic feedback on press (`ImpactFeedbackStyle.Light`)

---

## Edge Cases

- Invalid or malformed URL: catch `WebBrowser.openBrowserAsync` error, show `Alert.alert('Could not open link')`
- URL is `null` or `undefined`: button is disabled with reduced opacity, no tap handler
- Very long source names: truncated with `numberOfLines={1}` `ellipsizeMode="tail"`

---

## Dependencies

`expo-web-browser` — installed in RFC-002. No new packages needed.
