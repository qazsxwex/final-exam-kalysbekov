/*
 * app.js — page code: DOM + Supabase.
 * Business rules come from logic.js.
 */

// ====== SUPABASE CONFIG — replace with YOUR values ======
// Supabase -> Project Settings -> API (Data API):
//   Project URL                -> SUPABASE_URL
//   anon / publishable key     -> SUPABASE_ANON_KEY
// NEVER put the service_role / secret key here!
const SUPABASE_URL = 'https://juypeyzndwkkzglpchjw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_rUBPJRyjAjg_I7nTSAGAJw_mv-HqfPE';
const TABLE = 'outages';
// ========================================================

const isConfigured =
  !SUPABASE_URL.includes('YOUR-') && !SUPABASE_ANON_KEY.includes('YOUR-');

const db = isConfigured && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const TYPE_ICONS = { Electricity: '⚡', Water: '💧', Heating: '🔥' };

// ---- DOM ----
const form = document.getElementById('outage-form');
const districtSelect = document.getElementById('district');
const typeSelect = document.getElementById('type');
const hoursInput = document.getElementById('hours');
const submitBtn = document.getElementById('submit-btn');
const formMessage = document.getElementById('form-message');
const statusPreview = document.getElementById('status-preview');
const appStatus = document.getElementById('app-status');
const top3List = document.getElementById('top3-list');
const totalsBody = document.getElementById('totals-body');
const reportsList = document.getElementById('reports-list');

// KPI DOM
const kpiWorstDistrict = document.getElementById('kpi-worst-district');
const kpiWorstHours = document.getElementById('kpi-worst-hours');
const kpiTotalHours = document.getElementById('kpi-total-hours');
const kpiDistrictsCount = document.getElementById('kpi-districts-count');
const kpiUrgentCount = document.getElementById('kpi-urgent-count');
const kpiTotalReports = document.getElementById('kpi-total-reports');
const kpiNormalCount = document.getElementById('kpi-normal-count');

let outages = [];

// ---- helpers ----
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent = safe from XSS
  return node;
}

function badge(status) {
  return el('span', 'badge ' + (status === 'Urgent' ? 'badge-urgent' : 'badge-normal'), status.toUpperCase());
}

function formatDate(value) {
  const d = new Date(value);
  if (isNaN(d)) return '';
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bishkek'
  });
}

function fmtHours(h) {
  return Number(h).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' h';
}

// state: 'loading' | 'error' | 'empty' | 'success' | ''
function setAppStatus(state, text) {
  appStatus.className = 'app-status' + (state ? ' ' + state : '');
  appStatus.textContent = text || '';
}

let messageTimer = null;
function showFormMessage(type, text) {
  clearTimeout(messageTimer);
  formMessage.hidden = false;
  formMessage.className = 'message ' + type;
  formMessage.textContent = text;
  if (type === 'success') {
    messageTimer = setTimeout(function () { formMessage.hidden = true; }, 4500);
  }
}

function emptyItem(text) {
  return el('li', 'empty-text', text);
}

function setSubmitBusy(busy) {
  submitBtn.disabled = busy;
  const label = submitBtn.querySelector('span');
  if (label) {
    label.textContent = busy ? 'Saving report...' : 'Submit Outage Report';
  } else {
    submitBtn.textContent = busy ? '[ SAVING... ]' : '[ SUBMIT REPORT ]';
  }
}

// ---- init dropdowns from logic.js data ----
function fillSelects() {
  OSH_DISTRICTS.forEach(function (name) {
    const opt = el('option', '', name);
    opt.value = name;
    districtSelect.appendChild(opt);
  });
  OUTAGE_TYPES.forEach(function (name) {
    const opt = el('option', '', name);
    opt.value = name;
    typeSelect.appendChild(opt);
  });
}

// ---- live status preview ----
function updatePreview() {
  const hours = parseHours(hoursInput.value);
  const type = typeSelect.value;
  if (!type && !Number.isFinite(hours)) {
    statusPreview.className = 'badge badge-none';
    statusPreview.textContent = '—';
    return;
  }
  if (Number.isFinite(hours) && hours < 0) {
    statusPreview.className = 'badge badge-urgent';
    statusPreview.textContent = 'INVALID';
    return;
  }
  const status = getStatus(type, hours);
  statusPreview.className = 'badge ' + (status === 'Urgent' ? 'badge-urgent' : 'badge-normal');
  statusPreview.textContent = status.toUpperCase();
}

// ---- render ----
function renderKPIs() {
  if (!kpiWorstDistrict) return;
  const totals = totalHoursByDistrict(outages);
  const top = getTopWorstDistricts(outages, 1);

  if (top.length > 0) {
    kpiWorstDistrict.textContent = top[0].district;
    kpiWorstHours.textContent = fmtHours(top[0].totalHours) + ' lost · ' + top[0].reports + ' report(s)';
  } else {
    kpiWorstDistrict.textContent = '—';
    kpiWorstHours.textContent = 'No outage data yet';
  }

  const totalHours = totals.reduce(function (sum, d) { return sum + d.totalHours; }, 0);
  const urgentCount = outages.filter(isUrgent).length;
  const normalCount = outages.length - urgentCount;

  kpiTotalHours.textContent = fmtHours(Math.round(totalHours * 100) / 100);
  kpiDistrictsCount.textContent = totals.length + ' district(s) affected';
  kpiUrgentCount.textContent = String(urgentCount);
  kpiTotalReports.textContent = String(outages.length);
  kpiNormalCount.textContent = normalCount + ' normal report(s)';
}

