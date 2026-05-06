import { useState, useEffect, useCallback, useRef } from "react";

// ─── Crypto Helpers ───────────────────────────────────────────────────────────
const SALT = "SECUREVAULT_SALT_2024";

function hashPassword(password) {
  let hash = 0;
  const str = password + SALT;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash.toString(36);
}

function encrypt(text, key) {
  return btoa(
    text
      .split("")
      .map((c, i) =>
        String.fromCharCode(c.charCodeAt(0) ^ key.charCodeAt(i % key.length))
      )
      .join("")
  );
}

function decrypt(encoded, key) {
  try {
    return atob(encoded)
      .split("")
      .map((c, i) =>
        String.fromCharCode(c.charCodeAt(0) ^ key.charCodeAt(i % key.length))
      )
      .join("");
  } catch {
    return "";
  }
}

function generatePassword(length = 16) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?";
  return Array.from(
    { length },
    () => chars[Math.floor(Math.random() * chars.length)]
  ).join("");
}

function getPasswordStrength(pwd) {
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (pwd.length >= 16) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 2) return { label: "WEAK", level: 1, color: "#ff3366" };
  if (score <= 4) return { label: "FAIR", level: 2, color: "#ffaa00" };
  if (score <= 5) return { label: "GOOD", level: 3, color: "#00ff88" };
  return { label: "STRONG", level: 4, color: "#00f5ff" };
}

// ─── DB Helpers ───────────────────────────────────────────────────────────────
function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem("sv_users") || "{}");
  } catch {
    return {};
  }
}

function saveUsers(users) {
  localStorage.setItem("sv_users", JSON.stringify(users));
}

function loadVault(username, key) {
  const raw = localStorage.getItem(`sv_vault_${username}`);
  if (!raw) return [];
  try {
    return JSON.parse(decrypt(raw, key));
  } catch {
    return [];
  }
}

