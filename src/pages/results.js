import { getChallengeById } from '../data/challenges.js';
import { navigate } from '../router.js';
import { createConfetti, formatTime, escapeHtml } from '../utils/helpers.js';

export function render(params) {
    const result = window.__huntLastResult;
    
    // If accessed directly without playing
    if (!result || !result.success) {
        setTimeout(() => navigate('/dashboard'), 0);
        return `<div style="padding:2rem;color:white;text-align:center;">No results found. Redirecting...</div>`;
    }

    const challenge = result.challenge;
    
    // Calculate stars
    let stars = 3;
    if (result.hintsUsed > 0) stars -= 1;
    if (result.timeTaken > 120) stars -= 1; // Arbitrary fast time
    if (stars < 1) stars = 1;

    return `
    <style>
        .results-page {
            min-height: calc(100vh - 60px);
            display: flex;
            justify-content: center;
            align-items: center;
            background: radial-gradient(circle at center, var(--bg-tertiary), var(--bg-primary));
            padding: 2rem;
            color: var(--text-primary);
        }
        
        .results-card {
            background: var(--bg-card);
            border-radius: var(--radius-lg, 16px);
            border: 1px solid var(--accent-primary);
            box-shadow: 0 0 40px rgba(var(--rgb-00ff88), 0.2);
            width: 100%;
            max-width: 600px;
            overflow: hidden;
            animation: slideUp 0.5s ease-out;
        }
        
        @keyframes slideUp {
            from { transform: translateY(50px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
        }
        
        .results-header {
            text-align: center;
            padding: 3rem 2rem 2rem 2rem;
            background: linear-gradient(to bottom, rgba(var(--rgb-4edea3), 0.1), transparent);
            position: relative;
        }
        
        .victory-title {
            font-family: var(--font-display);
            font-size: 2.5rem;
            color: var(--text-heading);
            margin: 0 0 1rem 0;
            text-shadow: 0 0 16px -4px rgba(var(--rgb-4edea3), 0.35);
            animation: pulseText 2s infinite;
        }
        
        @keyframes pulseText {
            0% { text-shadow: 0 0 16px -4px rgba(var(--rgb-4edea3), 0.35); }
            50% { text-shadow: 0 0 20px -2px rgba(var(--rgb-4edea3), 0.6), 0 0 12px rgba(var(--rgb-7bd0ff), 0.4); }
            100% { text-shadow: 0 0 16px -4px rgba(var(--rgb-4edea3), 0.35); }
        }
        
        .stars-container {
            display: flex;
            justify-content: center;
            gap: 1rem;
            margin-bottom: 1rem;
        }
        
        .star {
            font-size: 3rem;
            color: var(--bg-tertiary);
            transition: color 0.5s;
        }
        
        .star.filled {
            color: var(--accent-xp);
            text-shadow: 0 0 15px rgba(var(--rgb-ffdd57), 0.6);
            animation: popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        
        @keyframes popIn {
            0% { transform: scale(0); }
            80% { transform: scale(1.2); }
            100% { transform: scale(1); }
        }

        .stats-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1rem;
            padding: 0 2rem;
        }
        
        .stat-box {
            background: var(--bg-secondary);
            padding: 1rem;
            border-radius: 8px;
            display: flex;
            flex-direction: column;
            align-items: center;
            border: 1px solid var(--bg-tertiary);
        }
        
        .stat-label { font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; }
        .stat-value { font-size: 1.5rem; font-weight: bold; color: var(--text-heading); font-family: var(--font-code); }
        .stat-value.xp { color: var(--accent-xp); }
        .solution-xp-note { display: block; margin-top: 0.35rem; font-size: 0.72rem; font-weight: 500; color: var(--text-secondary, var(--tx-8b949e)); letter-spacing: 0.01em; }
        .stat-value.coins { color: var(--accent-coin); }

        .achievements-section, .level-up-section {
            padding: 1.5rem 2rem;
            border-top: 1px solid var(--bg-tertiary);
            text-align: center;
        }
        
        .level-up-banner {
            background: var(--gradient-secondary);
            color: white;
            padding: 1rem;
            border-radius: 8px;
            font-weight: bold;
            font-size: 1.2rem;
            animation: flash 1s;
        }

        .explanation-section {
            padding: 1.5rem 2rem;
            border-top: 1px solid var(--bg-tertiary);
        }
        
        .explanation-toggle {
            width: 100%;
            background: transparent;
            border: none;
            color: var(--accent-primary);
            font-size: 1rem;
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.5rem 0;
        }
        
        .explanation-content {
            display: none;
            margin-top: 1rem;
            padding: 1rem;
            background: var(--bg-code);
            border-radius: 4px;
            font-size: 0.9rem;
            line-height: 1.5;
        }

        .action-buttons {
            padding: 2rem;
            display: flex;
            gap: 1rem;
            border-top: 1px solid var(--bg-tertiary);
            background: var(--bg-secondary);
        }
        
        .btn {
            flex: 1;
            padding: 1rem;
            border-radius: 8px;
            font-weight: bold;
            cursor: pointer;
            text-align: center;
            text-transform: uppercase;
            border: none;
            transition: all 0.2s;
        }
        
        .btn-primary {
            background: var(--gradient-primary);
            color: var(--bg-primary);
        }
        
        .btn-primary:hover { opacity: 0.9; transform: translateY(-2px); }
        
        .btn-secondary {
            background: transparent;
            border: 1px solid var(--text-muted);
            color: var(--text-primary);
        }
        
        .btn-secondary:hover { background: rgb(var(--ink) / calc(0.1 * var(--ink-k))); }
        
    </style>
    
    <div class="results-page">
        <div class="results-card">
            <div class="results-header">
                <h1 class="victory-title">BUG DEFEATED!</h1>
                <p style="color: var(--text-secondary); margin-bottom: 2rem;">Mission: ${escapeHtml(challenge.title)}</p>
                
                <div class="stars-container">
                    <div class="star" id="star-1">★</div>
                    <div class="star" id="star-2">★</div>
                    <div class="star" id="star-3">★</div>
                </div>
            </div>
            
            <div class="stats-grid">
                <div class="stat-box">
                    <span class="stat-label">XP Earned</span>
                    <span class="stat-value xp">+${result.xpEarned}</span>
                    ${result.solutionViewed && result.xpEarned > 0 ? `<span class="solution-xp-note">Solution viewed — ${result.solutionXpPercent}% XP awarded</span>` : ''}
                </div>
                <div class="stat-box">
                    <span class="stat-label">Coins Earned</span>
                    <span class="stat-value coins">+${result.coinsEarned}</span>
                </div>
                <div class="stat-box">
                    <span class="stat-label">Time Taken</span>
                    <span class="stat-value">${formatTime(result.timeTaken)}</span>
                </div>
                <div class="stat-box">
                    <span class="stat-label">Hints Used</span>
                    <span class="stat-value">${result.hintsUsed} / ${challenge.hints ? challenge.hints.length : 0}</span>
                </div>
            </div>
            
            ${result.leveledUp ? `
            <div class="level-up-section">
                <div class="level-up-banner">
                    🎉 LEVEL UP! You reached Level ${result.newLevel}! 🎉
                </div>
            </div>
            ` : ''}
            
            ${result.achievementsUnlocked && result.achievementsUnlocked.length > 0 ? `
            <div class="achievements-section">
                <h4 style="margin:0 0 1rem 0; color:var(--text-heading);">New Achievements!</h4>
                ${result.achievementsUnlocked.map(a => `
                    <div style="background:var(--bg-tertiary); padding:0.5rem; border-radius:4px; margin-bottom:0.5rem;">
                        🏆 <strong>${a.name}</strong> - ${a.description}
                    </div>
                `).join('')}
            </div>
            ` : ''}
            
            <div class="explanation-section">
                <button class="explanation-toggle" id="btn-explain">
                    What was the bug? <span>▼</span>
                </button>
                <div class="explanation-content" id="explain-content">
                    ${escapeHtml(challenge.explanation) || 'You found the correct solution. Great job!'}
                </div>
            </div>
            
            <div class="action-buttons">
                <button class="btn btn-secondary" id="btn-map">Back to Map</button>
                <button class="btn btn-primary" id="btn-next">Next Mission →</button>
            </div>
        </div>
    </div>
    `;
}

