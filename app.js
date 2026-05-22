(function () {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const KEY = 'clearform-state';
  const TODAY = () => new Date().toISOString().slice(0, 10);
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // State
  const defaults = {
    sleep: [],
    habits: [
      { id: 1, name: 'Meditate', logs: [] },
      { id: 2, name: 'Exercise', logs: [] },
      { id: 3, name: 'Read', logs: [] },
      { id: 4, name: 'No sugar', logs: [] },
      { id: 5, name: 'Write', logs: [] },
    ],
    water: {},
    tasks: [],
    mood: [],
    focus: { sessions: 0, minutes: 0, totalSessions: 0, totalMinutes: 0 },
    health: [],
    work: [],
    emailUnread: 3,
    messagesUnread: 2,
  };

  let state;

  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)) || JSON.parse(JSON.stringify(defaults)); }
    catch { state = JSON.parse(JSON.stringify(defaults)); }
  }

  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  load();

  // Greeting
  (function () {
    const h = new Date().getHours();
    const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    $('#greeting').textContent = g;
    const opts = { weekday: 'long', month: 'long', day: 'numeric' };
    $('#dateDisplay').textContent = new Date().toLocaleDateString('en-US', opts);
  })();

  // Clock
  (function () {
    function tick() {
      $('#liveClock').textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
    }
    tick();
    setInterval(tick, 1000);
  })();

  // Quick stats
  function updateQS() {
    const w = state.water[TODAY()] || 0;
    const done = state.tasks.filter(t => t.date === TODAY() && t.done).length;
    let best = 0;
    state.habits.forEach(h => { const s = streak(h.logs); if (s > best) best = s; });
    $('#qsWater').textContent = w;
    $('#qsFocus').textContent = state.focus.minutes;
    $('#qsTasks').textContent = done;
    $('#qsStreak').textContent = best;
  }

  function streak(logs) {
    if (!logs || !logs.length) return 0;
    let s = 0;
    const t = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(t); d.setDate(d.getDate() - i);
      if (logs.includes(d.toISOString().slice(0, 10))) s++; else break;
    }
    return s;
  }

  // Sleep
  (function () {
    const slider = $('#sleepSlider');
    const display = $('#sleepDisplay');
    const stars = $$('.star');
    const saveBtn = $('#sleepSave');
    const badge = $('#sleepBadge');
    const chart = $('#sleepChart');
    let quality = 3;

    slider.addEventListener('input', () => {
      display.textContent = parseFloat(slider.value).toFixed(1);
    });

    stars.forEach(s => s.addEventListener('click', () => {
      quality = parseInt(s.dataset.val);
      stars.forEach((st, i) => st.classList.toggle('active', i < quality));
    }));

    saveBtn.addEventListener('click', () => {
      const hours = parseFloat(slider.value);
      const i = state.sleep.findIndex(s => s.date === TODAY());
      const entry = { date: TODAY(), hours, quality };
      i >= 0 ? state.sleep[i] = entry : state.sleep.push(entry);
      save();
      renderSleep();
      updateQS();
    });

    function renderSleep() {
      const entry = state.sleep.find(s => s.date === TODAY());
      if (entry) {
        slider.value = entry.hours;
        display.textContent = entry.hours.toFixed(1);
        badge.textContent = `${entry.hours.toFixed(1)}h`;
        quality = entry.quality;
        stars.forEach((s, i) => s.classList.toggle('active', i < entry.quality));
      } else {
        badge.textContent = '--';
      }

      const bars = $$('.bar', chart);
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const ds = d.toISOString().slice(0, 10);
        const s = state.sleep.find(s => s.date === ds);
        const pct = s ? Math.min(s.hours / 10 * 100, 100) : 0;
        const idx = 6 - i;
        bars[idx].style.setProperty('--h', pct + '%');
        bars[idx].querySelector('span').textContent = DAYS[d.getDay()][0];
        bars[idx].style.opacity = pct > 0 ? '0.45' : '0.15';
      }
    }
    renderSleep();
  })();

  // Habits
  (function () {
    const list = $('#habitList');
    const form = $('#habitForm');
    const input = $('#habitInput');
    const badge = $('#habitsBadge');

    function render() {
      const today = TODAY();
      let done = 0;
      list.innerHTML = '';
      state.habits.forEach((h, i) => {
        const checked = h.logs.includes(today);
        if (checked) done++;
        const s = streak(h.logs);
        const li = document.createElement('li');
        li.className = 'habit-item';
        li.dataset.idx = i;
        const btn = document.createElement('button');
        btn.className = 'habit-check';
        btn.setAttribute('aria-checked', checked);
        btn.setAttribute('aria-label', `Toggle ${h.name}`);
        const name = document.createElement('span');
        name.className = 'habit-name';
        name.textContent = h.name;
        const str = document.createElement('span');
        str.className = 'streak';
        str.id = `streak-${i}`;
        str.textContent = s;
        li.append(btn, name, str);
        list.appendChild(li);
      });
      badge.textContent = `${done}/${state.habits.length}`;
      updateQS();
    }

    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.habit-check');
      if (!btn) return;
      const idx = parseInt(btn.closest('.habit-item').dataset.idx);
      const logs = state.habits[idx].logs;
      const i = logs.indexOf(TODAY());
      i >= 0 ? logs.splice(i, 1) : logs.push(TODAY());
      save();
      render();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      state.habits.push({ id: Date.now(), name, logs: [] });
      save();
      render();
      input.value = '';
    });

    render();
  })();

  // Water
  (function () {
    const count = $('#waterCount');
    const circles = $$('.drop');
    const addBtn = $('#waterAdd');
    const resetBtn = $('#waterReset');
    const badge = $('#waterBadge');
    const MAX = 8;

    function render() {
      const c = state.water[TODAY()] || 0;
      count.textContent = c;
      badge.textContent = c;
      circles.forEach((el, i) => el.classList.toggle('filled', i < c));
    }

    addBtn.addEventListener('click', () => {
      const c = state.water[TODAY()] || 0;
      if (c >= MAX) return;
      state.water[TODAY()] = c + 1;
      save();
      render();
      updateQS();
    });

    resetBtn.addEventListener('click', () => {
      state.water[TODAY()] = 0;
      save();
      render();
      updateQS();
    });

    render();
  })();

  // Tasks
  (function () {
    const form = $('#taskForm');
    const input = $('#taskInput');
    const list = $('#taskList');
    const status = $('#taskStatus');
    const badge = $('#tasksBadge');
    const clearBtn = $('#clearTasks');

    function render() {
      const dayTasks = state.tasks.filter(t => t.date === TODAY());
      if (!dayTasks.length) {
        list.innerHTML = '<li class="empty-state">No tasks yet</li>';
        badge.textContent = '0';
        status.textContent = '0 left';
        return;
      }
      const done = dayTasks.filter(t => t.done).length;
      badge.textContent = dayTasks.length;
      status.textContent = `${dayTasks.length - done} left`;
      list.innerHTML = '';
      dayTasks.forEach(t => {
        const idx = state.tasks.indexOf(t);
        const li = document.createElement('li');
        li.className = `task-item${t.done ? ' done' : ''}`;
        li.dataset.idx = idx;
        const ck = document.createElement('input');
        ck.type = 'checkbox'; ck.className = 'task-check'; ck.checked = t.done;
        const sp = document.createElement('span');
        sp.className = 'task-text'; sp.textContent = t.text;
        const del = document.createElement('button');
        del.className = 'task-del'; del.textContent = '\u00D7';
        li.append(ck, sp, del);
        list.appendChild(li);
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      state.tasks.push({ id: Date.now(), text, done: false, date: TODAY() });
      save();
      render();
      updateQS();
      input.value = '';
    });

    list.addEventListener('click', (e) => {
      const item = e.target.closest('.task-item');
      if (!item) return;
      const idx = parseInt(item.dataset.idx);
      const t = state.tasks[idx];
      if (!t) return;
      if (e.target.classList.contains('task-check')) { t.done = !t.done; }
      else if (e.target.classList.contains('task-del')) { state.tasks.splice(idx, 1); }
      save();
      render();
      updateQS();
    });

    clearBtn.addEventListener('click', () => {
      state.tasks = state.tasks.filter(t => t.date !== TODAY() || !t.done);
      save();
      render();
      updateQS();
    });

    render();
  })();

  // Mood
  (function () {
    const picker = $('#moodPicker');
    const badge = $('#moodBadge');
    const dots = $$('.dot');

    picker.addEventListener('click', (e) => {
      const btn = e.target.closest('.mood-btn');
      if (!btn) return;
      const val = parseInt(btn.dataset.val);
      const i = state.mood.findIndex(m => m.date === TODAY());
      i >= 0 ? state.mood[i].value = val : state.mood.push({ date: TODAY(), value: val });
      save();
      render();
    });

    function render() {
      const entry = state.mood.find(m => m.date === TODAY());
      const labels = ['', 'Awful', 'Bad', 'Okay', 'Good', 'Great'];
      badge.textContent = entry ? labels[entry.value] : '--';
      $$('.mood-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.val) === (entry ? entry.value : -1)));

      for (let i = 0; i < 7; i++) {
        const d = new Date(); d.setDate(d.getDate() - (6 - i));
        const ds = d.toISOString().slice(0, 10);
        const m = state.mood.find(m => m.date === ds);
        const dot = dots[i];
        if (m) {
          dot.setAttribute('data-mood', m.value);
          const em = ['', '\uD83D\uDE28', '\uD83D\uDE1E', '\uD83D\uDE10', '\uD83D\uDE0A', '\uD83D\uDE01'];
          dot.innerHTML = em[m.value] || '--';
        } else {
          dot.removeAttribute('data-mood');
          dot.textContent = '--';
        }
      }
    }
    render();
  })();

  // Focus Timer
  (function () {
    const minEl = $('#timerMinutes');
    const secEl = $('#timerSeconds');
    const phaseEl = $('#timerPhase');
    const startBtn = $('#timerStart');
    const pauseBtn = $('#timerPause');
    const resetBtn = $('#timerReset');
    const sessionsEl = $('#focusSessions');
    const minutesEl = $('#focusMinutes');
    const badge = $('#focusBadge');

    let t = { minutes: 25, seconds: 0, running: false, interval: null, mode: 'focus' };

    function updateDisplay() {
      minEl.textContent = String(t.minutes).padStart(2, '0');
      secEl.textContent = String(t.seconds).padStart(2, '0');
    }

    function updateStats() {
      sessionsEl.textContent = `${state.focus.totalSessions} sessions`;
      minutesEl.textContent = `${state.focus.totalMinutes} min`;
      badge.textContent = `${state.focus.minutes}m`;
    }

    function switchMode(mode) {
      t.mode = mode;
      t.minutes = mode === 'focus' ? 25 : 5;
      t.seconds = 0;
      phaseEl.textContent = mode === 'focus' ? 'Focus' : 'Break';
      updateDisplay();
    }

    function start() {
      if (t.running) return;
      t.running = true;
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      resetBtn.disabled = false;
      startBtn.textContent = 'Running';
      t.interval = setInterval(() => {
        if (t.seconds === 0) {
          if (t.minutes === 0) {
            clearInterval(t.interval);
            t.running = false;
            startBtn.disabled = false;
            pauseBtn.disabled = true;
            startBtn.textContent = 'Start';
            if (t.mode === 'focus') {
              state.focus.sessions++;
              state.focus.minutes += 25;
              state.focus.totalSessions++;
              state.focus.totalMinutes += 25;
              save();
              updateStats();
              updateQS();
              switchMode('break');
            } else {
              switchMode('focus');
            }
            return;
          }
          t.minutes--; t.seconds = 59;
        } else {
          t.seconds--;
        }
        updateDisplay();
      }, 1000);
    }

    startBtn.addEventListener('click', start);
    pauseBtn.addEventListener('click', () => {
      if (!t.running) return;
      clearInterval(t.interval);
      t.running = false;
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      startBtn.textContent = 'Resume';
    });
    resetBtn.addEventListener('click', () => {
      clearInterval(t.interval);
      t.running = false;
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      resetBtn.disabled = true;
      startBtn.textContent = 'Start';
      switchMode('focus');
    });

    updateDisplay();
    updateStats();
  })();

  // Health
  (function () {
    const exercise = $('#exerciseInput');
    const steps = $('#stepsInput');
    const note = $('#healthNote');
    const saveBtn = $('#healthSave');
    const badge = $('#healthBadge');

    saveBtn.addEventListener('click', () => {
      const i = state.health.findIndex(h => h.date === TODAY());
      const entry = { date: TODAY(), exercise: parseInt(exercise.value) || 0, steps: parseInt(steps.value) || 0, note: note.value.trim() };
      i >= 0 ? state.health[i] = entry : state.health.push(entry);
      save();
      render();
    });

    function render() {
      const entry = state.health.find(h => h.date === TODAY());
      if (entry) {
        exercise.value = entry.exercise;
        steps.value = entry.steps;
        note.value = entry.note || '';
        badge.textContent = `${entry.exercise}m`;
      } else {
        badge.textContent = '--';
      }
    }
    render();
  })();

  // Work
  (function () {
    const input = $('#workInput');
    const hours = $('#workHours');
    const saveBtn = $('#workSave');
    const list = $('#workList');
    const badge = $('#workBadge');

    saveBtn.addEventListener('click', () => {
      const text = input.value.trim();
      const h = parseFloat(hours.value) || 0;
      if (!text) return;
      state.work.push({ date: TODAY(), text, hours: h, id: Date.now() });
      save();
      input.value = '';
      hours.value = '0';
      render();
    });

    function render() {
      const entries = state.work.filter(w => w.date === TODAY());
      if (!entries.length) {
        list.innerHTML = '<p class="empty-state">No entries</p>';
        badge.textContent = '--';
        return;
      }
      let total = 0;
      list.innerHTML = '';
      entries.forEach(e => {
        total += e.hours;
        const div = document.createElement('div');
        div.className = 'work-entry';
        div.innerHTML = `<span class="work-entry-text">${e.text}</span><span class="work-entry-hours">${e.hours}h</span>`;
        list.appendChild(div);
      });
      badge.textContent = `${total}h`;
    }
    render();
  })();

  // Email & Messages
  (function () {
    const emailEl = $('#emailUnread');
    const msgEl = $('#messagesUnread');
    const emailBadge = $('#emailBadge');
    const msgBadge = $('#messagesBadge');

    function render() {
      emailEl.textContent = state.emailUnread;
      emailBadge.textContent = state.emailUnread;
      msgEl.textContent = state.messagesUnread;
      msgBadge.textContent = state.messagesUnread;
    }

    $('#emailRefresh').addEventListener('click', () => {
      state.emailUnread = Math.floor(Math.random() * 12);
      save();
      render();
    });
    $('#messagesRefresh').addEventListener('click', () => {
      state.messagesUnread = Math.floor(Math.random() * 8);
      save();
      render();
    });

    render();
  })();

  updateQS();
})();
