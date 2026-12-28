# Changelog

## 0.1.4

- Refresh the package provenance from the current source history. Node behavior, credentials and workflow compatibility are unchanged.

## 0.1.3

- Schedurly Trigger matches webhook subscriptions by scope without exposing destination URLs.
- The package homepage is https://schedurly.com.

## 0.1.2

- Requests go to `https://api.schedurly.com/v1` directly instead of through `schedurly.com/api/v1`.
- IDs taken from API responses are encoded before they are used in a request path.

## 0.1.1

- Published from GitHub Actions with npm provenance.

## 0.1.0

- Schedurly node: create, get, list and cancel posts; upload and list media; list channels, publishing options, Pinterest boards and analytics; get account.
- Schedurly Trigger: start workflows when a post is published or fails, with signed webhooks.
