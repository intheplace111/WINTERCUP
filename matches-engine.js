const BASE_PUB = 'https://google.com' +
    '2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym' +
    '4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?single=true&output=csv';

const CSV_URLS = {
    events: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=71495928&single=true&output=csv',
    matches: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=1437772201&single=true&output=csv',
    participants: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=584687974&single=true&output=csv',
    standings: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=770856119&single=true&output=csv'
};

let db = { events: [], matches: [], parts: [], stands: [] };
let activeDisc = null;

document.addEventListener('DOMContentLoaded', () => {
    loadAll();
    setInterval(loadAll, 15000);
});

async function getCsv(url) {
    if (!url || !url.startsWith('http')) return [];
    try {
        const stamp = Math.floor(Date.now() / 10000);
        const res = await fetch(`${url}&t=${stamp}`);
        if (!res.ok) return [];
        const txt = await res.text();
        if (txt.trim().startsWith('<')) return [];
        const lines = txt.trim().split(/\r?\n/);
        if (lines.length < 2) return [];
        const sep = lines.at(0).includes(';') ? ';' : ',';
        const heads = lines.shift().split(sep)
            .map(h => h.replace(/^"|"$/g, '').trim());
        return lines.map(l => {
            const vals = l.split(sep)
                .map(v => v.replace(/^"|"$/g, '').trim());
            const o = {};
            heads.forEach((h, i) => o[h] = vals[i] || '');
            return o;
        });
    } catch { return []; }
}

async function loadAll() {
    const [events, matches, parts, stands] = await Promise.all([
        getCsv(CSV_URLS.events),
        getCsv(CSV_URLS.matches),
        getCsv(CSV_URLS.participants),
        getCsv(CSV_URLS.standings)
    ]);
    db = { events, matches, parts, stands };
    renderEventsList();
    if (activeDisc) renderEventInside();
}

function renderEventsList() {
    const box = document.getElementById('events-container');
    if (!box) return;
    if (!db.events.length) {
        box.innerHTML = '<div class="hltv-dark-card">' +
            'Нет данных в листе events.</div>';
        return;
    }
    box.innerHTML = db.events.map(ev => {
        const img = ev.photo ? `<img src="${ev.photo}"
            onerror="this.style.display='none'">` : '';
        return `<div class="event-card px-frame-green"
            onclick="openEvent('${ev.disc}')">
            <div class="event-banner">${img}</div>
            <div class="event-body">
                <div class="event-title">${ev.title}</div>
                <div class="event-loc">${ev.location}</div>
                <div class="event-meta">
                    <div><strong>${ev.dates}</strong>
                        <span>Даты проведения</span></div>
                    <div><strong>${ev.prize}</strong>
                        <span>Призовой фонд</span></div>
                    <div><strong>${ev.teams}</strong>
                        <span>Участники</span></div>
                </div>
            </div>
        </div>`;
    }).join('');
}

window.openEvent = disc => {
    activeDisc = disc;
    document.getElementById('events-view').style.display = 'none';
    document.getElementById('tournament-view').style.display = 'block';
    renderEventInside();
};

window.closeEvent = () => {
    activeDisc = null;
    document.getElementById('tournament-view').style.display = 'none';
    document.getElementById('events-view').style.display = 'block';
};

function renderEventInside() {
    const ev = db.events.find(e => e.disc === activeDisc);
    document.getElementById('ev-title').innerText =
        ev ? ev.title : activeDisc;

    const mvpBox = document.getElementById('mvp-section');
    if (mvpBox) {
        mvpBox.innerHTML = ev && ev.mvp ? `
            <div class="mvp-banner px-frame-green">
                <div class="mvp-left">
                    <div class="mvp-crown">★ MVP</div>
                    <div>
                        <div style="font-size:12px;color:var(--green);
                            font-weight:bold;">
                            ЛУЧШИЙ ИГРОК ДИСЦИПЛИНЫ (+5 ОЧКОВ)
                        </div>
                        <div class="mvp-name">${ev.mvp}</div>
                    </div>
                </div>
                <span class="tag-green">${activeDisc} // WTC'26</span>
            </div>` : '';
    }

    renderPlayoffTemplate(
        db.matches.filter(m => m.disc === activeDisc)
    );
    renderStandings(
        db.stands.filter(s => s.disc === activeDisc)
    );
    renderParticipants(
        db.parts.filter(p => p.disc === activeDisc)
    );
} function matchBox(m) {
    if (!m) return `<div class="bm-box">
        <div class="bm-row"><div class="bm-score">0</div>
            <div class="bm-name">
                <span class="bm-wtc">WTC</span>TBD</div></div>
        <div class="bm-row"><div class="bm-score">0</div>
            <div class="bm-name">
                <span class="bm-wtc">WTC</span>TBD</div></div>
    </div>`;
    const w1 = m.status === 'Завершен' && +m.score1 > +m.score2;
    const w2 = m.status === 'Завершен' && +m.score2 > +m.score1;
    return `<a href="match-detail.html?id=${m.id}" class="bm-box">
        <div class="bm-row ${w1 ? 'win' : ''}">
            <div class="bm-score">${m.score1 || 0}</div>
            <div class="bm-name">
                <span class="bm-wtc">WTC</span>${m.team1 || 'TBD'}
            </div>
        </div>
        <div class="bm-row ${w2 ? 'win' : ''}">
            <div class="bm-score">${m.score2 || 0}</div>
            <div class="bm-name">
                <span class="bm-wtc">WTC</span>${m.team2 || 'TBD'}
            </div>
        </div>
    </a>`;
}

