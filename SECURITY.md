# Security Policy — HUNT Platform

**Version:** 2.4.0  
**Effective Date:** November 2026  
**Standard Compliance:** OWASP Top 10:2025, OWASP ASVS 5.0 (Level 2), NIST SP 800-63B  

---

## 1. Security Architecture & Philosophy

HUNT (`hunt:://debug`) is a gamified programming learning and debugging platform. Because users write, test, and submit programming code across C, C++, Java, and Python, **security is built as a core requirement into every architectural tier**:

1. **Zero Server-Side Remote Code Execution (RCE):**  
   Arbitrary user code is **never** executed on production application servers, background daemon processes, or inside privileged host containers. Code execution is handled by an isolated, deterministic browser-side virtual simulator (`compiler-simulator.js`) with strict memory and payload bounds (64 KB maximum source buffer).
2. **Untrusted Client Boundary:**  
   All browser data (`localStorage`, URL parameters, user input fields, and network payloads) is treated as untrusted. Client-side anti-tampering checksums (FNV-1a 32-bit) detect manual parameter manipulation, and rewards are strictly validated.
3. **Cryptographic Password Security:**  
   Passwords are never stored in plaintext. They are salted using 16 bytes of cryptographically secure random values and derived using PBKDF2 with SHA-256 over 100,000 iterations.
4. **Context-Aware Output Encoding:**  
   All dynamically rendered user data (`player.name`, `leaderboard` entries, error messages) is rigorously escaped using HTML entity encoding to prevent Cross-Site Scripting (XSS).
5. **Defense in Depth (CSP & HTTP Security Headers):**  
   A strict Content Security Policy (CSP) restricts script, frame, object, and style sources.

---

## 2. Reporting a Vulnerability

We welcome responsible security disclosures from developers, researchers, and students. If you discover a vulnerability or security defect in HUNT, please report it immediately:

- **Security Email:** [security@huntdebug.io](mailto:security@huntdebug.io)
- **Response SLA:** Initial acknowledgment within 24 hours.
- **Triage & Status Updates:** Every 48 hours until remediation is deployed.

### Disclosure Guidelines (Safe Harbor)
To ensure safe harbor protection under our responsible disclosure program:
- Provide detailed reproduction steps or a minimal proof of concept (PoC).
- Do not exploit the vulnerability beyond what is necessary to prove its existence.
- Do not access, modify, or destroy another user's account or private data.
- Allow our DevSecOps engineering team a reasonable window (up to 30 days) to deploy a fix before public disclosure.

---

## 3. Scope & Threat Boundaries

### In Scope
- Client-side virtual compiler simulator (`src/game/compiler-simulator.js`)
- Authentication, credential hashing, and session management (`src/game/auth.js`)
- Progress, XP, coins, and anti-tamper state verification (`src/game/engine.js`, `src/game/player.js`)
- DOM injection, reflected/stored XSS, and template security across all views (`src/pages/*`)
- Dependency vulnerabilities in npm production packages (`package.json`)
- Content Security Policy (CSP) implementation (`index.html`)

### Out of Scope
- Distributed Denial of Service (DDoS) against CDN edge servers (Cloudflare/Fastly)
- Physical access attacks against the user's unlocked workstation
- Social engineering or phishing attempts against project maintainers

---

## 4. Remediation Service Level Agreements (SLAs)

| Severity | Definition | Initial Response | Patch Target |
| :--- | :--- | :--- | :--- |
| **Critical** | RCE, Stored XSS affecting all users, credential exposure | < 12 Hours | < 24 Hours |
| **High** | Session hijacking, auth bypass, high-impact state manipulation | < 24 Hours | < 7 Days |
| **Medium** | ReDoS in code parser, minor CSRF, self-XSS | < 48 Hours | < 14 Days |
| **Low** | Informational leaks, UI redressing edge-cases | < 72 Hours | < 30 Days |

---

## 5. Security Verification & Auditing

All releases must pass our automated security suite (`node scripts/security-tests.js`) and pass `npm audit` with 0 high/critical vulnerabilities prior to production deployment.
