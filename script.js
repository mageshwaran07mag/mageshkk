// ═══ GLOBAL ERROR CATCHER ═══
window.onerror = function (msg, url, line) {
  console.error("Global Error: " + msg + "\nURL: " + url + "\nLine: " + line);
  return false;
};

// ═══ GLOBAL STATE ═══
let totalXP = 0, level = 1, streak_val = 0, lang = 'en';
let visitedSecs = new Set(), completedSecs = new Set(), achUnlocked = new Set(), unlockedSecs = new Set([0]);
let isSyncing = false;
const XP_PER_LEVEL = 500;
const secList = ['intro', 'home', 'insert', 'formulas', 'data', 'quiz', 'ach'];

// Determine App Mode (Excel)
const APP_MODE = 'excel';

// ═══ CUSTOM MODAL LOGIC ═══
let cmCallback = null;
function showCM(title, body, icon = '📢', type = 'alert', callback = null) {
  const tEl = document.getElementById('cmTitle');
  const bEl = document.getElementById('cmBody');
  const iEl = document.getElementById('cmIcon');
  if (tEl) tEl.innerHTML = title;
  if (bEl) bEl.innerHTML = body;
  if (iEl) iEl.innerText = icon;
  cmCallback = callback;
  const btns = document.getElementById('cmBtns');
  if (btns) {
    btns.innerHTML = `<button class="btn" onclick="handleCM(true)">OK</button>`;
  }
  const modal = document.getElementById('customModal');
  if (modal) modal.style.display = 'flex';
  setLang(lang);
}

function handleCM(val) {
  const modal = document.getElementById('customModal');
  if (modal) modal.style.display = 'none';
  if (cmCallback) cmCallback(val);
}

// ═══ TIMER LOGIC ═══
let timeLeft = 180, btnTimeLeft = 60, timerInterval = null;
const TIMER_TOTAL = 180;
const BTN_TIMER_TOTAL = 60;

function setCompleteBtnState(enabled) {
  const activeSec = document.querySelector('.sec.on');
  if (!activeSec) return;
  const btns = activeSec.querySelectorAll('.btn-complete');
  btns.forEach(btn => {
    if (enabled) {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.title = '';
      const timerSpan = btn.querySelector('.btn-timer');
      if (timerSpan) timerSpan.remove();
    } else {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.title = 'Please read the content for at least 1 minute before completing.';
      let timerSpan = btn.querySelector('.btn-timer');
      if (!timerSpan) {
        timerSpan = document.createElement('span');
        timerSpan.className = 'btn-timer';
        btn.appendChild(timerSpan);
      }
      timerSpan.innerText = ` (${btnTimeLeft}s)`;
    }
  });
}

