(function () {
  'use strict';

  var VISITOR_KEY = 'qa_visitor_id';
  var BOARD_SELECTOR = '[data-qa-board]';
  var TEXT = {
    en: {
      anonymous: 'Anonymous',
      author: 'Haotian Yang',
      authorBadge: 'Author reply',
      like: 'Like',
      liked: 'Liked',
      awaiting: 'Awaiting a reply',
      loading: 'Loading questions…',
      invalidQuestion: 'Please enter between 2 and 800 characters.',
      submitting: 'Posting…',
      posted: 'Posted anonymously. Thank you!',
      submitError: 'Could not post your question. Please try again later.',
      feedError: 'Could not load the Q&A. Please try again later.',
      likeError: 'Could not update the like. Please try again.'
    },
    zh: {
      anonymous: '匿名访客',
      author: '杨昊天',
      authorBadge: '博主回复',
      like: '点赞',
      liked: '已赞',
      awaiting: '等待博主回复',
      loading: '正在加载问答…',
      invalidQuestion: '请输入 2–800 个字符。',
      submitting: '正在发布…',
      posted: '已匿名发布，感谢提问！',
      submitError: '发布失败，请稍后再试。',
      feedError: '问答加载失败，请稍后再试。',
      likeError: '点赞失败，请稍后再试。'
    }
  };

  var state = {
    client: null,
    visitorId: '',
    boards: []
  };

  function currentLang() {
    return document.documentElement.getAttribute('lang') === 'zh' ? 'zh' : 'en';
  }

  function t(key) {
    var table = TEXT[currentLang()] || TEXT.en;
    return table[key] || key;
  }

  function replyCount(count) {
    if (currentLang() === 'zh') {
      return count + ' 条回复';
    }
    return count === 1 ? '1 reply' : count + ' replies';
  }

  function readConfig() {
    var node = document.getElementById('qa-config');
    if (!node) {
      return {};
    }

    try {
      return JSON.parse(node.textContent || '{}');
    } catch (error) {
      console.error('Unable to parse Q&A configuration.', error);
      return {};
    }
  }

  function createPublicClient() {
    var config = readConfig();

    if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase) {
      return null;
    }

    try {
      return window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      });
    } catch (error) {
      console.error('Unable to create the Q&A client.', error);
      return null;
    }
  }

  function getVisitorId() {
    var stored = '';

    try {
      stored = window.localStorage.getItem(VISITOR_KEY) || '';
    } catch (error) {
      stored = '';
    }

    if (/^[A-Za-z0-9_-]{16,64}$/.test(stored)) {
      return stored;
    }

    var generated = '';

    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      generated = window.crypto.randomUUID();
    } else if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      var bytes = new Uint8Array(18);
      window.crypto.getRandomValues(bytes);
      generated = Array.prototype.map.call(bytes, function (byte) {
        return byte.toString(16).padStart(2, '0');
      }).join('');
    } else {
      generated = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 18);
    }

    try {
      window.localStorage.setItem(VISITOR_KEY, generated);
    } catch (error) {
      // Private browsing can reject storage writes; likes still work for this page view.
    }

    return generated;
  }

  function make(tag, className, text) {
    var node = document.createElement(tag);

    if (className) {
      node.className = className;
    }

    if (text !== undefined) {
      node.textContent = text;
    }

    return node;
  }

  function icon(className) {
    var node = make('i', className);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function formatDate(value) {
    var date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value || '');
    }

    return new Intl.DateTimeFormat(currentLang() === 'zh' ? 'zh-CN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(date);
  }

  function makeTime(value) {
    var node = make('time', 'qa-time', formatDate(value));
    var date = new Date(value);

    if (!Number.isNaN(date.getTime())) {
      node.dateTime = date.toISOString();
      node.title = date.toLocaleString();
    }

    return node;
  }

  function parseAnswers(value) {
    if (Array.isArray(value)) {
      return value;
    }

    if (typeof value === 'string') {
      try {
        var parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch (error) {
        return [];
      }
    }

    return [];
  }

  function normalizeQuestion(question) {
    var answers = parseAnswers(question.answers);

    return {
      id: question.id,
      body: question.body || '',
      created_at: question.created_at,
      like_count: Number(question.like_count) || 0,
      liked: Boolean(question.liked),
      answers: answers.map(function (answer) {
        return {
          id: answer.id,
          body: answer.body || '',
          created_at: answer.created_at,
          like_count: Number(answer.like_count) || 0,
          liked: Boolean(answer.liked)
        };
      })
    };
  }

  function setBoardStatus(board, key, type) {
    board._qaStatusKey = key || '';
    board._qaStatusType = type || '';

    var node = board.querySelector('[data-qa-board-status]');
    if (!node) {
      return;
    }

    node.textContent = key ? t(key) : '';
    node.classList.toggle('is-error', type === 'error');
  }

  function setFormStatus(form, key, type) {
    form._qaStatusKey = key || '';
    form._qaStatusType = type || '';
    refreshFormStatus(form);
  }

  function refreshFormStatus(form) {
    var node = form.querySelector('[data-qa-form-status]');
    if (!node) {
      return;
    }

    node.textContent = form._qaStatusKey ? t(form._qaStatusKey) : '';
    node.classList.toggle('is-error', form._qaStatusType === 'error');
    node.classList.toggle('is-success', form._qaStatusType === 'success');
  }

  function buildLikeButton(kind, item) {
    var button = make('button', 'qa-like qa-like--' + kind);
    button.type = 'button';
    button.dataset.qaLike = kind;
    button.dataset.targetId = item.id;
    button.setAttribute('aria-pressed', item.liked ? 'true' : 'false');
    button.append(
      icon(item.liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart'),
      make('span', 'qa-like__label', t(item.liked ? 'liked' : 'like')),
      make('span', 'qa-like__count', String(item.like_count || 0))
    );
    button.classList.toggle('is-liked', Boolean(item.liked));
    return button;
  }

  function updateLikeButton(button, liked, count) {
    button.classList.toggle('is-liked', liked);
    button.setAttribute('aria-pressed', liked ? 'true' : 'false');

    var heart = button.querySelector('i');
    if (heart) {
      heart.className = liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    }

    var label = button.querySelector('.qa-like__label');
    if (label) {
      label.textContent = t(liked ? 'liked' : 'like');
    }

    var countNode = button.querySelector('.qa-like__count');
    if (countNode) {
      countNode.textContent = String(count);
    }
  }

  function buildAnonymousAvatar() {
    var avatar = make('span', 'qa-avatar qa-avatar--visitor');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute(
      'd',
      'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
    );
    svg.append(path);
    avatar.append(svg);
    return avatar;
  }

  function buildMeta(item, type, board) {
    var meta = make('div', 'qa-item__meta');
    var author = make('div', 'qa-author');

    if (type === 'answer') {
      author.append(
        buildAnonymousAvatar(),
        make('span', 'qa-badge', t('authorBadge'))
      );
    } else {
      author.append(
        buildAnonymousAvatar(),
        make('span', 'qa-author__name', t('anonymous'))
      );
    }

    meta.append(author, makeTime(item.created_at));
    return meta;
  }

  function buildQuestionActions(question) {
    var actions = make('div', 'qa-item__actions');
    actions.append(buildLikeButton('question', question));

    if (question.answers.length > 0) {
      var count = make('span', 'qa-answer-count');
      count.append(icon('fa-regular fa-message'), ' ' + replyCount(question.answers.length));
      actions.append(count);
    }

    return actions;
  }

  function buildAnswer(answer, board) {
    var wrapper = make('div', 'qa-answer');
    var actions = make('div', 'qa-answer__actions');
    actions.append(buildLikeButton('answer', answer));

    wrapper.append(
      buildMeta(answer, 'answer', board),
      make('p', 'qa-answer__body', answer.body),
      actions
    );
    return wrapper;
  }

  function buildAnswers(question, board) {
    var wrapper = make('div', 'qa-answers');

    if (question.answers.length === 0) {
      wrapper.append(make('p', 'qa-awaiting', t('awaiting')));
      return wrapper;
    }

    question.answers.forEach(function (answer) {
      wrapper.append(buildAnswer(answer, board));
    });
    return wrapper;
  }

  function buildQuestion(question, board) {
    var isArchive = board.dataset.qaMode === 'archive';
    var node;
    var content;

    if (isArchive) {
      node = make('details', 'qa-item qa-item--collapsible');
      var summary = make('summary', 'qa-item__summary');
      var summaryMain = make('span', 'qa-item__summary-main');
      var side = make('span', 'qa-item__summary-side');

      summaryMain.append(
        buildMeta(question, 'question', board),
        make('span', 'qa-question', question.body)
      );

      if (question.answers.length > 0) {
        side.append(make('span', 'qa-summary-count', replyCount(question.answers.length)));
      }

      var chevron = make('span', 'qa-chevron');
      chevron.append(icon('fa-solid fa-chevron-down'));
      side.append(chevron);
      summary.append(summaryMain, side);

      content = make('div', 'qa-item__details');
      content.append(buildQuestionActions(question), buildAnswers(question, board));
      node.append(summary, content);
    } else {
      node = make('article', 'qa-item');
      node.append(
        buildMeta(question, 'question', board),
        make('p', 'qa-question', question.body),
        buildQuestionActions(question),
        buildAnswers(question, board)
      );
    }

    node.dataset.questionId = question.id;
    return node;
  }

  function renderBoard(board) {
    var list = board.querySelector('[data-qa-list]');
    if (!list) {
      return;
    }

    var questions = Array.isArray(board._qaData) ? board._qaData : [];
    list.replaceChildren.apply(list, questions.map(function (question) {
      return buildQuestion(question, board);
    }));

    var empty = board.querySelector('[data-qa-empty]');
    if (empty) {
      empty.hidden = questions.length !== 0;
    }
  }

  async function loadBoard(board) {
    if (board.dataset.qaReady !== 'true') {
      return;
    }

    if (!state.client) {
      setBoardStatus(board, 'feedError', 'error');
      return;
    }

    var requestedLimit = parseInt(board.dataset.qaLimit || '3', 10);
    var limit = Math.min(200, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 3));
    var requestedOffset = parseInt(board.dataset.qaOffset || '0', 10);
    var offset = Math.max(0, Number.isFinite(requestedOffset) ? requestedOffset : 0);

    board.setAttribute('aria-busy', 'true');

    try {
      var result = await state.client.rpc('qa_public_feed', {
        p_limit: limit,
        p_offset: offset,
        p_visitor_id: state.visitorId
      });

      if (result.error) {
        throw result.error;
      }

      board._qaData = (Array.isArray(result.data) ? result.data : []).map(normalizeQuestion);
      setBoardStatus(board, '', '');
      renderBoard(board);
    } catch (error) {
      console.error('Unable to load Q&A.', error);
      board._qaData = [];
      var list = board.querySelector('[data-qa-list]');
      if (list) {
        list.replaceChildren();
      }
      var empty = board.querySelector('[data-qa-empty]');
      if (empty) {
        empty.hidden = true;
      }
      setBoardStatus(board, 'feedError', 'error');
    } finally {
      board.removeAttribute('aria-busy');
    }
  }

  function updatePlaceholder(input) {
    var zh = currentLang() === 'zh';
    input.placeholder = input.dataset[zh ? 'placeholderZh' : 'placeholderEn'] || '';
  }

  function updateFormCounter(form) {
    var input = form.querySelector('[data-qa-input]');
    var counter = form.querySelector('[data-qa-char-count]');

    if (!input || !counter) {
      return;
    }

    counter.textContent = input.value.length + ' / ' + input.maxLength;
  }

  async function submitQuestion(form, event) {
    event.preventDefault();

    var input = form.querySelector('[data-qa-input]');
    var submit = form.querySelector('[data-qa-submit]');
    if (!input || !submit || !state.client) {
      return;
    }

    if (submit.disabled) {
      return;
    }

    var body = input.value.trim();
    if (body.length < 2) {
      setFormStatus(form, 'invalidQuestion', 'error');
      input.focus();
      return;
    }

    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    setFormStatus(form, 'submitting', '');

    try {
      var result = await state.client.rpc('qa_submit_question', {
        p_body: body
      });

      if (result.error) {
        throw result.error;
      }

      input.value = '';
      updateFormCounter(form);
      setFormStatus(form, 'posted', 'success');

      var board = form.closest(BOARD_SELECTOR);
      if (board) {
        await loadBoard(board);
      }
    } catch (error) {
      console.error('Unable to post the question.', error);
      setFormStatus(form, 'submitError', 'error');
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  }

  function applyLikeToData(board, kind, id, liked, count) {
    var questions = Array.isArray(board._qaData) ? board._qaData : [];

    questions.forEach(function (question) {
      if (kind === 'question' && question.id === id) {
        question.liked = liked;
        question.like_count = count;
      }

      if (kind === 'answer') {
        question.answers.forEach(function (answer) {
          if (answer.id === id) {
            answer.liked = liked;
            answer.like_count = count;
          }
        });
      }
    });
  }

  function syncLikeButtons(board, kind, id, liked, count) {
    var buttons = board.querySelectorAll('[data-qa-like]');

    buttons.forEach(function (button) {
      if (button.dataset.qaLike === kind && button.dataset.targetId === id) {
        updateLikeButton(button, liked, count);
      }
    });
  }

  async function handleLike(button) {
    var board = button.closest(BOARD_SELECTOR);
    if (!board || !state.client || button.disabled) {
      return;
    }

    var kind = button.dataset.qaLike;
    var id = button.dataset.targetId;
    var functionName = kind === 'question'
      ? 'qa_toggle_question_like'
      : 'qa_toggle_answer_like';
    var params = kind === 'question'
      ? { p_question_id: id, p_visitor_id: state.visitorId }
      : { p_answer_id: id, p_visitor_id: state.visitorId };

    button.disabled = true;

    try {
      var result = await state.client.rpc(functionName, params);
      if (result.error) {
        throw result.error;
      }

      var row = Array.isArray(result.data) ? result.data[0] : result.data;
      if (!row) {
        throw new Error('Empty like response.');
      }

      var liked = Boolean(row.liked);
      var count = Number(row.like_count) || 0;
      applyLikeToData(board, kind, id, liked, count);
      syncLikeButtons(board, kind, id, liked, count);
      setBoardStatus(board, '', '');
    } catch (error) {
      console.error('Unable to update the like.', error);
      setBoardStatus(board, 'likeError', 'error');
    } finally {
      button.disabled = false;
    }
  }

  function handleLanguageChange() {
    state.boards.forEach(function (board) {
      var input = board.querySelector('[data-qa-input]');
      if (input) {
        updatePlaceholder(input);
      }

      var form = board.querySelector('[data-qa-form]');
      if (form) {
        refreshFormStatus(form);
      }

      if (Array.isArray(board._qaData)) {
        renderBoard(board);
      }

      if (board._qaStatusKey) {
        setBoardStatus(board, board._qaStatusKey, board._qaStatusType || '');
      }
    });
  }

  function initializeBoard(board) {
    var form = board.querySelector('[data-qa-form]');
    var input = board.querySelector('[data-qa-input]');

    if (input) {
      updatePlaceholder(input);
      updateFormCounter(form);
      input.addEventListener('input', function () {
        updateFormCounter(form);
        if (form._qaStatusType === 'error') {
          setFormStatus(form, '', '');
        }
      });
    }

    if (form) {
      form.addEventListener('submit', function (event) {
        submitQuestion(form, event);
      });
    }
  }

  function initialize() {
    state.boards = Array.prototype.slice.call(document.querySelectorAll(BOARD_SELECTOR));
    if (state.boards.length === 0) {
      return;
    }

    state.visitorId = getVisitorId();
    state.client = createPublicClient();

    state.boards.forEach(function (board) {
      initializeBoard(board);
    });

    document.addEventListener('click', function (event) {
      var button = event.target.closest('[data-qa-like]');
      if (button) {
        handleLike(button);
      }
    });

    window.addEventListener('site:langchange', handleLanguageChange);

    state.boards.forEach(function (board) {
      if (board.dataset.qaReady === 'true') {
        loadBoard(board);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})();
