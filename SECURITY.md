# Security and privacy

This is a public RC1 source snapshot, not an independently audited security product. Report security issues privately via GitHub's vulnerability reporting feature when available; do not include tokens, real records, credentials, or personal URLs in public issues. Use a minimal synthetic reproduction. If private reporting is unavailable, request a private contact channel without posting details.

- Self-hosted sync stores records in the operator's D1 database; server-readable, not end-to-end encrypted. Use only trusted accounts/devices. Back up records, protect the cloud account, keep logging of bodies disabled, and review deployment permissions. Do not expose real backups or credentials.
- A reusable, random personal login key authenticates to an independent HTTPS origin; never publish it or shorten it to a memorable string. The service issues expiring sessions. Keep secrets in a local password manager. On lost access/compromise, revoke affected sessions and rotate the account key administratively.
- Android native external model calls occur only when configured. The provider may charge and process data; review outgoing content. Keep model API keys out of source, logs and screenshots.
- Research links and sample schedules are examples, not guarantees of correctness or professional advice. Upgrade carefully; verify old backups and signatures. A temporary demo signature cannot be used for ongoing official updates.