function startTimer(seconds = TIMER_TOTAL) {
  stopTimer();
  timeLeft = seconds;
  btnTimeLeft = BTN_TIMER_TOTAL;
  const wrap = document.getElementById('timerWrap');
  if (wrap) {
    wrap.style.display = 'flex';
    wrap.classList.remove('timer-warn');
  }
  setCompleteBtnState(false);
  updateTimerUI();
  timerInterval = setInterval(() => {
    timeLeft--;
    if (btnTimeLeft > 0) {
      btnTimeLeft--;
    }
    updateTimerUI();
    const wrap = document.getElementById('timerWrap');
    if (timeLeft <= 10 && wrap) wrap.classList.add('timer-warn');
    else if (wrap) wrap.classList.remove('timer-warn');

    if (btnTimeLeft <= 0) {
      setCompleteBtnState(true);
    }
    if (timeLeft <= 0) {
      stopTimer();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
  const wrap = document.getElementById('timerWrap');
  if (wrap) wrap.style.display = 'none';
}

function updateTimerUI() {
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  const text = document.getElementById('timerText');
  if (text) text.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

  const activeSec = document.querySelector('.sec.on');
  if (activeSec) {
    const btns = activeSec.querySelectorAll('.btn-complete');
    btns.forEach(btn => {
      if (btn.disabled) {
        let timerSpan = btn.querySelector('.btn-timer');
        if (!timerSpan) {
          timerSpan = document.createElement('span');
          timerSpan.className = 'btn-timer';
          btn.appendChild(timerSpan);
        }
        timerSpan.innerText = ` (${btnTimeLeft}s)`;
      }
    });
  }
}

// ═══ SYNC & LOGIN ═══
async function syncUser(user) {
  if (isSyncing) return;
  isSyncing = true;

  // Local fallback in case server load fails or offline
  const fallbackKey = 'compMasterUser_' + user + '_data';
  const rawLocal = localStorage.getItem(fallbackKey);
  if (rawLocal) {
    try {
      const localData = JSON.parse(rawLocal);
      totalXP = localData.score || 0;
      visitedSecs = new Set(localData.visited_secs || []);
      completedSecs = new Set(localData.completed_secs || []);
      achUnlocked = new Set(localData.ach_unlocked || []);
      unlockedSecs = new Set([0]);
      completedSecs.forEach(c => unlockedSecs.add(c + 1));
      updateXPBar(); updateStats(); updateNavLock(); renderAch();
    } catch (err) { console.error("Error loading local fallback", err); }
  }

  try {
    const resp = await fetch('login_handler.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: user })
    });
    const res = await resp.json();
    if (res.status === 'success') {
      totalXP = res.score || 0;
      visitedSecs = new Set(res.visited_secs || []);
      completedSecs = new Set(res.completed_secs || []);
      achUnlocked = new Set(res.ach_unlocked || []);
      unlockedSecs = new Set([0]);
      completedSecs.forEach(c => unlockedSecs.add(c + 1));
      updateXPBar(); updateStats(); updateNavLock(); renderAch();
      
      // Sync local storage copy with the server's clean copy
      const serverData = {
        score: totalXP,
        visited_secs: Array.from(visitedSecs),
        completed_secs: Array.from(completedSecs),
        ach_unlocked: Array.from(achUnlocked)
      };
      localStorage.setItem(fallbackKey, JSON.stringify(serverData));
    }
  } catch (e) { console.error('Sync failed, relying on local backup', e); }
  isSyncing = false;
}

function safeSetStorage(key, val) {
  try { localStorage.setItem(key, val); } catch (e) { window[key] = val; console.warn("localStorage blocked"); }
}

async function doLogin() {
  const userInput = document.getElementById('usernameInput');
  if (!userInput) return alert("Username input field not found!");
  const user = userInput.value.trim();
  if (!user) {
    showCM('REQUIRED', 'Please enter your name!', '⚠️');
    return;
  }
  const btn = document.querySelector('.btn-login');
  if (btn) { btn.disabled = true; btn.innerText = 'WAIT...'; }

  try {
    const resp = await fetch('login_handler.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: user })
    });
    let res; try { res = await resp.json(); } catch (e) { res = { status: 'success' }; }
    if (res.status === 'success') { safeSetStorage('compMasterUser', user); initSession(); }
    else { showCM('ERROR', res.message || 'Login failed', '❌'); if (btn) { btn.disabled = false; btn.innerText = 'LOGIN'; } }
  } catch (e) { safeSetStorage('compMasterUser', user); initSession(); }
}

function doLogout() {
  showCM('LOGOUT', 'Do you want to logout?', '🚪', 'alert', (ok) => {
    if (ok) { localStorage.removeItem('compMasterUser'); location.reload(); }
  });
}

// ═══ NAVIGATION ═══
function goSec(id, idx) {
  if (!unlockedSecs.has(idx)) {
    showCM('SECTION LOCKED 🔒', 'Please complete the previous section to unlock this lesson!', '⚠️');
    return;
  }
  document.querySelectorAll('.sec').forEach(s => s.classList.remove('on'));
  const target = document.getElementById('sec-' + id);
  if (target) target.classList.add('on');
  document.querySelectorAll('.ntb').forEach((b, i) => b.classList.toggle('on', i === idx));
  visitedSecs.add(idx); updateStats(); saveScoreToServer(); window.scrollTo(0, 0);
  if (id === 'quiz') initQuiz();
  if (id === 'game') initGame();
  if (idx < 5 && !completedSecs.has(idx)) startTimer(TIMER_TOTAL);
  else { stopTimer(); setCompleteBtnState(true); }
  if (document.getElementById('footSec')) document.getElementById('footSec').innerText = `SECTION ${idx + 1} / 7`;
}

function updateNavLock() {
  document.querySelectorAll('.ntb').forEach((b, i) => {
    b.classList.toggle('locked', !unlockedSecs.has(i));
    b.classList.toggle('done', completedSecs.has(i));
  });
}

async function saveScoreToServer() {
  if (isSyncing) return;
  const user = localStorage.getItem('compMasterUser');
  if (!user) return;

  // Fallback: Always save locally first so we never lose progress
  const fallbackKey = 'compMasterUser_' + user + '_data';
  const localData = {
    score: totalXP,
    visited_secs: Array.from(visitedSecs),
    completed_secs: Array.from(completedSecs),
    ach_unlocked: Array.from(achUnlocked)
  };
  localStorage.setItem(fallbackKey, JSON.stringify(localData));

  try {
    await fetch('login_handler.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_score',
        username: user,
        score: totalXP,
        visited_secs: Array.from(visitedSecs),
        completed_secs: Array.from(completedSecs),
        ach_unlocked: Array.from(achUnlocked)
      })
    });
  } catch (e) { console.error('Save failed', e); }
}

