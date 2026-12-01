/* ============================================================
   灯 ― 夜の喫茶店 / engine.js
   本文は story.js にだけ書かれている。ここは表示と分岐の処理。
   ============================================================ */
(function () {
  'use strict';

  var STORY = window.STORY;
  var SPEED = 26;            // 1文字あたりの基本速度(ms)
  var STORE_KEY = 'akari_endings_v1';

  var el = {
    body: document.body,
    title: document.getElementById('title'),
    game: document.getElementById('game'),
    ending: document.getElementById('ending'),
    stage: document.getElementById('stage'),
    bg: document.getElementById('bg'),
    speaker: document.getElementById('speaker'),
    line: document.getElementById('line'),
    textbox: document.getElementById('textbox'),
    choices: document.getElementById('choices'),
    cursor: document.getElementById('cursor'),
    startBtn: document.getElementById('start'),
    creditBtn: document.getElementById('credit-toggle'),
    credit: document.getElementById('credit'),
    endNo: document.getElementById('end-no'),
    endTitle: document.getElementById('end-title'),
    endTag: document.getElementById('end-tag'),
    endCount: document.getElementById('end-count'),
    againBtn: document.getElementById('again'),
    toTitleBtn: document.getElementById('totitle'),
    found: document.getElementById('found')
  };

  var state = {
    flags: { route: null, honest: null, name: null },
    node: null,
    sceneId: null,
    index: 0,
    typing: false,
    timer: null,
    choicesOpen: false,
    busy: false
  };

  /* ---------------- 保存（見つけたエンディング） ---------------- */
  function loadFound() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function saveFound(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function markFound(id) {
    var list = loadFound();
    if (list.indexOf(id) < 0) { list.push(id); saveFound(list); }
    return list;
  }
  function refreshFoundLabel() {
    var n = loadFound().length;
    if (el.found) el.found.textContent = '見つけた終わり　' + n + ' / 3';
  }

  /* ---------------- 画面 ---------------- */
  function showScreen(name) {
    if (name === 'title') setMood('title');
    else if (name === 'ending') setMood('dark');
    el.title.classList.toggle('is-on', name === 'title');
    el.game.classList.toggle('is-on', name === 'game');
    el.ending.classList.toggle('is-on', name === 'ending');
  }

  function setMood(mood) {
    el.stage.setAttribute('data-mood', mood || 'wide');
  }

  /* ---------------- 進行 ---------------- */
  function startGame() {
    state.flags = { route: null, honest: null, name: null };
    state.busy = true;
    showScreen('game');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setTimeout(function () {
      state.busy = false;
      goTo(STORY.start);
      el.game.focus({ preventScroll: true });
    }, 520);
  }

  function goTo(id) {
    var node = STORY.scenes[id];
    if (!node) { console.error('missing scene:', id); return; }
    if (node.resolve) { finish(); return; }
    state.node = node;
    state.sceneId = id;
    state.index = 0;
    state.choicesOpen = false;
    el.choices.innerHTML = '';
    el.choices.classList.remove('is-on');
    setMood(node.mood);
    showLine();
  }

  function currentLine() {
    return state.node.lines[state.index];
  }

  function showLine() {
    var line = currentLine();
    el.speaker.textContent = line.n || '';
    el.speaker.classList.toggle('is-empty', !line.n);
    el.line.classList.toggle('is-narration', !line.n);
    typeText(line.t);
  }

  function typeText(text) {
    clearTimeout(state.timer);
    var i = 0;
    state.typing = true;
    el.line.textContent = '';
    el.cursor.classList.remove('is-on');

    function tick() {
      if (i >= text.length) {
        state.typing = false;
        el.cursor.classList.add('is-on');
        return;
      }
      var ch = text.charAt(i++);
      el.line.textContent = text.slice(0, i);
      var d = SPEED;
      if (ch === '。' || ch === '！' || ch === '？') d = 240;
      else if (ch === '、' || ch === '，') d = 95;
      else if (ch === '」') d = 160;
      else if (ch === '…') d = 60;
      state.timer = setTimeout(tick, d);
    }
    tick();
  }

  function finishTyping() {
    clearTimeout(state.timer);
    state.typing = false;
    el.line.textContent = currentLine().t;
    el.cursor.classList.add('is-on');
  }

  function advance() {
    if (state.busy || state.choicesOpen || !state.node) return;
    if (state.typing) { finishTyping(); return; }
    if (state.index < state.node.lines.length - 1) {
      state.index++;
      showLine();
      return;
    }
    leaveNode();
  }

  function leaveNode() {
    var node = state.node;
    if (node.choices) { openChoices(node.choices); return; }
    if (node.next) { goTo(node.next); return; }
    finish();
  }

  function openChoices(choices) {
    state.choicesOpen = true;
    el.cursor.classList.remove('is-on');
    el.choices.innerHTML = '';
    choices.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.textContent = c.text;
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        pick(c, b);
      });
      el.choices.appendChild(b);
    });
    el.choices.classList.add('is-on');
  }

  function pick(choice, btn) {
    if (state.busy) return;
    state.busy = true;
    state.choicesOpen = false;
    el.choices.classList.add('is-picking');
    if (btn) btn.classList.add('is-picked');
    if (choice.set) {
      Object.keys(choice.set).forEach(function (k) { state.flags[k] = choice.set[k]; });
    }
    setTimeout(function () {
      el.choices.classList.remove('is-on');
      el.choices.classList.remove('is-picking');
      el.choices.innerHTML = '';
      state.busy = false;
      goTo(choice.next);
    }, 380);
  }

  /* ---------------- エンディング ---------------- */
  function decideEnding(f) {
    if (f.route !== 'ask') return 'e1';
    if (f.honest && f.name) return 'e3';
    return 'e2';
  }

  var endToken = 0;
  var endTimer = null;
  var endLines = [];

  function finish() {
    var id = decideEnding(state.flags);
    var e = STORY.endings[id];
    var list = markFound(id);

    el.body.setAttribute('data-ending', id);
    el.endNo.textContent = 'ENDING ' + e.no + ' / 3';
    el.endTitle.textContent = e.title;
    el.endTag.textContent = e.hidden ? '隠しエンディング' : '';
    el.endTag.classList.toggle('is-on', !!e.hidden);
    el.endCount.textContent = '見つけた終わり　' + list.length + ' / 3';

    // 本文は暗転したまま、一行ずつ静かに置いていく
    showScreen('ending');
    var host = document.getElementById('end-inner');
    var scroller = document.getElementById('end-lines');
    host.innerHTML = '';
    scroller.scrollTop = 0;
    endLines = e.lines.filter(function (l) {
      return typeof l.if === 'function' ? l.if(state.flags) : true;
    });

    var token = ++endToken;
    var i = 0;

    function put(line) {
      var p = document.createElement('p');
      p.className = line.n ? 'say' : 'nar';
      if (line.n) {
        var s = document.createElement('span');
        s.className = 'who';
        s.textContent = line.n;
        p.appendChild(s);
      }
      p.appendChild(document.createTextNode(line.t));
      host.appendChild(p);
      scroller.scrollTop = scroller.scrollHeight;
    }

    function step() {
      if (token !== endToken) return;
      if (i >= endLines.length) { endTimer = setTimeout(revealCard, 900); return; }
      put(endLines[i++]);
      endTimer = setTimeout(step, 640);
    }

    function revealCard() {
      if (token !== endToken) return;
      el.ending.classList.add('is-done');
      el.againBtn.focus({ preventScroll: true });
    }

    finish._reveal = function () {
      if (el.ending.classList.contains('is-done')) return;
      clearTimeout(endTimer);
      while (i < endLines.length) { put(endLines[i++]); }
      revealCard();
    };

    endTimer = setTimeout(step, 520);
  }

  /* ---------------- イベント ---------------- */
  function bind() {
    el.startBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      startGame();
    });

    el.game.addEventListener('click', function (ev) {
      if (ev.target.closest('.choice')) return;
      advance();
    });

    document.addEventListener('keydown', function (ev) {
      if (!el.game.classList.contains('is-on')) return;
      if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') {
        if (document.activeElement && document.activeElement.classList.contains('choice')) return;
        ev.preventDefault();
        advance();
      }
    });

    el.ending.addEventListener('click', function (ev) {
      if (ev.target.closest('button')) return;
      if (typeof finish._reveal === 'function') finish._reveal();
    });

    el.againBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      resetEndingScreen();
      state.busy = true;
      showScreen('game');
      setTimeout(function () { state.busy = false; startGame(); }, 400);
    });

    el.toTitleBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      resetEndingScreen();
      refreshFoundLabel();
      showScreen('title');
    });

    if (el.creditBtn) {
      el.creditBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        el.credit.classList.toggle('is-on');
      });
    }
  }

  function resetEndingScreen() {
    endToken++;
    clearTimeout(endTimer);
    el.ending.classList.remove('is-done');
    el.body.removeAttribute('data-ending');
    document.getElementById('end-inner').innerHTML = '';
  }

  /* ---------------- 起動 ---------------- */
  bind();
  refreshFoundLabel();
  setMood('wide');
  document.documentElement.classList.add('ready');
})();
