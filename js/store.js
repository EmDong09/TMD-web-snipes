/*
 * Local state for the prototype. Everything a viewer does (accounts, profile
 * edits, uploads, likes, comments) is saved to this browser's localStorage,
 * layered on top of the read-only seed data in data.js.
 */
(function () {
  const KEY = 'tmd-web-snipes:v1';
  const seed = window.SEED;

  const blank = () => ({
    accounts: [],
    session: null,
    members: {},      // new or edited member records, keyed by id
    uploads: [],      // snipes submitted in this browser
    likes: {},        // snipeId -> true
    commentLikes: {}, // commentId -> true
    comments: {}      // snipeId -> [comment]
  });

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? Object.assign(blank(), JSON.parse(raw)) : blank();
    } catch (e) {
      return blank();
    }
  }

  // Every visit starts signed out. Who is signed in lives only in memory for the
  // current visit, so opening or reloading the site always shows the sign-in page.
  // Accounts, profiles, uploads, likes and comments are still saved between visits.
  let state = load();
  state.session = null;
  const listeners = new Set();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.assign({}, state, { session: null })));
      return true;
    } catch (e) {
      return false;
    }
  }

  // `kind` tells the page what changed, so small updates (a like, a comment)
  // can patch the screen in place instead of redrawing everything.
  function commit(kind = 'change', detail = null) {
    const ok = save();
    listeners.forEach((fn) => fn(kind, detail));
    return ok;
  }

  // Another tab changed the data: pick it up so the Leaderboard stays live.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const session = state.session;
    state = load();
    state.session = session; // another tab's changes never sign this one in or out
    listeners.forEach((fn) => fn('external', null));
  });

  /* ---------- members ---------- */

  function allMembers() {
    const list = seed.members.map((m) => state.members[m.id] || m);
    Object.values(state.members).forEach((m) => {
      if (!seed.members.some((s) => s.id === m.id)) list.push(m);
    });
    return list;
  }
  const member = (id) => allMembers().find((m) => m.id === id) || null;
  const fullName = (m) => (m ? `${m.first} ${m.last}`.trim() : 'Unknown');
  const team = (id) => seed.teams.find((t) => t.id === id) || null;

  function snipeCount(m) {
    return (m.snipes || 0) + state.uploads.filter((s) => s.by === m.id).length;
  }
  function timesSniped(m) {
    return (m.sniped || 0) + state.uploads.filter((s) => s.target === m.id).length;
  }

  // Standard competition ranking: ties share a rank, the next rank skips (1, 2, 2, 4).
  function rankings() {
    const list = allMembers().map((m, i) => ({ m, i, count: snipeCount(m) }));
    list.sort((a, b) => b.count - a.count || a.i - b.i);
    list.forEach((row, idx) => {
      row.rank = idx > 0 && row.count === list[idx - 1].count ? list[idx - 1].rank : idx + 1;
    });
    return list;
  }

  function teamStandings() {
    const members = allMembers();
    return seed.teams
      .map((t, i) => {
        const roster = members.filter((m) => m.team === t.id);
        return { team: t, i, roster, points: roster.reduce((n, m) => n + snipeCount(m), 0) };
      })
      .sort((a, b) => b.points - a.points || a.i - b.i);
  }

  /* ---------- snipes ---------- */

  function allSnipes() {
    return seed.snipes
      .concat(state.uploads)
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  const snipe = (id) => allSnipes().find((s) => s.id === id) || null;

  function comments(s) {
    return (s.comments || []).concat(state.comments[s.id] || []);
  }

  function semesterOf(iso) {
    const d = new Date(iso);
    const yy = String(d.getFullYear()).slice(2);
    const mo = d.getMonth();
    if (mo >= 8) return 'F' + yy;   // Sep–Dec
    if (mo <= 3) return 'W' + yy;   // Jan–Apr
    return 'S' + yy;                // May–Aug
  }

  /* ---------- auth ---------- */

  function accounts() {
    return seed.accounts.concat(state.accounts);
  }
  function findAccount(email) {
    const e = email.trim().toLowerCase();
    return accounts().find((a) => a.email === e) || null;
  }

  function signUp(email, password) {
    const e = email.trim().toLowerCase();
    const id = e.split('@')[0];
    const existing = member(id);
    state.accounts.push({ email: e, password, memberId: id });
    if (existing) {
      // Claiming a seeded profile: confirm it on the setup screen, prefilled.
      state.members[id] = Object.assign({}, existing, { email: e, uniqname: id, incomplete: true });
    } else {
      state.members[id] = { id, first: '', last: '', team: '', avatar: null, year: '', snipes: 0, sniped: 0, email: e, uniqname: id, incomplete: true };
    }
    state.session = id;
    commit();
    return id;
  }

  function logIn(email) {
    state.session = findAccount(email).memberId;
    commit();
  }

  function logOut() {
    state.session = null;
    commit();
  }

  // Back from profile setup: undo the unfinished sign-up so the same email can sign up again.
  function cancelSignUp() {
    const id = state.session;
    state.accounts = state.accounts.filter((a) => a.memberId !== id);
    if (state.members[id] && state.members[id].incomplete) delete state.members[id];
    state.session = null;
    commit();
  }

  function currentUser() {
    return state.session ? member(state.session) : null;
  }

  function updateMember(id, changes) {
    const base = member(id);
    state.members[id] = Object.assign({}, base, changes);
    const onlyAvatar = Object.keys(changes).length === 1 && 'avatar' in changes;
    return commit(onlyAvatar ? 'avatar' : 'change', id);
  }

  /* ---------- actions ---------- */

  function addSnipe({ by, target, img, caption }) {
    const s = { id: 'u-' + Date.now(), by, target, img, caption, date: new Date().toISOString(), comments: [] };
    state.uploads.push(s);
    if (!commit()) {
      state.uploads.pop();
      return null;
    }
    return s;
  }

  function toggleLike(id) {
    if (state.likes[id]) delete state.likes[id];
    else state.likes[id] = true;
    commit('like', id);
  }

  function toggleCommentLike(id) {
    if (state.commentLikes[id]) delete state.commentLikes[id];
    else state.commentLikes[id] = true;
    commit('comment-like', id);
  }

  function addComment(snipeId, by, text) {
    (state.comments[snipeId] = state.comments[snipeId] || []).push({
      id: 'c-' + Date.now(), by, text, date: new Date().toISOString(), likes: 0
    });
    commit('comment', snipeId);
  }

  // Only snipes uploaded in this browser can be deleted; the designs' sample photos stay.
  const canDelete = (s, userId) => !!s && s.by === userId && state.uploads.some((u) => u.id === s.id);

  function deleteSnipe(id) {
    const removed = state.uploads.find((u) => u.id === id);
    if (!removed) return false;
    state.uploads = state.uploads.filter((u) => u.id !== id);
    (state.comments[id] || []).forEach((c) => delete state.commentLikes[c.id]);
    delete state.comments[id];
    delete state.likes[id];
    commit();
    return true;
  }

  window.Store = {
    get state() { return state; },
    subscribe: (fn) => listeners.add(fn),
    teams: seed.teams,
    semesters: seed.semesters,
    allMembers, member, fullName, team, snipeCount, timesSniped, rankings, teamStandings,
    allSnipes, snipe, comments, semesterOf,
    findAccount, signUp, logIn, logOut, cancelSignUp, currentUser, updateMember,
    addSnipe, toggleLike, toggleCommentLike, addComment, canDelete, deleteSnipe,
    isLiked: (id) => !!state.likes[id],
    isCommentLiked: (id) => !!state.commentLikes[id]
  };
})();
