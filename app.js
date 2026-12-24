'use strict';
const KEY = 'gelisim-v1';
const MODULES = {uyku:'Uyku', spor:'Spor', beslenme:'Yeme içme ve su', film:'Film listesi', kitap:'Kitap ve öğrenme', olcu:'Kilo, ölçü ve adım', ozet:'Haftalık özet'};

const fresh = () => ({on:Object.fromEntries(Object.keys(MODULES).map(k => [k, true])), goals:{su:8, uyku:8, spor:3}, days:{}, film:[], kitap:[]});
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// Kayıtlı ya da yedekten gelen veriyi beklenen şekle sokar
function clean(raw) {
  const d = fresh();
  if (!isObj(raw)) return d;
  if (isObj(raw.on)) for (const k in MODULES) if (k in raw.on) d.on[k] = !!raw.on[k];
  if (isObj(raw.goals)) for (const k in d.goals) if (+raw.goals[k] > 0) d.goals[k] = +raw.goals[k];
  if (isObj(raw.days)) for (const [k, v] of Object.entries(raw.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(v)) d.days[k] = v;
  for (const k of ['film', 'kitap']) if (Array.isArray(raw[k])) d[k] = raw[k].filter(x => isObj(x) && typeof x.ad === 'string').map(x => ({ad:x.ad, done:!!x.done}));
  return d;
}
function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); }
}
let data = load(), tab = 'bugun', day = iso(new Date());

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { say('Kaydedilemedi: tarayıcı depolaması dolu ya da kapalı.'); }
}
function iso(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); }
let timer;
function say(t) { const m = document.getElementById('msg'); m.textContent = t; clearTimeout(timer); timer = setTimeout(() => m.textContent = '', 3000); }

function sleepHours(e) {
  if (!e || !e.yatis || !e.kalkis) return null;
  const min = t => { const [h, m] = String(t).split(':').map(Number); return h*60 + m; };
  const h = ((min(e.kalkis) - min(e.yatis) + 1440) % 1440) / 60;
  return Number.isFinite(h) ? h : null;
}
const num = v => v === undefined || v === '' || !Number.isFinite(+v) ? null : +v;
const fmt = v => v === null ? '–' : v.toLocaleString('tr-TR', {maximumFractionDigits:1});

const field = (key, label, type='text', extra='') =>
  `<label>${label}<input type="${type}" data-day="${key}" value="${esc(data.days[day]?.[key])}" ${extra}></label>`;
const card = (title, body) => `<section class="card"><h2>${title}</h2>${body}</section>`;

function today() {
  const e = data.days[day] || {}, on = data.on, su = num(e.su) || 0;
  let h = `<div class="card row"><button class="fix" data-shift="-1" aria-label="Önceki gün">‹</button>
    <input type="date" id="date" value="${day}" aria-label="Tarih"><button class="fix" data-shift="1" aria-label="Sonraki gün">›</button></div>`;
  if (on.uyku) { const s = sleepHours(e); h += card('Uyku', `<div class="row">${field('yatis','Dün gece yattım','time')}${field('kalkis','Bu sabah kalktım','time')}</div>
    <div class="muted">Süre: ${s === null ? '–' : fmt(s)+' saat'} · Hedef: ${fmt(data.goals.uyku)} saat</div>`); }
  if (on.spor) h += card('Spor', `<div class="row">${field('spor','Ne yaptın?','text','placeholder="Yürüyüş, fitness…"')}${field('sporDk','Dakika','number','min="0" inputmode="numeric"')}</div>`);
  if (on.beslenme) h += card('Yeme içme ve su', `${field('kahvalti','Kahvaltı')}${field('ogle','Öğle')}${field('aksam','Akşam')}${field('ara','Ara öğün')}
    <div class="row"><button class="fix" data-water="-1" aria-label="Bir bardak azalt">−</button><div style="text-align:center">💧 <b>${su}</b> / ${fmt(data.goals.su)} bardak</div><button class="fix primary" data-water="1">+1 bardak</button></div>`);
  if (on.olcu) h += card('Kilo, ölçü ve adım', `<div class="row">${field('kilo','Kilo (kg)','number','step="0.1" min="0" inputmode="decimal"')}${field('bel','Bel (cm)','number','step="0.5" min="0" inputmode="decimal"')}${field('adim','Adım','number','min="0" inputmode="numeric"')}</div>`);
  if (on.kitap) h += card('Kitap ve öğrenme', `<div class="row">${field('sayfa','Okunan sayfa','number','min="0" inputmode="numeric"')}${field('ogrenmeDk','Öğrenme (dakika)','number','min="0" inputmode="numeric"')}</div>${field('not','Ne öğrendin?')}`);
  return h;
}