function renderPlayoffTemplate(list) {
    const box = document.getElementById('playoff-section');
    if (!list.length) { box.innerHTML = ''; return; }
    const raw = list.find(m => m.bracketType)?.bracketType;
    const type = (raw || '4_double').toLowerCase();
    const get = s => list.find(m =>
        (m.slot || '').toUpperCase() === s
    );

    let html = '';
    if (type === '4_single') {
        html = `<div class="b-tree">
            <div class="b-col">
                ${matchBox(get('U1'))}${matchBox(get('U2'))}
            </div>
            <div class="b-conn"><div class="b-fork"></div></div>
            <div class="b-col">${matchBox(get('GF'))}</div>
        </div>`;
    } else if (type === '4_double') {
        html = `<div class="b-tree">
            <div class="b-split-col">
                <div class="b-upper-zone">
                    ${matchBox(get('U1'))}${matchBox(get('U2'))}
                </div>
                <div class="b-lower-zone">${matchBox(get('L1'))}</div>
            </div>
            <div class="b-conn">
                <div class="b-fork"></div><div class="b-line"></div>
            </div>
            <div class="b-split-col">
                <div class="b-upper-zone">${matchBox(get('UF'))}</div>
                <div class="b-lower-zone">${matchBox(get('LF'))}</div>
            </div>
            <div class="b-conn"><div class="b-fork"></div></div>
            <div class="b-col">${matchBox(get('GF'))}</div>
        </div>`;
    } else if (type === '8_single') {
        html = `<div class="b-tree">
            <div class="b-col">
                ${matchBox(get('Q1'))}${matchBox(get('Q2'))}
                ${matchBox(get('Q3'))}${matchBox(get('Q4'))}
            </div>
            <div class="b-conn">
                <div class="b-fork"></div><div class="b-fork"></div>
            </div>
            <div class="b-col">
                ${matchBox(get('U1'))}${matchBox(get('U2'))}
            </div>
            <div class="b-conn"><div class="b-fork"></div></div>
            <div class="b-col">${matchBox(get('GF'))}</div>
        </div>`;
    } else {
        html = `<div class="b-tree">
            <div class="b-split-col">
                <div class="b-upper-zone">
                    ${matchBox(get('Q1'))}${matchBox(get('Q2'))}
                    ${matchBox(get('Q3'))}${matchBox(get('Q4'))}
                </div>
                <div class="b-lower-zone">
                    ${matchBox(get('LQ1'))}${matchBox(get('LQ2'))}
                </div>
            </div>
            <div class="b-conn">
                <div class="b-fork"></div><div class="b-fork"></div>
                <div class="b-line"></div><div class="b-line"></div>
            </div>
            <div class="b-split-col">
                <div class="b-upper-zone">
                    ${matchBox(get('U1'))}${matchBox(get('U2'))}
                </div>
                <div class="b-lower-zone">
                    ${matchBox(get('L1'))}${matchBox(get('L2'))}
                </div>
            </div>
            <div class="b-conn">
                <div class="b-fork"></div><div class="b-fork"></div>
            </div>
            <div class="b-split-col">
                <div class="b-upper-zone">${matchBox(get('UF'))}</div>
                <div class="b-lower-zone">
                    ${matchBox(get('LSF'))}${matchBox(get('LF'))}
                </div>
            </div>
            <div class="b-conn"><div class="b-fork"></div></div>
            <div class="b-col">${matchBox(get('GF'))}</div>
        </div>`;
    }

    box.innerHTML = `<h2>ПЛЕЙ-ОФФ // ${activeDisc}</h2>
    <div class="bracket-stage-wrap px-frame-green">${html}
        <div class="bracket-logo-slot">
            <img src="img/bracket-logo.png" alt="WTC"
                 onerror="this.style.display='none'">
        </div>
    </div>`;
}
function renderStandings(list) {
    const box = document.getElementById('standings-section');
    if (!list.length) { box.innerHTML = ''; return; }
    const groups = [...new Set(list.map(s => s.groupName))];
    const isSwiss = list.at(0).format === 'swiss';
    const title = isSwiss ? 'ШВЕЙЦАРСКАЯ СЕТКА' : 'ГРУППОВОЙ ЭТАП';

    const cards = groups.map(g => {
        const rows = list.filter(s => s.groupName === g).map(r => {
            const st = (r.state || '').toLowerCase();
            const badge = st === 'pass'
                ? '<span class="g-tag-pass">ПЛЕЙ-ОФФ</span>' : '';
            const val = isSwiss ? `${r.record} • ${r.pts}` : r.pts;
            return `<div class="group-row ${st}">
                <span><span class="g-pos">${r.pos}</span>
                    ${r.name}${badge}</span>
                <span class="pts-badge">${val}</span>
            </div>`;
        }).join('');
        return `<div class="group-card">
            <div class="group-card-head">
                <h3>${g}</h3>
                <span class="tag-green" style="margin:0;">ГРУППА</span>
            </div>${rows}
        </div>`;
    }).join('');

    box.innerHTML = `<h2>${title} // ${activeDisc}</h2>
        <div class="groups-grid">${cards}</div>`;
}

function renderParticipants(list) {
    const box = document.getElementById('participants-section');
    if (!box) return;
    if (!list.length) { box.innerHTML = ''; return; }

    const cards = list.map(p => {
        const href = p.linkType === 'player'
            ? `player.html?id=${p.linkId}`
            : `team.html?id=${p.linkId}`;
        return `<a href="${href}" class="part-card">
            <div class="part-tag-square">${p.tag}</div>
            <div class="part-info">
                <div class="part-name-row">
                    <span>${p.name}</span>
                    <span class="part-seed">${p.seed}</span>
                </div>
                <div class="part-qual">${p.status}</div>
            </div>
        </a>`;
    }).join('');

    box.innerHTML = `<h2>УЧАСТНИКИ // ${activeDisc}</h2>
        <div class="part-grid">${cards}</div>`;
}

