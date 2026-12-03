// The advanced tower's lesson (Ikhaya Stores), as a notebook page:
//
//   queries   build a database query block by block on a practice table
//             (a library's loans), see the SQL it makes and what it returns,
//             and try four questions shaped like the floors' own
//
// The practice table has nothing to do with the floors' data, so it never
// gives away a graded answer: it teaches the shape of the question.

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// ------------------------------------------------------------------ the practice table

const BRANCHES = ['Central', 'Riverside', 'Hillcrest', 'Harbour'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MEMBERS = ['Ayanda', 'Bongi', 'Chris', 'Dineo', 'Elias', 'Fatima', 'Gift', 'Hlengiwe', 'Imran', 'Jabu', 'Kea', 'Lerato'];
const BOOKS = [
  'Cooking on a budget', 'Birds of the Cape', 'Learn Python', 'The night train', 'Gardening for beginners',
  'Learn SQL in a week', 'A history of Durban', 'The lost river', 'Chess for everyone', 'Fix your own bike',
];

/** 60 loans: Riverside is the busiest branch, and Kea is late far more than anyone. */
function loans() {
  const r = rng(7);
  const rows = [];
  for (let i = 0; i < 60; i++) {
    const branch = r() < 0.4 ? 'Riverside' : BRANCHES[Math.floor(r() * BRANCHES.length)];
    const member = r() < 0.15 ? 'Kea' : MEMBERS[Math.floor(r() * MEMBERS.length)];
    const late = member === 'Kea' ? (r() < 0.85 ? 'yes' : 'no') : r() < 0.15 ? 'yes' : 'no';
    rows.push({ id: 1001 + i, member, book: BOOKS[Math.floor(r() * BOOKS.length)], branch, day: DAYS[Math.floor(r() * DAYS.length)], late });
  }
  return rows;
}

const COLUMNS = ['id', 'member', 'book', 'branch', 'day', 'late'];
const VALUES = {
  member: MEMBERS,
  book: BOOKS,
  branch: BRANCHES,
  day: DAYS,
  late: ['yes', 'no'],
};

// ------------------------------------------------------------------ running a query

/** The query the blocks describe, as SQL text. */
function sqlOf(q) {
  const parts = [];
  const what = q.group ? `${q.group}, ${q.count === 'distinct' ? `COUNT(DISTINCT ${q.distinct})` : 'COUNT(*)'}` : q.count === 'rows' ? 'COUNT(*)' : q.count === 'distinct' ? `COUNT(DISTINCT ${q.distinct})` : '*';
  parts.push(['SELECT', what]);
  parts.push(['FROM', 'loans']);
  const where = q.where.filter((w) => w.col);
  if (where.length) parts.push(['WHERE', where.map((w) => (w.op === 'like' ? `${w.col} LIKE '%${w.val}%'` : `${w.col} = '${w.val}'`)).join(' AND ')]);
  if (q.group) parts.push(['GROUP BY', q.group]);
  if (q.order) parts.push(['ORDER BY', q.order === 'count' ? 'COUNT(*) DESC' : q.group ?? 'id']);
  if (q.limit) parts.push(['LIMIT', String(q.limit)]);
  return parts;
}

function run(q, rows) {
  let out = rows.filter((row) => q.where.every((w) => !w.col || (w.op === 'like' ? String(row[w.col]).toLowerCase().includes(String(w.val).toLowerCase()) : String(row[w.col]) === String(w.val))));
  const matched = out.length;
  let columns;
  let table;
  const countOf = (list) => (q.count === 'distinct' ? new Set(list.map((r) => r[q.distinct])).size : list.length);
  const countName = q.count === 'distinct' ? `COUNT(DISTINCT ${q.distinct})` : 'COUNT(*)';
  if (q.group) {
    const groups = new Map();
    for (const row of out) {
      const k = row[q.group];
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(row);
    }
    columns = [q.group, countName];
    table = [...groups].map(([k, list]) => [k, countOf(list)]);
    if (q.order === 'count') table.sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
    else if (q.order === 'col') table.sort((a, b) => (q.group === 'day' ? DAYS.indexOf(a[0]) - DAYS.indexOf(b[0]) : String(a[0]).localeCompare(String(b[0]))));
  } else if (q.count !== 'none') {
    columns = [countName];
    table = [[countOf(out)]];
  } else {
    columns = COLUMNS;
    table = out.map((r) => COLUMNS.map((c) => r[c]));
  }
  if (q.limit) table = table.slice(0, q.limit);
  return { columns, rows: table, matched };
}

// ------------------------------------------------------------------ the questions

/** Each is shaped like one of the floors' questions, on the practice table. */
const CHALLENGES = [
  {
    ask: 'How many loans are in the table altogether?',
    like: 'Floor 0 starts the same way: "how many sign-ins were there?"',
    ok: (q) => q.count === 'rows' && !q.group && !q.where.some((w) => w.col),
  },
  {
    ask: 'Which branch lends the most books? Put the busiest one first.',
    like: 'The same shape finds the address sending the most sign-ins, or the API key asking the most.',
    ok: (q) => q.group === 'branch' && q.count === 'rows' && q.order === 'count' && !q.where.some((w) => w.col),
  },
  {
    ask: 'Who brings books back late most often?',
    like: 'Filter first, then count: the late loans only, grouped by member, biggest first.',
    ok: (q) => q.group === 'member' && q.count === 'rows' && q.order === 'count' && q.where.some((w) => w.col === 'late' && w.val === 'yes' && w.op === 'eq'),
  },
  {
    ask: 'How many different members borrowed a book with "Learn" in the title?',
    like: 'LIKE matches part of a word. COUNT(DISTINCT …) counts each person once, however many times they appear.',
    ok: (q) => q.count === 'distinct' && q.distinct === 'member' && !q.group && q.where.some((w) => w.col === 'book' && w.op === 'like' && /^learn$/i.test(String(w.val).trim())),
  },
];

// ------------------------------------------------------------------ the page

function queries(learn) {
  const rows = loans();
  const q = { count: 'none', distinct: 'member', where: [{ col: '', op: 'eq', val: '' }, { col: '', op: 'eq', val: '' }], group: '', order: '', limit: 10 };
  const done = new Set(learn.saved.sqlDone ?? []);
  const sqlBox = h('pre', { class: 'qb-sql mono', 'aria-live': 'polite' });
  const result = h('div', { class: 'qb-result' });
  const quiz = h('ol', { class: 'qb-quiz' });

  const sel = (label, options, value, onchange) => {
    const s = h('select', { 'aria-label': label }, ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));
    s.addEventListener('change', () => onchange(s.value));
    return s;
  };

  const blocks = h('div', { class: 'qb-blocks' });
  const drawBlocks = () => {
    const rowsFor = [];
    rowsFor.push(
      h('div', { class: 'qb-block k-select' },
        h('b', {}, 'SELECT'),
        sel('What to show', [['none', 'every column (*)'], ['rows', 'how many rows: COUNT(*)'], ['distinct', 'how many different…: COUNT(DISTINCT)']], q.count, (v) => ((q.count = v), update())),
        q.count === 'distinct' ? sel('Different what', COLUMNS.filter((c) => c !== 'id').map((c) => [c, c]), q.distinct, (v) => ((q.distinct = v), update())) : null,
        h('small', {}, 'What you want back.'),
      ),
      h('div', { class: 'qb-block k-from' }, h('b', {}, 'FROM'), h('span', { class: 'mono' }, 'loans'), h('small', {}, 'Which table. Here there is only one.')),
    );
    q.where.forEach((w, i) => {
      if (i === 1 && !q.where[0].col) return;
      const vals = VALUES[w.col] ?? [];
      rowsFor.push(
        h('div', { class: 'qb-block k-where' },
          h('b', {}, i ? 'AND' : 'WHERE'),
          sel(i ? 'And a second filter' : 'Filter', [['', i ? '(no second filter)' : '(keep every row)'], ...COLUMNS.filter((c) => c !== 'id').map((c) => [c, c])], w.col, (v) => {
            w.col = v;
            w.op = 'eq';
            w.val = VALUES[v]?.[0] ?? '';
            if (!v && i === 0) q.where[1] = { col: '', op: 'eq', val: '' };
            update();
          }),
          w.col ? sel('How to match', [['eq', '='], ['like', 'LIKE (contains)']], w.op, (v) => {
            w.op = v;
            w.val = v === 'like' ? '' : vals[0] ?? '';
            update();
          }) : null,
          w.col && w.op === 'eq' ? sel('Value', vals.map((x) => [x, `'${x}'`]), w.val, (v) => ((w.val = v), update())) : null,
          w.col && w.op === 'like' ? (() => {
            const t = h('input', { type: 'text', class: 'mono', 'aria-label': `Contains (filter ${i + 1})`, value: w.val, size: 8, placeholder: 'type a word' });
            t.addEventListener('input', () => ((w.val = t.value), update(false)));
            return t;
          })() : null,
          i === 0 ? h('small', {}, 'Keep only the rows that match.') : null,
        ),
      );
    });
    rowsFor.push(
      h('div', { class: 'qb-block k-group' },
        h('b', {}, 'GROUP BY'),
        sel('Group by', [['', '(no groups)'], ...COLUMNS.filter((c) => c !== 'id').map((c) => [c, c])], q.group, (v) => {
          q.group = v;
          if (v && q.count === 'none') q.count = 'rows';
          if (!v) q.order = '';
          update();
        }),
        h('small', {}, 'One row per value, with a count for each.'),
      ),
      h('div', { class: 'qb-block k-order' },
        h('b', {}, 'ORDER BY'),
        sel('Order by', [['', '(any order)'], ...(q.group ? [['count', 'COUNT(*) DESC: biggest first'], ['col', q.group]] : [['col', 'id']])], q.order, (v) => ((q.order = v), update())),
      ),
      h('div', { class: 'qb-block k-limit' },
        h('b', {}, 'LIMIT'),
        sel('Limit', [['0', '(every row)'], ['5', '5'], ['10', '10']], String(q.limit), (v) => ((q.limit = Number(v)), update())),
        h('small', {}, 'Stop after this many rows.'),
      ),
    );
    blocks.replaceChildren(...rowsFor);
  };

  const drawResult = () => {
    sqlBox.replaceChildren(...sqlOf(q).flatMap(([k, v], i) => [i ? '\n' : '', h('span', { class: 'qb-kw' }, k), ` ${v}`]));
    const res = run(q, rows);
    const head = h('tr', {}, ...res.columns.map((c) => h('th', {}, c)));
    const body = res.rows.map((r) => h('tr', {}, ...r.map((c) => h('td', { class: typeof c === 'number' ? 'num' : null }, String(c)))));
    result.replaceChildren(
      h('small', { class: 'sql-meta' }, `${res.rows.length} row${res.rows.length === 1 ? '' : 's'} back${res.matched !== rows.length ? ` · ${res.matched} of ${rows.length} loans matched the filter` : ''}`),
      h('div', { class: 'sql-grid qb-grid' }, h('table', {}, h('thead', {}, head), h('tbody', {}, ...body))),
    );
  };

  const drawQuiz = () => {
    let fresh = false;
    CHALLENGES.forEach((c, i) => {
      if (!done.has(i) && c.ok(q)) {
        done.add(i);
        fresh = true;
      }
    });
    if (fresh) {
      learn.saved.sqlDone = [...done];
      learn.save();
      learn.ctx.sfx('pop');
    }
    quiz.replaceChildren(...CHALLENGES.map((c, i) => h('li', { class: done.has(i) ? 'done' : '' }, h('b', {}, done.has(i) ? '✓ ' : '', c.ask), h('small', {}, c.like))));
  };

  const update = (redraw = true) => {
    if (redraw) drawBlocks();
    drawResult();
    drawQuiz();
  };
  update();

  const sample = h('div', { class: 'sql-grid qb-grid' }, h('table', {}, h('thead', {}, h('tr', {}, ...COLUMNS.map((c) => h('th', {}, c)))), h('tbody', {}, ...rows.slice(0, 3).map((r) => h('tr', {}, ...COLUMNS.map((c) => h('td', {}, String(r[c]))))))));

  return h(
    'div',
    {},
    h('div', { class: 'nb-lesson' },
      h('p', {}, 'A database table is like a spreadsheet: each row is one thing that happened, each column one fact about it. A query is a question you ask it, written in SQL.'),
      h('p', { class: 'note' }, 'The building blocks always go in the same order: SELECT what you want, FROM which table, WHERE to filter, GROUP BY to count per value, ORDER BY to sort, LIMIT to stop early. Build one below; the SQL writes itself.'),
    ),
    h('h4', {}, 'Practice: a library\'s loans (60 rows)'),
    sample,
    h('h4', {}, 'Build a query'),
    blocks,
    sqlBox,
    result,
    h('h4', {}, 'Try these'),
    quiz,
    h('p', { class: 'note' }, 'On the floor, type the same shape of query into the Query console, with that floor\'s table and columns.'),
  );
}

export const ADV_LESSONS = {
  queries: ['Queries', queries],
};

/** The words this tower adds to the glossary. */
export const ADV_WORDS = [
  ['SQL', ['sql'], 'The language for asking a database questions: SELECT this FROM that WHERE something.'],
  ['Query', ['queries', 'query'], 'One question to a database, written in SQL.'],
  ['SIEM', ['siem'], 'The system that collects every log in one place so the SOC can search them all at once.'],
  ['Credential stuffing', ['credential stuffing'], 'Trying usernames and passwords leaked from other sites, hoping people reused them.'],
  ['API', ['api', 'apis'], 'A door for programs, not people: the app asks the shop\'s server for data through it.'],
];