function lists() {
  const blocks = [['film','Film listesi','Film adı','İzlenen'], ['kitap','Kitap ve kurs listesi','Kitap ya da kurs adı','Biten']].filter(([k]) => data.on[k]);
  if (!blocks.length) return card('Listeler', '<p class="muted">Film ve kitap bölümleri Ayarlar’dan kapatılmış.</p>');
  return blocks.map(([k, title, ph, doneText]) => card(title, `<form class="row" data-add="${k}"><input name="ad" placeholder="${ph}" aria-label="${ph}" required><button class="primary fix">Ekle</button></form>
    <p class="muted">${doneText}: ${data[k].filter(x => x.done).length} / ${data[k].length}</p>` +
    data[k].map((x, i) => `<div class="item ${x.done ? 'done' : ''}"><input type="checkbox" data-done="${k}:${i}" ${x.done ? 'checked' : ''} aria-label="${esc(x.ad)}: bitti"><span>${esc(x.ad)}</span><button data-del="${k}:${i}" aria-label="${esc(x.ad)}: sil">✕</button></div>`).join(''))).join('');
}

function summary() {
  if (!data.on.ozet) return card('Haftalık özet', '<p class="muted">Bu bölüm Ayarlar’dan kapatılmış.</p>');
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - 6 + i); return {d, e:data.days[iso(d)] || {}}; });
  const charts = [
    ['uyku','Uyku (saat)', e => sleepHours(e)], ['spor','Spor (dakika)', e => num(e.sporDk)], ['beslenme','Su (bardak)', e => num(e.su)],
    ['kitap','Okunan sayfa', e => num(e.sayfa)], ['olcu','Adım', e => num(e.adim)], ['olcu','Kilo (kg)', e => num(e.kilo)]
  ].filter(c => data.on[c[0]]);
  const name = d => d.toLocaleDateString('tr-TR', {weekday:'short'});
  let head = '';
  if (data.on.spor) head += `<p>Spor yapılan gün: <b>${days.filter(x => x.e.spor || num(x.e.sporDk) > 0).length}</b> / hedef ${fmt(data.goals.spor)}</p>`;
  if (data.on.uyku) { const s = days.map(x => sleepHours(x.e)).filter(v => v !== null); head += `<p>Ortalama uyku: <b>${s.length ? fmt(s.reduce((a,b) => a+b, 0)/s.length)+' saat' : '–'}</b></p>`; }
  if (data.on.beslenme) head += `<p>Su hedefine ulaşılan gün: <b>${days.filter(x => num(x.e.su) >= data.goals.su).length}</b> / 7</p>`;
  return card('Son 7 gün', head || '<p class="muted">Aşağıda günlük değerlerin var.</p>') + charts.map(([, title, get]) => {
    const vals = days.map(x => get(x.e)), max = Math.max(0, ...vals.map(v => v || 0));
    if (vals.every(v => v === null)) return card(title, '<p class="muted">Henüz kayıt yok.</p>');
    return card(title, `<div class="muted">En yüksek: ${fmt(max)}</div><div class="chart">${days.map((x, i) => {
      const t = `${name(x.d)}: ${vals[i] === null ? 'kayıt yok' : fmt(vals[i])}`;
      return `<button data-tip="${title} · ${t}" title="${t}" aria-label="${t}"><i style="height:${max && vals[i] > 0 ? vals[i]/max*100 : 0}%"></i></button>`;
    }).join('')}</div><div class="axis">${days.map(x => `<span>${name(x.d)}</span>`).join('')}</div>`);
  }).join('') + card('Tablo', `<details><summary>Sayıları göster</summary><div style="overflow-x:auto"><table><tr><th>Gün</th>${charts.map(c => `<th>${c[1]}</th>`).join('')}</tr>${days.map(x => `<tr><td>${name(x.d)}</td>${charts.map(c => `<td>${fmt(c[2](x.e))}</td>`).join('')}</tr>`).join('')}</table></div></details>`);
}