function renderTop3() {
  top3List.replaceChildren();
  const top = getTopWorstDistricts(outages, 3);
  if (top.length === 0) {
    top3List.appendChild(emptyItem('No data yet — no district has lost hours.'));
    return;
  }
  const max = top[0].totalHours || 1;
  top.forEach(function (d, i) {
    const li = el('li', 'top3-item rank-' + (i + 1));
    li.appendChild(el('span', 'top3-rank', '#' + (i + 1)));
    const name = el('span', 'top3-name', d.district);
    name.appendChild(el('span', 'top3-meta', d.reports + ' report(s) · ' + d.urgent + ' urgent'));
    li.appendChild(name);
    li.appendChild(el('span', 'top3-hours', fmtHours(d.totalHours)));

    const bar = el('div', 'top3-bar');
    const fill = el('span');
    fill.style.width = Math.max(4, Math.round((d.totalHours / max) * 100)) + '%';
    bar.appendChild(fill);
    li.appendChild(bar);

    top3List.appendChild(li);
  });
}

function renderTotals() {
  totalsBody.replaceChildren();
  const totals = totalHoursByDistrict(outages);
  if (totals.length === 0) {
    const tr = el('tr');
    const td = el('td', 'empty-text', 'No reports yet.');
    td.colSpan = 5;
    tr.appendChild(td);
    totalsBody.appendChild(tr);
    return;
  }
  const max = totals[0].totalHours || 1;
  const topNames = getTopWorstDistricts(outages, 3).map(function (d) { return d.district; });

  totals.forEach(function (d, i) {
    const tr = el('tr', topNames.includes(d.district) ? 'is-top' : '');
    tr.appendChild(el('td', '', String(i + 1)));
    const nameTd = el('td', '', d.district);
    const bar = el('div', 'bar');
    const fill = el('span');
    fill.style.width = Math.round((d.totalHours / max) * 100) + '%';
    bar.appendChild(fill);
    nameTd.appendChild(bar);
    tr.appendChild(nameTd);
    tr.appendChild(el('td', 'num', String(d.reports)));
    tr.appendChild(el('td', 'num', String(d.urgent)));
    tr.appendChild(el('td', 'num', fmtHours(d.totalHours)));
    totalsBody.appendChild(tr);
  });
}

function renderList() {
  reportsList.replaceChildren();
  if (outages.length === 0) {
    reportsList.appendChild(emptyItem('No reports yet. Be the first to report an outage.'));
    return;
  }
  sortNewestFirst(outages).forEach(function (o) {
    const status = getStatus(o.type, o.hours);
    const li = el('li', 'report' + (status === 'Urgent' ? ' urgent' : ''));

    const topRow = el('div', 'report-top');
    const typeClass = 'type-chip type-' + String(o.type || '').toLowerCase();
    const icon = TYPE_ICONS[o.type] || '•';
    topRow.appendChild(el('span', typeClass, icon + ' ' + o.type));
    topRow.appendChild(badge(status));
    li.appendChild(topRow);

    const bodyRow = el('div', 'report-body');
    bodyRow.appendChild(el('span', 'report-main', o.district));
    bodyRow.appendChild(el('span', 'report-hours', fmtHours(o.hours)));
    li.appendChild(bodyRow);

    li.appendChild(el('span', 'report-meta', formatDate(o.created_at) || 'Just now'));
    reportsList.appendChild(li);
  });
}

function renderAll() {
  renderKPIs();
  renderTop3();
  renderTotals();
  renderList();
}

// ---- data ----
async function loadOutages() {
  if (!db) {
    setAppStatus('error',
      'ERROR: Supabase is not configured. Put your Project URL and anon key in app.js.');
    renderAll();
    return;
  }

  setAppStatus('loading', 'LOADING REPORTS FROM DATABASE...');
  const { data, error } = await db
    .from(TABLE)
    .select('id, district, type, hours, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    setAppStatus('error', 'ERROR: could not load reports — ' + error.message);
    renderAll();
    return;
  }

  outages = data || [];
  if (outages.length === 0) {
    setAppStatus('empty', 'EMPTY: no outage reports in the database yet.');
  } else {
    setAppStatus('success', 'OK: ' + outages.length + ' report(s) loaded from Supabase.');
  }
  renderAll();
}

async function handleSubmit(event) {
  event.preventDefault();
  formMessage.hidden = true;

  const result = validateOutage({
    district: districtSelect.value,
    type: typeSelect.value,
    hours: hoursInput.value
  });

  districtSelect.classList.toggle('invalid', !districtSelect.value);
  typeSelect.classList.toggle('invalid', !typeSelect.value);
  hoursInput.classList.toggle('invalid', result.errors.some(function (e) { return e.startsWith('Hours'); }));

  if (!result.valid) {
    showFormMessage('error', 'ERROR — not saved:\n' + result.errors.join('\n'));
    return;
  }

  if (!db) {
    showFormMessage('error', 'ERROR: Supabase is not configured — report not saved.');
    return;
  }

  setSubmitBusy(true);

  const { data, error } = await db.from(TABLE).insert([result.value]).select();

  setSubmitBusy(false);

  if (error) {
    console.error(error);
    showFormMessage('error', 'ERROR: could not save — ' + error.message);
    return;
  }

  const saved = (data && data[0]) || Object.assign({ created_at: new Date().toISOString() }, result.value);
  outages.unshift(saved);
  renderAll();
  setAppStatus('success', 'OK: ' + outages.length + ' report(s) loaded from Supabase.');

  const status = getStatus(saved.type, saved.hours);
  showFormMessage('success', 'SAVED: ' + saved.district + ' / ' + saved.type + ' / ' +
    fmtHours(saved.hours) + ' -> ' + status.toUpperCase());

  form.reset();
  updatePreview();
}

// ---- start ----
fillSelects();
typeSelect.addEventListener('change', updatePreview);
hoursInput.addEventListener('input', updatePreview);
form.addEventListener('submit', handleSubmit);
loadOutages();
