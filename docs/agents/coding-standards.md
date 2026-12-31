# Coding standards

## Shared visual identity

The app must use one shared visual identity across pages and features.

1. Before adding, restyling or refactoring UI, find every use of the same visual pattern across the app, including separate copies.
2. Reuse shared styles, design tokens and UI modules. Keep common styling and interaction rules in one Module with a small Interface; keep feature-specific data and rules in its callers.
3. Change the shared implementation and migrate all matching uses in the same change. Completion means every matching use follows the shared pattern, or the user has approved an exception.
4. Keep deliberate variants and needed behavior, such as single versus multiple selection, within the shared visual system. Use shared variants rather than page-specific style copies.
5. Check affected uses on desktop and mobile, including keyboard access, focus, disabled and error states.
