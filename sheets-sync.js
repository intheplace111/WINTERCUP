(() => {
    const PUB =
        'https://google.com' +
        'spreadsheets/d/e/2PACX-1vQTzOgUm4' +
        'BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF' +
        '6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPg' +
        'fTtQ/pub?single=true&output=csv';

    const URLS = {
        clubs: `https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=1147325069&single=true&output=csv`,
        players: `https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=178284458&single=true&output=csv`,
        matches: `https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=1437772201&single=true&output=csv`,
        news: `https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=1471609933&single=true&output=csv`,
        events: `https://docs.google.com/spreadsheets/d/e/2PACX-1vQTzOgUm4BKw5FaF22NO0xG5aq_p5RjIU1TyZOqHIF6lvVym4RADjehR2FhHZPpGEp4VvMZ4mPgfTtQ/pub?gid=71495928&single=true&output=csv`
    };

    let hash = '';
    let clubs = [];
    let players = [];
    let matches = [];
    let events = [];

    let cSort = { c: 'total', a: false };
    let mSort = { c: 's3_val', a: false };

    const $ = id =>
        document.getElementById(id);

    const pic = u =>
        u || 'img/default-player.png';

    const sumPts = c =>
        (+c.cs2 || 0) + (+c.val || 0) +
        (+c.chess || 0) + (+c.eafc || 0) +
        (+c.mk1 || 0);

    const dKey = d => {
        const s = (d || '').toLowerCase();
        if (s.includes('cs')) return 'cs2';
        if (s.includes('val')) return 'val';
        if (s.includes('шахм')) return 'chess';
        if (s.includes('fc')) return 'eafc';
        if (s.includes('mk')) return 'mk1';
        return '';
    };
    const getEntries = nick => {
        const n = (nick || '')
            .trim().toLowerCase();
        return players.filter(x =>
            (x.nick || '')
                .trim().toLowerCase() === n
        );
    };

    const getDiscs = list => {
        const raw = list.flatMap(x =>
            String(x.disc || '').split(',')
        ).map(s => s.trim()).filter(Boolean);
        return [...new Set(raw)];
    };

    const pPts = p => {
        const list = getEntries(p.nick);
        const items = list.length ? list : [p];
        const discs = getDiscs(items);
        const cl = clubs.find(c =>
            String(c.id) === String(p.clubId) ||
            c.name === p.club
        );
        let base = 0;
        const breakdown = discs.map(d => {
            const k = dKey(d);
            const pts = cl && k
                ? (+cl[k] || 0) : 0;
            base += pts;
            return { disc: d, pts };
        });
        const mvp = events.some(e =>
            (e.mvp || '').trim().toLowerCase()
            ===
            (p.nick || '').trim().toLowerCase()
        );
        const total = base + (mvp ? 5 : 0);
        return {
            base, mvp, total,
            discs, breakdown, items
        };
    };
    function parseCSV(txt) {
        const lines = txt.trim().split(/\r?\n/);
        if (lines.length < 2) return [];
        const sep = lines.at(0).includes(';')
            ? ';' : ',';
        const h = lines.shift().split(sep).map(
            x => x.replace(/^"|"$/g, '').trim()
        );
        return lines.map(l => {
            const v = l.split(sep).map(
                x => x.replace(/^"|"$/g, '').trim()
            );
            const o = {};
            h.forEach((k, i) => o[k] = v[i] || '');
            return o;
        });
    }

    async function getSheet(u) {
        try {
            const t = Math.floor(
                Date.now() / 30000
            );
            const r = await fetch(`${u}&t=${t}`);
            if (!r.ok) return null;
            const txt = await r.text();
            return txt.trim().startsWith('<')
                ? null : txt;
        } catch { return null; }
    }

    function drawAll(cT, pT, mT, nT, eT) {
        if (cT) clubs = parseCSV(cT);
        if (pT) players = parseCSV(pT);
        if (mT) matches = parseCSV(mT);
        if (eT) events = parseCSV(eT);
        const news = nT ? parseCSV(nT) : [];
        renderLive();
        renderNews(news);
        renderClubs();
        renderRosters();
        renderRating();
        renderPlayer();
        renderTeam();
        renderMatch();
    }

    async function sync() {
        try {
            const raw =
                sessionStorage.getItem('wtc_v4');
            if (raw && !hash) {
                const d = JSON.parse(raw);
                drawAll(d.c, d.p, d.m, d.n, d.e);
            }
        } catch { }
        const [cT, pT, mT, nT, eT] =
            await Promise.all([
                getSheet(URLS.clubs),
                getSheet(URLS.players),
                getSheet(URLS.matches),
                getSheet(URLS.news),
                getSheet(URLS.events)
            ]);
        const mix = [cT, pT, mT, nT, eT]
            .filter(Boolean).join('|');
        if (!mix || mix === hash) return;
        hash = mix;
        try {
            sessionStorage.setItem(
                'wtc_v4',
                JSON.stringify({
                    c: cT, p: pT, m: mT,
                    n: nT, e: eT
                })
            );
        } catch { }
        drawAll(cT, pT, mT, nT, eT);
    }
    function renderLive() {
        const box = $('live-banner-box');
        if (!box || !matches.length) return;
        const m = matches.find(x =>
            (x.status || '').toUpperCase()
            === 'LIVE'
        ) || matches.at(0);
        const live =
            (m.status || '').toUpperCase()
            === 'LIVE';
        const bdg = live
            ? '<span class="live-dot"></span> ' +
            `LIVE // ${m.stage}`
            : `ИТОГИ МАТЧА // ${m.stage}`;
        box.innerHTML =
            `<div class="live-card-green">
        <div class="live-top-row">
            <div class="live-badge">
                ${bdg}</div>
            <span class="tag-blue"
                style="margin:0;">
                ${m.disc}</span>
        </div>
        <div class="live-arena-board">
            <div class="live-side">
                <span class="live-side-tag">
                    SIDE A</span>
                <div class="live-team-title">
                    ${m.team1}</div>
            </div>
            <div class="live-center-score">
                <div class="score-boxes-pair">
                    <div class="score-white-box">
                        ${m.score1}</div>
                    <div style="
                        font-family:'Surfer129';
                        font-size:28px;
                        color:var(--green);">
                        :</div>
                    <div class="score-white-box">
                        ${m.score2}</div>
                </div>
                <span class="live-bo-pill">
                    ${live
                ? 'В ЭФИРЕ'
                : 'ЗАВЕРШЁН'}
                </span>
            </div>
            <div class="live-side">
                <span class="live-side-tag">
                    SIDE B</span>
                <div class="live-team-title">
                    ${m.team2}</div>
            </div>
        </div>
        <div class="live-info-strip">
            <div class="live-strip-item">
                <strong>Детали:</strong>
                ${m.mapInfo || 'Главная сцена'}
            </div>
            <div class="live-strip-item">
                <strong>Арена:</strong>
                VK Play Арена
            </div>
        </div>
        <div class="live-bottom-row">
            <span style="font-size:13px;
                font-weight:bold;">
                Статистика по командам
            </span>
            <a href="match-detail.html?id=${m.id}"
                class="btn-blue">
                СТАТИСТИКА МАТЧА →</a>
        </div></div>`;
    }

    function renderNews(news) {
        const box = $('news-container');
        if (!box || !news.length) return;
        box.innerHTML =
            `<div class="news-grid-dynamic">` +
            news.map(n => {
                const sz = (n.size || 'small')
                    .toLowerCase();
                const cl = sz === 'big'
                    ? 'size-big'
                    : (sz === 'wide'
                        ? 'size-wide'
                        : 'size-small');
                const im = n.photo
                    ? `<img src="${n.photo}" ` +
                    'onerror="' +
                    'this.style.display=\'none\'">'
                    : '';
                return `<article
                class="news-card ${cl}">
                <div class="news-photo">
                    ${im}</div>
                <span class="tag-blue"
                    style="align-self:flex-start;">
                    ${n.tag || ''}</span>
                <h3>${n.title || ''}</h3>
                <p>${n.text || ''}</p>
            </article>`;
            }).join('') + `</div>`;
    }
    window.sortClubs = c => {
        const a = cSort.c === c
            ? !cSort.a : false;
        cSort = { c, a };
        renderClubs();
    };

    function renderClubs() {
        const tb = $('clubs-table-body');
        if (!tb || !clubs.length) return;
        const th = tb.closest('table')
            ?.querySelector('thead');
        const ar = f => cSort.c === f
            ? (cSort.a ? ' ▲' : ' ▼') : '';
        if (th) th.innerHTML = `<tr><th>#</th>
        <th onclick="sortClubs('name')">
            Клуб${ar('name')}</th>
        <th onclick="sortClubs('cs2')">
            CS2${ar('cs2')}</th>
        <th onclick="sortClubs('val')">
            Val${ar('val')}</th>
        <th onclick="sortClubs('chess')">
            Шахм${ar('chess')}</th>
        <th onclick="sortClubs('eafc')">
            FC${ar('eafc')}</th>
        <th onclick="sortClubs('mk1')">
            MK1${ar('mk1')}</th>
        <th onclick="sortClubs('total')">
            Итого${ar('total')}</th>
    </tr>`;
        const list = clubs
            .map(c => ({ ...c, total: sumPts(c) }))
            .sort((x, y) => {
                const v1 = cSort.c === 'name'
                    ? x.name : +x[cSort.c];
                const v2 = cSort.c === 'name'
                    ? y.name : +y[cSort.c];
                return cSort.a
                    ? (v1 > v2 ? 1 : -1)
                    : (v1 < v2 ? 1 : -1);
            });
        tb.innerHTML = list.map((c, i) => `<tr>
        <td style="color:var(--green);">
            #${i + 1}</td>
        <td><a href="team.html?id=${c.id}"
            style="color:var(--white);">
            ${c.name}</a></td>
        <td>${c.cs2 || 0}</td>
        <td>${c.val || 0}</td>
        <td>${c.chess || 0}</td>
        <td>${c.eafc || 0}</td>
        <td>${c.mk1 || 0}</td>
        <td><span class="pts-pill-table">
            ${c.total} ОЧК</span></td>
    </tr>`).join('');
    }

    window.toggleRoster = (id, btn) => {
        const el = $(`roster-grid-${id}`);
        if (!el) return;
        el.classList.toggle('collapsed');
        btn.innerText =
            el.classList.contains('collapsed')
                ? 'РАЗВЕРНУТЬ СОСТАВ ▼'
                : 'СВЕРНУТЬ СОСТАВ ▲';
    };

    function renderRosters() {
        const box = $('teams-rosters-container');
        if (!box || !clubs.length) return;
        const list = [...clubs]
            .sort((a, b) => sumPts(b) - sumPts(a));
        box.innerHTML = list.map((c, i) => {
            const tm = players.filter(p =>
                p.clubId === c.id &&
                (p.disc === 'CS2' ||
                    p.disc === 'Valorant')
            ).slice(0, 5);
            const cards = tm.map(p => `
            <a href="player.html?id=${p.id}"
                class="hltv-player-tile">
                <div class="hltv-p-photo">
                    <span class="hltv-p-disc">
                        ${p.disc}</span>
                    <img src="${pic(p.photo)}"
                        onerror="this.style.display='none'">
                </div>
                <div class="hltv-p-body">
                    <span class="hltv-p-nick">
                        ${p.nick}</span>
                    <span class="hltv-p-real">
                        ${p.real}</span>
                    <div class="hltv-p-stat">
                        <span>${p.s3_name || 'Rating'}</span>
                        <strong style="color:var(--green);">
                            ${p.s3_val || '-'}</strong>
                    </div></div></a>`).join('');
            const cls = i === 0 ? '' : 'collapsed';
            const bTxt = i === 0
                ? 'СВЕРНУТЬ ▲' : 'РАЗВЕРНУТЬ ▼';
            return `<div class="club-roster-card px-frame-green">
            <div class="club-roster-head">
                <div class="club-roster-title">
                    <span class="club-rank-badge">
                        #${i + 1}</span>
                    <div><h3 style="font-size:20px;
                        color:var(--green);margin:0;">
                        ${c.name}</h3>
                        <small>${sumPts(c)} ОЧКОВ</small>
                    </div></div>
                <div style="display:flex;gap:8px;
                    flex-wrap:wrap;">
                    <a href="team.html?id=${c.id}"
                        class="btn-green">ПРОФИЛЬ</a>
                    <button class="btn-blue"
                        onclick="toggleRoster('${c.id}', this)">
                        ${bTxt}</button></div></div>
            <div class="roster-5 ${cls}"
                id="roster-grid-${c.id}">
                ${cards}</div></div>`;
        }).join('');
    }
    window.toggleAllPlayers = btn => {
        const list = $('players-list-box');
        if (!list) return;
        list.classList.toggle('expanded');
        const isExp =
            list.classList.contains('expanded');
        const cnt = list.children.length;
        btn.innerText = isExp
            ? 'СКРЫТЬ НИЖЕ ТОП-10 ▲'
            : `ПОКАЗАТЬ ВЕСЬ ТОП (${cnt}) ▼`;
    };

    function renderRating() {
        const box = $('players-rating-container');
        if (!box || !players.length) return;

        const seen = new Set();
        const unique = players.filter(p => {
            const k = (p.nick || '')
                .trim().toLowerCase();
            if (!k || seen.has(k)) return false;
            seen.add(k);
            return true;
        });

        const list = unique.map(p => {
            const d = pPts(p);
            return {
                ...p,
                pts: d.total,
                mvp: d.mvp,
                allDiscs: d.discs.join(' • ')
            };
        }).sort((x, y) => y.pts - x.pts);

        const cards = list.map((p, i) => {
            const isTop3 = i < 3 && p.pts > 0;
            const frame = isTop3
                ? 'top-3 px-frame-green'
                : 'px-frame-blue';
            const hide = i >= 10
                ? 'hidden-rank' : '';
            const mvpTag = p.mvp
                ? '<span class="mvp-star">' +
                'MVP +5</span>'
                : '';
            const sub = [p.real, p.origin]
                .filter(Boolean).join(' • ');

            return `
        <a href="player.html?id=${p.id}"
            class="p-row-card
                   ${frame} ${hide}">
            <div class="p-row-rank">
                #${i + 1}
            </div>
            <div class="p-row-avatar">
                <img src="${pic(p.photo)}"
                    onerror="this.style.display='none'">
            </div>
            <div class="p-row-main">
                <span class="p-row-nick">
                    ${p.nick}</span>${mvpTag}
                <div class="p-row-sub">
                    ${sub || 'Участник WTC'}
                </div>
            </div>
            <div class="p-row-meta">
                <span class="p-row-badge"
                    style="color:var(--green);">
                    ${p.allDiscs || p.disc}</span>
                <span class="p-row-badge">
                    ${p.club}</span>
            </div>
            <div class="p-row-stat">
                <small>${p.s1_name}</small>
                <strong>${p.s1_val}</strong>
            </div>
            <div class="p-row-stat">
                <small>${p.s2_name}</small>
                <strong>${p.s2_val}</strong>
            </div>
            <div class="p-row-stat">
                <small>${p.s3_name}</small>
                <strong>${p.s3_val}</strong>
            </div>
            <div class="p-row-pts">
                ${p.pts} ОЧК
            </div>
        </a>`;
        }).join('');

        const moreBtn = list.length > 10
            ? `<div style="text-align:center;
            margin-top:20px;">
            <button class="btn-green"
                onclick="toggleAllPlayers(this)">
                ПОКАЗАТЬ ВЕСЬ ТОП (${list.length}) ▼
            </button></div>`
            : '';

        box.innerHTML =
            `<div class="players-rating-list"
            id="players-list-box">` +
            `${cards}</div>${moreBtn}`;
    }
    function renderPlayer() {
        const box = $('player-profile-container');
        if (!box || !players.length) return;
        const id = new URLSearchParams(
            location.search
        ).get('id');
        const p = players.find(x => x.id === id)
            || players.at(0);
        const d = pPts(p);

        const seen = new Set();
        const ranked = players.filter(x => {
            const k = (x.nick || '')
                .trim().toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        }).map(x => ({
            nick: (x.nick || '').toLowerCase(),
            v: pPts(x).total
        })).sort((a, b) => b.v - a.v);

        const rk = ranked.findIndex(x =>
            x.nick === (p.nick || '').toLowerCase()
        ) + 1;

        const tagsHtml = d.discs.map(disc =>
            `<span class="tag-green"
            style="margin-right:6px;">
            ${disc}</span>`
        ).join('');

        const statsBlocks = d.items.map(it => `
        <div class="club-roster-card">
            <h3 style="color:var(--green);
                margin-bottom:12px;">
                СТАТИСТИКА // ${it.disc}
            </h3>
            <div class="grid-4">
                <div class="player-mini">
                    <small>${it.s1_name}</small><br>
                    <strong style="color:var(--green);
                        font-size:20px;">
                        ${it.s1_val}</strong></div>
                <div class="player-mini">
                    <small>${it.s2_name}</small><br>
                    <strong style="color:var(--green);
                        font-size:20px;">
                        ${it.s2_val}</strong></div>
                <div class="player-mini">
                    <small>${it.s3_name}</small><br>
                    <strong style="color:var(--green);
                        font-size:20px;">
                        ${it.s3_val}</strong></div>
                <div class="player-mini">
                    <small>${it.s4_name}</small><br>
                    <strong style="color:var(--green);
                        font-size:20px;">
                        ${it.s4_val}</strong></div>
            </div>
        </div>`
        ).join('');

        const ms = matches.filter(m =>
            d.discs.includes(m.disc) &&
            (m.team1 === p.club ||
                m.team2 === p.club ||
                m.team1 === p.nick ||
                m.team2 === p.nick)
        );

        const mHtml = ms.map(m =>
            `<a href="match-detail.html?id=${m.id}"
            class="team-match-row">
            <span>[${m.disc}] ${m.stage}:
                ${m.team1} vs ${m.team2}</span>
            <span class="pts-pill-table">
                ${m.score1}:${m.score2}</span>
        </a>`
        ).join('') || '<p>Нет матчей</p>';

        const ptsRows = d.breakdown.map(b =>
            `<div class="team-match-row">
            <span>За ${b.disc}</span>
            <span>+${b.pts} ОЧК</span>
        </div>`
        ).join('');

        box.innerHTML =
            `<div class="hltv-header-bar px-frame-green">
        <div style="display:flex;
            align-items:center;gap:18px;">
            <div class="big-avatar">
                <img src="${pic(p.photo)}"
                    onerror="this.style.display='none'">
            </div>
            <div>
                <div style="margin-bottom:4px;">
                    ${tagsHtml}
                    ${d.mvp
                ? '<span class="mvp-star">★ MVP</span>'
                : ''}
                </div>
                <h1>${p.nick}</h1>
                <p>${p.real} • ${p.age}</p>
                <p style="color:var(--green);">
                    ${p.origin}</p>
            </div></div>
        <div class="hltv-kpis">
            <div class="hltv-kpi-item">
                <strong>#${rk}</strong>
                <span>МЕСТО В ТОПЕ</span></div>
            <div class="hltv-kpi-item">
                <strong>${d.total}</strong>
                <span>ОЧКОВ</span></div>
            <div class="hltv-kpi-item">
                <strong>${p.club}</strong>
                <span>КЛУБ</span></div>
        </div></div>
    <div class="team-hltv-grid">
        <div>
            ${statsBlocks}
            <div class="team-side-widget">
                <h3>МАТЧИ ИГРОКА</h3>${mHtml}
            </div>
        </div>
        <div class="team-side-widget">
            <h3>НАЧИСЛЕНИЕ ОЧКОВ</h3>
            ${ptsRows}
            <div class="team-match-row">
                <span>Бонус MVP</span>
                <span>${d.mvp
                ? '+5 ОЧК' : '0 ОЧК'}</span></div>
            <div class="team-match-row">
                <span>Клуб</span>
                <a href="team.html?id=${p.clubId}"
                    style="color:var(--green);">
                    ${p.club} →</a></div>
        </div></div>`;
    }
    function renderTeam() {
        const box = $('team-profile-container');
        if (!box || !clubs.length) return;
        const id = new URLSearchParams(
            location.search
        ).get('id');
        const c = clubs.find(x => x.id === id)
            || clubs.at(0);
        const ros = players.filter(
            p => p.clubId === c.id
        );
        const discs = [
            ...new Set(ros.map(p => p.disc))
        ];
        const rk = [...clubs]
            .sort((a, b) => sumPts(b) - sumPts(a))
            .findIndex(x => x.id === c.id) + 1;
        const ms = matches.filter(m =>
            m.team1 === c.name || m.team2 === c.name
        );

        const blocks = discs.map(d => {
            const list = ros.filter(
                p => p.disc === d
            );
            const isT = d === 'CS2' ||
                d === 'Valorant';
            const body = isT
                ? `<div class="roster-5">${list.map(p => `
                <a href="player.html?id=${p.id}"
                    class="hltv-player-tile">
                    <div class="hltv-p-photo">
                        <span class="hltv-p-disc">
                            ${p.s1_val}</span>
                        <img src="${pic(p.photo)}"
                            onerror="this.style.display='none'">
                    </div>
                    <div class="hltv-p-body">
                        <span class="hltv-p-nick">
                            ${p.nick}</span>
                        <span class="hltv-p-real">
                            ${p.real}</span>
                        <div class="hltv-p-stat">
                            <span>${p.s3_name}</span>
                            <strong style="color:var(--green);">
                                ${p.s3_val}</strong>
                        </div></div></a>`).join('')}</div>`
                : `<div class="solo-roster-list">${list.map(p => `
                <a href="player.html?id=${p.id}"
                    class="solo-roster-row">
                    <div class="solo-row-left">
                        <div class="solo-row-avatar">
                            <img src="${pic(p.photo)}"
                                onerror="this.style.display='none'">
                        </div>
                        <div><strong style="color:var(--green);
                            font-size:17px;">${p.nick}</strong>
                            <div style="font-size:12px;">
                            ${p.origin} • ${p.age}</div></div>
                    </div>
                    <div class="solo-row-stats">
                        <div class="solo-stat-chip">
                            <small>${p.s1_name}</small>
                            <strong>${p.s1_val}</strong></div>
                        <div class="solo-stat-chip">
                            <small>${p.s2_name}</small>
                            <strong>${p.s2_val}</strong></div>
                        <div class="solo-stat-chip">
                            <small>${p.s3_name}</small>
                            <strong>${p.s3_val}</strong></div>
                        <div class="solo-stat-chip">
                            <small>${p.s4_name}</small>
                            <strong>${p.s4_val}</strong></div>
                    </div></a>`).join('')}</div>`;
            return `<div class="club-roster-card">
            <div class="club-roster-head">
                <h3 style="color:var(--green);">
                    СОСТАВ // ${d}</h3>
                <span class="tag-blue">
                    ${list.length} ИГР</span>
            </div>${body}</div>`;
        }).join('');

        const mHtml = ms.map(m =>
            `<a href="match-detail.html?id=${m.id}"
            class="team-match-row">
            <span>${m.disc}:
                ${m.team1} vs ${m.team2}</span>
            <span class="pts-pill-table">
                ${m.score1}:${m.score2}</span>
        </a>`
        ).join('') || '<p>Нет матчей</p>';

        box.innerHTML =
            `<div class="hltv-header-bar px-frame-green">
        <div style="display:flex;
            align-items:center;gap:18px;">
            <div class="hltv-tag-box">${c.tag}</div>
            <div>
                <span class="tag-green">
                    ОРГАНИЗАЦИЯ WTC'26</span>
                <h1>${c.name}</h1></div></div>
        <div class="hltv-kpis">
            <div class="hltv-kpi-item">
                <strong>#${rk}</strong>
                <span>МЕСТО</span></div>
            <div class="hltv-kpi-item">
                <strong>${sumPts(c)}</strong>
                <span>ОЧКОВ</span></div>
        </div></div>
    <div class="team-hltv-grid"><div>${blocks}</div>
        <div><div class="team-side-widget">
            <h3>ОЧКИ КЛУБА</h3>
            <div class="team-match-row">
                <span>CS2</span><span>${c.cs2 || 0}</span></div>
            <div class="team-match-row">
                <span>Valorant</span><span>${c.val || 0}</span></div>
            <div class="team-match-row">
                <span>Шахматы</span><span>${c.chess || 0}</span></div>
            <div class="team-match-row">
                <span>EA FC 26</span><span>${c.eafc || 0}</span></div>
            <div class="team-match-row">
                <span>MK1</span><span>${c.mk1 || 0}</span></div>
        </div>
        <div class="team-side-widget">
            <h3>МАТЧИ КЛУБА</h3>${mHtml}
        </div></div></div>`;
    }
    window.sortMatch = c => {
        const a = mSort.c === c
            ? !mSort.a : false;
        mSort = { c, a };
        renderMatch();
    };

    function renderMatch() {
        const box = $('match-detail-container');
        if (!box || !matches.length) return;
        const id = new URLSearchParams(
            location.search
        ).get('id');
        const m = matches.find(x =>
            String(x.id).trim() ===
            String(id).trim()
        ) || matches.at(0);

        const sFn = (x, y) => {
            const v1 = parseFloat(x[mSort.c]) ||
                x[mSort.c] || 0;
            const v2 = parseFloat(y[mSort.c]) ||
                y[mSort.c] || 0;
            return mSort.a
                ? (v1 > v2 ? 1 : -1)
                : (v1 < v2 ? 1 : -1);
        };

        const tA = players.filter(p =>
            p.disc === m.disc &&
            (p.club === m.team1 ||
                p.nick === m.team1)
        ).sort(sFn);

        const tB = players.filter(p =>
            p.disc === m.disc &&
            (p.club === m.team2 ||
                p.nick === m.team2)
        ).sort(sFn);

        const h = tA.at(0) || tB.at(0) || {};
        const ar = f => mSort.c === f
            ? (mSort.a ? ' ▲' : ' ▼') : '';

        const tbl = (title, sc, list, side) => `
        <div class="match-team-block">
            <div class="team-banner-${side}">
                <span>${title}</span>
                <span>СЧЁТ: ${sc}</span>
            </div>
            <div class="table-wrap"
                style="border-radius:0 0 8px 8px;">
                <table><thead><tr>
                    <th onclick="sortMatch('nick')">
                        Игрок${ar('nick')}</th>
                    <th onclick="sortMatch('club')">
                        Клуб${ar('club')}</th>
                    <th onclick="sortMatch('s1_val')">
                        ${h.s1_name || 'Стат 1'}
                        ${ar('s1_val')}</th>
                    <th onclick="sortMatch('s2_val')">
                        ${h.s2_name || 'Стат 2'}
                        ${ar('s2_val')}</th>
                    <th onclick="sortMatch('s3_val')">
                        ${h.s3_name || 'Стат 3'}
                        ${ar('s3_val')}</th>
                    <th onclick="sortMatch('s4_val')">
                        ${h.s4_name || 'Стат 4'}
                        ${ar('s4_val')}</th>
                </tr></thead><tbody>
                ${list.map(p => `
                    <tr class="row-team-${side}">
                        <td><a href="player.html?id=${p.id}"
                            style="color:var(--white);">
                            ${p.nick}</a></td>
                        <td>${p.club}</td>
                        <td>${p.s1_val}</td>
                        <td>${p.s2_val}</td>
                        <td><span class="pts-pill-table">
                            ${p.s3_val}</span></td>
                        <td>${p.s4_val}</td>
                    </tr>`).join('')}
                </tbody></table>
            </div>
        </div>`;

        box.innerHTML =
            `<div class="live-card-green">
        <div class="live-top-row">
            <div class="live-badge">
                ${m.status} // ${m.stage}</div>
            <span class="tag-blue"
                style="margin:0;">
                ${m.disc}</span></div>
        <div class="live-arena-board">
            <div class="live-side">
                <span class="live-side-tag"
                    style="background:var(--green);
                    color:var(--blue-text);">
                    TEAM A</span>
                <div class="live-team-title">
                    ${m.team1}</div></div>
            <div class="score-boxes-pair">
                <div class="score-white-box"
                    style="background:var(--green);">
                    ${m.score1}</div>
                <div style="font-family:'Surfer129';
                    font-size:28px;
                    color:var(--green);">:</div>
                <div class="score-white-box">
                    ${m.score2}</div></div>
            <div class="live-side">
                <span class="live-side-tag"
                    style="background:var(--white);
                    color:var(--blue-text);">
                    TEAM B</span>
                <div class="live-team-title"
                    style="color:var(--white);">
                    ${m.team2}</div></div>
        </div>
        <div class="live-strip-item">
            <strong>Детали:</strong>
            ${m.mapInfo || 'Главная сцена'}
        </div></div>
    <div class="section">
        <h2>СТАТИСТИКА ПО КОМАНДАМ (HLTV)</h2>
        ${tbl(m.team1, m.score1, tA, 'a')}
        ${tbl(m.team2, m.score2, tB, 'b')}
    </div>`;
    }

    document.addEventListener(
        'DOMContentLoaded',
        () => {
            sync();
            setInterval(sync, 20000);
        }
    );
})();
