(function () {
  'use strict';

  var TEXT = {
    en: {
      anonymous: 'Anonymous',
      author: 'Haotian Yang',
      authorBadge: 'Author reply',
      invalidCredentials: 'Email or password is incorrect.',
      notAdmin: 'This account is not listed as a Q&A administrator.',
      authError: 'Could not verify the administrator account. Please try again.',
      scriptError: 'The Q&A client could not load. Check your connection and refresh.',
      signingIn: 'Signing in…',
      loading: 'Loading questions…',
      loadError: 'Could not load questions. Please refresh and try again.',
      replyLabel: 'Reply',
      replyPlaceholder: 'Write a reply…',
      postReply: 'Post reply',
      postingReply: 'Posting reply…',
      replyTooShort: 'A reply must contain at least 2 characters.',
      replyTooLong: 'A reply must be 2,000 characters or fewer.',
      replyError: 'Could not post the reply. Please try again.',
      replyPosted: 'Reply posted.',
      deleteQuestion: 'Delete question',
      deleteAnswer: 'Delete reply',
      confirmDeleteQuestion: 'Delete this question, all of its replies, and all likes? This cannot be undone.',
      confirmDeleteAnswer: 'Delete this reply? This cannot be undone.',
      deleteError: 'Could not delete the item. Please try again.',
      noReplyYet: 'No reply yet.',
      noQuestions: 'No questions yet.',
      empty: 'No questions yet.'
    },
    zh: {
      anonymous: '匿名访客',
      author: '杨昊天',
      authorBadge: '博主回复',
      invalidCredentials: '邮箱或密码不正确。',
      notAdmin: '该账号不在问答管理员名单中。',
      authError: '无法验证管理员账号，请稍后再试。',
      scriptError: '问答管理脚本加载失败，请检查网络后刷新。',
      signingIn: '正在登录…',
      loading: '正在加载提问…',
      loadError: '加载提问失败，请刷新后重试。',
      replyLabel: '回复',
      replyPlaceholder: '写下回复…',
      postReply: '发布回复',
      postingReply: '正在发布…',
      replyTooShort: '回复至少需要 2 个字符。',
      replyTooLong: '回复不能超过 2,000 个字符。',
      replyError: '回复发布失败，请稍后再试。',
      replyPosted: '回复已发布。',
      deleteQuestion: '删除提问',
      deleteAnswer: '删除回复',
      confirmDeleteQuestion: '确定删除这条提问、它的全部回复和点赞吗？此操作无法撤销。',
      confirmDeleteAnswer: '确定删除这条回复吗？此操作无法撤销。',
      deleteError: '删除失败，请稍后再试。',
      noReplyYet: '尚未回复。',
      noQuestions: '还没有提问。',
      empty: '还没有提问。'
    }
  };

  var state = {
    client: null,
    questions: [],
    drafts: {},
    replyStatus: {},
    authStatusKey: '',
    authStatusType: '',
    adminStatusKey: '',
    adminStatusType: ''
  };

  function currentLang() {
    return document.documentElement.getAttribute('lang') === 'zh' ? 'zh' : 'en';
  }

  function t(key) {
    var table = TEXT[currentLang()] || TEXT.en;
    return table[key] || key;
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

  function createClient() {
    var config = readConfig();

    if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase) {
      return null;
    }

    try {
      return window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false
        }
      });
    } catch (error) {
      console.error('Unable to create the admin client.', error);
      return null;
    }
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

  function formatDateTime(value) {
    var date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value || '');
    }

    return new Intl.DateTimeFormat(currentLang() === 'zh' ? 'zh-CN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  function formatLikes(count) {
    if (currentLang() === 'zh') {
      return count + ' 人点赞';
    }
    return count === 1 ? '1 like' : count + ' likes';
  }

  function extractCount(value) {
    if (Array.isArray(value)) {
      return Number(value[0] && value[0].count) || 0;
    }

    if (value && typeof value === 'object') {
      return Number(value.count) || 0;
    }

    return Number(value) || 0;
  }

  function normalizeQuestion(question) {
    var answers = Array.isArray(question.qa_answers) ? question.qa_answers : [];

    return {
      id: question.id,
      body: question.body || '',
      created_at: question.created_at,
      like_count: extractCount(question.qa_question_likes),
      answers: answers.map(function (answer) {
        return {
          id: answer.id,
          body: answer.body || '',
          created_at: answer.created_at,
          like_count: extractCount(answer.qa_answer_likes)
        };
      })
    };
  }

  function dom() {
    return {
      auth: document.querySelector('[data-qa-auth]'),
      app: document.querySelector('[data-qa-app]'),
      loginForm: document.querySelector('[data-qa-login-form]'),
      loginEmail: document.querySelector('[data-qa-login-email]'),
      loginPassword: document.querySelector('[data-qa-login-password]'),
      loginSubmit: document.querySelector('[data-qa-login-submit]'),
      authStatus: document.querySelector('[data-qa-auth-status]'),
      adminEmail: document.querySelector('[data-qa-admin-email]'),
      logout: document.querySelector('[data-qa-logout]'),
      adminStatus: document.querySelector('[data-qa-admin-status]'),
      adminList: document.querySelector('[data-qa-admin-list]'),
      adminEmpty: document.querySelector('[data-qa-admin-empty]'),
      questionCount: document.querySelector('[data-qa-question-count]'),
      answerCount: document.querySelector('[data-qa-answer-count]'),
      unansweredCount: document.querySelector('[data-qa-unanswered-count]')
    };
  }

  var nodes = dom();

  function refreshAuthStatus() {
    if (!nodes.authStatus) {
      return;
    }

    nodes.authStatus.textContent = state.authStatusKey ? t(state.authStatusKey) : '';
    nodes.authStatus.classList.toggle('is-error', state.authStatusType === 'error');
  }

  function setAuthStatus(key, type) {
    state.authStatusKey = key || '';
    state.authStatusType = type || '';
    refreshAuthStatus();
  }

  function refreshAdminStatus() {
    if (!nodes.adminStatus) {
      return;
    }

    nodes.adminStatus.textContent = state.adminStatusKey ? t(state.adminStatusKey) : '';
    nodes.adminStatus.classList.toggle('is-error', state.adminStatusType === 'error');
  }

  function setAdminStatus(key, type) {
    state.adminStatusKey = key || '';
    state.adminStatusType = type || '';
    refreshAdminStatus();
  }

  function showLogin() {
    nodes.auth.hidden = false;
    nodes.app.hidden = true;
  }

  function showApp(email) {
    nodes.auth.hidden = true;
    nodes.app.hidden = false;
    if (nodes.adminEmail) {
      nodes.adminEmail.textContent = email || '';
    }
  }

  function setButtonBusy(button, busy) {
    if (!button) {
      return;
    }

    button.disabled = busy;
    if (busy) {
      button.setAttribute('aria-busy', 'true');
    } else {
      button.removeAttribute('aria-busy');
    }
  }

  function updatePlaceholders() {
    [
      nodes.loginEmail,
      nodes.loginPassword
    ].forEach(function (input) {
      if (!input) {
        return;
      }
      var zh = currentLang() === 'zh';
      input.placeholder = input.dataset[zh ? 'placeholderZh' : 'placeholderEn'] || '';
    });

    if (nodes.adminList) {
      nodes.adminList.querySelectorAll('[data-qa-reply-input]').forEach(function (input) {
        input.placeholder = t('replyPlaceholder');
      });
    }
  }

  function refreshReplyStatus(form) {
    var questionId = form.dataset.questionId;
    var status = form.querySelector('[data-qa-reply-status]');
    var entry = state.replyStatus[questionId] || {};

    if (!status) {
      return;
    }

    status.textContent = entry.key ? t(entry.key) : '';
    status.classList.toggle('is-error', entry.type === 'error');
    status.classList.toggle('is-success', entry.type === 'success');
  }

  function setReplyStatus(questionId, key, type) {
    state.replyStatus[questionId] = { key: key || '', type: type || '' };

    var form = nodes.adminList && nodes.adminList.querySelector(
      '[data-qa-reply-form][data-question-id="' + questionId + '"]'
    );
    if (form) {
      refreshReplyStatus(form);
    }
  }

  function buildAnswer(answer) {
    var wrapper = make('div', 'qa-admin__answer');
    var head = make('div', 'qa-admin__answer-head');
    var author = make('div', 'qa-admin__answer-author');
    author.append(
      buildAnonymousAvatar(),
      make('span', 'qa-badge', t('authorBadge'))
    );

    var tools = make('div', 'qa-admin__answer-tools');
    tools.append(make('span', 'qa-admin__likes', formatLikes(answer.like_count)));

    var deleteButton = make('button', 'qa-btn qa-btn--danger-ghost qa-btn--small');
    deleteButton.type = 'button';
    deleteButton.dataset.qaDeleteAnswer = answer.id;
    deleteButton.append(
      icon('fa-regular fa-trash-can'),
      make('span', '', t('deleteAnswer'))
    );
    tools.append(deleteButton);

    head.append(author, tools);
    wrapper.append(
      head,
      make('span', 'qa-admin__answer-date', formatDateTime(answer.created_at)),
      make('p', 'qa-admin__answer-body', answer.body)
    );
    return wrapper;
  }

  function buildThread(question) {
    var thread = make('article', 'qa-admin__thread');
    thread.dataset.questionId = question.id;

    var head = make('div', 'qa-admin__thread-head');
    var meta = make('div', 'qa-admin__question-meta');
    meta.append(
      icon('fa-solid fa-user'),
      make('span', '', t('anonymous')),
      make('span', 'qa-admin__dot', '·'),
      make('span', '', formatDateTime(question.created_at)),
      make('span', 'qa-admin__dot', '·'),
      make('span', 'qa-admin__likes', formatLikes(question.like_count))
    );

    var deleteQuestion = make('button', 'qa-btn qa-btn--danger-ghost qa-btn--small');
    deleteQuestion.type = 'button';
    deleteQuestion.dataset.qaDeleteQuestion = question.id;
    deleteQuestion.append(
      icon('fa-regular fa-trash-can'),
      make('span', '', t('deleteQuestion'))
    );
    head.append(meta, deleteQuestion);
    thread.append(head);
    thread.append(make('p', 'qa-admin__question-body', question.body));

    var answers = make('div', 'qa-admin__answers');
    if (question.answers.length === 0) {
      answers.append(make('p', 'qa-admin__no-reply', t('noReplyYet')));
    } else {
      question.answers.forEach(function (answer) {
        answers.append(buildAnswer(answer));
      });
    }
    thread.append(answers);

    var form = make('form', 'qa-admin__reply-form');
    form.dataset.qaReplyForm = '';
    form.dataset.questionId = question.id;
    form.noValidate = true;

    var label = make('label', 'qa-admin__reply-label');
    label.append(make('span', 'qa-admin__reply-label-text', t('replyLabel')));

    var input = make('textarea', 'qa-admin__reply-input');
    input.rows = 2;
    input.maxLength = 2000;
    input.required = true;
    input.placeholder = t('replyPlaceholder');
    input.dataset.qaReplyInput = '';
    input.value = state.drafts[question.id] || '';
    label.append(input);

    var footer = make('div', 'qa-admin__reply-footer');
    var status = make('span', 'qa-admin__reply-status');
    status.dataset.qaReplyStatus = '';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    var submit = make('button', 'qa-btn qa-btn--primary qa-btn--small');
    submit.type = 'submit';
    submit.append(
      icon('fa-solid fa-paper-plane'),
      make('span', 'qa-admin__reply-submit-label', t('postReply'))
    );

    footer.append(status, submit);
    form.append(label, footer);
    form._qaSubmit = submit;
    thread.append(form);
    return thread;
  }

  function renderAdmin() {
    if (!nodes.adminList) {
      return;
    }

    var totalAnswers = 0;
    var unanswered = 0;

    state.questions.forEach(function (question) {
      totalAnswers += question.answers.length;
      if (question.answers.length === 0) {
        unanswered += 1;
      }
    });

    if (nodes.questionCount) {
      nodes.questionCount.textContent = String(state.questions.length);
    }
    if (nodes.answerCount) {
      nodes.answerCount.textContent = String(totalAnswers);
    }
    if (nodes.unansweredCount) {
      nodes.unansweredCount.textContent = String(unanswered);
    }

    nodes.adminList.replaceChildren.apply(nodes.adminList, state.questions.map(buildThread));
    if (nodes.adminEmpty) {
      nodes.adminEmpty.hidden = state.questions.length !== 0;
    }

    nodes.adminList.querySelectorAll('[data-qa-reply-form]').forEach(refreshReplyStatus);
    updatePlaceholders();
    refreshAdminStatus();
  }

  async function loadQuestions() {
    if (!state.client) {
      return;
    }

    setAdminStatus('loading', '');

    try {
      var result = await state.client
        .from('qa_questions')
        .select('id,body,created_at,qa_answers(id,body,created_at,qa_answer_likes(count)),qa_question_likes(count)')
        .order('created_at', { ascending: false });

      if (result.error) {
        throw result.error;
      }

      state.questions = (Array.isArray(result.data) ? result.data : []).map(normalizeQuestion);
      setAdminStatus('', '');
      renderAdmin();
    } catch (error) {
      console.error('Unable to load admin questions.', error);
      setAdminStatus('loadError', 'error');
    }
  }

  async function verifyAdmin() {
    var result = await state.client.rpc('qa_is_admin');

    if (result.error) {
      throw result.error;
    }

    if (result.data !== true) {
      await state.client.auth.signOut();
      showLogin();
      setAuthStatus('notAdmin', 'error');
      return false;
    }

    var sessionResult = await state.client.auth.getSession();
    var user = sessionResult.data.session && sessionResult.data.session.user;
    showApp(user && user.email);
    setAuthStatus('', '');
    await loadQuestions();
    return true;
  }

  async function handleLogin(event) {
    event.preventDefault();

    if (!state.client || !nodes.loginForm) {
      return;
    }

    var email = nodes.loginEmail ? nodes.loginEmail.value.trim() : '';
    var password = nodes.loginPassword ? nodes.loginPassword.value : '';

    if (!email || !password) {
      setAuthStatus('invalidCredentials', 'error');
      return;
    }

    setButtonBusy(nodes.loginSubmit, true);
    setAuthStatus('signingIn', '');

    try {
      var result = await state.client.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (result.error) {
        setAuthStatus('invalidCredentials', 'error');
        return;
      }

      var allowed;
      try {
        allowed = await verifyAdmin();
      } catch (error) {
        console.error('Unable to verify the administrator.', error);
        await state.client.auth.signOut();
        showLogin();
        setAuthStatus('authError', 'error');
        return;
      }

      if (allowed && nodes.loginPassword) {
        nodes.loginPassword.value = '';
      }
    } catch (error) {
      console.error('Unable to sign in.', error);
      setAuthStatus('invalidCredentials', 'error');
    } finally {
      setButtonBusy(nodes.loginSubmit, false);
    }
  }

  async function handleLogout() {
    if (!state.client) {
      return;
    }

    try {
      await state.client.auth.signOut();
    } catch (error) {
      console.error('Unable to sign out.', error);
    }

    state.questions = [];
    state.drafts = {};
    state.replyStatus = {};
    if (nodes.adminList) {
      nodes.adminList.replaceChildren();
    }
    setAdminStatus('', '');
    setAuthStatus('', '');
    showLogin();
  }

  async function deleteItem(type, id, button) {
    var question = type === 'question'
      ? t('confirmDeleteQuestion')
      : t('confirmDeleteAnswer');

    if (!window.confirm(question)) {
      return;
    }

    button.disabled = true;
    setAdminStatus('', '');

    try {
      var table = type === 'question' ? 'qa_questions' : 'qa_answers';
      var result = await state.client.from(table).delete().eq('id', id);

      if (result.error) {
        throw result.error;
      }
    } catch (error) {
      console.error('Unable to delete Q&A item.', error);
      button.disabled = false;
      setAdminStatus('deleteError', 'error');
      return;
    }

    if (type === 'question') {
      delete state.drafts[id];
      delete state.replyStatus[id];
    }

    await loadQuestions();
    setAdminStatus('', '');
  }

  async function handleAdminClick(event) {
    var deleteQuestion = event.target.closest('[data-qa-delete-question]');
    if (deleteQuestion) {
      deleteItem('question', deleteQuestion.dataset.qaDeleteQuestion, deleteQuestion);
      return;
    }

    var deleteAnswer = event.target.closest('[data-qa-delete-answer]');
    if (deleteAnswer) {
      deleteItem('answer', deleteAnswer.dataset.qaDeleteAnswer, deleteAnswer);
    }
  }

  function handleAdminInput(event) {
    var input = event.target.closest('[data-qa-reply-input]');
    if (!input) {
      return;
    }

    var form = input.closest('[data-qa-reply-form]');
    if (!form) {
      return;
    }

    state.drafts[form.dataset.questionId] = input.value;

    var current = state.replyStatus[form.dataset.questionId];
    if (current && current.type === 'error') {
      setReplyStatus(form.dataset.questionId, '', '');
    }
  }

  async function handleReplySubmit(event) {
    var form = event.target.closest('[data-qa-reply-form]');
    if (!form || !state.client) {
      return;
    }

    event.preventDefault();

    var input = form.querySelector('[data-qa-reply-input]');
    var submit = form._qaSubmit;
    var questionId = form.dataset.questionId;

    if (!input || !submit || submit.disabled) {
      return;
    }

    var body = input.value.trim();
    if (body.length < 2) {
      setReplyStatus(questionId, 'replyTooShort', 'error');
      input.focus();
      return;
    }

    if (body.length > 2000) {
      setReplyStatus(questionId, 'replyTooLong', 'error');
      input.focus();
      return;
    }

    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    setReplyStatus(questionId, 'postingReply', '');

    try {
      var result = await state.client.from('qa_answers').insert({
        question_id: questionId,
        body: body
      });

      if (result.error) {
        throw result.error;
      }

      delete state.drafts[questionId];
      setReplyStatus(questionId, 'replyPosted', 'success');
      await loadQuestions();
    } catch (error) {
      console.error('Unable to post the reply.', error);
      setReplyStatus(questionId, 'replyError', 'error');
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  }

  function handleLanguageChange() {
    refreshAuthStatus();
    updatePlaceholders();

    if (!nodes.app || nodes.app.hidden) {
      return;
    }

    renderAdmin();
  }

  async function initialize() {
    if (!nodes.auth || !nodes.app) {
      return;
    }

    state.client = createClient();
    if (!state.client) {
      setAuthStatus('scriptError', 'error');
      return;
    }

    if (nodes.loginForm) {
      nodes.loginForm.addEventListener('submit', handleLogin);
    }
    if (nodes.logout) {
      nodes.logout.addEventListener('click', handleLogout);
    }
    if (nodes.adminList) {
      nodes.adminList.addEventListener('click', handleAdminClick);
      nodes.adminList.addEventListener('input', handleAdminInput);
      nodes.adminList.addEventListener('submit', handleReplySubmit);
    }

    window.addEventListener('site:langchange', handleLanguageChange);
    updatePlaceholders();

    try {
      var sessionResult = await state.client.auth.getSession();
      if (sessionResult.error) {
        throw sessionResult.error;
      }

      if (sessionResult.data.session) {
        await verifyAdmin();
      } else {
        showLogin();
      }
    } catch (error) {
      console.error('Unable to restore the admin session.', error);
      showLogin();
      setAuthStatus('authError', 'error');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})();