export function init(params) {
    const result = window.__huntLastResult;
    if (!result || !result.success) return;

    createConfetti();

    // Calculate stars
    let stars = 3;
    if (result.hintsUsed > 0) stars -= 1;
    if (result.timeTaken > 120) stars -= 1; 
    if (stars < 1) stars = 1;

    // Animate stars
    setTimeout(() => { document.getElementById('star-1').classList.add('filled'); }, 500);
    if (stars >= 2) setTimeout(() => { document.getElementById('star-2').classList.add('filled'); }, 1000);
    if (stars >= 3) setTimeout(() => { document.getElementById('star-3').classList.add('filled'); }, 1500);

    const btnExplain = document.getElementById('btn-explain');
    const contentExplain = document.getElementById('explain-content');
    
    btnExplain.addEventListener('click', () => {
        if (contentExplain.style.display === 'block') {
            contentExplain.style.display = 'none';
            btnExplain.innerHTML = 'What was the bug? <span>▼</span>';
        } else {
            contentExplain.style.display = 'block';
            btnExplain.innerHTML = 'What was the bug? <span>▲</span>';
        }
    });

    document.getElementById('btn-map').addEventListener('click', () => navigate('/map'));
    document.getElementById('btn-next').addEventListener('click', () => navigate('/map'));
    
    // Clear the result
    window.__huntLastResult = null;
}

export function cleanup() {}
