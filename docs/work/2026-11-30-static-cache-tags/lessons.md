# Lessons — static-cache-tags

- In the build table, dynamic-segment routes print the group row without a symbol and `●`/`ƒ` on the child rows: check staticness with `npm run build 2>&1 | grep 'ƒ /\[locale\]'`, not by reading the group rows.
- On a static route, `x-nextjs-cache: HIT` still appears under Draft Mode: judge the draft render by `Cache-Control: private, no-store` and stega in the HTML, sending `__prerender_bypass` as an explicit `Cookie:` header (curl's jar did not send the Secure/Partitioned cookie over http://localhost).
- `npm run lint` runs `prettier --check .` over untracked files too: format the ledger and packet in `docs/work/` before the gate.