function settings() {
  return card('Bölümleri aç / kapat', Object.entries(MODULES).map(([k, v]) => `<label class="check"><input type="checkbox" data-on="${k}" ${data.on[k] ? 'checked' : ''}>${v}</label>`).join('') + '<p class="muted">Kapatınca kayıtların silinmez.</p>')
    + card('Hedefler', [['uyku','Uyku (saat / gece)'], ['spor','Spor (gün / hafta)'], ['su','Su (bardak / gün)']].map(([k, v]) => `<label>${v}<input type="number" min="1" step="0.5" data-goal="${k}" value="${data.goals[k]}"></label>`).join(''))
    + card('Yedek', `<p class="muted">Kayıtlar yalnızca bu cihazda durur. Ara sıra yedek al; diğer cihaza “Yedekten yükle” ile aktarabilirsin.</p>
      <div class="row"><button id="export" class="primary">Yedek indir</button><button id="import">Yedekten yükle</button></div><input type="file" id="file" accept=".json,application/json" hidden>`);
}

const TABS = {bugun:['Bugün', today], listeler:['Listeler', lists], ozet:['Özet', summary], ayarlar:['Ayarlar', settings]};
function render() {
  document.getElementById('view').innerHTML = TABS[tab][1]();
  document.getElementById('nav').innerHTML = Object.entries(TABS).map(([k, [v]]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${v}</button>`).join('');
}
function setDay(key, value) { (data.days[day] ||= {})[key] = value; save(); }

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const s = b.dataset;
  if (s.tab) { tab = s.tab; render(); scrollTo(0, 0); }
  else if (s.shift) { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + +s.shift); day = iso(d); render(); }
  else if (s.water) { setDay('su', Math.max(0, (num(data.days[day]?.su) || 0) + +s.water)); render(); }
  else if (s.tip) say(s.tip);
  else if (s.del) { const [k, i] = s.del.split(':'); if (confirm(`“${data[k][i].ad}” silinsin mi?`)) { data[k].splice(i, 1); save(); render(); } }
  else if (b.id === 'export') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}));
    a.download = `gelisim-yedek-${iso(new Date())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  else if (b.id === 'import') document.getElementById('file').click();
});
// Yazarken kaydet: ekranı yeniden çizmeden, odak kaybolmasın
document.addEventListener('input', ev => { if (ev.target.dataset.day) setDay(ev.target.dataset.day, ev.target.value); });
document.addEventListener('change', async ev => {
  const t = ev.target, s = t.dataset;
  if (t.id === 'date') { if (t.value) day = t.value; render(); }
  else if (s.day === 'yatis' || s.day === 'kalkis') {
    const el = t.closest('.card').querySelector('.muted'), h = sleepHours(data.days[day]);
    el.textContent = `Süre: ${h === null ? '–' : fmt(h)+' saat'} · Hedef: ${fmt(data.goals.uyku)} saat`;
  }
  else if (s.on) { data.on[s.on] = t.checked; save(); }
  else if (s.goal) { if (+t.value > 0) { data.goals[s.goal] = +t.value; save(); } }
  else if (s.done) { const [k, i] = s.done.split(':'); data[k][i].done = t.checked; save(); render(); }
  else if (t.id === 'file' && t.files[0]) {
    try {
      const raw = JSON.parse(await t.files[0].text());
      if (!isObj(raw) || !isObj(raw.days)) throw new Error('bad');
      if (confirm('Bu cihazdaki kayıtların yerine yedek yüklenecek. Devam edilsin mi?')) { data = clean(raw); save(); render(); say('Yedek yüklendi.'); }
    } catch { say('Bu dosya geçerli bir yedek değil.'); }
    t.value = '';
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const k = ev.target.dataset.add, ad = ev.target.elements.ad.value.trim();
  if (k && ad) { data[k].unshift({ad, done:false}); save(); render(); }
});
document.addEventListener('visibilitychange', () => {
  // Uygulama açık kalıp gün değiştiyse yeni güne geç
  const now = iso(new Date());
  if (!document.hidden && now !== lastToday) { if (day === lastToday) day = now; lastToday = now; render(); }
});
let lastToday = day;
render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