function finishSection(idx) {
  if (completedSecs.has(idx)) { if (idx < secList.length - 1) goSec(secList[idx + 1], idx + 1); return; }
  showCM('MARK AS COMPLETED ✅', 'Are you finished?', '🏆', 'alert', (ok) => {
    if (!ok) return;
    completedSecs.add(idx); addXP(60, 'Section Done');
    unlockedSecs.add(idx + 1);
    updateNavLock(); saveScoreToServer();
    if (idx < secList.length - 1) goSec(secList[idx + 1], idx + 1);
  });
}

// ═══ XP & STATS ═══
function addXP(amt, label = '') {
  totalXP += amt;
  const toast = document.createElement('div');
  toast.className = 'xp-toast';
  toast.innerHTML = `⚡ +${amt} XP ${label}`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
  updateXPBar(); updateStats(); saveScoreToServer();
}
function updateXPBar() {
  const curXP = totalXP % XP_PER_LEVEL;
  const pct = (curXP / XP_PER_LEVEL) * 100;
  if (document.getElementById('xpFill')) document.getElementById('xpFill').style.width = pct + '%';
  if (document.getElementById('xpVal')) document.getElementById('xpVal').innerText = `${curXP} / ${XP_PER_LEVEL}`;
  if (document.getElementById('playerLevel')) document.getElementById('playerLevel').innerText = `LVL ${Math.floor(totalXP / XP_PER_LEVEL) + 1}`;
}
function updateStats() {
  if (document.getElementById('statXP')) document.getElementById('statXP').innerText = totalXP;
  if (document.getElementById('statSec')) document.getElementById('statSec').innerText = completedSecs.size;
  if (document.getElementById('statAch')) document.getElementById('statAch').innerText = achUnlocked.size;
  if (document.getElementById('statStreak')) document.getElementById('statStreak').innerText = streak_val + '🔥';
}