function saveVault(username, key, entries) {
  localStorage.setItem(
    `sv_vault_${username}`,
    encrypt(JSON.stringify(entries), key)
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 18, color = "currentColor" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

const icons = {
  lock: "M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2zM7 11V7a5 5 0 0110 0v4",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 100 6 3 3 0 000-6z",
  eyeOff:
    "M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24 M1 1l22 22",
  copy: "M8 4H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V8l-4-4H8zM16 4v4h4 M8 12h8 M8 16h5",
  edit: "M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7 M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z",
  trash:
    "M3 6h18 M19 6l-1 14H6L5 6 M8 6V4h8v2 M10 11v6 M14 11v6",
  plus: "M12 5v14 M5 12h14",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16z M21 21l-4.35-4.35",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9",
  key: "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  refresh:
    "M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0114.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0020.49 15",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01",
  globe:
    "M12 2a10 10 0 100 20A10 10 0 0012 2z M2 12h20 M12 2a15.3 15.3 0 010 20 M12 2a15.3 15.3 0 000 20",
  user: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2 M12 11a4 4 0 100-8 4 4 0 000 8z",
  tag: "M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z M7 7h.01",
  zap: "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Share+Tech+Mono&family=Rajdhani:wght@300;400;500;600;700&display=swap');

  :root {
    --bg: #030712;
    --bg2: #0a0f1e;
    --bg3: #0d1526;
    --panel: #0f172a;
    --panel2: #131d35;
    --border: #1e3a5f;
    --border2: #1a3050;
    --neon-cyan: #00f5ff;
    --neon-green: #00ff88;
    --neon-pink: #ff3366;
    --neon-purple: #bf5af2;
    --neon-amber: #ffaa00;
    --neon-blue: #0080ff;
    --text: #e2f0ff;
    --text2: #7aa5c8;
    --text3: #3d6485;
    --font-display: 'Orbitron', monospace;
    --font-mono: 'Share Tech Mono', monospace;
    --font-body: 'Rajdhani', sans-serif;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
    min-height: 100vh;
    overflow-x: hidden;
  }

  .sv-root {
    min-height: 100vh;
    background:
      radial-gradient(ellipse at 20% 20%, rgba(0,245,255,0.04) 0%, transparent 50%),
      radial-gradient(ellipse at 80% 80%, rgba(0,255,136,0.03) 0%, transparent 50%),
      radial-gradient(ellipse at 50% 50%, rgba(0,128,255,0.02) 0%, transparent 70%),
      var(--bg);
  }

  /* ── Grid scanline overlay ── */
  .sv-root::before {
    content: '';
    position: fixed;
    inset: 0;
    background-image:
      linear-gradient(rgba(0,245,255,0.015) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,245,255,0.015) 1px, transparent 1px);
    background-size: 40px 40px;
    pointer-events: none;
    z-index: 0;
  }

  /* ── Auth Screen ── */
  .auth-wrap {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    position: relative;
    z-index: 1;
  }

  .auth-card {
    width: 100%;
    max-width: 440px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 2px;
    padding: 48px 40px;
    position: relative;
    box-shadow:
      0 0 0 1px rgba(0,245,255,0.08),
      0 0 40px rgba(0,245,255,0.05),
      0 0 80px rgba(0,128,255,0.04),
      inset 0 1px 0 rgba(0,245,255,0.1);
    animation: cardIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes cardIn {
    from { opacity: 0; transform: translateY(24px) scale(0.97); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }

  .auth-card::before {
    content: '';
    position: absolute;
    top: 0; left: 20px; right: 20px;
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--neon-cyan), transparent);
    opacity: 0.6;
  }

  .auth-logo {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 32px;
    justify-content: center;
  }

  .auth-logo-icon {
    width: 44px; height: 44px;
    border: 1px solid var(--neon-cyan);
    border-radius: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 16px rgba(0,245,255,0.3), inset 0 0 16px rgba(0,245,255,0.05);
    color: var(--neon-cyan);
  }

  .auth-logo-text {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--neon-cyan);
    text-shadow: 0 0 20px rgba(0,245,255,0.5);
  }

  .auth-title {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.25em;
    color: var(--text2);
    text-transform: uppercase;
    margin-bottom: 28px;
    text-align: center;
  }

  .auth-tabs {
    display: flex;
    border: 1px solid var(--border);
    border-radius: 2px;
    overflow: hidden;
    margin-bottom: 28px;
  }

  .auth-tab {
    flex: 1;
    padding: 10px;
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    border: none;
    cursor: pointer;
    transition: all 0.2s;
    background: transparent;
    color: var(--text3);
  }

  .auth-tab.active {
    background: rgba(0,245,255,0.1);
    color: var(--neon-cyan);
    box-shadow: inset 0 0 12px rgba(0,245,255,0.05);
  }

  .field-label {
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text3);
    margin-bottom: 8px;
    display: block;
  }

  .field-wrap {
    margin-bottom: 18px;
    position: relative;
  }

  .sv-input {
    width: 100%;
    background: var(--bg2);
    border: 1px solid var(--border2);
    border-radius: 2px;
    padding: 12px 16px;
    font-family: var(--font-mono);
    font-size: 14px;
    color: var(--text);
    outline: none;
    transition: all 0.2s;
    letter-spacing: 0.05em;
  }

  .sv-input:focus {
    border-color: var(--neon-cyan);
    box-shadow: 0 0 0 1px rgba(0,245,255,0.15), 0 0 16px rgba(0,245,255,0.08);
  }

  .sv-input::placeholder { color: var(--text3); }

  .sv-input-icon {
    position: relative;
  }
  .sv-input-icon .sv-input { padding-right: 44px; }
  .input-icon-btn {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text3);
    padding: 4px;
    display: flex;
    transition: color 0.2s;
  }
  .input-icon-btn:hover { color: var(--neon-cyan); }

  .btn-primary {
    width: 100%;
    padding: 14px;
    background: linear-gradient(135deg, rgba(0,245,255,0.15), rgba(0,128,255,0.1));
    border: 1px solid var(--neon-cyan);
    border-radius: 2px;
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: var(--neon-cyan);
    cursor: pointer;
    transition: all 0.2s;
    position: relative;
    overflow: hidden;
    box-shadow: 0 0 16px rgba(0,245,255,0.1), inset 0 0 16px rgba(0,245,255,0.03);
  }

  .btn-primary:hover {
    background: linear-gradient(135deg, rgba(0,245,255,0.25), rgba(0,128,255,0.18));
    box-shadow: 0 0 24px rgba(0,245,255,0.2), 0 0 48px rgba(0,245,255,0.1);
    transform: translateY(-1px);
  }

  .btn-primary:active { transform: translateY(0); }

  .btn-primary::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.05), transparent);
  }

  .auth-error {
    background: rgba(255,51,102,0.1);
    border: 1px solid rgba(255,51,102,0.3);
    border-radius: 2px;
    padding: 10px 14px;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--neon-pink);
    margin-bottom: 18px;
    letter-spacing: 0.05em;
  }

  /* ── App Layout ── */
  .app-layout {
    display: flex;
    min-height: 100vh;
    position: relative;
    z-index: 1;
  }

  /* ── Sidebar ── */
  .sidebar {
    width: 260px;
    background: var(--panel);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    position: fixed;
    top: 0; left: 0; bottom: 0;
    z-index: 10;
    box-shadow: 2px 0 20px rgba(0,0,0,0.5);
  }

  .sidebar-logo {
    padding: 24px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .sidebar-logo-icon {
    width: 36px; height: 36px;
    border: 1px solid var(--neon-cyan);
    border-radius: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--neon-cyan);
    box-shadow: 0 0 12px rgba(0,245,255,0.2), inset 0 0 8px rgba(0,245,255,0.04);
    flex-shrink: 0;
  }

  .sidebar-logo-text {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--neon-cyan);
    text-shadow: 0 0 16px rgba(0,245,255,0.4);
  }

  .sidebar-logo-sub {
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--text3);
    letter-spacing: 0.15em;
    text-transform: uppercase;
  }

  .sidebar-nav {
    flex: 1;
    padding: 16px 12px;
    overflow-y: auto;
  }

  .sidebar-section-title {
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text3);
    padding: 8px 8px 6px;
    margin-top: 8px;
  }

  .cat-btn {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 10px;
    border: none;
    border-radius: 2px;
    background: transparent;
    color: var(--text2);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: all 0.15s;
    text-align: left;
    position: relative;
  }

  .cat-btn:hover { background: rgba(0,245,255,0.05); color: var(--text); }

  .cat-btn.active {
    background: rgba(0,245,255,0.08);
    color: var(--neon-cyan);
    box-shadow: inset 2px 0 0 var(--neon-cyan);
  }

  .cat-btn .cat-count {
    margin-left: auto;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text3);
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 1px;
    padding: 1px 6px;
  }

  .cat-btn.active .cat-count { color: var(--neon-cyan); border-color: rgba(0,245,255,0.2); }

  .sidebar-footer {
    padding: 16px 12px;
    border-top: 1px solid var(--border);
  }

  .user-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    margin-bottom: 8px;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 2px;
  }

  .user-avatar {
    width: 28px; height: 28px;
    background: linear-gradient(135deg, rgba(0,245,255,0.2), rgba(0,128,255,0.2));
    border: 1px solid var(--neon-cyan);
    border-radius: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 700;
    color: var(--neon-cyan);
    flex-shrink: 0;
  }

  .user-info { flex: 1; overflow: hidden; }
  .user-name {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .user-status {
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--neon-green);
    letter-spacing: 0.1em;
  }

  .logout-btn {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 9px;
    background: rgba(255,51,102,0.05);
    border: 1px solid rgba(255,51,102,0.2);
    border-radius: 2px;
    color: rgba(255,51,102,0.7);
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.2s;
  }

  .logout-btn:hover {
    background: rgba(255,51,102,0.1);
    border-color: var(--neon-pink);
    color: var(--neon-pink);
    box-shadow: 0 0 16px rgba(255,51,102,0.1);
  }

  /* ── Main Content ── */
  .main-content {
    margin-left: 260px;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }

  .topbar {
    padding: 20px 28px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 16px;
    background: rgba(10,15,30,0.8);
    backdrop-filter: blur(10px);
    position: sticky;
    top: 0;
    z-index: 5;
  }

  .topbar-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--text);
    text-transform: uppercase;
    flex: 1;
  }

  .topbar-title span { color: var(--neon-cyan); }

  .search-wrap {
    position: relative;
    width: 280px;
  }

  .search-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text3);
    pointer-events: none;
  }

  .search-input {
    width: 100%;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 2px;
    padding: 9px 12px 9px 38px;
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--text);
    outline: none;
    transition: all 0.2s;
    letter-spacing: 0.05em;
  }

  .search-input:focus {
    border-color: var(--neon-cyan);
    box-shadow: 0 0 0 1px rgba(0,245,255,0.1);
  }

  .search-input::placeholder { color: var(--text3); }

  .view-toggle {
    display: flex;
    border: 1px solid var(--border);
    border-radius: 2px;
    overflow: hidden;
  }

  .view-btn {
    padding: 8px 10px;
    background: transparent;
    border: none;
    cursor: pointer;
    color: var(--text3);
    transition: all 0.15s;
    display: flex;
    align-items: center;
  }

  .view-btn.active { background: rgba(0,245,255,0.08); color: var(--neon-cyan); }

  .add-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 16px;
    background: linear-gradient(135deg, rgba(0,255,136,0.15), rgba(0,245,255,0.08));
    border: 1px solid var(--neon-green);
    border-radius: 2px;
    color: var(--neon-green);
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 0 12px rgba(0,255,136,0.1);
  }

  .add-btn:hover {
    box-shadow: 0 0 20px rgba(0,255,136,0.2), 0 0 40px rgba(0,255,136,0.1);
    transform: translateY(-1px);
  }

  /* ── Stats bar ── */
  .stats-bar {
    display: flex;
    gap: 1px;
    padding: 0 28px;
    border-bottom: 1px solid var(--border);
    background: var(--bg2);
  }

  .stat-item {
    padding: 12px 20px;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .stat-num {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
  }

  .stat-label {
    font-family: var(--font-body);
    font-size: 12px;
    color: var(--text3);
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .stat-dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .stat-divider {
    width: 1px;
    background: var(--border);
    margin: 10px 0;
  }

  /* ── Vault Grid / List ── */
  .vault-area {
    padding: 24px 28px;
    flex: 1;
  }

  .vault-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 300px;
    color: var(--text3);
    gap: 12px;
  }

  .vault-empty-icon {
    width: 64px; height: 64px;
    border: 1px solid var(--border);
    border-radius: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.4;
  }

  .vault-empty p {
    font-family: var(--font-display);
    font-size: 12px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .vault-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }

  .vault-list { display: flex; flex-direction: column; gap: 8px; }

  .entry-card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 2px;
    padding: 18px 20px;
    position: relative;
    transition: all 0.2s;
    overflow: hidden;
    animation: entryIn 0.3s ease forwards;
  }

  @keyframes entryIn {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .entry-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 1px;
    opacity: 0;
    transition: opacity 0.2s;
  }

  .entry-card:hover { border-color: rgba(0,245,255,0.2); }
  .entry-card:hover::before { opacity: 1; }

  .entry-card[data-cat="Social"]::before { background: linear-gradient(90deg, transparent, var(--neon-cyan), transparent); }
  .entry-card[data-cat="Finance"]::before { background: linear-gradient(90deg, transparent, var(--neon-green), transparent); }
  .entry-card[data-cat="Work"]::before { background: linear-gradient(90deg, transparent, var(--neon-amber), transparent); }
  .entry-card[data-cat="Email"]::before { background: linear-gradient(90deg, transparent, var(--neon-purple), transparent); }
  .entry-card[data-cat="Shopping"]::before { background: linear-gradient(90deg, transparent, var(--neon-pink), transparent); }
  .entry-card[data-cat="Other"]::before { background: linear-gradient(90deg, transparent, var(--neon-blue), transparent); }

  .entry-header {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 14px;
  }

  .entry-favicon {
    width: 36px; height: 36px;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    flex-shrink: 0;
    text-transform: uppercase;
  }

  .entry-info { flex: 1; overflow: hidden; }
  .entry-name {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.05em;
    color: var(--text);
    margin-bottom: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .entry-url {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .entry-cat-badge {
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    padding: 2px 7px;
    border-radius: 1px;
    flex-shrink: 0;
  }

  .entry-fields { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }

  .entry-field {
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--bg2);
    border: 1px solid var(--border2);
    border-radius: 2px;
    padding: 8px 10px;
  }

  .entry-field-label {
    font-family: var(--font-display);
    font-size: 9px;
    letter-spacing: 0.15em;
    color: var(--text3);
    text-transform: uppercase;
    width: 56px;
    flex-shrink: 0;
  }

  .entry-field-val {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text2);
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    letter-spacing: 0.05em;
  }

  .field-action-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text3);
    padding: 2px;
    transition: color 0.15s;
    display: flex;
    flex-shrink: 0;
  }

  .field-action-btn:hover { color: var(--neon-cyan); }

  .strength-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 14px;
  }

  .strength-segments {
    display: flex;
    gap: 3px;
    flex: 1;
  }

  .strength-seg {
    height: 3px;
    flex: 1;
    border-radius: 1px;
    background: var(--border);
    transition: background 0.3s;
  }

  .strength-label {
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.15em;
    width: 52px;
    text-align: right;
    flex-shrink: 0;
  }

  .entry-actions {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
    border-top: 1px solid var(--border2);
    padding-top: 12px;
  }

  .action-btn {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 6px 10px;
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 2px;
    cursor: pointer;
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--text3);
    transition: all 0.15s;
  }

  .action-btn:hover { color: var(--text); border-color: var(--text3); }

  .action-btn.edit:hover { color: var(--neon-cyan); border-color: var(--neon-cyan); box-shadow: 0 0 8px rgba(0,245,255,0.15); }
  .action-btn.del:hover { color: var(--neon-pink); border-color: var(--neon-pink); box-shadow: 0 0 8px rgba(255,51,102,0.15); }

  /* ── List layout entry ── */
  .entry-list-row {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 2px;
    padding: 14px 18px;
    display: flex;
    align-items: center;
    gap: 16px;
    transition: all 0.15s;
    animation: entryIn 0.25s ease forwards;
  }

  .entry-list-row:hover { border-color: rgba(0,245,255,0.15); }

  .list-name {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.05em;
    color: var(--text);
    width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .list-user {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text2);
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .list-pwd-field {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 200px;
    flex-shrink: 0;
  }

  .list-actions { display: flex; gap: 6px; flex-shrink: 0; }

  /* ── Modal ── */
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(3,7,18,0.85);
    backdrop-filter: blur(6px);
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    animation: fadeIn 0.2s ease;
  }

  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

  .modal-card {
    width: 100%;
    max-width: 520px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 2px;
    box-shadow:
      0 0 0 1px rgba(0,245,255,0.08),
      0 0 60px rgba(0,245,255,0.06),
      0 32px 64px rgba(0,0,0,0.6);
    animation: modalIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    max-height: 90vh;
    overflow-y: auto;
  }

  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.96) translateY(-12px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .modal-card::-webkit-scrollbar { width: 4px; }
  .modal-card::-webkit-scrollbar-track { background: var(--bg); }
  .modal-card::-webkit-scrollbar-thumb { background: var(--border); }

  .modal-header {
    padding: 24px 24px 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
  }

  .modal-title {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--neon-cyan);
    text-shadow: 0 0 12px rgba(0,245,255,0.3);
  }

  .modal-close {
    background: none;
    border: 1px solid var(--border);
    border-radius: 2px;
    width: 30px; height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--text3);
    transition: all 0.15s;
    font-size: 16px;
  }

  .modal-close:hover { border-color: var(--neon-pink); color: var(--neon-pink); }

  .modal-body { padding: 0 24px 24px; }

  .form-row { display: flex; gap: 12px; }
  .form-row .field-wrap { flex: 1; }

  .cat-select {
    width: 100%;
    background: var(--bg2);
    border: 1px solid var(--border2);
    border-radius: 2px;
    padding: 12px 16px;
    font-family: var(--font-mono);
    font-size: 14px;
    color: var(--text);
    outline: none;
    transition: all 0.2s;
    cursor: pointer;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%233d6485' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 12px center;
    padding-right: 36px;
  }

  .cat-select:focus { border-color: var(--neon-cyan); box-shadow: 0 0 0 1px rgba(0,245,255,0.15); }
  .cat-select option { background: var(--panel); }

  .pwd-gen-row {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
  }

  .pwd-gen-row .sv-input { flex: 1; }

  .gen-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 14px;
    background: rgba(191,90,242,0.1);
    border: 1px solid rgba(191,90,242,0.3);
    border-radius: 2px;
    color: var(--neon-purple);
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.2s;
    white-space: nowrap;
  }

  .gen-btn:hover { border-color: var(--neon-purple); box-shadow: 0 0 12px rgba(191,90,242,0.15); }

  .strength-display {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 18px;
  }

  .strength-display .strength-segments { height: 4px; }

  .modal-footer {
    display: flex;
    gap: 10px;
    justify-content: flex-end;
    padding-top: 16px;
    border-top: 1px solid var(--border);
    margin-top: 20px;
  }

  .btn-cancel {
    padding: 10px 20px;
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 2px;
    color: var(--text3);
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.15s;
  }

  .btn-cancel:hover { border-color: var(--text3); color: var(--text); }

  .btn-save {
    padding: 10px 24px;
    background: linear-gradient(135deg, rgba(0,245,255,0.15), rgba(0,128,255,0.1));
    border: 1px solid var(--neon-cyan);
    border-radius: 2px;
    color: var(--neon-cyan);
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 0 12px rgba(0,245,255,0.1);
  }

  .btn-save:hover {
    box-shadow: 0 0 20px rgba(0,245,255,0.2);
    transform: translateY(-1px);
  }

  /* ── Toast ── */
  .toast-wrap {
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 200;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
  }

  .toast {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 2px;
    padding: 12px 16px;
    font-family: var(--font-mono);
    font-size: 12px;
    letter-spacing: 0.05em;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.4);
    animation: toastIn 0.3s cubic-bezier(0.16,1,0.3,1) forwards;
    min-width: 260px;
    pointer-events: auto;
  }

  @keyframes toastIn {
    from { opacity: 0; transform: translateX(20px) scale(0.97); }
    to   { opacity: 1; transform: translateX(0) scale(1); }
  }

  .toast.success { border-color: rgba(0,255,136,0.3); color: var(--neon-green); }
  .toast.info    { border-color: rgba(0,245,255,0.3); color: var(--neon-cyan); }
  .toast.error   { border-color: rgba(255,51,102,0.3); color: var(--neon-pink); }

  .toast-dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .toast.success .toast-dot { background: var(--neon-green); box-shadow: 0 0 6px var(--neon-green); }
  .toast.info    .toast-dot { background: var(--neon-cyan);  box-shadow: 0 0 6px var(--neon-cyan); }
  .toast.error   .toast-dot { background: var(--neon-pink);  box-shadow: 0 0 6px var(--neon-pink); }

  /* Category colors */
  .cat-Social   { color: var(--neon-cyan);   border-color: rgba(0,245,255,0.2);   background: rgba(0,245,255,0.06);   }
  .cat-Finance  { color: var(--neon-green);  border-color: rgba(0,255,136,0.2);   background: rgba(0,255,136,0.06);   }
  .cat-Work     { color: var(--neon-amber);  border-color: rgba(255,170,0,0.2);   background: rgba(255,170,0,0.06);   }
  .cat-Email    { color: var(--neon-purple); border-color: rgba(191,90,242,0.2);  background: rgba(191,90,242,0.06);  }
  .cat-Shopping { color: var(--neon-pink);   border-color: rgba(255,51,102,0.2);  background: rgba(255,51,102,0.06);  }
  .cat-Other    { color: var(--neon-blue);   border-color: rgba(0,128,255,0.2);   background: rgba(0,128,255,0.06);   }

  /* favicon letter colors */
  .fav-Social   { color: var(--neon-cyan);   border-color: rgba(0,245,255,0.2);   }
  .fav-Finance  { color: var(--neon-green);  border-color: rgba(0,255,136,0.2);   }
  .fav-Work     { color: var(--neon-amber);  border-color: rgba(255,170,0,0.2);   }
  .fav-Email    { color: var(--neon-purple); border-color: rgba(191,90,242,0.2);  }
  .fav-Shopping { color: var(--neon-pink);   border-color: rgba(255,51,102,0.2);  }
  .fav-Other    { color: var(--neon-blue);   border-color: rgba(0,128,255,0.2);   }

  /* scrollbar global */
  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: var(--bg); }
  ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--text3); }
