/*
 * TMD Web Snipes — clickable prototype built from the hi-fi Figma screens.
 * Hash routes (plain names):  #signup  #setup  #home  #leaderboard  #gallery  #profile  #u-<id>
 * Pop-ups (upload, submitted, snipe viewer) are overlays on top of the current page.
 */
(function () {
  const S = window.Store;
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');

  /* ================= helpers ================= */

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const clock = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const shortDate = (iso) => { const d = new Date(iso); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };
  const semDate = (iso) => `${S.semesterOf(iso)} · ${shortDate(iso)}`;

  function submittedLabel(iso) {
    const d = new Date(iso);
    const now = new Date();
    const y = new Date(now); y.setDate(now.getDate() - 1);
    const day = sameDay(d, now) ? 'today' : sameDay(d, y) ? 'yesterday' : shortDate(iso);
    return `Submitted ${day} at ${clock(iso)}`;
  }

  function ago(iso) {
    const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
    if (s < 60) return 'now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    if (s < 604800) return Math.floor(s / 86400) + 'd';
    return shortDate(iso);
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const profileHref = (id) => (S.currentUser() && S.currentUser().id === id ? '#profile' : `#u-${encodeURIComponent(id)}`);

  function avatar(m, size, extra = '') {
    const src = (m && m.avatar) || 'assets/avatars/default.svg';
    return `<img class="avatar ${extra}" src="${esc(src)}" width="${size}" height="${size}" alt=""${m ? ` data-member="${esc(m.id)}"` : ''}>`;
  }

  // Reads an image file and returns a downscaled JPEG data URL (keeps localStorage small).
  function readImage(file, maxSide) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const isImageFile = (f) => f && /^image\/(jpeg|png)$/.test(f.type);

  const icons = {
    heart: (filled, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 18 18" aria-hidden="true"><path d="M14.25 10.5C15.3675 9.405 16.5 8.0925 16.5 6.375C16.5 5.28098 16.0654 4.23177 15.2918 3.45818C14.5182 2.6846 13.469 2.25 12.375 2.25C11.055 2.25 10.125 2.625 9 3.75C7.875 2.625 6.945 2.25 5.625 2.25C4.53098 2.25 3.48177 2.6846 2.70818 3.45818C1.9346 4.23177 1.5 5.28098 1.5 6.375C1.5 8.1 2.625 9.4125 3.75 10.5L9 15.75L14.25 10.5Z" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    // Same stroke style as the other card icons (18px, 1.5 stroke).
    trash: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M2.25 4.5H15.75M6.75 4.5V3C6.75 2.586 7.086 2.25 7.5 2.25H10.5C10.914 2.25 11.25 2.586 11.25 3V4.5M4.125 4.5L4.875 15C4.906 15.427 5.262 15.75 5.69 15.75H12.31C12.738 15.75 13.094 15.427 13.125 15L13.875 4.5M7.5 8.25V12.375M10.5 8.25V12.375" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  };

  /* ================= UI state that outlives a render ================= */

  const ui = {
    modal: null,
    contexts: {},
    gallery: { sems: new Set(['F26']), q: '', shown: 9, menu: false },
    other: { id: null, sems: new Set(['F26']), modes: new Set(['snipes']), shown: 12, menu: false },
    teamsOpen: null
  };

  /* ================= shared chrome ================= */

  function nav(active) {
    const me = S.currentUser();
    const item = (href, key, label, inner) =>
      `<a class="nav-btn${active === key ? ' is-active' : ''}" href="${href}" aria-label="${label}"${active === key ? ' aria-current="page"' : ''}>${inner}</a>`;
    return `
      <header class="nav">
        <a class="brand" href="#home" aria-label="TMD Web Snipes home">
          <span class="brand__logo" aria-hidden="true"></span>
          <span class="brand__name">TMD Web Snipes</span>
        </a>
        <nav class="nav__icons" aria-label="Main">
          ${item('#leaderboard', 'leaderboard', 'Leaderboard', '<img src="assets/icons/leaderboard.svg" width="22" height="22" alt="">')}
          ${item('#gallery', 'gallery', 'Gallery', '<img src="assets/icons/gallery.svg" width="22" height="22" alt="">')}
          ${item('#profile', 'profile', 'Your profile', avatar(me, 48, 'nav-btn__avatar'))}
        </nav>
      </header>`;
  }

  const footer = () => `
    <footer class="footer">
      <span class="footer__name">TMD Web Snipes</span>
      <span class="footer__copy">© 2026 TMD</span>
    </footer>`;

  function page(active, main) {
    return `${nav(active)}<main class="main" id="main">${main}</main>${footer()}`;
  }

  /* ================= components ================= */

  function rankRow(row, size = 40) {
    const m = row.m;
    return `
      <li class="rank-row">
        <span class="rank-row__num">${row.rank}</span>
        <a class="rank-row__pic" href="${profileHref(m.id)}" aria-label="${esc(S.fullName(m))}’s profile">${avatar(m, size)}</a>
        <span class="rank-row__text">
          <a class="rank-row__name" href="${profileHref(m.id)}">${esc(S.fullName(m))}</a>
          <span class="rank-row__count">${plural(row.count, 'snipe', 'snipes')}</span>
        </span>
      </li>`;
  }

  function rankColumns(rows, perCol) {
    const cols = [];
    for (let i = 0; i < rows.length; i += perCol) cols.push(rows.slice(i, i + perCol));
    return `<div class="rank-cols">${cols.map((c) => `<ol class="rank-col">${c.map((r) => rankRow(r)).join('')}</ol>`).join('')}</div>`;
  }

  // label: 'clock' for today's feed, 'date' elsewhere. size: 'lg' (373) or 'sm' (282).
  // opts.deletable: show a delete button (only used for "My snipes" on your own profile).
  function snipeCard(s, context, label, size = 'lg', opts = {}) {
    const by = S.member(s.by);
    const target = S.member(s.target);
    const liked = S.isLiked(s.id);
    const title = `${S.fullName(by)} sniped ${S.fullName(target)}`;
    return `
      <article class="snipe snipe--${size}">
        <button class="snipe__photo" type="button" data-open="${esc(s.id)}" data-context="${context}" aria-label="Open snipe: ${esc(title)}">
          <img src="${esc(s.img)}" alt="${esc(title)}" loading="lazy">
        </button>
        <div class="snipe__head">
          <a href="${profileHref(by.id)}">${esc(S.fullName(by))}</a> sniped <a href="${profileHref(target.id)}">${esc(S.fullName(target))}</a>
        </div>
        <div class="snipe__foot">
          <span class="snipe__time">${label === 'clock' ? clock(s.date) : semDate(s.date)}</span>
          <span class="snipe__actions">
            <button type="button" class="icon-btn like${liked ? ' is-liked' : ''}" data-like="${esc(s.id)}" aria-pressed="${liked}" aria-label="${liked ? 'Unlike' : 'Like'}">${icons.heart(liked)}</button>
            <button type="button" class="icon-btn" data-open="${esc(s.id)}" data-context="${context}" data-focus="comment" aria-label="Comments"><img src="assets/icons/comment.svg" width="18" height="18" alt=""></button>
            <a class="icon-btn" href="${esc(s.img)}" download="${esc(downloadName(s))}" aria-label="Download photo"><img src="assets/icons/download.svg" width="18" height="18" alt=""></a>
            ${opts.deletable && S.canDelete(s, S.currentUser().id) ? `<button type="button" class="icon-btn icon-btn--delete" data-delete="${esc(s.id)}" aria-label="Delete snipe">${icons.trash}</button>` : ''}
          </span>
        </div>
      </article>`;
  }

  function downloadName(s) {
    const slug = (m) => S.fullName(m).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const ext = /^data:image\/png|\.png$/i.test(s.img) ? 'png' : 'jpg';
    return `snipe-${slug(S.member(s.by))}-${slug(S.member(s.target))}.${ext}`;
  }

  function snipeGrid(list, context, label, size, opts) {
    ui.contexts[context] = list.map((s) => s.id);
    return list.map((s) => snipeCard(s, context, label, size, opts)).join('');
  }

  function semesterMenu(selected, open, scope) {
    return `
      <div class="dropdown${open ? ' is-open' : ''}">
        <button type="button" class="dropdown__btn" data-menu="${scope}" aria-expanded="${open}" aria-haspopup="true">
          Semester${selected.size ? `<span class="dropdown__count">(${selected.size})</span>` : ''}
          <img class="dropdown__arrow" src="assets/icons/arrow-up-small.svg" width="12" height="12" alt="">
        </button>
        <div class="dropdown__menu" role="group" aria-label="Semesters" ${open ? '' : 'hidden'}>
          ${S.semesters.map((sem) => `
            <label class="check">
              <input type="checkbox" data-sem="${scope}" value="${sem.id}" ${selected.has(sem.id) ? 'checked' : ''}>
              <span class="check__box" aria-hidden="true"></span>
              ${sem.label}
            </label>`).join('')}
        </div>
      </div>`;
  }

  /* ================= views ================= */

  function viewAuth() {
    return `
      <div class="auth">
        <div class="auth__bg" aria-hidden="true"></div>
        <form class="card auth-card" id="auth-form" novalidate>
          <img class="auth-card__logo" src="assets/img/logo.png" width="88" height="88" alt="The Michigan Daily">
          <h1 class="auth-card__title">Web Snipes</h1>
          <div class="form-stack">
            <div class="field">
              <label for="auth-email">Email</label>
              <input class="input" id="auth-email" name="email" type="email" placeholder="you@umich.edu" autocomplete="email" required>
            </div>
            <div class="field">
              <label for="auth-password">Password</label>
              <input class="input" id="auth-password" name="password" type="password" autocomplete="current-password" required>
            </div>
            <p class="form-error" id="auth-error" role="alert" hidden></p>
          </div>
          <div class="auth-card__actions">
            <button class="btn btn--primary btn--block" type="submit" data-auth="signup">Sign up</button>
            <p class="muted">Already have an account?</p>
            <button class="btn btn--secondary btn--block" type="submit" data-auth="login">Log in</button>
          </div>
        </form>
      </div>`;
  }

  function teamOptions(selected) {
    return `<option value="" disabled ${selected ? '' : 'selected'} hidden>Select a team</option>` +
      S.teams.map((t) => `<option value="${t.id}" ${t.id === selected ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  }

  function profileFields(m, idPrefix) {
    return `
      <div class="field-grid">
        <div class="field">
          <label for="${idPrefix}-first">First Name</label>
          <input class="input" id="${idPrefix}-first" name="first" placeholder="First" value="${esc(m.first)}" autocomplete="given-name" required>
        </div>
        <div class="field">
          <label for="${idPrefix}-last">Last Name</label>
          <input class="input" id="${idPrefix}-last" name="last" placeholder="Last" value="${esc(m.last)}" autocomplete="family-name" required>
        </div>
        <div class="field">
          <label for="${idPrefix}-email">Email</label>
          <input class="input" id="${idPrefix}-email" name="email" placeholder="you@umich.edu" value="${esc(m.email || `${m.id}@umich.edu`)}" readonly title="Your sign-in email can’t be changed here">
        </div>
        <div class="field">
          <label for="${idPrefix}-uniq">Uniqname</label>
          <input class="input" id="${idPrefix}-uniq" name="uniqname" placeholder="uniqname" value="${esc(m.uniqname || m.id)}" readonly title="Your uniqname comes from your umich email">
        </div>
        <div class="field">
          <label for="${idPrefix}-team">Quest Team</label>
          <div class="select">
            <select class="input" id="${idPrefix}-team" name="team" required>${teamOptions(m.team)}</select>
            <img src="assets/icons/chevron-down.svg" width="20" height="20" alt="">
          </div>
        </div>
        <div class="field">
          <label for="${idPrefix}-year">Year Joined</label>
          <input class="input" id="${idPrefix}-year" name="year" placeholder="ex. F26" value="${esc(m.year)}" maxlength="3" required>
        </div>
      </div>`;
  }

  function viewSetup() {
    // Start blank except the email and uniqname that come from sign-up,
    // even when the uniqname matches someone already in the designs.
    const me = Object.assign({}, S.currentUser(), { first: '', last: '', team: '', year: '' });
    return `
      <div class="auth">
        <div class="auth__bg" aria-hidden="true"></div>
        <form class="card setup-card" id="setup-form" novalidate>
          <h1 class="sr-only">Set up your profile</h1>
          <button class="back-btn" type="button" data-back>
            <img src="assets/icons/chevron-left.svg" width="20" height="20" alt=""> Back
          </button>
          ${profileFields(me, 'setup')}
          <p class="form-error" id="setup-error" role="alert" hidden></p>
          <button class="btn btn--primary setup-card__go" type="submit">Get started</button>
        </form>
      </div>`;
  }

  function viewLanding() {
    const me = S.currentUser();
    const now = new Date();
    const todays = S.allSnipes().filter((s) => sameDay(new Date(s.date), now));
    const top = S.rankings().filter((r) => r.count > 0).slice(0, 9);
    return page('home', `
      <section class="greeting">
        <h1 class="h1">Hi, ${esc(me.first)}!</h1>
        <button class="btn btn--primary btn--icon" type="button" data-upload>
          <img src="assets/icons/plus.svg" width="20" height="20" alt=""> Upload Snipe
        </button>
      </section>
      <section class="section">
        <h2 class="h2">Top Snipers</h2>
        ${rankColumns(top, 3)}
      </section>
      <section class="section section--center">
        <h2 class="h2 h2--full">Today</h2>
        ${todays.length
          ? `<div class="snipe-grid">${snipeGrid(todays, 'today', 'clock', 'lg')}</div>`
          : `<div class="empty"><p>No snipes yet today.</p><button class="btn btn--primary" type="button" data-upload>Be the first</button></div>`}
        <a class="btn btn--secondary btn--wide" href="#gallery">See past snipes in the Gallery</a>
      </section>`);
  }

  function viewLeaderboard() {
    const standings = S.teamStandings();
    const max = Math.max(1, ...standings.map((t) => t.points));
    const shades = ['#081129', '#182443', '#374567', '#65718d', '#c8cedc', '#d8d8d8'];
    // Every team starts closed when you arrive; open ones stay open while you're on the page.
    if (ui.teamsOpen === null) ui.teamsOpen = new Set();
    const bars = standings.map((t, i) => {
      const open = ui.teamsOpen.has(t.team.id);
      const shade = shades[Math.min(i, shades.length - 1)];
      const dark = i < 4;
      const roster = t.roster.slice().sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
      return `
        <div class="team${open ? ' is-open' : ''}${dark ? '' : ' team--light'}" style="--r:${(t.points / max).toFixed(4)};--shade:${shade}">
          <button class="team__bar" type="button" data-team="${t.team.id}" aria-expanded="${open}" aria-controls="roster-${t.team.id}">
            <span class="team__left">
              <img class="team__arrow" src="assets/icons/caret-down-${dark ? 'white' : 'dark'}.svg" width="16" height="16" alt="">
              <span class="team__name">${esc(t.team.name)}</span>
            </span>
            <span class="team__points" aria-label="${plural(t.points, 'point', 'points')}">${t.points}</span>
          </button>
          <ul class="team__roster" id="roster-${t.team.id}" ${open ? '' : 'hidden'}>
            ${roster.length ? roster.map((m) => `
              <li><a class="member-row" href="${profileHref(m.id)}">${avatar(m, 36)}<span>${esc(S.fullName(m))}</span></a></li>`).join('')
              : '<li class="member-row member-row--empty">No members yet</li>'}
          </ul>
        </div>`;
    }).join('');
    const top = S.rankings().filter((r) => r.count > 0).slice(0, 12);
    return page('leaderboard', `
      <h1 class="h1">Leaderboard</h1>
      <div class="teams">${bars}</div>
      <section class="section section--spaced">
        <h2 class="h2">Top Snipers</h2>
        ${rankColumns(top, 4)}
      </section>`);
  }

  function gallerySnipes() {
    const g = ui.gallery;
    const q = g.q.trim().toLowerCase();
    return S.allSnipes().filter((s) => {
      if (g.sems.size && !g.sems.has(S.semesterOf(s.date))) return false;
      if (!q) return true;
      return [s.by, s.target].some((id) => S.fullName(S.member(id)).toLowerCase().includes(q));
    });
  }

  function galleryResults() {
    const list = gallerySnipes();
    const shown = list.slice(0, ui.gallery.shown);
    if (!list.length) {
      ui.contexts.gallery = [];
      return `<div class="empty"><p>No snipes match ${ui.gallery.q.trim() ? `“${esc(ui.gallery.q.trim())}”` : 'these filters'}.</p></div>`;
    }
    return `
      <div class="snipe-grid">${snipeGrid(shown, 'gallery', 'date', 'lg')}</div>
      <button class="btn btn--secondary btn--load" type="button" data-more="gallery" ${list.length > shown.length ? '' : 'hidden'}>Load more</button>`;
  }

  function viewGallery() {
    const g = ui.gallery;
    return page('gallery', `
      <h1 class="h1">Gallery</h1>
      <div class="filters">
        ${semesterMenu(g.sems, g.menu, 'gallery')}
        <label class="search">
          <img src="assets/icons/search.svg" width="18" height="18" alt="">
          <span class="sr-only">Search by member name</span>
          <input type="search" id="gallery-search" placeholder="Search by member name" value="${esc(g.q)}" autocomplete="off">
        </label>
      </div>
      <div class="results" id="gallery-results">${galleryResults()}</div>`);
  }

  function viewProfile() {
    const me = S.currentUser();
    const team = S.team(me.team);
    const mine = S.allSnipes().filter((s) => s.by === me.id);
    const rank = S.rankings().find((r) => r.m.id === me.id);
    return page('profile', `
      <section class="profile-head">
        <div class="identity">
          <div class="big-avatar">
            ${avatar(me, 144)}
            <label class="camera-btn" title="Change profile picture">
              <input type="file" accept="image/jpeg,image/png" id="avatar-input" class="sr-only">
              <img src="assets/icons/camera.svg" width="20" height="20" alt="">
              <span class="sr-only">Change profile picture</span>
            </label>
          </div>
          <div>
            <h1 class="profile-name">${esc(S.fullName(me))}</h1>
            <p class="profile-sub">${esc(me.email || me.id + '@umich.edu')}</p>
          </div>
        </div>
        <button class="btn btn--secondary btn--small" type="button" data-logout>Log out</button>
      </section>
      <hr class="divider">
      <form class="profile-form" id="profile-form" novalidate>
        ${profileFields(me, 'profile')}
        <p class="form-error" id="profile-error" role="alert" hidden></p>
        <div class="profile-form__actions">
          <button class="btn btn--primary btn--save" type="submit" disabled>Save</button>
          <span class="saved-note" id="saved-note" role="status"></span>
        </div>
      </form>
      <hr class="divider">
      <section class="section">
        <h2 class="h2">My activity</h2>
        <div class="stats">
          <div class="stat"><strong>${S.snipeCount(me)}</strong><span>Snipes this semester</span></div>
          <div class="stat"><strong>${S.timesSniped(me)}</strong><span>Times sniped</span></div>
          <div class="stat"><strong>#${rank ? rank.rank : '–'}</strong><span>Individual rank${team ? ` · ${esc(team.name)}` : ''}</span></div>
        </div>
        <h3 class="h3">My snipes</h3>
        ${mine.length
          ? `<div class="thumb-grid">${snipeGrid(mine, 'mine', 'date', 'sm', { deletable: true })}</div>`
          : `<div class="thumb-grid"><div class="placeholder-tile"><p>Snipes you upload here will show up in this grid.</p><button class="btn btn--primary" type="button" data-upload>Upload Snipe</button></div></div>`}
      </section>`);
  }

  function viewOther(id) {
    const m = S.member(id);
    if (!m) return page('', `<div class="empty"><h1 class="h1">Member not found</h1><a class="btn btn--secondary" href="#leaderboard">Back to Leaderboard</a></div>`);
    const o = ui.other;
    if (o.id !== id) Object.assign(o, { id, sems: new Set(['F26']), modes: new Set(['snipes']), shown: 12, menu: false });
    const team = S.team(m.team);
    const chip = (key, label) => `<button type="button" class="chip${o.modes.has(key) ? ' is-on' : ''}" data-mode="${key}" aria-pressed="${o.modes.has(key)}">${label}</button>`;
    return page('', `
      <section class="profile-head profile-head--other">
        <div class="identity">
          <div class="big-avatar">${avatar(m, 144)}</div>
          <div>
            <h1 class="profile-name">${esc(S.fullName(m))}</h1>
            <ul class="tags">
              ${team ? `<li>#${esc(team.name)}</li>` : ''}
              ${m.year ? `<li>#Since ${esc(m.year)}</li>` : ''}
              <li>#${plural(S.snipeCount(m), 'snipe', 'snipes')}</li>
            </ul>
          </div>
        </div>
      </section>
      <div class="filters filters--left">
        ${semesterMenu(o.sems, o.menu, 'other')}
        ${chip('snipes', 'Snipes')}
        ${chip('sniped', 'Sniped')}
      </div>
      <div class="results results--tight" id="other-results">${otherResults()}</div>`);
  }

  function otherSnipes() {
    const o = ui.other;
    return S.allSnipes().filter((s) =>
      (!o.sems.size || o.sems.has(S.semesterOf(s.date))) &&
      ((o.modes.has('snipes') && s.by === o.id) || (o.modes.has('sniped') && s.target === o.id)));
  }

  // Only the photo grid redraws when filters change, so the header and menus stay put.
  function otherResults() {
    const o = ui.other;
    const list = otherSnipes();
    if (!list.length) {
      ui.contexts.other = [];
      const what = [o.modes.has('snipes') && 'snipes', o.modes.has('sniped') && 'snipes of them'].filter(Boolean).join(' or ');
      return `<div class="empty"><p>No ${what} for the selected semesters yet.</p></div>`;
    }
    const shown = list.slice(0, o.shown);
    return `<div class="thumb-grid">${snipeGrid(shown, 'other', 'date', 'sm')}</div>
      <button class="btn btn--secondary btn--load" type="button" data-more="other" ${list.length > shown.length ? '' : 'hidden'}>Load more</button>`;
  }

  // "Load more" adds the next cards under the ones already showing instead of redrawing them.
  function loadMore(key, step, gridSel, size) {
    const list = key === 'gallery' ? gallerySnipes() : otherSnipes();
    const from = ui[key].shown;
    ui[key].shown += step;
    const next = list.slice(from, ui[key].shown);
    $(gridSel).insertAdjacentHTML('beforeend', next.map((s) => snipeCard(s, key, 'date', size)).join(''));
    ui.contexts[key] = list.slice(0, ui[key].shown).map((s) => s.id);
    $(`[data-more="${key}"]`).hidden = ui[key].shown >= list.length;
  }

  /* ================= overlays ================= */

  function dropzoneContent(img) {
    return img
      ? `<img class="dropzone__preview" src="${img}" alt="Selected photo"><span class="dropzone__replace">Replace photo</span>`
      : `<span class="dropzone__add" aria-hidden="true"><img src="assets/icons/plus-dark.svg" width="22" height="22" alt=""></span>
         <span class="dropzone__text">Drag an image here or click to browse</span>
         <span class="dropzone__hint">JPG or PNG</span>`;
  }

  function modalUpload() {
    const u = ui.modal;
    return `
      <div class="backdrop" data-close></div>
      <form class="modal" id="upload-form" role="dialog" aria-modal="true" aria-labelledby="upload-title" novalidate>
        <h2 class="sr-only" id="upload-title">Upload a snipe</h2>
        <button class="close-btn" type="button" data-close aria-label="Close"><img src="assets/icons/close.svg" width="20" height="20" alt=""></button>
        <div class="field combo">
          <label for="snipe-name">Name</label>
          <input class="input" id="snipe-name" placeholder="Name of the person you sniped" autocomplete="off"
            role="combobox" aria-expanded="false" aria-controls="snipe-options" aria-autocomplete="list" value="${esc(u.query)}">
          <ul class="combo__list" id="snipe-options" role="listbox" hidden></ul>
        </div>
        <div class="field">
          <span class="label" id="upload-label">Upload</span>
          <label class="dropzone${u.img ? ' has-image' : ''}" id="dropzone" aria-labelledby="upload-label">
            <input type="file" accept="image/jpeg,image/png" class="sr-only" id="snipe-file">
            <span class="dropzone__content">${dropzoneContent(u.img)}</span>
          </label>
        </div>
        <div class="field">
          <label for="snipe-caption">Caption (optional)</label>
          <textarea class="input textarea" id="snipe-caption" placeholder="Write something…" maxlength="280">${esc(u.caption)}</textarea>
        </div>
        <p class="form-error" id="upload-error" role="alert" ${u.error ? '' : 'hidden'}>${esc(u.error || '')}</p>
        <button class="btn btn--primary btn--submit" type="submit">Submit</button>
      </form>`;
  }

  function modalLogout() {
    const me = S.currentUser();
    return `
      <div class="backdrop" data-close></div>
      <div class="modal modal--confirm" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-desc">
        <button class="close-btn" type="button" data-close aria-label="Close"><img src="assets/icons/close.svg" width="20" height="20" alt=""></button>
        <img src="assets/img/logo.png" width="64" height="64" alt="">
        <h2 class="done-title" id="logout-title">Are you sure?</h2>
        <p class="confirm-msg" id="logout-desc">You’ll be logged out of ${esc(me.email || me.id + '@umich.edu')}. Your snipes and profile stay saved, and you can log back in with your email and password.</p>
        <div class="confirm-actions">
          <button class="btn btn--secondary" type="button" data-close>Cancel</button>
          <button class="btn btn--primary" type="button" data-confirm-logout>Log out</button>
        </div>
      </div>`;
  }

  function modalDelete() {
    const s = S.snipe(ui.modal.snipeId);
    const target = s && S.member(s.target);
    return `
      <div class="backdrop" data-close></div>
      <div class="modal modal--confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-desc">
        <button class="close-btn" type="button" data-close aria-label="Close"><img src="assets/icons/close.svg" width="20" height="20" alt=""></button>
        <img src="assets/img/logo.png" width="64" height="64" alt="">
        <h2 class="done-title" id="delete-title">Delete this snipe?</h2>
        <p class="confirm-msg" id="delete-desc">Your snipe of ${esc(S.fullName(target))} will be removed from Today, the Gallery and profiles, along with its comments. Your snipe count goes down by 1.</p>
        <div class="confirm-actions">
          <button class="btn btn--secondary" type="button" data-close>Cancel</button>
          <button class="btn btn--primary btn--danger" type="button" data-confirm-delete>Delete</button>
        </div>
      </div>`;
  }

  function modalSubmitted() {
    const s = S.snipe(ui.modal.snipeId);
    const target = S.member(s.target);
    const me = S.currentUser();
    return `
      <div class="backdrop" data-close></div>
      <div class="modal modal--done" role="dialog" aria-modal="true" aria-labelledby="done-title">
        <button class="close-btn" type="button" data-close aria-label="Close"><img src="assets/icons/close.svg" width="20" height="20" alt=""></button>
        <img src="assets/img/logo.png" width="64" height="64" alt="">
        <h2 class="done-title" id="done-title">Snipe submitted!</h2>
        <div class="points-badge" aria-label="Plus one point">+1</div>
        <div class="done-msg">
          <p>${esc(target.first)} has been sniped ${plural(S.timesSniped(target), 'time', 'times')}.</p>
          <p><strong>You have ${plural(S.snipeCount(me), 'snipe', 'snipes')}!</strong></p>
        </div>
      </div>`;
  }

  const commentMeta = (c) => {
    const likes = (c.likes || 0) + (S.isCommentLiked(c.id) ? 1 : 0);
    return `${ago(c.date)} · ${plural(likes, 'like', 'likes')}`;
  };

  function commentItems(list) {
    if (!list.length) return '<li class="comments__empty">No comments yet. Say something!</li>';
    return list.map((c) => {
      const who = S.member(c.by);
      const liked = S.isCommentLiked(c.id);
      return `
        <li class="comment" data-comment="${esc(c.id)}">
          <a href="${profileHref(who.id)}" data-nav aria-label="${esc(S.fullName(who))}’s profile">${avatar(who, 36)}</a>
          <div class="comment__body">
            <a class="comment__name" href="${profileHref(who.id)}" data-nav>${esc(S.fullName(who))}</a>
            <p class="comment__text">${esc(c.text)}</p>
            <p class="comment__meta">${commentMeta(c)}</p>
          </div>
          <button type="button" class="icon-btn comment__like${liked ? ' is-liked' : ''}" data-clike="${esc(c.id)}" aria-pressed="${liked}" aria-label="${liked ? 'Unlike comment' : 'Like comment'}">${icons.heart(liked, 20)}</button>
        </li>`;
    }).join('');
  }

  function modalViewer() {
    const v = ui.modal;
    const ids = v.list;
    const s = S.snipe(ids[v.index]);
    const by = S.member(s.by);
    const target = S.member(s.target);
    const list = S.comments(s);
    const emoji = ['😂', '😭', '💀', '👀', '🔥', '😳', '🫣', '📸', '🎯', '❤️', '👏', '🙈'];
    return `
      <div class="viewer" role="dialog" aria-modal="true" aria-label="Snipe by ${esc(S.fullName(by))}">
        <div class="viewer__stage" data-close-stage>
          <div class="viewer__tools">
            <a class="round-btn" href="${esc(s.img)}" download="${esc(downloadName(s))}" aria-label="Download photo"><img src="assets/icons/download-dark.svg" width="20" height="20" alt=""></a>
            <button class="round-btn" type="button" data-close aria-label="Close"><img src="assets/icons/close-round.svg" width="20" height="20" alt=""></button>
          </div>
          ${v.index > 0 ? '<button class="round-btn round-btn--lg viewer__prev" type="button" data-step="-1" aria-label="Previous post"><img src="assets/icons/chevron-left.svg" width="22" height="22" alt=""></button>' : ''}
          <div class="viewer__frame" data-close-stage>
            <img class="viewer__photo" src="${esc(s.img)}" alt="${esc(S.fullName(by))} sniped ${esc(S.fullName(target))}">
          </div>
          ${v.index < ids.length - 1 ? '<button class="round-btn round-btn--lg viewer__next" type="button" data-step="1" aria-label="Next post"><img src="assets/icons/chevron-right.svg" width="22" height="22" alt=""></button>' : ''}
        </div>
        <aside class="panel">
          <header class="panel__head">
            <div class="poster">
              <a href="${profileHref(by.id)}" data-nav aria-label="${esc(S.fullName(by))}’s profile">${avatar(by, 48)}</a>
              <div>
                <p class="poster__line">
                  <a href="${profileHref(by.id)}" data-nav>${esc(S.fullName(by))}</a>
                  <span class="muted">sniped</span>
                  <a href="${profileHref(target.id)}" data-nav>${esc(S.fullName(target))}</a>
                </p>
                <p class="poster__when">${submittedLabel(s.date)}</p>
              </div>
            </div>
            ${s.caption ? `<p class="panel__caption">${esc(s.caption)}</p>` : ''}
          </header>
          <ol class="comments" id="comments">${commentItems(list)}</ol>
          <form class="composer" id="composer">
            <label class="sr-only" for="comment-input">Add a comment</label>
            <input class="composer__field" id="comment-input" placeholder="Add a comment…" autocomplete="off" maxlength="300">
            <div class="emoji">
              <button class="round-btn round-btn--outline" type="button" data-emoji-toggle aria-label="Add emoji" aria-expanded="false"><img src="assets/icons/smile.svg" width="20" height="20" alt=""></button>
              <div class="emoji__panel" hidden>${emoji.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div>
            </div>
          </form>
        </aside>
      </div>`;
  }

  /* ================= rendering ================= */

  function route() {
    // Plain names (#gallery, #u-jaeeun) so links also work inside an embedded preview.
    // Older #/path links are still understood.
    const hash = location.hash.replace(/^#\/?/, '');
    const legacy = hash.split('/');
    if (legacy.length > 1) return { name: legacy[0], arg: decodeURIComponent(legacy[1]) };
    if (hash.startsWith('u-')) return { name: 'u', arg: decodeURIComponent(hash.slice(2)) };
    return { name: hash || 'home', arg: null };
  }

  function render() {
    const me = S.currentUser();
    const r = route();
    // Route guards: signed out → sign up; signed in without a profile → setup.
    if (!me && r.name !== 'signup') return go('#signup');
    if (me && me.incomplete && r.name !== 'setup') return go('#setup');
    if (me && !me.incomplete && (r.name === 'signup' || r.name === 'setup')) return go('#home');
    if (me && r.name === 'u' && r.arg === me.id) return go('#profile');

    const views = {
      signup: viewAuth, setup: viewSetup, home: viewLanding, leaderboard: viewLeaderboard,
      gallery: viewGallery, profile: viewProfile, u: () => viewOther(r.arg)
    };
    const view = views[r.name] || viewLanding;
    const titles = { signup: 'Sign up', setup: 'Profile setup', leaderboard: 'Leaderboard', gallery: 'Gallery', profile: 'Your profile' };
    document.title = `${titles[r.name] || (r.name === 'u' ? S.fullName(S.member(r.arg)) : 'Home')} · TMD Web Snipes`;
    // Entrance effects play when you arrive on a page, not when it redraws for an update.
    const key = r.name + ':' + (r.arg || '');
    const arriving = key !== ui.lastRoute;
    ui.lastRoute = key;
    app.innerHTML = view();
    document.body.classList.toggle('is-auth', r.name === 'signup' || r.name === 'setup');
    bindPage(r.name, arriving);
    renderOverlay();
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function renderOverlay() {
    const m = ui.modal;
    document.body.classList.toggle('has-modal', !!m);
    if (!m) { overlay.innerHTML = ''; ui.shownModal = null; return; }
    if (m.type === 'viewer' && !S.snipe(m.list[m.index])) { ui.modal = null; overlay.innerHTML = ''; return; }
    // Entrance animation plays once per pop-up, not on every re-render (likes, comments, photo picks).
    const fresh = ui.shownModal !== m.type + (m.snipeId || '');
    ui.shownModal = m.type + (m.snipeId || '');
    overlay.classList.toggle('is-entering', fresh);
    const views = { upload: modalUpload, submitted: modalSubmitted, logout: modalLogout, viewer: modalViewer, 'delete': modalDelete };
    overlay.innerHTML = views[m.type]();
    bindOverlay();
  }

  function openModal(modal) {
    ui.lastFocus = document.activeElement;
    ui.modal = modal;
    renderOverlay();
  }

  function closeModal() {
    // Cancelling a delete goes back to the snipe it came from.
    if (ui.modal && ui.modal.back) {
      ui.modal = ui.modal.back;
      renderOverlay();
      return;
    }
    ui.modal = null;
    renderOverlay();
    if (ui.lastFocus && document.contains(ui.lastFocus)) ui.lastFocus.focus();
  }

  /* ================= page events ================= */

  function setError(el, msg) {
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function markInvalid(form, names) {
    $$('.input', form).forEach((i) => i.classList.toggle('is-invalid', names.includes(i.name)));
  }

  const UMICH = /^[a-z0-9._-]+@umich\.edu$/i;
  const YEAR = /^[FWS]\d{2}$/i;

  function bindPage(name, arriving) {
    if (name === 'signup') {
      const form = $('#auth-form');
      let action = 'signup';
      $$('[data-auth]', form).forEach((b) => b.addEventListener('click', () => { action = b.dataset.auth; }));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = form.email.value.trim();
        const password = form.password.value;
        const err = $('#auth-error');
        const bad = [];
        if (!UMICH.test(email)) bad.push('email');
        if (action === 'signup' ? password.length < 6 : !password) bad.push('password');
        markInvalid(form, bad);
        if (bad.includes('email')) return setError(err, 'Use your umich.edu email.');
        if (bad.includes('password')) return setError(err, action === 'signup' ? 'Choose a password with at least 6 characters.' : 'Enter your password.');
        const acct = S.findAccount(email);
        if (action === 'signup') {
          if (acct) return setError(err, 'That email already has an account. Log in instead.');
          S.signUp(email, password);
        } else {
          if (!acct || acct.password !== password) { markInvalid(form, ['password']); return setError(err, acct ? 'That password doesn’t match.' : 'No account uses that email yet. Sign up first.'); }
          S.logIn(email);
        }
        render();
      });
      return;
    }

    if (name === 'setup') {
      const form = $('#setup-form');
      $('[data-back]', form).addEventListener('click', () => { S.cancelSignUp(); go('#signup'); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = readProfile(form, $('#setup-error'));
        if (!data) return;
        S.updateMember(S.currentUser().id, Object.assign(data, { incomplete: false }));
        render();
      });
      return;
    }

    $$('[data-upload]').forEach((b) => b.addEventListener('click', () => openModal({ type: 'upload', query: '', target: null, img: null, caption: '', error: '' })));

    if (name === 'leaderboard') {
      $$('[data-team]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.team;
        if (ui.teamsOpen.has(id)) ui.teamsOpen.delete(id); else ui.teamsOpen.add(id);
        const box = b.parentElement;
        const open = ui.teamsOpen.has(id);
        box.classList.toggle('is-open', open);
        b.setAttribute('aria-expanded', open);
        $('.team__roster', box).hidden = !open;
      }));
      // Bars grow in on arrival only.
      if (arriving) {
        const teams = $$('.team');
        teams.forEach((t) => t.classList.add('is-growing'));
        requestAnimationFrame(() => requestAnimationFrame(() => teams.forEach((t) => t.classList.remove('is-growing'))));
      }
    }

    if (name === 'gallery') {
      const input = $('#gallery-search');
      input.addEventListener('input', () => {
        ui.gallery.q = input.value;
        ui.gallery.shown = 9;
        $('#gallery-results').innerHTML = galleryResults();
      });
    }

    if (name === 'profile') bindProfile();

    if (name === 'u') {
      $$('[data-mode]').forEach((b) => b.addEventListener('click', () => {
        const modes = ui.other.modes;
        const k = b.dataset.mode;
        if (modes.has(k) && modes.size > 1) modes.delete(k); else modes.add(k);
        ui.other.shown = 12;
        $$('[data-mode]').forEach((c) => {
          const on = modes.has(c.dataset.mode);
          c.classList.toggle('is-on', on);
          c.setAttribute('aria-pressed', on);
        });
        $('#other-results').innerHTML = otherResults();
      }));
    }
  }

  function readProfile(form, errEl) {
    const v = (n) => form[n].value.trim();
    const bad = [];
    if (!v('first')) bad.push('first');
    if (!v('last')) bad.push('last');
    if (!v('team')) bad.push('team');
    if (!YEAR.test(v('year'))) bad.push('year');
    markInvalid(form, bad);
    if (bad.length) {
      const msgs = [];
      if (bad.includes('first') || bad.includes('last')) msgs.push('add your first and last name');
      if (bad.includes('team')) msgs.push('pick your Quest Team');
      if (bad.includes('year')) msgs.push('enter the semester you joined, like F26');
      setError(errEl, 'Please ' + msgs.join(', ') + '.');
      return null;
    }
    setError(errEl, '');
    return { first: v('first'), last: v('last'), team: v('team'), year: v('year').toUpperCase() };
  }

  function bindProfile() {
    const form = $('#profile-form');
    const save = $('.btn--save', form);
    const note = $('#saved-note');
    const initial = () => JSON.stringify(['first', 'last', 'team', 'year'].map((n) => form[n].value.trim()));
    let start = initial();
    // Save stays light gray until a field actually differs from what's saved.
    form.addEventListener('input', () => { save.disabled = initial() === start; note.textContent = ''; });
    form.addEventListener('change', () => { save.disabled = initial() === start; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = readProfile(form, $('#profile-error'));
      if (!data) return;
      S.updateMember(S.currentUser().id, data);
      ui.teamsOpen = null;
      render();
      $('#saved-note').textContent = 'Saved';
    });
    $('#avatar-input').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!isImageFile(f)) { setError($('#profile-error'), 'Profile pictures need to be JPG or PNG.'); return; }
      const img = await readImage(f, 320);
      if (!S.updateMember(S.currentUser().id, { avatar: img })) setError($('#profile-error'), 'That photo is too large to save in this browser.');
    });
    $('[data-logout]').addEventListener('click', () => openModal({ type: 'logout' }));
  }

  /* ================= delegated clicks (cards, menus) ================= */

  document.addEventListener('click', (e) => {
    const t = e.target;

    const like = t.closest('[data-like]');
    if (like) { S.toggleLike(like.dataset.like); return; }

    const del = t.closest('[data-delete]');
    if (del && !overlay.contains(del)) { openModal({ type: 'delete', snipeId: del.dataset.delete }); return; }

    const open = t.closest('[data-open]');
    if (open && !overlay.contains(open)) {
      const list = ui.contexts[open.dataset.context] || [open.dataset.open];
      openModal({ type: 'viewer', list: list.slice(), index: Math.max(0, list.indexOf(open.dataset.open)), focusComment: open.dataset.focus === 'comment' });
      return;
    }

    const more = t.closest('[data-more]');
    if (more) {
      if (more.dataset.more === 'gallery') loadMore('gallery', 9, '#gallery-results .snipe-grid', 'lg');
      else loadMore('other', 12, '#other-results .thumb-grid', 'sm');
      return;
    }

    const menuBtn = t.closest('[data-menu]');
    if (menuBtn) {
      const scope = ui[menuBtn.dataset.menu];
      scope.menu = !scope.menu;
      const dd = menuBtn.parentElement;
      dd.classList.toggle('is-open', scope.menu);
      menuBtn.setAttribute('aria-expanded', scope.menu);
      $('.dropdown__menu', dd).hidden = !scope.menu;
      return;
    }

    // Click outside an open semester menu closes it.
    ['gallery', 'other'].forEach((k) => {
      if (ui[k].menu && !t.closest('.dropdown')) {
        ui[k].menu = false;
        $$('.dropdown').forEach((dd) => { dd.classList.remove('is-open'); $('.dropdown__menu', dd).hidden = true; $('.dropdown__btn', dd).setAttribute('aria-expanded', 'false'); });
      }
    });
  });

  document.addEventListener('change', (e) => {
    const box = e.target.closest('[data-sem]');
    if (!box) return;
    const scope = ui[box.dataset.sem];
    if (box.checked) scope.sems.add(box.value); else scope.sems.delete(box.value);
    const btn = $('.dropdown__btn', box.closest('.dropdown'));
    let count = $('.dropdown__count', btn);
    if (scope.sems.size) {
      if (!count) {
        count = document.createElement('span');
        count.className = 'dropdown__count';
        btn.insertBefore(count, $('.dropdown__arrow', btn));
      }
      count.textContent = `(${scope.sems.size})`;
    } else if (count) {
      count.replaceWith();
    }
    if (box.dataset.sem === 'gallery') {
      scope.shown = 9;
      $('#gallery-results').innerHTML = galleryResults();
    } else {
      scope.shown = 12;
      $('#other-results').innerHTML = otherResults();
    }
  });

  /* ================= overlay events ================= */

  function bindOverlay() {
    const m = ui.modal;
    $$('[data-close]', overlay).forEach((b) => b.addEventListener('click', closeModal));
    if (m.type === 'upload') bindUpload();
    if (m.type === 'submitted') $('.close-btn', overlay).focus();
    if (m.type === 'viewer') bindViewer();
    if (m.type === 'logout') {
      $('[data-confirm-logout]', overlay).addEventListener('click', () => {
        ui.modal = null;
        ui.teamsOpen = null;
        S.logOut();
        go('#signup');
      });
      // Cancel gets focus so an accidental Enter keeps you logged in.
      $('.confirm-actions [data-close]', overlay).focus();
    }
    if (m.type === 'delete') {
      $('[data-confirm-delete]', overlay).addEventListener('click', () => {
        ui.modal = null;
        S.deleteSnipe(m.snipeId);
      });
      $('.confirm-actions [data-close]', overlay).focus();
    }
  }

  function bindUpload() {
    const u = ui.modal;
    const me = S.currentUser();
    const form = $('#upload-form');
    const name = $('#snipe-name');
    const listEl = $('#snipe-options');
    const err = $('#upload-error');
    let active = -1;
    let matches = [];

    const showList = () => {
      const q = name.value.trim().toLowerCase();
      matches = q ? S.allMembers().filter((m) => m.id !== me.id && !m.incomplete && S.fullName(m).toLowerCase().includes(q)) : [];
      active = matches.length ? 0 : -1;
      listEl.innerHTML = matches.length
        ? matches.map((m, i) => `<li role="option" id="opt-${m.id}" data-pick="${m.id}" class="${i === active ? 'is-active' : ''}" aria-selected="${i === active}">${avatar(m, 32)}<span>${esc(S.fullName(m))}</span></li>`).join('')
        : (q ? '<li class="combo__none">No members match that name</li>' : '');
      listEl.hidden = !q;
      name.setAttribute('aria-expanded', !!q);
      name.setAttribute('aria-activedescendant', matches[active] ? 'opt-' + matches[active].id : '');
    };
    const pick = (id) => {
      const m = S.member(id);
      u.target = id;
      u.query = S.fullName(m);
      name.value = u.query;
      name.classList.remove('is-invalid');
      listEl.hidden = true;
      name.setAttribute('aria-expanded', 'false');
    };
    const highlight = () => {
      $$('[data-pick]', listEl).forEach((li, i) => { li.classList.toggle('is-active', i === active); li.setAttribute('aria-selected', i === active); });
      name.setAttribute('aria-activedescendant', matches[active] ? 'opt-' + matches[active].id : '');
    };

    name.addEventListener('input', () => { u.query = name.value; u.target = null; showList(); });
    name.addEventListener('focus', () => { if (!u.target && name.value.trim()) showList(); });
    name.addEventListener('keydown', (e) => {
      if (listEl.hidden && e.key === 'ArrowDown' && !u.target && name.value.trim()) { showList(); e.preventDefault(); return; }
      if (listEl.hidden || !matches.length) return;
      if (e.key === 'ArrowDown') { active = (active + 1) % matches.length; highlight(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { active = (active - 1 + matches.length) % matches.length; highlight(); e.preventDefault(); }
      else if (e.key === 'Enter') { pick(matches[active].id); e.preventDefault(); }
      else if (e.key === 'Escape') { listEl.hidden = true; e.stopPropagation(); }
    });
    listEl.addEventListener('mousedown', (e) => {
      const li = e.target.closest('[data-pick]');
      if (li) { e.preventDefault(); pick(li.dataset.pick); }
    });
    name.addEventListener('blur', () => setTimeout(() => {
      if (document.activeElement === name) return;
      listEl.hidden = true;
      name.setAttribute('aria-expanded', 'false');
    }, 120));

    const zone = $('#dropzone');
    const fileInput = $('#snipe-file');
    const takeFile = async (f) => {
      if (!f) return;
      if (!isImageFile(f)) { u.error = 'That file isn’t a JPG or PNG.'; setError(err, u.error); return; }
      u.img = await readImage(f, 1200);
      u.error = '';
      // Swap in the preview without redrawing the pop-up, so typed text and focus stay put.
      $('.dropzone__content', zone).innerHTML = dropzoneContent(u.img);
      zone.classList.add('has-image');
      zone.classList.remove('is-invalid');
      setError(err, '');
    };
    fileInput.addEventListener('change', () => takeFile(fileInput.files[0]));
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
    zone.addEventListener('drop', (e) => takeFile(e.dataTransfer.files[0]));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      u.caption = $('#snipe-caption').value.trim();
      if (!u.target) {
        const exact = S.allMembers().find((m) => m.id !== me.id && S.fullName(m).toLowerCase() === name.value.trim().toLowerCase());
        if (exact) pick(exact.id);
      }
      if (!u.target) { name.classList.add('is-invalid'); name.focus(); return setError(err, 'Pick the person you sniped from the list.'); }
      if (!u.img) { zone.classList.add('is-invalid'); return setError(err, 'Add a photo of your snipe.'); }
      const s = S.addSnipe({ by: me.id, target: u.target, img: u.img, caption: u.caption });
      if (!s) return setError(err, 'This browser’s storage is full. Remove a few uploads and try again.');
      ui.modal = { type: 'submitted', snipeId: s.id };
      render();
    });

    name.focus();
  }

  function bindViewer() {
    const v = ui.modal;
    $$('[data-step]', overlay).forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)));
    $('[data-close-stage]', overlay).addEventListener('click', (e) => { if (e.target.hasAttribute('data-close-stage')) closeModal(); });
    $('#comments').addEventListener('click', (e) => {
      const b = e.target.closest('[data-clike]');
      if (b) S.toggleCommentLike(b.dataset.clike);
    });

    const form = $('#composer');
    const input = $('#comment-input');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      S.addComment(v.list[v.index], S.currentUser().id, text);
    });
    const toggle = $('[data-emoji-toggle]', overlay);
    const panel = $('.emoji__panel', overlay);
    toggle.addEventListener('click', () => { panel.hidden = !panel.hidden; toggle.setAttribute('aria-expanded', !panel.hidden); });
    $$('[data-emoji]', overlay).forEach((b) => b.addEventListener('click', () => {
      const pos = input.selectionStart == null ? input.value.length : input.selectionStart;
      input.value = input.value.slice(0, pos) + b.dataset.emoji + input.value.slice(pos);
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      input.focus();
      input.setSelectionRange(pos + b.dataset.emoji.length, pos + b.dataset.emoji.length);
    }));

    const comments = $('#comments');
    if (v.focusComment) { comments.scrollTop = comments.scrollHeight; input.focus(); }
    else $('.round-btn[data-close]', overlay).focus();
  }

  function step(d) {
    const v = ui.modal;
    const next = v.index + d;
    if (next < 0 || next >= v.list.length) return;
    v.index = next;
    v.focusComment = false;
    renderOverlay();
  }

  document.addEventListener('keydown', (e) => {
    if (!ui.modal) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (ui.modal.type === 'viewer' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    }
  });

  /* ================= boot ================= */

  // Small changes patch only what they touch, so photos, hover states, scroll
  // position and focus don't jump. Bigger changes redraw the page.
  function patchLike(id) {
    const liked = S.isLiked(id);
    $$(`[data-like="${CSS.escape(id)}"]`).forEach((b) => {
      b.classList.toggle('is-liked', liked);
      b.setAttribute('aria-pressed', liked);
      b.setAttribute('aria-label', liked ? 'Unlike' : 'Like');
      b.innerHTML = icons.heart(liked);
      if (liked) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    });
  }

  function patchCommentLike(id) {
    const v = ui.modal;
    if (!v || v.type !== 'viewer') return;
    const c = S.comments(S.snipe(v.list[v.index])).find((x) => x.id === id);
    const row = $(`[data-comment="${CSS.escape(id)}"]`, overlay);
    if (!c || !row) return;
    const liked = S.isCommentLiked(id);
    const b = $('[data-clike]', row);
    b.classList.toggle('is-liked', liked);
    b.setAttribute('aria-pressed', liked);
    b.setAttribute('aria-label', liked ? 'Unlike comment' : 'Like comment');
    b.innerHTML = icons.heart(liked, 20);
    if (liked) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    $('.comment__meta', row).textContent = commentMeta(c);
  }

  function patchComments(snipeId) {
    const v = ui.modal;
    if (!v || v.type !== 'viewer' || v.list[v.index] !== snipeId) return;
    const box = $('#comments');
    box.innerHTML = commentItems(S.comments(S.snipe(snipeId)));
    box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    $('#comment-input').focus();
  }

  function patchAvatar(id) {
    const m = S.member(id);
    $$(`img[data-member="${CSS.escape(id)}"]`).forEach((img) => { img.src = m.avatar || 'assets/avatars/default.svg'; });
  }

  S.subscribe((kind, detail) => {
    if (kind === 'like') return patchLike(detail);
    if (kind === 'comment-like') return patchCommentLike(detail);
    if (kind === 'comment') return patchComments(detail);
    if (kind === 'avatar') return patchAvatar(detail);
    // Keep the upload pop-up's in-progress fields; redraw everything else.
    if (ui.modal && ui.modal.type === 'upload') return;
    const y = window.scrollY;
    const scroll = $('#comments') && $('#comments').scrollTop;
    render();
    window.scrollTo(0, y);
    if (scroll != null && $('#comments')) $('#comments').scrollTop = scroll;
  });

  window.addEventListener('hashchange', () => {
    // Every page opens fresh: pop-ups and dropdown menus closed, scrolled to the top.
    ui.modal = null;
    ui.teamsOpen = null;
    ui.gallery.menu = false;
    ui.other.menu = false;
    render();
    window.scrollTo(0, 0);
  });

  // Coming back with the browser's Back button can restore the page from memory
  // without reloading it. Treat that as a new visit too: start signed out.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !S.currentUser()) return;
    ui.modal = null;
    S.logOut();
    go('#signup');
  });

  // A new deploy also counts as a new visit, even in a tab that stayed open.
  // Each deploy writes version.json (scripts/write-version.js); when it changes, sign out.
  let runningDeploy = null;
  async function checkDeploy() {
    try {
      const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return; // local preview: no version file, nothing to compare
      const v = await res.json();
      const id = `${v.id}|${v.builtAt}`;
      if (runningDeploy === null) { runningDeploy = id; return; }
      if (id === runningDeploy) return;
      runningDeploy = id;
      if (!S.currentUser()) return;
      ui.modal = null;
      S.logOut();
      go('#signup');
    } catch (e) { /* offline or blocked: try again next time */ }
  }
  checkDeploy();
  setInterval(checkDeploy, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDeploy(); });
  window.addEventListener('focus', checkDeploy);
  render();
})();