// ═══ DATA: EXCEL ONLY ═══
const excelQuiz = [
  { q: 'What starts a formula?', ta: 'சூத்திரம் எதில் தொடங்கும்?', o: ['+', '=', '$'], a: 1, exp: 'Equals sign.', exta: 'சமக் குறி (=).', xp: 50 },
  { q: 'What is A1?', ta: 'A1 என்பது என்ன?', o: ['Cell address', 'Formula', 'Sheet'], a: 0, exp: 'Cell address.', exta: 'செல் முகவரி.', xp: 50 },
  { q: 'Function to add numbers?', ta: 'கூட்ட உதவும் செயல்பாடு எது?', o: ['SUM', 'ADD', 'PLUS'], a: 0, exp: 'SUM function.', exta: 'SUM செயல்பாடு.', xp: 50 },
  { q: 'Shortcut for AutoSum?', ta: 'தானியங்கி கூடுதலுக்கான குறுக்குவழி?', o: ['Alt+=', 'Ctrl+=', 'Shift+='], a: 0, exp: 'Alt+=.', exta: 'Alt+= குறுக்குவழி.', xp: 50 },
  { q: 'Shortcut key to select the entire column?', ta: 'முழு நெடுவரிசையையும் தேர்ந்தெடுக்க எந்த குறுக்குவழி விசை?', o: ['Ctrl+Space', 'Shift+Space', 'Ctrl+A'], a: 0, exp: 'Ctrl+Space.', exta: 'Ctrl+Space குறுக்குவழி.', xp: 50 },
  { q: 'Which function counts the number of cells that contain numbers?', ta: 'எண்களைக் கொண்ட கலங்களை எண்ணும் செயல்பாடு எது?', o: ['COUNT', 'COUNTA', 'COUNTIF'], a: 0, exp: 'COUNT function.', exta: 'COUNT செயல்பாடு.', xp: 50 },
  { q: 'What is the shortcut to save a workbook?', ta: 'பணிப்புத்தகத்தைச் சேமிப்பதற்கான குறுக்குவழி என்ன?', o: ['Ctrl+S', 'Ctrl+W', 'Ctrl+P'], a: 0, exp: 'Ctrl+S.', exta: 'Ctrl+S குறுக்குவழி.', xp: 50 },
  { q: 'Which character is used to lock a cell reference (absolute reference)?', ta: 'செல் குறிப்பை பூட்ட எந்த எழுத்து பயன்படுத்தப்படுகிறது?', o: ['$', '#', '&'], a: 0, exp: '$ symbol.', exta: '$ குறி.', xp: 50 },
  { q: 'Which function is used to find the highest value in a range?', ta: 'அதிகபட்ச மதிப்பைக் கண்டறிய எந்தச் செயல்பாடு பயன்படுகிறது?', o: ['MAX', 'MIN', 'HIGH'], a: 0, exp: 'MAX function.', exta: 'MAX செயல்பாடு.', xp: 50 },
  { q: 'Which shortcut key inserts a new worksheet?', ta: 'புதிய பணித்தாளைச் செருகும் குறுக்குவழி விசை எது?', o: ['Shift+F11', 'Ctrl+N', 'Alt+Shift+F1'], a: 0, exp: 'Shift+F11.', exta: 'Shift+F11 குறுக்குவழி.', xp: 50 }
];
const excelShortcuts = [
  { k: ['F2'], en: 'Edit Cell', ta: 'செல்லை திருத்த' },
  { k: ['Ctrl', ';'], en: 'Insert Date', ta: 'தேதி சேர்க்க' },
  { k: ['Alt', '='], en: 'AutoSum', ta: 'கூடுதல்' }
];

const activeQuiz = excelQuiz;
const activeShortcuts = excelShortcuts;

// ═══ RENDERING ═══
function renderHome() {
  const grid = document.getElementById('homeGrid'); if (!grid) return;
  const items = [
    { icon: '🔢', title: 'Numbers', ta: 'எண்கள்', desc: 'Format Currency, Percent.' },
    { icon: '🌈', title: 'Formatting', ta: 'வடிவமைப்பு', desc: 'Conditional highlights.' }
  ];
  grid.innerHTML = items.map(i => `<div class="k-card"><span class="k-icon">${i.icon}</span><div class="k-title">${i.title}</div><div class="k-ta-title">${i.ta}</div><p class="k-en">${i.desc}</p></div>`).join('');
}
function renderInsert() {
  const grid = document.getElementById('insertGrid'); if (!grid) return;
  const items = [
    { icon: '📈', title: 'Charts', ta: 'வரைபடங்கள்', desc: 'Column, Pie, Line.' },
    { icon: '🔄', title: 'PivotTables', ta: 'பிவோட்', desc: 'Analyze data quickly.' }
  ];
  grid.innerHTML = items.map(i => `<div class="k-card"><span class="k-icon">${i.icon}</span><div class="k-title">${i.title}</div><div class="k-ta-title">${i.ta}</div><p class="k-en">${i.desc}</p></div>`).join('');
}
function renderShortcuts() {
  const tbl = document.getElementById('scutTbl'); if (!tbl) return;
  tbl.innerHTML = `<thead><tr><th>Key</th><th>Action</th><th class="scut-ta">Tamil</th></tr></thead><tbody>${activeShortcuts.map(s => `<tr><td>${s.k.map(k => `<span class="kbdkey">${k}</span>`).join(' + ')}</td><td>${s.en}</td><td class="scut-ta">${s.ta}</td></tr>`).join('')}</tbody>`;
}
function renderAch() {
  const grid = document.getElementById('achGrid'); if (!grid) return;
  const items = [{ icon: '🚀', name: 'Beginner', ta: 'தொடக்கம்' }, { icon: '🎓', name: 'Graduate', ta: 'பட்டதாரி' }];
  grid.innerHTML = items.map(a => `<div class="ach-card unlocked"><span class="ach-icon">${a.icon}</span><div class="ach-name">${a.name}</div><div class="ach-ta" style="color:var(--purple)">${a.ta}</div></div>`).join('');
}

