# Threat Model — HUNT Platform

**Methodology:** STRIDE (Microsoft Threat Modeling Framework)  
**Standard Alignment:** OWASP ASVS 5.0, NIST SP 800-154  
**Date:** November 2026  

---

## 1. System Overview & Trust Boundaries

The HUNT architecture separates user interactions, runtime simulation, persistent game state, and network communication across four distinct trust boundaries:

```mermaid
graph TD
    subgraph UntrustedZone ["Untrusted Boundary: Client Browser & User Input"]
        UI["User Keyboard / Code Editor / Form Inputs"]
        DevTools["Browser DevTools / LocalStorage Tampering"]
    end

    subgraph AppBoundary ["Application Security Boundary"]
        InputSanitizer["Regex Input Validator (3-20 Chars)"]
        CryptoSubsystem["Web Crypto PBKDF2 (SHA-256, 100k iters)"]
        OutputEncoder["HTML Entity Encoder (escapeHtml)"]
        Simulator["Virtual Compiler Simulator (64KB Ceiling)"]
        IntegrityEngine["Anti-Tamper FNV-1a Checksum"]
    end

    subgraph StorageBoundary ["Storage Boundary"]
        LocalStore["Browser LocalStorage (Encrypted Hashes + Stats)"]
    end

    subgraph NetworkBoundary ["Network / CDN Boundary"]
        ViteDevServer["Vite Static Server / Localhost"]
        GoogleFonts["Google Fonts CDN (Geist, JetBrains Mono)"]
        TailwindCDN["Tailwind CDN"]
    end

    UI -->|Raw String Input| InputSanitizer
    InputSanitizer -->|Sanitized Credentials| CryptoSubsystem
    InputSanitizer -->|Bounded Source Code <= 64KB| Simulator
    CryptoSubsystem -->|Salted PBKDF2 Hash| LocalStore
    IntegrityEngine -->|State Checksum Verification| LocalStore
    DevTools -.->|Attempted Storage Modification| LocalStore
    LocalStore -->|Integrity Verified State| IntegrityEngine
    Simulator -->|Diagnostic Results| OutputEncoder
    OutputEncoder -->|Neutralized DOM Elements| UI
    ViteDevServer -->|Static JS/CSS Modules| UI
    GoogleFonts -->|Web Fonts| UI
    TailwindCDN -->|Styles| UI
```

---

## 2. Threat Actors & Motivations

1. **Script Kiddie / Cheater:**  
   - *Motivation:* Artificially inflate leaderboard rank, unlock all achievements, boost XP without solving challenges.  
   - *Vector:* Direct modification of `localStorage.hunt_player_*` in DevTools, repetitive answer spamming.
2. **Malicious Hunter (XSS Attacker):**  
   - *Motivation:* Inject malicious JavaScript via custom usernames or code payloads to hijack sessions or deface the leaderboard.  
   - *Vector:* Inserting `<script>` or `<img onerror=...>` tags into username or code fields.
3. **Malicious Actor (DoS / System Crasher):**  
   - *Motivation:* Freeze victim browser sessions or cause high CPU consumption.  
   - *Vector:* Pasting 10MB source files or regex-exploiting patterns into the code editor.
4. **Credential Harvester:**  
   - *Motivation:* Guess user passwords via automated dictionary attacks or read credentials stored in shared machines.  
   - *Vector:* Automated login brute-forcing, inspecting unencrypted storage keys.

---

## 3. STRIDE Threat Analysis

### 3.1 Spoofing (Identity Impersonation)
- **Threat:** An attacker claims another user's username or submits requests posing as a top-ranked player.
- **Vulnerability:** Unauthenticated or weak account assignment.
- **Mitigation:**
  - Case-insensitive uniqueness enforcement in account registry (`getAccountsRegistry`).
  - Passwords validated against unique salt + PBKDF2 hash.
  - Active session requires matching `token` and unexpired timestamp (`expiresAt`, 24h TTL).

### 3.2 Tampering (Data Manipulation)
- **Threat:** Modifying `localStorage` to grant 1,000,000 XP or all 50 achievements without solving challenges.
- **Vulnerability:** Unverified client-side storage keys.
- **Mitigation:**
  - **FNV-1a 32-bit Checksum:** Every player state object embeds an integrity hash computed over `name`, `joinDate`, `completedMissions.length`, `xp`, and `coins`.
  - Upon loading, if `_integrity` does not match, the game engine logs a security alert and clamps stats to verified upper boundaries.
  - Single-solve reward gating: `player.completedMissions.includes(challenge.id)` prevents duplicate XP on replay.

### 3.3 Repudiation (Disavowal of Action)
- **Threat:** User disputes game actions or diagnostic results.
- **Mitigation:**
  - Deterministic test cases in challenge definitions (`challenges.js`).
  - Structured simulation results return explicit exit codes, execution times, and diagnostic error reports.

### 3.4 Information Disclosure (Data Leakage)
- **Threat:** Leaking user passwords, API keys, or private system paths.
- **Mitigation:**
  - **Zero Server-Side Secrets:** Platform requires zero hardcoded server credentials in frontend code.
  - Passwords stored strictly as PBKDF2 derivations (100,000 rounds) with 16-byte random salts.
  - No sensitive database keys, tokens, or environment secrets included in client bundles.

### 3.5 Denial of Service (Resource Starvation)
- **Threat:** Attacker pastes massive 50MB files into the code editor to trigger browser tab crash or regex catastrophic backtracking.
- **Mitigation:**
  - Strict buffer limit enforced at the entry point of `simulateExecution`: `MAX_CODE_PAYLOAD_BYTES = 64 * 1024` (64 KB).
  - Code normalization replaces comments and trims whitespace with bounded regex patterns.
  - Brute-force login lockout: 5 consecutive failed logins triggers 60-second cooldown.

### 3.6 Elevation of Privilege (Unauthorized Access)
- **Threat:** A standard user skips directly to locked Boss Battles or endgame zones without earning prerequisites.
- **Mitigation:**
  - Zone access gates check `getZoneProgress` and require prerequisite zone completion.
  - Boss battles verify minimum player level before granting rewards.

---

## 4. Threat Model Summary Matrix

| Threat Category | Asset at Risk | Primary Defense | Verification Mechanism |
| :--- | :--- | :--- | :--- |
| **Spoofing** | User Identity / Accounts | Salted PBKDF2 + Session Tokens | Automated Auth Unit Tests |
| **Tampering** | Game XP / Leaderboard | FNV-1a Checksums + Replay Gating | Tamper Detection Tests |
| **Repudiation** | Mission History | Deterministic Simulation Matrix | Compiler Simulator Tests |
| **Info Disclosure** | User Passwords | Zero Plaintext Storage Policy | LocalStorage Inspection Audit |
| **Denial of Service** | Browser Performance | 64KB Buffer Limits + Lockout | Buffer Overflow Rejection Tests |
| **Elevation of Priv** | Bosses & Locked Zones | Level & Prerequisite Validation | Routing & Access Control Rules |
