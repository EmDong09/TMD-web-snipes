/*
 * Seed data for the TMD Web Snipes prototype.
 * Names, counts, teams and photos come from the hi-fi Figma screens.
 * Members are listed in leaderboard order; ties keep this order.
 * Team totals are the sum of their members' snipe counts, which reproduces
 * the team points shown on the Leaderboard design (83, 83, 41, 40, 18, 6).
 */
(function () {
  const A = 'assets/avatars/';
  const S = 'assets/snipes/';

  const teams = [
    { id: 'number-one', name: 'The Number ONE Team' },
    { id: 'wheres-daniel', name: 'Where’s Daniel?' },
    { id: 'shoes', name: 'Shoes' },
    { id: 'zabjevds', name: 'ZABJEVDS' },
    { id: 'small', name: 'Why is our team so small?' },
    { id: 'sixers', name: 'Sixers' }
  ];

  // snipes = photos submitted, sniped = times someone else sniped them.
  // Both are historical totals that already include the seeded photos below.
  const members = [
    { id: 'alocke', first: 'Alyssa', last: 'Locke', team: 'number-one', avatar: A + 'alyssa-locke.png', year: 'F24', snipes: 54, sniped: 6 },
    { id: 'epeng', first: 'Emma', last: 'Peng', team: 'shoes', avatar: A + 'emma-peng.png', year: 'F25', snipes: 33, sniped: 5 },
    { id: 'vliu', first: 'Vivian', last: 'Liu', team: 'zabjevds', avatar: A + 'vivian-liu.png', year: 'F25', snipes: 21, sniped: 3 },
    { id: 'mchristo', first: 'Maggie', last: 'Christoffersen', team: 'wheres-daniel', avatar: A + 'maggie-christoffersen.png', year: 'W25', snipes: 19, sniped: 4 },
    { id: 'bpan', first: 'Becky', last: 'Pan', team: 'number-one', avatar: A + 'becky-pan.png', year: 'F25', snipes: 16, sniped: 2 },
    { id: 'cdamiano', first: 'Claire', last: 'Damiano', team: 'wheres-daniel', avatar: A + 'claire-damiano.png', year: 'F26', snipes: 16, sniped: 3 },
    { id: 'achang', first: 'Annice', last: 'Chang', team: 'wheres-daniel', avatar: A + 'annice-chang.png', year: 'F25', snipes: 13, sniped: 2 },
    { id: 'ksu', first: 'Kristen', last: 'Su', team: 'number-one', avatar: A + 'kristen-su.png', year: 'F25', snipes: 13, sniped: 7 },
    { id: 'gliu', first: 'Grace', last: 'Liu', team: 'wheres-daniel', avatar: A + 'grace-liu.png', year: 'F26', snipes: 11, sniped: 1 },
    { id: 'ngao', first: 'Natalie', last: 'Gao', team: 'wheres-daniel', avatar: A + 'natalie-gao.png', year: 'W26', snipes: 10, sniped: 2 },
    { id: 'smutalik', first: 'Sri', last: 'Mutalik', team: 'zabjevds', avatar: A + 'sri-mutalik.png', year: 'F26', snipes: 9, sniped: 5 },
    { id: 'sflaxen', first: 'Serena', last: 'Flaxenburg', team: 'small', avatar: A + 'serena-flaxenburg.png', year: 'F26', snipes: 9, sniped: 1 },
    { id: 'aysule', first: 'Aayush', last: 'Sule', team: 'shoes', avatar: null, year: 'F25', snipes: 5, sniped: 2 },
    { id: 'ccubeddu', first: 'Carlos', last: 'Cubeddu', team: 'wheres-daniel', avatar: A + 'carlos-cubeddu.png', year: 'F25', snipes: 7, sniped: 2 },
    { id: 'pdinh', first: 'Phuc', last: 'Dinh', team: 'wheres-daniel', avatar: A + 'phuc-dinh.png', year: 'F26', snipes: 7, sniped: 3 },
    { id: 'echey', first: 'Ethan', last: 'Chey', team: 'small', avatar: null, year: 'F25', snipes: 7, sniped: 1 },
    { id: 'awu', first: 'Albon', last: 'Wu', team: 'zabjevds', avatar: null, year: 'F26', snipes: 7, sniped: 2 },
    { id: 'thuang', first: 'Tom', last: 'Huang', team: 'shoes', avatar: null, year: 'F26', snipes: 3, sniped: 2 },
    { id: 'emdong', first: 'Emily', last: 'Dong', team: 'zabjevds', avatar: A + 'emily.png', year: 'F26', snipes: 3, sniped: 4, email: 'emdong@umich.edu' },
    { id: 'pshahi', first: 'Pranjal', last: 'Shahi', team: 'sixers', avatar: null, year: 'F26', snipes: 3, sniped: 0 },
    { id: 'echen', first: 'Emily', last: 'Chen', team: 'sixers', avatar: null, year: 'F26', snipes: 3, sniped: 0 },
    { id: 'jaeeun', first: 'Jaeeun', last: 'Lee', team: 'small', avatar: A + 'jaeeun-lee.png', year: 'F26', snipes: 2, sniped: 3 },
    { id: 'cmccarthy', first: 'Claire', last: 'McCarthy', team: 'wheres-daniel', avatar: null, year: 'F26', snipes: 0, sniped: 1 },
    { id: 'jpan', first: 'Jason', last: 'Pan', team: 'sixers', avatar: null, year: 'F26', snipes: 0, sniped: 3 }
  ];

  // "Today" posts are dated to the current day so the landing feed always has them.
  function today(h, m) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  }
  function onDay(month, day, h, m) {
    return new Date(2026, month - 1, day, h, m).toISOString();
  }
  const hoursAgo = (n) => new Date(Date.now() - n * 3600e3).toISOString();

  const snipes = [
    { id: 's-aayush-jason', by: 'aysule', target: 'jpan', img: S + 'aayush-jason.jpg', date: today(23, 28), caption: '' },
    {
      id: 's-grace-kristen', by: 'gliu', target: 'ksu', img: S + 'grace-kristen.jpg', date: today(21, 49), caption: 'hey',
      comments: [{ id: 'c-kristen-lol', by: 'ksu', text: 'lol', date: hoursAgo(2), likes: 3 }]
    },
    { id: 's-pranjal-kristen', by: 'pshahi', target: 'ksu', img: S + 'pranjal-kristen.jpg', date: today(11, 18), caption: '' },
    { id: 's-aayush-tom', by: 'aysule', target: 'thuang', img: S + 'aayush-tom.jpg', date: onDay(11, 3, 14, 5), caption: '' },
    { id: 's-ethan-sri', by: 'echey', target: 'smutalik', img: S + 'ethan-sri.jpg', date: onDay(11, 3, 12, 41), caption: '' },
    { id: 's-serena-alyssa', by: 'sflaxen', target: 'alocke', img: S + 'serena-alyssa.jpg', date: onDay(11, 3, 10, 12), caption: '' },
    { id: 's-vivian-phuc', by: 'vliu', target: 'pdinh', img: S + 'vivian-phuc.jpg', date: onDay(11, 2, 16, 30), caption: '' },
    { id: 's-annice-emily', by: 'achang', target: 'emdong', img: S + 'annice-emily.jpg', date: onDay(11, 2, 15, 2), caption: '' },
    { id: 's-carlos-emma', by: 'ccubeddu', target: 'epeng', img: S + 'carlos-emma.jpg', date: onDay(11, 1, 23, 47), caption: '' },
    { id: 's-emilyc-albon', by: 'echen', target: 'awu', img: S + 'emilyc-albon.jpg', date: onDay(11, 1, 20, 15), caption: '' },
    { id: 's-emma-sri', by: 'epeng', target: 'smutalik', img: S + 'emma-sri.jpg', date: onDay(10, 31, 19, 3), caption: '' }
  ];

  // No accounts exist up front. Signing up with a seeded member's uniqname
  // (e.g. emdong@umich.edu) claims that member's profile, snipes and photo.
  const accounts = [];

  const semesters = [
    { id: 'F26', label: 'Fall 2026' },
    { id: 'S26', label: 'Spring/Summer 2026' },
    { id: 'W26', label: 'Winter 2026' },
    { id: 'F25', label: 'Fall 2025' },
    { id: 'S25', label: 'Spring/Summer 2025' },
    { id: 'W25', label: 'Winter 2025' }
  ];

  window.SEED = { teams, members, snipes, accounts, semesters };
})();