// ═══ QUIZ ═══
let curQ = 0, qScore = 0;
function initQuiz() { curQ = 0; qScore = 0; document.getElementById('resultArena').style.display = 'none'; document.getElementById('quizArena').style.display = 'block'; showQ(); }
function showQ() {
  const q = activeQuiz[curQ];
  document.getElementById('qaNum').innerText = `Q${curQ + 1} / ${activeQuiz.length}`;
  document.getElementById('qaQ').innerText = q.q;
  document.getElementById('qaT').innerText = q.ta;
  document.getElementById('qaOpts').innerHTML = q.o.map((o, i) => `<button class="qa-opt" onclick="checkQ(${i})"><div class="qa-let">${String.fromCharCode(65 + i)}</div><div>${o}</div></button>`).join('');
  document.getElementById('qaFb').classList.remove('show');
  document.getElementById('qaNext').disabled = true;
}
function checkQ(idx) {
  const q = activeQuiz[curQ]; const opts = document.querySelectorAll('.qa-opt'); opts.forEach(o => o.disabled = true);
  const ok = idx === q.a; opts[idx].classList.add(ok ? 'ok' : 'no'); if (!ok) opts[q.a].classList.add('ok');
  if (ok) { qScore += q.xp; streak_val++; addXP(q.xp, 'Correct!'); } else streak_val = 0;
  const fb = document.getElementById('qaFb'); fb.innerHTML = `<div>${q.exp}</div><div class="fb-ta">${q.exta}</div>`; fb.classList.add('show');
  document.getElementById('qaScore').innerText = qScore + ' XP';
  document.getElementById('qaStreak').innerText = '🔥 ' + streak_val;
  document.getElementById('qaNext').disabled = false;
}
function qNext() { curQ++; if (curQ < activeQuiz.length) showQ(); else showResult(); }
function showResult() {
  document.getElementById('quizArena').style.display = 'none'; document.getElementById('resultArena').style.display = 'block';
  const pct = Math.round((qScore / (activeQuiz.length * 10)) * 100);
  document.getElementById('rPct').innerText = pct + '%';
  document.getElementById('rPts').innerText = qScore + ' XP';
}

// ═══ MEMORY GAME ═══
let cards = [], flipped = [], matches = 0, moves = 0, gTime = 0, gInt = null;
function initGame() {
  const icons = ['📊', '📈', 'ƒₓ', '🔳', '📂', '📉', '✅', '💵'];
  const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
  document.getElementById('memGrid').innerHTML = deck.map((icon, i) => `<div class="mcard" onclick="flip(${i})" id="mc-${i}"><div class="mc-front">${icon}</div><div class="mc-back">?</div></div>`).join('');
  cards = deck; flipped = []; matches = 0; moves = 0; gTime = 0; clearInterval(gInt);
  gInt = setInterval(() => { gTime++; document.getElementById('gTim').innerText = gTime + 's'; }, 1000);
}
function flip(i) {
  if (flipped.length === 2 || flipped.includes(i) || document.getElementById('mc-' + i).classList.contains('matched')) return;
  document.getElementById('mc-' + i).classList.add('flipped'); flipped.push(i);
  if (flipped.length === 2) {
    moves++; document.getElementById('gMov').innerText = moves;
    const [a, b] = flipped;
    if (cards[a] === cards[b]) {
      document.getElementById('mc-' + a).classList.add('matched'); document.getElementById('mc-' + b).classList.add('matched');
      matches++; flipped = []; if (matches === 8) { clearInterval(gInt); addXP(100, 'Game Master'); showCM('VICTORY', `Win in ${moves} moves!`, '🎮'); }
    } else setTimeout(() => { document.getElementById('mc-' + a).classList.remove('flipped'); document.getElementById('mc-' + b).classList.remove('flipped'); flipped = []; }, 1000);
  }
}

