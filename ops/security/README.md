# Archive response headers

`response-headers.json` is the reviewed policy for **wiki.minseong.co.kr only**.
It is deployment input for a future response-header rule at the serving CDN;
committing this file does not activate HTTP headers on GitHub Pages.

The public CNAME currently points directly to `joowon1111.github.io`.
GitHub Pages does not expose custom response-header configuration. No connected
CDN administration capability is available in this session. Keep the existing
Pages deployment and DNS until an authorized CDN configuration can be applied.
Do not publish an inert `_headers` file or simulate these headers with meta tags.

Once the host is served through a configurable CDN, set each response header
from the JSON policy, scoped to this exact hostname. Preserve other response
headers and existing redirects. Use `set`, rather than appending duplicate CSP
headers. Apply on successful and error responses. The policy preserves the
archive's same-origin 3D and Sasang frames. HSTS intentionally omits
`includeSubDomains` and `preload`, so this change does not commit other hosts
to HTTPS or register a long-lived browser preload entry.

The HTML template currently applies CSP and Referrer-Policy through supported
meta mechanisms. Its script policy allows same-origin scripts and the theme's
existing inline code, and blocks third-party script sources. `unsafe-inline`
remains necessary for existing content and theme initialization; this is not a
nonce-based policy. HSTS, nosniff and framing restrictions must be sent as real
HTTP response headers.

After applying at the edge, verify an ordinary GET (not only HEAD) to the home
page, a nested article, a standalone viewer, and a missing URL. Confirm the five
headers, HTTPS redirects, ordinary search, mobile navigation, 3D map, Sasang
explorer and absence of CSP violations. Run the browser check against production:

```sh
ARCHIVE_TEST_BASE=https://wiki.minseong.co.kr node tools/check_agent_readiness.cjs
```

Relevant platform references:
- https://github.com/orgs/community/discussions/54257
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
