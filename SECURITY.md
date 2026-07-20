# Security Policy

## Supported versions

Security fixes are applied to the latest revision of `main`. No released version currently has a long-term support commitment.

## Reporting a vulnerability

Do not open a public issue for vulnerabilities involving microphone capture, local-file exposure, browser permission bypasses, code execution, or personal-data exposure. Use GitHub's private vulnerability reporting. If it is unavailable, contact the maintainer through the email listed on the `seifip` GitHub profile without exploit details in the first message.

Include affected versions, impact, reproduction steps, and proposed remediation. Please allow a reasonable remediation window before public disclosure.

## Security boundaries

- Microphone recording must require an explicit user action and browser permission.
- Uploaded audio is processed locally; do not add an upload or analytics path without clear disclosure and consent.
- Shengpu does not require accounts, credentials, browser extensions, or remote APIs.
- Treat decoded audio, filenames, and media metadata as untrusted input.