`;

// ─── Categories ───────────────────────────────────────────────────────────────
const CATEGORIES = ["All", "Social", "Finance", "Work", "Email", "Shopping", "Other"];

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toasts }) {
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <div className="toast-dot" />
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ─── Strength Bar ─────────────────────────────────────────────────────────────
function StrengthBar({ password }) {
  const s = getPasswordStrength(password || "");
  return (
    <div className="strength-display">
      <div className="strength-segments">
        {[1, 2, 3, 4].map((l) => (
          <div
            key={l}
            className="strength-seg"
            style={{
              background: l <= s.level ? s.color : undefined,
              boxShadow: l <= s.level ? `0 0 6px ${s.color}60` : undefined,
            }}
          />
        ))}
      </div>
      <span className="strength-label" style={{ color: s.color }}>
        {password ? s.label : "——"}
      </span>
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function EntryModal({ entry, onClose, onSave }) {
  const [form, setForm] = useState(
    entry || { name: "", url: "", username: "", password: "", notes: "", category: "Other" }
  );
  const [showPwd, setShowPwd] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">{entry ? "Edit Entry" : "New Entry"}</div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="field-wrap">
            <label className="field-label">Site / App Name</label>
            <input className="sv-input" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. GitHub" />
          </div>
          <div className="form-row">
            <div className="field-wrap">
              <label className="field-label">URL</label>
              <input className="sv-input" value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="https://..." />
            </div>
            <div className="field-wrap">
              <label className="field-label">Category</label>
              <select className="cat-select" value={form.category} onChange={(e) => set("category", e.target.value)}>
                {CATEGORIES.filter((c) => c !== "All").map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="field-wrap">
            <label className="field-label">Username / Email</label>
            <input className="sv-input" value={form.username} onChange={(e) => set("username", e.target.value)} placeholder="user@example.com" />
          </div>
          <div className="field-wrap">
            <label className="field-label">Password</label>
            <div className="pwd-gen-row">
              <div className="sv-input-icon" style={{ flex: 1 }}>
                <input
                  className="sv-input"
                  type={showPwd ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  placeholder="Enter or generate..."
                />
                <button className="input-icon-btn" onClick={() => setShowPwd((v) => !v)}>
                  <Icon d={showPwd ? icons.eyeOff : icons.eye} size={15} />
                </button>
              </div>
              <button className="gen-btn" onClick={() => set("password", generatePassword())}>
                <Icon d={icons.zap} size={12} />
                Generate
              </button>
            </div>
            <StrengthBar password={form.password} />
          </div>
          <div className="field-wrap">
            <label className="field-label">Notes</label>
            <textarea
              className="sv-input"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Optional notes..."
              rows={3}
              style={{ resize: "vertical", fontFamily: "var(--font-mono)", fontSize: 13 }}
            />
          </div>
          <div className="modal-footer">
            <button className="btn-cancel" onClick={onClose}>Cancel</button>
            <button
              className="btn-save"
              onClick={() => {
                if (!form.name || !form.password) return;
                onSave({ ...form, id: entry?.id || Date.now().toString() });
              }}
            >
              {entry ? "Update" : "Save Entry"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Entry Card (Grid) ────────────────────────────────────────────────────────
function EntryCard({ entry, encKey, onEdit, onDelete, addToast }) {
  const [showPwd, setShowPwd] = useState(false);
  const pwd = decrypt(entry.password, encKey);
  const s = getPasswordStrength(pwd);

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text).catch(() => {});
    addToast(`${label} copied`, "success");
  };

  return (
    <div className="entry-card" data-cat={entry.category}>
      <div className="entry-header">
        <div className={`entry-favicon fav-${entry.category}`}>{entry.name.charAt(0)}</div>
        <div className="entry-info">
          <div className="entry-name">{entry.name}</div>
          <div className="entry-url">{entry.url || "—"}</div>
        </div>
        <span className={`entry-cat-badge cat-${entry.category}`}>{entry.category}</span>
      </div>

      <div className="entry-fields">
        <div className="entry-field">
          <span className="entry-field-label">User</span>
          <span className="entry-field-val">{entry.username || "—"}</span>
          {entry.username && (
            <button className="field-action-btn" onClick={() => copyText(entry.username, "Username")}>
              <Icon d={icons.copy} size={13} />
            </button>
          )}
        </div>
        <div className="entry-field">
          <span className="entry-field-label">Pass</span>
          <span className="entry-field-val" style={{ letterSpacing: showPwd ? "0.05em" : "0.3em" }}>
            {showPwd ? pwd : "•".repeat(Math.min(pwd.length, 12))}
          </span>
          <button className="field-action-btn" onClick={() => setShowPwd((v) => !v)}>
            <Icon d={showPwd ? icons.eyeOff : icons.eye} size={13} />
          </button>
          <button className="field-action-btn" onClick={() => copyText(pwd, "Password")}>
            <Icon d={icons.copy} size={13} />
          </button>
        </div>
      </div>

      <div className="strength-bar">
        <div className="strength-segments">
          {[1, 2, 3, 4].map((l) => (
            <div key={l} className="strength-seg" style={{ background: l <= s.level ? s.color : undefined }} />
          ))}
        </div>
        <span className="strength-label" style={{ color: s.color, fontSize: 9 }}>{s.label}</span>
      </div>

      <div className="entry-actions">
        <button className="action-btn edit" onClick={() => onEdit(entry)}>
          <Icon d={icons.edit} size={11} />Edit
        </button>
        <button className="action-btn del" onClick={() => onDelete(entry.id)}>
          <Icon d={icons.trash} size={11} />Delete
        </button>
      </div>
    </div>
  );
}

// ─── Entry Row (List) ─────────────────────────────────────────────────────────
function EntryRow({ entry, encKey, onEdit, onDelete, addToast }) {
  const [showPwd, setShowPwd] = useState(false);
  const pwd = decrypt(entry.password, encKey);
  const s = getPasswordStrength(pwd);

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text).catch(() => {});
    addToast(`${label} copied`, "success");
  };

  return (
    <div className="entry-list-row">
      <div className={`entry-favicon fav-${entry.category}`} style={{ width: 32, height: 32, fontSize: 11 }}>
        {entry.name.charAt(0)}
      </div>
      <div className="list-name">{entry.name}</div>
      <div className="list-user">{entry.username || "—"}</div>
      <div className="list-pwd-field">
        <span
          className="entry-field-val"
          style={{ letterSpacing: showPwd ? "0.05em" : "0.3em", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text2)" }}
        >
          {showPwd ? pwd : "•".repeat(Math.min(pwd.length, 10))}
        </span>
        <button className="field-action-btn" onClick={() => setShowPwd((v) => !v)}>
          <Icon d={showPwd ? icons.eyeOff : icons.eye} size={13} />
        </button>
        <button className="field-action-btn" onClick={() => copyText(pwd, "Password")}>
          <Icon d={icons.copy} size={13} />
        </button>
      </div>
      <span className={`entry-cat-badge cat-${entry.category}`} style={{ fontSize: 8 }}>{entry.category}</span>
      <div style={{ display: "flex", gap: 4, marginLeft: 8 }}>
        <span className="strength-seg" style={{ width: 40, height: 3, borderRadius: 1, background: s.color, display: "block", boxShadow: `0 0 4px ${s.color}80` }} />
        <span style={{ fontFamily: "var(--font-display)", fontSize: 8, color: s.color, letterSpacing: "0.1em" }}>{s.label}</span>
      </div>
      <div className="list-actions">
        <button className="action-btn edit" onClick={() => onEdit(entry)}>
          <Icon d={icons.edit} size={11} />
        </button>
        <button className="action-btn del" onClick={() => onDelete(entry.id)}>
          <Icon d={icons.trash} size={11} />
        </button>
      </div>
    </div>
  );
}

// ─── Auth Screen ──────────────────────────────────────────────────────────────
function AuthScreen({ onLogin }) {
  const [tab, setTab] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");

  const submit = () => {
    setError("");
    if (!username.trim() || !password) { setError("All fields are required."); return; }
    const users = loadUsers();

    if (tab === "login") {
      const u = users[username.toLowerCase()];
      if (!u || u.hash !== hashPassword(password)) { setError("Invalid credentials."); return; }
      onLogin(username.toLowerCase(), hashPassword(password + username.toLowerCase()));
    } else {
      if (password !== confirm) { setError("Passwords do not match."); return; }
      if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
      if (users[username.toLowerCase()]) { setError("Username already exists."); return; }
      users[username.toLowerCase()] = { hash: hashPassword(password) };
      saveUsers(users);
      onLogin(username.toLowerCase(), hashPassword(password + username.toLowerCase()));
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">
            <Icon d={icons.shield} size={22} />
          </div>
          <div>
            <div className="auth-logo-text">SECUREVAULT</div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text3)", letterSpacing: "0.2em" }}>
              ENCRYPTED PASSWORD MANAGER
            </div>
          </div>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab ${tab === "login" ? "active" : ""}`} onClick={() => { setTab("login"); setError(""); }}>
            Login
          </button>
          <button className={`auth-tab ${tab === "register" ? "active" : ""}`} onClick={() => { setTab("register"); setError(""); }}>
            Register
          </button>
        </div>

        {error && <div className="auth-error">⚠ {error}</div>}

        <div className="field-wrap">
          <label className="field-label">Username</label>
          <input className="sv-input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="agent_zero" />
        </div>

        <div className="field-wrap">
          <label className="field-label">Master Password</label>
          <div className="sv-input-icon">
            <input
              className="sv-input"
              type={showPwd ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="••••••••••••"
            />
            <button className="input-icon-btn" onClick={() => setShowPwd((v) => !v)}>
              <Icon d={showPwd ? icons.eyeOff : icons.eye} size={15} />
            </button>
          </div>
        </div>

        {tab === "register" && (
          <>
            <StrengthBar password={password} />
            <div className="field-wrap">
              <label className="field-label">Confirm Password</label>
              <input
                className="sv-input"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="••••••••••••"
              />
            </div>
          </>
        )}

        <button className="btn-primary" onClick={submit}>
          {tab === "login" ? "⟶  Access Vault" : "⟶  Create Vault"}
        </button>

        <div style={{ marginTop: 20, textAlign: "center", fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text3)", letterSpacing: "0.1em", lineHeight: 1.6 }}>
          Your vault is encrypted locally.<br />
          Master password never leaves your device.
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function SecureVault() {
  const [session, setSession] = useState(null); // { username, encKey }
  const [entries, setEntries] = useState([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const [modalEntry, setModalEntry] = useState(null); // null = closed, false = new, obj = edit
  const [toasts, setToasts] = useState([]);
  const toastRef = useRef(0);

  const addToast = useCallback((msg, type = "info") => {
    const id = ++toastRef.current;
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  // Load vault on login
  useEffect(() => {
    if (!session) return;
    const loaded = loadVault(session.username, session.encKey);
    setEntries(loaded);
  }, [session]);

  // Persist vault on change
  useEffect(() => {
    if (!session) return;
    saveVault(session.username, session.encKey, entries);
  }, [entries, session]);

  const handleLogin = (username, encKey) => {
    setSession({ username, encKey });
    setEntries([]);
  };

  const handleLogout = () => {
    setSession(null);
    setEntries([]);
    setActiveCategory("All");
    setSearch("");
  };

  const saveEntry = (form) => {
    const encrypted = {
      ...form,
      password: encrypt(form.password, session.encKey),
    };
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.id === encrypted.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = encrypted;
        addToast("Entry updated", "success");
        return next;
      }
      addToast("Entry saved", "success");
      return [...prev, encrypted];
    });
    setModalEntry(null);
  };

  const deleteEntry = (id) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    addToast("Entry deleted", "error");
  };

  const openEdit = (entry) => {
    // Decrypt password for editing
    const decrypted = { ...entry, password: decrypt(entry.password, session.encKey) };
    setModalEntry(decrypted);
  };

  if (!session) {
    return (
      <>
        <style>{styles}</style>
        <div className="sv-root">
          <AuthScreen onLogin={handleLogin} />
        </div>
        <Toast toasts={toasts} />
      </>
    );
  }

  // Filter
  const filtered = entries.filter((e) => {
    const catMatch = activeCategory === "All" || e.category === activeCategory;
    const q = search.toLowerCase();
    const searchMatch = !q || e.name.toLowerCase().includes(q) || e.username?.toLowerCase().includes(q) || e.url?.toLowerCase().includes(q);
    return catMatch && searchMatch;
  });

  // Stats
  const totalWeak = entries.filter((e) => {
    const pwd = decrypt(e.password, session.encKey);
    return getPasswordStrength(pwd).level === 1;
  }).length;

  const catCounts = CATEGORIES.reduce((acc, c) => {
    acc[c] = c === "All" ? entries.length : entries.filter((e) => e.category === c).length;
    return acc;
  }, {});

  return (
    <>
      <style>{styles}</style>
      <div className="sv-root">
        <div className="app-layout">
          {/* Sidebar */}
          <aside className="sidebar">
            <div className="sidebar-logo">
              <div className="sidebar-logo-icon">
                <Icon d={icons.shield} size={18} />
              </div>
              <div>
                <div className="sidebar-logo-text">SECUREVAULT</div>
                <div className="sidebar-logo-sub">v2.0 · Encrypted</div>
              </div>
            </div>

            <nav className="sidebar-nav">
              <div className="sidebar-section-title">Vault</div>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`cat-btn ${activeCategory === cat ? "active" : ""}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  <Icon d={cat === "All" ? icons.grid : cat === "Social" ? icons.globe : cat === "Finance" ? icons.zap : cat === "Work" ? icons.tag : cat === "Email" ? icons.user : cat === "Shopping" ? icons.key : icons.lock} size={14} />
                  {cat}
                  <span className="cat-count">{catCounts[cat]}</span>
                </button>
              ))}
            </nav>

            <div className="sidebar-footer">
              <div className="user-row">
                <div className="user-avatar">{session.username.charAt(0).toUpperCase()}</div>
                <div className="user-info">
                  <div className="user-name">{session.username}</div>
                  <div className="user-status">● SECURE</div>
                </div>
              </div>
              <button className="logout-btn" onClick={handleLogout}>
                <Icon d={icons.logout} size={12} />
                Logout
              </button>
            </div>
          </aside>

          {/* Main */}
          <main className="main-content">
            {/* Topbar */}
            <div className="topbar">
              <div className="topbar-title">
                <span>{activeCategory}</span> Vault
              </div>
              <div className="search-wrap">
                <div className="search-icon"><Icon d={icons.search} size={14} /></div>
                <input className="search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search entries..." />
              </div>
              <div className="view-toggle">
                <button className={`view-btn ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")}>
                  <Icon d={icons.grid} size={14} />
                </button>
                <button className={`view-btn ${viewMode === "list" ? "active" : ""}`} onClick={() => setViewMode("list")}>
                  <Icon d={icons.list} size={14} />
                </button>
              </div>
              <button className="add-btn" onClick={() => setModalEntry(false)}>
                <Icon d={icons.plus} size={14} />
                New Entry
              </button>
            </div>

            {/* Stats */}
            <div className="stats-bar">
              <div className="stat-item">
                <div className="stat-dot" style={{ background: "var(--neon-cyan)", boxShadow: "0 0 6px var(--neon-cyan)" }} />
                <div>
                  <div className="stat-num" style={{ color: "var(--neon-cyan)" }}>{entries.length}</div>
                  <div className="stat-label">Total Entries</div>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item">
                <div className="stat-dot" style={{ background: "var(--neon-green)", boxShadow: "0 0 6px var(--neon-green)" }} />
                <div>
                  <div className="stat-num" style={{ color: "var(--neon-green)" }}>{entries.length - totalWeak}</div>
                  <div className="stat-label">Strong Passwords</div>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item">
                <div className="stat-dot" style={{ background: "var(--neon-pink)", boxShadow: "0 0 6px var(--neon-pink)" }} />
                <div>
                  <div className="stat-num" style={{ color: "var(--neon-pink)" }}>{totalWeak}</div>
                  <div className="stat-label">Weak Passwords</div>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item">
                <div className="stat-dot" style={{ background: "var(--neon-amber)", boxShadow: "0 0 6px var(--neon-amber)" }} />
                <div>
                  <div className="stat-num" style={{ color: "var(--neon-amber)" }}>{CATEGORIES.filter((c) => c !== "All" && catCounts[c] > 0).length}</div>
                  <div className="stat-label">Categories Used</div>
                </div>
              </div>
            </div>

            {/* Vault area */}
            <div className="vault-area">
              {filtered.length === 0 ? (
                <div className="vault-empty">
                  <div className="vault-empty-icon">
                    <Icon d={icons.lock} size={28} color="var(--text3)" />
                  </div>
                  <p>{search ? "No entries match your search" : "Your vault is empty"}</p>
                  {!search && (
                    <button className="add-btn" onClick={() => setModalEntry(false)}>
                      <Icon d={icons.plus} size={14} />Add First Entry
                    </button>
                  )}
                </div>
              ) : viewMode === "grid" ? (
                <div className="vault-grid">
                  {filtered.map((e) => (
                    <EntryCard
                      key={e.id}
                      entry={e}
                      encKey={session.encKey}
                      onEdit={openEdit}
                      onDelete={deleteEntry}
                      addToast={addToast}
                    />
                  ))}
                </div>
              ) : (
                <div className="vault-list">
                  {filtered.map((e) => (
                    <EntryRow
                      key={e.id}
                      entry={e}
                      encKey={session.encKey}
                      onEdit={openEdit}
                      onDelete={deleteEntry}
                      addToast={addToast}
                    />
                  ))}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Modal */}
      {modalEntry !== null && (
        <EntryModal
          entry={modalEntry || null}
          onClose={() => setModalEntry(null)}
          onSave={saveEntry}
        />
      )}

      <Toast toasts={toasts} />
    </>
  );
}