// ═══ LANGUAGE ═══
const TA_CLASSES = ['.k-ta-title', '.k-ta', '.g-ta', '.ta-panel', '.scut-ta', '.fb-ta', '.lesson-ta', '.stat-ta', '.ach-ta', '.qa-ta', '.qa-opt-ta', '.g2', '.logo-sub', '.hud-ta', '.cm-ta'];
function setLang(l) {
  lang = l; document.body.className = 'lang-' + l;
  document.querySelectorAll('.ltb').forEach(b => b.classList.toggle('on', b.id === 'l' + l.charAt(0)));
  const en = document.querySelectorAll('.en-only'), ta = document.querySelectorAll('.ta-only'), lb = document.querySelectorAll('.lb-only');
  en.forEach(x => x.style.display = 'none'); ta.forEach(x => x.style.display = 'none'); lb.forEach(x => x.style.display = 'none');
  TA_CLASSES.forEach(cls => document.querySelectorAll(cls).forEach(x => x.style.display = 'none'));
  if (l === 'en') en.forEach(x => x.style.display = 'inline');
  else if (l === 'ta') { ta.forEach(x => x.style.display = 'inline'); TA_CLASSES.forEach(cls => document.querySelectorAll(cls).forEach(x => x.style.display = '')); }
  else { lb.forEach(x => x.style.display = 'inline'); TA_CLASSES.forEach(cls => document.querySelectorAll(cls).forEach(x => x.style.display = '')); }
}

// ═══ LEADERBOARD ═══
async function showLeaderboard() {
  try {
    const resp = await fetch('store.json');
    const data = await resp.json();
    const viewers = data.viewers || [];
    
    // Sort by completed level (descending), then by score (descending)
    const sorted = viewers.sort((a, b) => {
      if (b.completed_level !== a.completed_level) {
        return b.completed_level - a.completed_level;
      }
      return b.score - a.score;
    });

    const tbody = document.getElementById('lbBody');
    if (tbody) {
      tbody.innerHTML = sorted.map((viewer, idx) => `
        <tr style="border-bottom: 1px solid rgba(0,245,255,0.1); hover:background-color: rgba(0,245,255,0.05);">
          <td style="text-align: center; padding: 10px; font-weight: bold; color: var(--cyan);">${idx + 1}</td>
          <td style="text-align: left; padding: 10px; font-weight: 500;">${viewer.name}</td>
          <td style="text-align: center; padding: 10px; color: var(--purple); font-weight: bold;">Lvl ${viewer.completed_level + 1}</td>
          <td style="text-align: right; padding: 10px; color: var(--cyan); font-weight: bold;">⚡ ${viewer.score}</td>
        </tr>
      `).join('');
    }
    
    const modal = document.getElementById('leaderboardModal');
    if (modal) modal.style.display = 'flex';
    setLang(lang);
  } catch (e) {
    console.error('Failed to load leaderboard:', e);
    showCM('ERROR', 'Could not load leaderboard data', '❌');
  }
}

function closeLeaderboard() {
  const modal = document.getElementById('leaderboardModal');
  if (modal) modal.style.display = 'none';
}

// ═══ SESSION ═══
function initSession() {
  const user = localStorage.getItem('compMasterUser');
  if (user) { document.getElementById('loginOverlay').style.display = 'none'; document.getElementById('playerName').innerText = user; document.body.style.overflow = 'auto'; syncUser(user); goSec('intro', 0); }
  else { document.body.style.overflow = 'hidden'; const inp = document.getElementById('usernameInput'); if (inp) { inp.focus(); inp.addEventListener('keypress', (e) => { if (e.key === 'Enter') doLogin(); }); } }
}

document.addEventListener('DOMContentLoaded', () => {
  renderHome(); renderInsert(); renderShortcuts(); renderAch(); initSession(); setLang('en');
});
