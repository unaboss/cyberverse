// Small lessons woven into a round, so every floor leaves you knowing a little more:
//
//   - The notebook (a window): the office's IP addresses, filled in as you open
//     each machine, an "is this ours?" checker, the doors (ports) on every
//     machine, a password-cracking lab, a phishing email to pick apart, and the
//     words you have met so far.
//   - "Who is this?": click any address, in an alert, a log line or the notebook,
//     for a card on who it belongs to.
//   - Log lines come apart into labelled pieces: when, which machine, who, from where.
//   - "Follow the attack": an alert replayed on the map, hop by hop.
//   - The blind-spot map: the machines that send no logs, lit up.
//   - Words like "firewall" or "phishing" in the guide's card explain themselves.
//
// Everything here is teaching: it reads the round, it never changes it.

const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const STORE = 'cyberverse.learn.v1';

/** Build an element. Text always goes in as text, never as HTML. */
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

// ------------------------------------------------------------------ addresses

import { MID_LESSONS, MID_WORDS } from './learn-mid.js';
import { ADV_LESSONS, ADV_WORDS } from './learn-adv.js';

export function ipToInt(ip) {
  const parts = String(ip).split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return null;
  return parts.reduce((n, p) => n * 256 + Number(p), 0);
}

export function inCidr(ip, cidr) {
  const [base, bits] = cidr.split('/');
  const a = ipToInt(ip);
  const b = ipToInt(base);
  if (a === null || b === null) return false;
  const size = 2 ** (32 - Number(bits));
  return Math.floor(a / size) === Math.floor(b / size);
}

/** The lab's stand-in for the internet (worlds/miniverse.yaml). */
const INTERNET = '10.88.0.0/24';
const ATTACKERS = new Set(['10.88.0.143', '10.88.0.77', '10.88.0.201', '10.88.0.58', '10.88.0.166', '10.88.0.19']);

/** Who an outside address belongs to, as a reputation lookup would put it. Made up, but steady for each address. */
function outsider(ip) {
  const last = Number(ip.split('.')[3]) || 0;
  const pick = (list) => list[last % list.length];
  if (ATTACKERS.has(ip)) {
    return {
      owner: pick(['NordHost B.V., a rent-a-server company', 'CloudFleet Ltd, a cheap cloud host', 'Bitspring Hosting, a rent-a-server company']),
      country: pick(['the Netherlands', 'Romania', 'Singapore', 'the United States', 'Russia', 'Brazil']),
      kind: 'A rented server in a data centre. Real people browse from home or a phone network, not from here.',
      reports: 120 + ((last * 37) % 400),
      reportsFor: pick(['port scanning and password guessing', 'password guessing against web logins', 'scanning for open doors (ports)']),
      verdict: 'bad',
    };
  }
  return {
    owner: pick(['Vumatel, a home fibre network', 'Vodacom, a phone network', 'MTN, a phone network', 'Rain, a mobile network', 'Telkom, a home internet network']),
    country: 'South Africa',
    kind: 'A home or phone connection: most likely a real person.',
    reports: last % 7 === 0 ? 1 : 0,
    reportsFor: 'one old spam report',
    verdict: 'ok',
  };
}

// ------------------------------------------------------------------ doors

const DOORS = {
  21: ['FTP', 'Old file-transfer door. Sends passwords in plain text.'],
  22: ['SSH', 'The admins\' remote-control door. Guard it: whoever gets in runs the machine.'],
  25: ['SMTP', 'The mail-slot door: other mail servers hand our email in here.'],
  53: ['DNS', 'The phone book door: turns names like crm.dataquant.internal into addresses.'],
  80: ['HTTP', 'The web\'s front door, unlocked: anyone on the way can read what passes.'],
  110: ['POP3', 'An old door for collecting email.'],
  143: ['IMAP', 'A door for reading email.'],
  443: ['HTTPS', 'The web\'s front door, locked with encryption: the padlock in your browser.'],
  445: ['SMB', 'The Windows file-sharing door. Never leave it open to the internet.'],
  514: ['Syslog', 'Where machines post their log lines to the log collector.'],
  1433: ['SQL Server', 'A database door. Should only open to our own apps.'],
  3000: ['Web app', 'A web app on a side door (here, the code server).'],
  3306: ['MySQL', 'A database door. Should only open to our own apps.'],
  3389: ['RDP', 'The Windows remote-desktop door. A favourite of ransomware gangs.'],
  5432: ['PostgreSQL', 'A database door. Should only open to our own apps.'],
  8080: ['Web app', 'A web app on a side door. 8080 is the usual spare for 80.'],
  8888: ['Notebooks', 'The data team\'s notebook app. Runs code: keep it inside.'],
  9000: ['Storage API', 'The door programs use to fetch files from the data store.'],
  9001: ['Storage console', 'The data store\'s admin screen.'],
};
const doorOf = (p) => {
  const [name, about] = DOORS[p.port] ?? [p.name?.toUpperCase() ?? 'Service', `A door for ${p.product ?? 'a service'}.`];
  return { name, about };
};

// ------------------------------------------------------------------ words

/** One line each, in plain words. The first form is how the glossary lists it. */
const WORDS = [
  ['IP address', ['ip addresses', 'ip address', 'address'], 'A machine\'s street address on a network: four numbers from 0 to 255, like 10.88.10.11.'],
  ['Log', ['log collector', 'logs', 'log line', 'log'], 'A diary a machine keeps: one line for every login, file opened or error.'],
  ['Alert', ['alerts', 'alert'], 'A warning a sensor raises when something in the logs matches a rule.'],
  ['SOC', ['soc'], 'The Security Operations Centre: the team (you) that watches the alerts.'],
  ['Firewall', ['firewall'], 'The bouncer at the front door: it decides which outside traffic may come in.'],
  ['Port', ['ports', 'port', 'doors'], 'A numbered door on a machine. Each service listens behind its own door (443 for secure web).'],
  ['Scanner', ['scanner', 'scanning', 'scan'], 'A program that knocks on every door of every machine, looking for one left open.'],
  ['Phishing', ['phishing', 'phish'], 'A fake email made to trick you into clicking, opening or typing a password.'],
  ['Attachment', ['attachment'], 'A file sent with an email. A dangerous one runs code when you open it.'],
  ['MFA', ['mfa', 'second factor', 'two-factor', 'two-step'], 'Multi-factor authentication: a password plus something else, like a code on your phone.'],
  ['Password guessing', ['brute force', 'guessing passwords', 'guesses'], 'Trying password after password until one works. Long passwords and lockouts stop it.'],
  ['Default password', ['default password'], 'The password a product ships with, like admin/admin. Attackers try these first.'],
  ['True positive', ['true positive'], 'An alert that was right: something bad really happened, even if it failed.'],
  ['False positive', ['false positive'], 'An alert that was wrong: it looked bad, but it was harmless.'],
  ['Isolate', ['isolate', 'isolation'], 'Cut a machine off the network so an infection can\'t spread, while you look at it.'],
  ['Malware', ['malware', 'infection', 'virus'], 'Software made to do harm: steal, spy, or lock your files.'],
  ['Ransomware', ['ransomware'], 'Malware that locks your files and demands money to unlock them.'],
  ['Server', ['servers', 'server'], 'A computer that serves others: websites, email, files. It runs all day, usually with no screen.'],
  ['Cloud', ['cloud'], 'Servers you rent in someone else\'s data centre instead of keeping in your office.'],
  ['Router', ['router', 'gateway'], 'The machine that passes traffic between networks, like a postal sorting office.'],
  ['Sensor', ['sensors', 'sensor'], 'Something that watches and writes logs: an agent on a machine, or a watcher on the network.'],
  ['Log agent', ['log agent'], 'A small program on a machine that sends its logs to the collector. No agent, no logs: a blind spot.'],
  ['POPIA', ['popia'], 'South Africa\'s Protection of Personal Information Act. A leak of personal data must be reported.'],
  ['Account', ['accounts', 'account'], 'A username and password that lets someone in.'],
  ['Triage', ['triage'], 'Sorting alerts by how urgent they are, like a nurse in a busy emergency room.'],
  ['Block', ['block'], 'Tell the firewall to drop everything from one address.'],
];
// The intermediate tower's words join the same glossary.
const MID_NAMES = new Set(MID_WORDS.map(([name]) => name));
const ADV_NAMES = new Set(ADV_WORDS.map(([name]) => name));
WORDS.push(...MID_WORDS, ...ADV_WORDS);
/** Short words that only count in capitals ("UPS", "OT"), not inside "back-ups". */
const CAPS = new Set(['UPS', 'OT']);
const WORD_RE = new RegExp(`\\b(${WORDS.flatMap(([, forms]) => forms).sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');
const ALL_WORDS = WORDS;
const wordFor = (found) => WORDS.find(([, forms]) => forms.includes(found.toLowerCase()));

// ------------------------------------------------------------------ passwords

const COMMON = ['123456', 'password', 'admin', 'admin123', 'qwerty', '12345678', '111111', 'letmein', 'welcome', 'password1', 'p@ssw0rd', 'iloveyou', 'monkey', 'dragon', 'changeme', 'root', 'toor', 'default', 'summer2026', 'winter2026', 'dataquant', 'dataquant1'];

function crackTime(seconds) {
  if (seconds < 1) return 'less than a second';
  const units = [
    ['year', 365 * 86400],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ];
  if (seconds > 365 * 86400 * 1e6) return 'longer than a million years';
  for (const [name, size] of units) {
    if (seconds >= size) {
      const n = Math.round(seconds / size);
      return `${n.toLocaleString('en-ZA')} ${name}${n === 1 ? '' : 's'}`;
    }
  }
  return 'less than a second';
}

function passwordReport(pw, org) {
  const lower = pw.toLowerCase();
  const notes = [];
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/\d/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 33;
  const common = COMMON.includes(lower) || COMMON.includes(lower.replace(/[!@#.]+$/, ''));
  let guesses = pool ** pw.length / 2;
  if (common) {
    guesses = 10;
    notes.push(['bad', 'It\'s on every attacker\'s list of the most common passwords. It falls in the first few guesses.']);
  }
  const name = (org ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (name && lower.includes(name)) {
    guesses = Math.min(guesses, 5e4);
    notes.push(['bad', 'It has the company\'s name in it: the first word an attacker tries.']);
  }
  if (/(19|20)\d\d/.test(pw) || /(summer|winter|spring|autumn|january|monday)/i.test(pw)) {
    guesses = Math.min(guesses, 1e8);
    notes.push(['bad', 'A season, month or year is a pattern crackers try early.']);
  }
  if (pw.length >= 16) notes.push(['good', 'Long. Length beats clever symbols: every extra letter multiplies the work.']);
  else if (pw.length < 10) notes.push(['bad', 'Short. Under 10 characters is within reach of one graphics card.']);
  if (pool <= 26 && pw.length < 16) notes.push(['bad', 'Only one kind of character.']);
  // Offline: a stolen password file cracked on one gaming graphics card. Online: guessing at a login page.
  return { offline: crackTime(guesses / 1e10), online: crackTime(guesses / 10), notes, weak: guesses / 1e10 < 86400 };
}

// ------------------------------------------------------------------ phishing

const PHISH = {
  from: { name: 'DataQuant Accounts', addr: 'accounts@dataquant-billing.co' },
  to: 'ayanda@dataquant.internal',
  subject: 'URGENT: Overdue invoice. Account suspended in 2 hours',
  date: 'Mon 08:12',
  spots: {
    sender: 'The sender only looks like us. Our addresses end in dataquant.internal; this one is dataquant-billing.co, which anybody can buy.',
    subject: 'Panic is the trick: "urgent" and a 2-hour deadline are there to rush you past thinking.',
    greeting: '"Dear valued customer": a real supplier knows your name.',
    bank: 'No real supplier asks you to "confirm your banking details" by email. Phone them on a number you already have.',
    link: 'The words say one address, but the link goes somewhere else. Always hover over a link before you click it.',
    file: 'Invoice_2291.pdf.exe is a program dressed up as a PDF. The real ending is .exe, and opening it runs the attacker\'s code.',
  },
  fine: {
    date: 'The time looks normal. Not everything in a phish is wrong: that\'s what makes them work.',
    sign: 'A sign-off is normal in any email, real or fake.',
    logo: 'Logos are easy to copy, so a familiar logo proves nothing either way.',
  },
};

// ------------------------------------------------------------------ the class

export class Learn {
  /**
   * @param {{ snap: () => any, floor: () => any, openHost: (key: string) => void, blockButton: (ip: string) => HTMLElement | null, toast: (text: string) => void, sfx: (name: string) => void, caption: HTMLElement, onWindow: (open: boolean) => void }} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.saved = this.load();
    this.tab = 'addresses';
    this.panel = h('div', { class: 'nb-body' });
    this.trail = null;
    this.tip = h('div', { class: 'term-tip', role: 'tooltip', hidden: true });
    (ctx.layer ?? document.body).append(this.tip);
    this.card = h('aside', { class: 'popover ipcard', hidden: true, role: 'dialog', 'aria-label': 'Who is this address?' });
    (ctx.layer ?? document.body).append(this.card);
    document.addEventListener('click', (e) => {
      if (!this.card.hidden && !this.card.contains(e.target) && !e.target.closest?.('.ip-link')) this.card.hidden = true;
      if (!this.tip.hidden && !e.target.closest?.('.term')) this.tip.hidden = true;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.card.hidden = true;
        this.tip.hidden = true;
      }
    });
  }

  load() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) ?? '{}');
      return { hosts: v.hosts ?? {}, words: v.words ?? [], logQuiz: !!v.logQuiz, phish: v.phish ?? [], mapIps: !!v.mapIps, sqlDone: v.sqlDone ?? [] };
    } catch {
      return { hosts: {}, words: [], logQuiz: false, phish: [], mapIps: false, sqlDone: [] };
    }
  }

  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.saved));
    } catch {
      /* private mode: forget it */
    }
  }

  get snap() {
    return this.ctx.snap();
  }

  hosts() {
    return (this.snap?.org.departments ?? []).flatMap((d) => d.hosts.map((host) => ({ host, dept: d })));
  }

  /** The departments this floor's map shows. */
  onMap() {
    const f = this.ctx.floor();
    return (this.snap?.org.departments ?? []).filter((d) => d.revealed !== false && (f?.has ? f.has(d.id) : true));
  }

  byIp(ip) {
    return this.hosts().find(({ host }) => host.ip === ip) ?? null;
  }

  zoneOf(ip) {
    return (this.snap?.org.zones ?? []).find((z) => inCidr(ip, z.cidr)) ?? null;
  }

  // -------------------------------------------------------------- learning addresses

  /** You opened a machine: its address goes in the notebook. */
  learnHost(host) {
    if (!host || this.saved.hosts[host.key]) return;
    this.saved.hosts[host.key] = host.ip;
    this.save();
    this.ctx.toast(`New in your notebook: ${host.name} lives at ${host.ip}.`);
    this.ctx.sfx('pop');
    this.ctx.button?.classList.add('fresh');
    this.refresh();
    this.mapLabels();
  }

  known(host) {
    return !!this.saved.hosts[host.key];
  }

  // -------------------------------------------------------------- rich text

  /** An address you can click for a "who is this?" card. */
  ipLink(ip) {
    const a = h('button', { type: 'button', class: 'ip-link mono', title: `Who is ${ip}?` }, ip);
    a.addEventListener('click', (e) => {
      e.stopPropagation();
      this.whois(ip, a.getBoundingClientRect());
    });
    return a;
  }

  /** Text with its addresses clickable and its jargon explained. */
  rich(text, { words = true } = {}) {
    const out = [];
    const seen = new Set();
    for (const part of String(text ?? '').split(/((?:\d{1,3}\.){3}\d{1,3})/)) {
      if (!part) continue;
      if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(part) && ipToInt(part) !== null) {
        out.push(this.ipLink(part));
        continue;
      }
      if (!words) {
        out.push(part);
        continue;
      }
      let last = 0;
      for (const m of part.matchAll(WORD_RE)) {
        const entry = wordFor(m[0]);
        if (!entry || seen.has(entry[0])) continue;
        if (CAPS.has(entry[0]) && m[0] !== entry[0]) continue;
        seen.add(entry[0]);
        out.push(part.slice(last, m.index));
        out.push(this.term(m[0], entry));
        last = m.index + m[0].length;
      }
      out.push(part.slice(last));
    }
    return out.filter((n) => n !== '');
  }

  term(text, [name, , about]) {
    const t = h('span', { class: 'term', tabindex: 0, role: 'button', 'aria-label': `${text}: ${about}` }, text);
    const show = () => {
      this.tip.replaceChildren(h('b', {}, name), h('span', {}, about));
      this.tip.hidden = false;
      const r = t.getBoundingClientRect();
      const w = this.tip.offsetWidth;
      const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      const above = r.top - this.tip.offsetHeight - 8;
      this.tip.style.left = `${Math.round(x)}px`;
      this.tip.style.top = `${Math.round(above > 8 ? above : r.bottom + 8)}px`;
      if (!this.saved.words.includes(name)) {
        this.saved.words.push(name);
        this.save();
        if (this.tab === 'words') this.refresh();
      }
    };
    t.addEventListener('pointerenter', show);
    t.addEventListener('focus', show);
    t.addEventListener('pointerleave', () => (this.tip.hidden = true));
    t.addEventListener('blur', () => (this.tip.hidden = true));
    t.addEventListener('click', (e) => {
      e.stopPropagation();
      show();
    });
    return t;
  }

  // -------------------------------------------------------------- who is this?

  whois(ip, near) {
    const snap = this.snap;
    if (!snap) return;
    const mine = this.byIp(ip);
    const zone = this.zoneOf(ip);
    const hits = (snap.alerts ?? []).filter((a) => a.src === ip).reduce((n, a) => n + (a.count ?? 1), 0);
    const blocked = (snap.blocks ?? []).includes(ip);
    const parts = [h('div', { class: 'ipc-kicker' }, 'Who is this?'), h('h3', { class: 'mono' }, ip)];
    if (mine) {
      parts.push(
        h('p', { class: 'ipc-verdict ours' }, 'One of ours'),
        h('dl', { class: 'facts' }, h('dt', {}, 'Machine'), h('dd', {}, mine.host.name), h('dt', {}, 'Room'), h('dd', {}, mine.dept.name), h('dt', {}, 'Network'), h('dd', {}, zone ? `${zone.name} (${zone.cidr})` : '')),
        h('button', { class: 'small', type: 'button', onclick: () => ((this.card.hidden = true), this.ctx.openHost(mine.host.key)) }, 'Open the machine'),
      );
    } else if (zone) {
      parts.push(h('p', { class: 'ipc-verdict ours' }, `Inside our ${zone.name} network`), h('p', {}, `It's on our street (${zone.cidr}), but no machine in our register has this address. An unknown machine inside is worth asking about.`));
    } else if (inCidr(ip, INTERNET)) {
      const o = outsider(ip);
      parts.push(
        h('p', { class: `ipc-verdict ${o.verdict}` }, o.verdict === 'bad' ? 'Outside, and known for trouble' : 'Outside, nothing known against it'),
        h('dl', { class: 'facts' }, h('dt', {}, 'Owner'), h('dd', {}, o.owner), h('dt', {}, 'Country'), h('dd', {}, o.country), h('dt', {}, 'What it is'), h('dd', {}, o.kind), h('dt', {}, 'Reports'), h('dd', {}, o.reports ? `${o.reports} reports from other companies, for ${o.reportsFor}` : 'None'), h('dt', {}, 'Hits on us today'), h('dd', {}, hits ? `${hits}` : 'None in our alerts'), blocked ? h('dt', {}, 'Blocked') : null, blocked ? h('dd', {}, 'Yes, at our firewall') : null),
        h('p', { class: 'note' }, 'In this lab the internet lives at 10.88.0.x. Out in the real world you would look an address up on a WHOIS or reputation site, like AbuseIPDB.'),
      );
      const block = !blocked ? this.ctx.blockButton(ip) : null;
      if (block) parts.push(block);
    } else {
      parts.push(h('p', { class: 'ipc-verdict' }, 'Not in this lab'), h('p', {}, 'Every address in the lab starts 10.88. This one is from somewhere else.'));
    }
    const close = h('button', { class: 'icon ipc-close', type: 'button', 'aria-label': 'Close', title: 'Close' }, '✕');
    close.addEventListener('click', () => (this.card.hidden = true));
    parts.push(close);
    this.card.replaceChildren(...parts);
    this.card.hidden = false;
    const w = this.card.offsetWidth;
    const ht = this.card.offsetHeight;
    let x = (near?.left ?? innerWidth / 2) - w / 2;
    let y = (near?.bottom ?? innerHeight / 2) + 8;
    if (y + ht > innerHeight - 8) y = (near?.top ?? innerHeight / 2) - ht - 8;
    x = Math.max(8, Math.min(innerWidth - w - 8, x));
    y = Math.max(8, Math.min(innerHeight - ht - 8, y));
    this.card.style.left = `${Math.round(x)}px`;
    this.card.style.top = `${Math.round(y)}px`;
    this.ctx.sfx('select');
  }

  // -------------------------------------------------------------- log lines

  /** A log line in labelled pieces: when, which machine, which program, who, from where, and what happened. */
  logLine(line, fresh) {
    const span = h('span', { class: fresh ? 'log-line fresh' : 'log-line' });
    const piece = (kind, text, label) => {
      if (!text) return null;
      if (kind === 'from' && ipToInt(text) !== null) {
        const a = this.ipLink(text);
        a.classList.add('lg', 'lg-from');
        a.dataset.part = 'from';
        a.title = `${label}. Click: who is ${text}?`;
        return a;
      }
      return h('span', { class: `lg lg-${kind}`, title: label, 'data-part': kind }, text);
    };
    const sys = /^(\w{3} +\d+ \d\d:\d\d:\d\d) (\S+) ([^:]+): (.*)$/.exec(line);
    const web = /^(\S+) - - \[([^\]]+)\] ("[^"]*") (\d+)(.*)$/.exec(line);
    if (sys) {
      const [, time, host, prog, msg] = sys;
      span.append(piece('time', time, 'When it happened'), ' ', piece('host', host, 'Which machine wrote it'), ' ', piece('prog', `${prog}:`, 'Which program on that machine'), ' ');
      // Inside the message: the account and the address it came from.
      const rx = /(for (?:invalid user )?)(\S+)|(from |remote host \[ipv4:|unknown\[)((?:\d{1,3}\.){3}\d{1,3})|((?:\d{1,3}\.){3}\d{1,3})/g;
      let last = 0;
      for (const m of msg.matchAll(rx)) {
        span.append(piece('what', msg.slice(last, m.index), 'What happened'));
        if (m[2]) span.append(m[1], piece('who', m[2], 'Which account'));
        else if (m[4]) span.append(m[3], piece('from', m[4], 'Where it came from'));
        else span.append(piece('from', m[5], 'An address'));
        last = m.index + m[0].length;
      }
      span.append(piece('what', msg.slice(last), 'What happened'));
    } else if (web) {
      const [, from, time, req, status, rest] = web;
      span.append(piece('from', from, 'Where it came from'), ' - - [', piece('time', time, 'When it happened'), '] ', piece('what', req, 'What they asked for'), ' ', piece('status', status, 'The answer: 200 is OK, 404 is not found'), rest);
    } else {
      span.append(...this.rich(line, { words: false }));
    }
    span.append('\n');
    return span;
  }

  /** The key above the logs, and a one-time question: which part says where it came from? */
  logKey(pre) {
    const key = h(
      'div',
      { class: 'log-key' },
      h('span', { class: 'lg lg-time' }, 'when'),
      h('span', { class: 'lg lg-host' }, 'machine'),
      h('span', { class: 'lg lg-who' }, 'who'),
      h('span', { class: 'lg lg-from' }, 'from where'),
      h('span', { class: 'lg lg-what' }, 'what happened'),
    );
    if (!this.saved.logQuiz) {
      const q = h('div', { class: 'log-quiz' }, h('b', {}, 'Quick check: '), 'click the part of a log line that tells you where it came from.');
      key.append(q);
      const onPick = (e) => {
        const part = e.target.closest?.('.lg')?.dataset.part;
        if (!part || !pre.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        if (part === 'from') {
          q.replaceChildren(h('b', {}, 'Yes! '), 'The address after "from" is where it came from. Click any address to find out who it is.');
          q.classList.add('right');
          this.saved.logQuiz = true;
          this.save();
          this.ctx.sfx('pop');
          pre.removeEventListener('click', onPick, true);
        } else {
          const names = { time: 'the time it happened', host: 'the machine that wrote the line', prog: 'the program that wrote it', who: 'the account', what: 'what happened', status: 'the answer the server gave' };
          q.replaceChildren(h('b', {}, 'Not quite: '), `that's ${names[part] ?? 'another part'}. Look for an address after "from".`);
        }
      };
      pre.addEventListener('click', onPick, true);
    }
    return key;
  }

  // -------------------------------------------------------------- doors

  doors(host, prey) {
    if (host.ports.length === 0) return [h('li', { class: 'door-none' }, prey ? 'No open doors: nothing on this machine listens to the network.' : 'Nothing found yet. Try nmap -sV.')];
    return host.ports.map((p) => {
      const d = doorOf(p);
      return h('li', { class: 'door' }, h('span', { class: 'door-icon', 'aria-hidden': 'true' }), h('b', { class: 'mono' }, String(p.port)), h('span', { class: 'door-name' }, d.name), h('span', { class: 'door-about' }, d.about), h('small', { class: 'mono door-prod' }, `${p.product ?? ''} ${p.version ?? ''}`.trim()));
    });
  }

  // -------------------------------------------------------------- follow the attack

  /** Replay an alert on the map, one hop at a time, with a caption for each. */
  follow(a) {
    const snap = this.snap;
    const f = this.ctx.floor();
    if (!snap || !f) return;
    const target = a.host ? this.hosts().find(({ host }) => host.key === a.host) : null;
    const fromHost = a.src ? this.byIp(a.src) : null;
    const zone = target ? snap.org.zones.find((z) => z.id === target.host.zone) : null;
    const outside = a.src && !this.zoneOf(a.src);
    const sensors = { hids: 'The log agent on the machine itself', nids: 'The network sensor that watches traffic going past', weblog: 'The web server\'s own access log', mail: 'The mail filter', edr: 'The security software on the laptop' };
    const steps = [];
    if (outside) {
      steps.push({ title: 'It starts out on the internet', text: `The traffic comes from ${a.src}. That address is not one of ours. In this lab the internet lives at 10.88.0.x; in the real world it would be a public address.`, spark: true, ip: a.src });
      if (snap.practical.map?.perimeter) steps.push({ title: 'It knocks at our front door', text: 'Everything from outside meets the firewall first. It only lets traffic in through the doors (ports) we chose to open, like 443 for our websites.', spark: true });
      if (zone) steps.push({ title: 'The router sends it down the right street', text: `The router reads the address it's going to, ${a.dst ?? target?.host.ip}, and sends it into our ${zone.name} network, ${zone.cidr}. Every machine on that street has an address starting ${zone.cidr.split('.').slice(0, 3).join('.')}.` });
    } else if (fromHost) {
      steps.push({ title: 'It starts inside our office', text: `It comes from ${a.src}: ${fromHost.host.name}, in ${fromHost.dept.name}. Attacks from inside often mean one of our own machines has been taken over.`, host: fromHost.host.key, room: fromHost.dept.id });
    }
    if (target) steps.push({ title: `It reaches ${target.host.name}`, text: `${target.host.name} lives at ${target.host.ip}, in ${target.dept.name}.${target.host.ports.length ? ` It has ${target.host.ports.length} door${target.host.ports.length === 1 ? '' : 's'} open: ${target.host.ports.map((p) => `${p.port} (${doorOf(p).name})`).join(', ')}.` : ''}`, host: target.host.key, room: target.dept.id });
    steps.push({ title: 'A sensor writes it down', text: `${sensors[a.sensor] ?? 'A sensor'} saw it and wrote a log line. The rule "${a.name}" matched the line${a.count > 1 ? ` ${a.count} times` : ''}, so it raised this alert.` });
    steps.push({ title: 'Your move', text: a.response });
    this.trail = { a, steps, i: 0 };
    this.showTrail();
  }

  showTrail() {
    const t = this.trail;
    const box = this.ctx.caption;
    if (!t) return;
    const step = t.steps[t.i];
    const f = this.ctx.floor();
    if (step.spark && t.a.room) f.spark('internet', t.a.room, true);
    if (step.host || step.room) f.highlight({ room: step.room, host: step.host });
    const back = h('button', { class: 'small', type: 'button', disabled: t.i === 0 }, 'Back');
    const next = h('button', { class: 'small primary', type: 'button' }, t.i === t.steps.length - 1 ? 'Done' : 'Next');
    back.addEventListener('click', () => {
      t.i = Math.max(0, t.i - 1);
      this.showTrail();
    });
    next.addEventListener('click', () => {
      if (t.i === t.steps.length - 1) {
        this.trail = null;
        box.hidden = true;
        box.classList.remove('trail');
        f.highlight({});
        return;
      }
      t.i++;
      this.showTrail();
    });
    const close = h('button', { class: 'cap-close', type: 'button', 'aria-label': 'Close', title: 'Close' }, '✕');
    close.addEventListener('click', () => {
      this.trail = null;
      box.hidden = true;
      box.classList.remove('trail');
      f.highlight({});
    });
    box.replaceChildren(
      h('span', { class: 'cap-kicker' }, `Follow the attack · ${t.i + 1} of ${t.steps.length}`),
      h('b', { class: 'cap-title' }, step.title),
      h('p', {}, ...this.rich(step.text)),
      h('div', { class: 'cap-steps' }, back, next),
      close,
    );
    box.classList.remove('leaving');
    box.classList.add('trail');
    box.hidden = false;
    this.ctx.sfx('select');
  }

  /** True while a replay holds the caption, so nothing else takes it. */
  get following() {
    return !!this.trail && !this.ctx.caption.hidden;
  }

  // -------------------------------------------------------------- the map

  /** Addresses over the machines on the map: real ones once learned, question marks till then. */
  mapLabels() {
    const f = this.ctx.floor();
    const svg = f?.svg;
    if (!svg) return;
    const key = this.saved.mapIps ? `${f.layoutKey}|${Object.keys(this.saved.hosts).length}|${f.hostNodes?.size}` : '';
    const have = svg.querySelector('.ip-labels');
    if (have && have.dataset.key === key) return;
    have?.remove();
    if (!this.saved.mapIps || !f.hostNodes) return;
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'ip-labels');
    g.dataset.key = key;
    for (const [key, node] of f.hostNodes) {
      const found = this.hosts().find(({ host }) => host.key === key);
      if (!found) continue;
      const known = this.known(found.host);
      const [x, y] = node.anchor;
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('x', String(x));
      t.setAttribute('y', String(y - 26));
      t.setAttribute('class', known ? 'ip-label' : 'ip-label unknown');
      t.textContent = known ? found.host.ip : '?.?.?.?';
      g.append(t);
    }
    (svg.querySelector('.labels') ?? svg).append(g);
  }

  /** Light up the machines nobody can see: no log agent, no logs. */
  blindMap(on) {
    const f = this.ctx.floor();
    if (!f?.svg) return [];
    f.svg.classList.toggle('blind-map', on);
    const blind = this.hosts().filter(({ host, dept }) => !host.logAgent && f.hostNodes?.has(host.key) && dept);
    return blind;
  }

  // -------------------------------------------------------------- the notebook

  /** Is this round in the intermediate tower? Its lessons join the notebook. */
  get mid() {
    return /^defend-mid-/.test(this.snap?.practical?.id ?? '');
  }

  /** Is this round in the advanced tower? */
  get adv() {
    return /^defend-adv-/.test(this.snap?.practical?.id ?? '');
  }

  /** The notebook's main tabs. In the intermediate and advanced towers, "Lessons" holds the floor lessons. */
  tabs() {
    if (this.mid || this.adv) return [['addresses', 'Addresses'], ['lessons', 'Lessons'], ['doors', 'Doors'], ['words', 'Words']];
    return [
      ['addresses', 'Addresses'],
      ['doors', 'Doors'],
      ['passwords', 'Passwords'],
      ['phishing', 'Phishing'],
      ['words', 'Words'],
    ];
  }

  /** The lessons under the intermediate tower's "Lessons" tab. */
  lessons() {
    if (this.adv) return [...Object.entries(ADV_LESSONS).map(([id, [name]]) => [id, name]), ['passwords', 'Passwords'], ['phishing', 'Phishing']];
    return [...Object.entries(MID_LESSONS).map(([id, [name]]) => [id, name]), ['passwords', 'Passwords'], ['phishing', 'Phishing']];
  }

  isLesson(id) {
    return (this.mid || this.adv) && this.lessons().some(([l]) => l === id);
  }

  open(tab) {
    if (tab) this.tab = tab;
    this.refresh();
  }

  refresh() {
    const root = this.panel;
    if (!root.isConnected) return;
    // A new round starts the lessons afresh; otherwise a lesson keeps its sliders and score.
    const round = this.snap?.practical?.id ?? '';
    if (round !== this.cacheRound) {
      this.cache = new Map();
      this.cacheRound = round;
      this.lastLesson = null;
    }
    const lessonOn = this.isLesson(this.tab);
    if (lessonOn) this.lastLesson = this.tab;
    const tabButton = (id, name, selected, cls = '') => {
      const featured = this.featured === id || (id === 'lessons' && this.isLesson(this.featured));
      const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(selected), class: `${cls}${featured ? ' featured' : ''}`.trim() }, name);
      b.addEventListener('click', () => {
        this.tab = id === 'lessons' ? (this.lastLesson ?? (this.isLesson(this.featured) ? this.featured : this.lessons()[0][0])) : id;
        this.refresh();
      });
      return b;
    };
    const nav = h('nav', { class: 'tabs nb-tabs', role: 'tablist' }, ...this.tabs().map(([id, name]) => tabButton(id, name, id === 'lessons' ? lessonOn : this.tab === id)));
    const chips = lessonOn ? h('nav', { class: 'nb-chips', 'aria-label': 'Lessons' }, ...this.lessons().map(([id, name]) => tabButton(id, name, this.tab === id, 'chip-btn'))) : null;
    const pages = { addresses: () => this.addressesPage(), doors: () => this.doorsPage(), passwords: () => this.passwordsPage(), phishing: () => this.phishPage(), words: () => this.wordsPage() };
    let page;
    const lesson = MID_LESSONS[this.tab] ?? ADV_LESSONS[this.tab];
    if (lesson) {
      page = this.cache.get(this.tab);
      if (!page) {
        page = lesson[1](this);
        this.cache.set(this.tab, page);
      }
    } else page = (pages[this.tab] ?? pages.addresses)();
    const scroll = root.querySelector('.nb-page')?.scrollTop ?? 0;
    const keep = this.tab === this.lastTab;
    // Keep the cursor in a box you were typing in.
    const typing = keep && root.contains(document.activeElement) && document.activeElement.matches('input[aria-label], textarea') ? document.activeElement.getAttribute('aria-label') : null;
    root.replaceChildren(nav, ...(chips ? [chips] : []), h('div', { class: 'nb-page' }, page));
    if (keep) root.querySelector('.nb-page').scrollTop = scroll;
    if (typing) {
      const box = [...root.querySelectorAll('[aria-label]')].find((el) => el.getAttribute('aria-label') === typing);
      box?.focus();
      if (box?.setSelectionRange && /text|search|^$/.test(box.type ?? '')) box.setSelectionRange(box.value.length, box.value.length);
    }
    this.lastTab = this.tab;
  }

  addressesPage() {
    const snap = this.snap;
    if (!snap) return h('p', {}, 'Start a floor to fill in your notebook.');
    const zones = snap.org.zones;
    const depts = this.onMap();
    const all = depts.flatMap((d) => d.hosts);
    const learned = all.filter((host) => this.known(host)).length;
    const out = [];
    out.push(
      h('div', { class: 'nb-lesson' },
        h('p', {}, 'An IP address is a machine\'s street address: four numbers from 0 to 255, with dots between.'),
        h('p', { class: 'ip-anatomy mono' }, h('span', { class: 'ip-street' }, '10.88.10'), h('span', { class: 'ip-house' }, '.11')),
        h('p', { class: 'note' }, 'The first three numbers name the street (the network). The last names the house (the machine). Machines on one street reach each other directly; to reach another street they go through the router.'),
      ),
    );
    // The checker.
    const input = h('input', { class: 'mono', placeholder: '10.88.0.77', 'aria-label': 'An address to check', autocomplete: 'off', spellcheck: 'false' });
    const answer = h('div', { class: 'ip-answer', role: 'status' });
    const check = () => {
      const ip = input.value.trim();
      if (!ip) return answer.replaceChildren();
      const bad = ip.split('.').length !== 4 ? 'An address has exactly four numbers with dots between them.' : ip.split('.').some((p) => !/^\d+$/.test(p)) ? 'Only numbers, please.' : ip.split('.').find((p) => Number(p) > 255) ? `${ip.split('.').find((p) => Number(p) > 255)} is too big: each number goes from 0 to 255. Any address with a bigger number is fake.` : null;
      if (bad) return answer.replaceChildren(h('b', { class: 'bad' }, 'Not a real address. '), bad);
      const mine = this.byIp(ip);
      const zone = this.zoneOf(ip);
      if (mine) return answer.replaceChildren(h('b', { class: 'ok' }, 'Ours. '), `${this.known(mine.host) ? mine.host.name : 'A machine you haven\'t opened yet'}, on our ${zone?.name ?? ''} street.`, ' ', this.ipLink(ip));
      if (zone) return answer.replaceChildren(h('b', { class: 'warn' }, 'Our street, unknown machine. '), `It's in ${zone.cidr}, but nothing in our register has it.`);
      if (inCidr(ip, INTERNET)) return answer.replaceChildren(h('b', { class: 'warn' }, 'Outside: the internet. '), 'Not one of ours. ', this.ipLink(ip));
      return answer.replaceChildren(h('b', {}, 'Not in this lab. '), /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ip) ? 'In real life this is a private address: it only exists inside some company\'s or home\'s network.' : 'In real life this would be a public address, somewhere on the internet.');
    };
    // The page is rebuilt as the round moves on: keep what was typed.
    input.value = this.ipCheck ?? '';
    input.addEventListener('input', () => {
      this.ipCheck = input.value;
      check();
    });
    check();
    out.push(h('div', { class: 'nb-check' }, h('label', {}, 'Is this address ours?'), input, answer));

    out.push(h('h4', {}, 'Our streets'));
    out.push(h('ul', { class: 'nb-list' }, ...zones.map((z) => {
      const street = z.cidr.split('.').slice(0, 3).join('.');
      return h('li', {}, h('b', {}, z.name), h('span', { class: 'mono' }, z.cidr), h('small', {}, `Houses ${street}.1 to ${street}.254. The /24 means the first three numbers stay the same. Its router is ${street}.1.`));
    })));
    out.push(h('ul', { class: 'nb-list' }, h('li', {}, h('b', {}, 'The internet (in this lab)'), h('span', { class: 'mono' }, INTERNET), h('small', {}, 'Out in the real world, addresses starting 10. are private: they only exist inside a company. Internet addresses look like 102.65.12.4.'))));

    out.push(h('h4', {}, 'Our machines ', h('small', { class: 'nb-count' }, `${learned} of ${all.length} learned`)));
    out.push(h('div', { class: 'nb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${all.length ? Math.round((learned / all.length) * 100) : 0}%` })));
    for (const d of depts) {
      if (!d.hosts.length) continue;
      out.push(h('div', { class: 'nb-room' }, d.name));
      out.push(h('ul', { class: 'nb-list hosts' }, ...d.hosts.map((host) => {
        const known = this.known(host);
        const li = h('li', { class: known ? 'known' : 'unknown' }, h('b', {}, host.name), known ? this.ipLink(host.ip) : h('span', { class: 'mono blank' }, '??.??.??.??'), known ? null : h('small', {}, 'Click it on the map to learn its address.'));
        return li;
      })));
    }
    const outsiders = [...new Set((snap.alerts ?? []).map((a) => a.src).filter((ip) => ip && !this.zoneOf(ip)))];
    if (outsiders.length) {
      out.push(h('h4', {}, 'Seen knocking from outside'));
      out.push(h('ul', { class: 'nb-list' }, ...outsiders.map((ip) => h('li', {}, this.ipLink(ip), h('small', {}, (snap.blocks ?? []).includes(ip) ? 'Blocked at the firewall.' : 'Click it: who is this?')))));
    }
    const toggle = h('input', { type: 'checkbox', checked: this.saved.mapIps });
    toggle.addEventListener('change', () => {
      this.saved.mapIps = toggle.checked;
      this.save();
      this.mapLabels();
    });
    out.push(h('label', { class: 'nb-toggle' }, toggle, ' Show the addresses on the map'));
    return h('div', {}, ...out);
  }

  doorsPage() {
    const depts = this.onMap();
    const out = [
      h('div', { class: 'nb-lesson' },
        h('p', {}, 'A port is a numbered door on a machine. Each service waits behind its own door: a website behind 443, email behind 25.'),
        h('p', { class: 'note' }, 'An address gets traffic to the right machine; the port gets it to the right program on it. Every open door is a way in, so a good machine opens only the doors it needs. A scanner is somebody walking down the street, trying every door.'),
      ),
    ];
    for (const d of depts) {
      const hosts = d.hosts.filter((x) => x.ports.length);
      if (!hosts.length) continue;
      out.push(h('div', { class: 'nb-room' }, d.name));
      for (const host of hosts) out.push(h('div', { class: 'nb-doors' }, h('b', {}, host.name), h('ul', { class: 'doors' }, ...this.doors(host, true))));
    }
    return h('div', {}, ...out);
  }

  passwordsPage() {
    const input = h('input', { type: 'text', class: 'mono', placeholder: 'Type a password to test', 'aria-label': 'A password to test', autocomplete: 'off', spellcheck: 'false' });
    const result = h('div', { class: 'pw-result', role: 'status' });
    const mfa = h('input', { type: 'checkbox' });
    const run = () => {
      const pw = input.value;
      if (!pw) {
        result.replaceChildren(h('p', { class: 'note' }, 'Nothing you type here leaves this page. Try one of these:'));
        return;
      }
      const r = passwordReport(pw, this.snap?.org.name);
      result.replaceChildren(
        h('div', { class: `pw-meter ${r.weak ? 'weak' : 'strong'}` }, h('span', {}, 'Stolen password file, cracked on one graphics card'), h('b', {}, r.offline)),
        h('div', { class: 'pw-meter online' }, h('span', {}, 'Guessed at a login page, 10 tries a second'), h('b', {}, mfa.checked ? 'Never: MFA stops it' : r.online)),
        h('ul', { class: 'pw-notes' }, ...r.notes.map(([kind, text]) => h('li', { class: kind }, text))),
        mfa.checked ? h('p', { class: 'pw-mfa' }, 'With MFA on, a guessed or stolen password alone gets nobody in: they would also need the code from your phone.') : null,
      );
    };
    input.addEventListener('input', run);
    mfa.addEventListener('change', run);
    const tries = h('div', { class: 'pw-tries' }, ...['admin', 'admin123', 'Summer2026!', 'DataQuant1', 'purple-taxi-umbrella-42'].map((p) => {
      const b = h('button', { class: 'small mono', type: 'button' }, p);
      b.addEventListener('click', () => {
        input.value = p;
        run();
      });
      return b;
    }));
    run();
    return h(
      'div',
      {},
      h('div', { class: 'nb-lesson' },
        h('p', {}, 'How long would your password last?'),
        h('p', { class: 'note' }, 'Attackers don\'t guess by hand. Online, they try passwords against a login page. Offline, they steal the file of scrambled passwords and let a graphics card try billions a second.'),
      ),
      input,
      tries,
      result,
      h('label', { class: 'nb-toggle' }, mfa, ' Turn on MFA (a code on your phone as well)'),
      h('p', { class: 'note' }, 'Default passwords like admin/admin are on every attacker\'s list. Change them on day one, make passwords long, and switch on MFA.'),
    );
  }

  phishPage() {
    const found = new Set(this.saved.phish);
    const total = Object.keys(PHISH.spots).length;
    const msg = h('p', { class: 'ph-say', role: 'status' }, found.size === total ? 'You found every giveaway. You\'d spot this one in a real inbox.' : 'Something is off about this email. Click each part that gives it away.');
    const spot = (id, ...children) => {
      const s = h('span', { class: `ph-spot${found.has(id) ? ' found' : ''}`, tabindex: 0, role: 'button' }, ...children);
      const pick = () => {
        if (PHISH.spots[id]) {
          if (!found.has(id)) {
            found.add(id);
            this.saved.phish = [...found];
            this.save();
            this.ctx.sfx('pop');
          }
          s.classList.add('found');
          msg.replaceChildren(h('b', {}, `Giveaway ${found.size} of ${total}: `), PHISH.spots[id]);
          count.textContent = `${found.size} of ${total} found`;
          if (found.size === total) setTimeout(() => msg.append(h('br'), h('b', { class: 'ok' }, 'All found. This is exactly what landed in Ayanda\'s inbox on floor 5.')), 50);
        } else {
          msg.replaceChildren(h('b', {}, 'Looks normal: '), PHISH.fine[id]);
        }
      };
      s.addEventListener('click', pick);
      s.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick()));
      return s;
    };
    const count = h('span', { class: 'nb-count' }, `${found.size} of ${total} found`);
    const link = spot('link', 'View your invoice: portal.dataquant.internal/invoices');
    link.title = 'Goes to: http://dq-invoices.top/login.php';
    link.classList.add('ph-link');
    const mail = h(
      'div',
      { class: 'ph-mail' },
      h('div', { class: 'ph-head' },
        h('div', {}, h('span', { class: 'ph-k' }, 'From'), spot('sender', `${PHISH.from.name} <${PHISH.from.addr}>`)),
        h('div', {}, h('span', { class: 'ph-k' }, 'To'), h('span', {}, PHISH.to)),
        h('div', {}, h('span', { class: 'ph-k' }, 'Subject'), spot('subject', PHISH.subject)),
        h('div', {}, h('span', { class: 'ph-k' }, 'Sent'), spot('date', PHISH.date)),
      ),
      h('div', { class: 'ph-body' },
        spot('logo', h('span', { class: 'ph-logo' }, '◆ DataQuant')),
        h('p', {}, spot('greeting', 'Dear valued customer,')),
        h('p', {}, 'Our records show that your payment of R48,250.00 is overdue. To avoid suspension of your account, ', spot('bank', 'confirm your banking details today'), ' using the link below.'),
        h('p', {}, link),
        h('p', {}, spot('sign', 'Kind regards, Accounts Team')),
        h('div', { class: 'ph-file' }, '📎 ', spot('file', 'Invoice_2291.pdf.exe'), h('small', {}, ' 214 KB')),
      ),
    );
    const reset = h('button', { class: 'small ghost', type: 'button' }, 'Start again');
    reset.addEventListener('click', () => {
      this.saved.phish = [];
      this.save();
      this.refresh();
    });
    return h('div', {}, h('div', { class: 'nb-lesson' }, h('p', {}, 'Spot the phish. ', count), msg), mail, h('p', { class: 'note' }, 'Tip: hover over a link to see where it really goes before you click.'), reset);
  }

  wordsPage() {
    const seen = new Set(this.saved.words);
    const WORDS = ALL_WORDS.filter(([name]) => (!MID_NAMES.has(name) || this.mid) && (!ADV_NAMES.has(name) || this.adv));
    return h(
      'div',
      {},
      h('div', { class: 'nb-lesson' }, h('p', {}, `Words you've met: ${WORDS.filter(([n]) => seen.has(n)).length} of ${WORDS.length}`), h('p', { class: 'note' }, 'Underlined words on the guide\'s card explain themselves when you point at them. Each one you look at is ticked off here.')),
      h('dl', { class: 'nb-words' }, ...WORDS.flatMap(([name, , about]) => [h('dt', { class: seen.has(name) ? 'seen' : '' }, seen.has(name) ? '✓ ' : '· ', name), h('dd', {}, about)])),
    );
  }
}
