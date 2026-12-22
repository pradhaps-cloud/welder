// ==========================================
// 1. STATE & CONSTANTS
// ==========================================
const STORAGE_KEY_ENTRIES = 'krr_welder_job_entries_v2';
const STORAGE_KEY_OLD_ENTRIES = 'krr_welder_job_entries_v1';
const STORAGE_KEY_OLD_META = 'krr_welder_meta_v1';
const STORAGE_KEY_LAST_WELDER = 'krr_last_welder_v2';
const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];

// Gallon sizes
const GALLON_SIZES = ['3G','3.12G', '11.32G','8.5G','20L','40L','17.32G', '19G', '30G', '60G', '80G', '120G', '240G', '400G', '660G'];

const DEFAULT_WELDER_NAME = 'SAMSHAD';
const DEFAULT_WELDER_NO = 'KW764';

function sampleRow(n, date, wo, mat, proc, id, thk, passes) {
    return { id: 'sample-' + n, date, welderName: DEFAULT_WELDER_NAME, welderNo: DEFAULT_WELDER_NO, woMsnNo: wo,
        materialGrade: mat, jointNo: 'B1', process: proc, innerDiameter: id, thickness: thk, qty: 1,
        weldPasses: passes, gallon: '', proEnggName: 'PRADHAP', qcWeldEngg: 'VETHA', remarks: '',
        startTime: '', endTime: '', rtStatus: 'Pending', rtReportNo: '', rtDate: '' };
}
const DEFAULT_SAMPLE_ENTRIES = [
    sampleRow(1, '2026-11-17', 'KE2010', 'SA 516 Grade 70', 'GTAW', 1500, 10, 1),
    sampleRow(2, '2026-11-17', 'KE2010', 'SA 516 Grade 70', 'SMAW', 1500, 10, 1),
    sampleRow(3, '2026-11-20', 'KE2010', 'SA 516 Grade 70', 'SMAW', 1500, 10, 2),
    sampleRow(4, '2026-11-20', 'KE2010', 'SA 516 Grade 70', 'GTAW', 1500, 10, 1),
    sampleRow(5, '2026-11-17', 'KE1369', 'IS 2062 E250A', 'GTAW', 390, 4, 1),
    sampleRow(6, '2026-11-17', 'KE6010', 'IS 2062 E250A', 'GTAW', 610, 4, 1),
    sampleRow(7, '2026-11-17', 'KE1369', 'IS 2062 E250A', 'GTAW', 390, 4, 1)
];

let jobEntries = [];
let charts = { welder: null, process: null, joint: null };

// ==========================================
// 2. HELPERS
// ==========================================
function calculateRunningLength(idVal, thkVal, passVal = 1) {
    const idNum = parseFloat(idVal) || 0;
    const thkNum = parseFloat(thkVal) || 0;
    const passNum = parseInt(passVal, 10) || 1;
    return (idNum + thkNum * 2) * Math.PI * passNum;
}

// ---------- Gallon selector ----------
function gallonLevel(label) {
    const n = parseFloat(label);
    if (isNaN(n) || n <= 0) return 40;
    const min = 3.12, max = 660;
    const pct = 18 + 74 * (Math.log(Math.max(n, min) / min) / Math.log(max / min));
    return Math.max(12, Math.min(94, Math.round(pct)));
}
function buildGallonChips() {
    const grid = document.getElementById('gallon-grid');
    grid.innerHTML = '';
    GALLON_SIZES.forEach(g => {
        const chip = document.createElement('div');
        chip.className = 'gal-chip';
        chip.dataset.value = g;
        chip.setAttribute('role', 'button');
        chip.tabIndex = 0;
        chip.innerHTML = `
            <span class="gal-check"><i class="fa-solid fa-check"></i></span>
            <div class="gal-tank"><div class="gal-fill" style="--lvl:${gallonLevel(g)}%"></div></div>
            <div class="gal-label">${g}</div>
            <div class="gal-sub">Gallon</div>`;
        chip.addEventListener('click', () => selectGallon(g));
        chip.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectGallon(g); } });
        grid.appendChild(chip);
    });
    const custom = document.createElement('div');
    custom.className = 'gal-chip gal-custom';
    custom.dataset.value = '__CUSTOM__';
    custom.setAttribute('role', 'button');
    custom.tabIndex = 0;
    custom.innerHTML = `
        <span class="gal-check"><i class="fa-solid fa-check"></i></span>
        <div class="gal-tank"><i class="fa-solid fa-plus"></i></div>
        <div class="gal-label">CUSTOM</div>
        <div class="gal-sub">Other size</div>`;
    custom.addEventListener('click', () => selectGallon('__CUSTOM__'));
    custom.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectGallon('__CUSTOM__'); } });
    grid.appendChild(custom);
}
function selectGallon(val) {
    const hidden = document.getElementById('entry-gallon');
    if (hidden.value === val && val !== '__CUSTOM__') val = '';
    if (hidden.value === '__CUSTOM__' && val === '__CUSTOM__') val = '';
    hidden.value = val;
    document.getElementById('custom-gallon-wrap').classList.toggle('hidden', val !== '__CUSTOM__');
    if (val === '__CUSTOM__') document.getElementById('entry-gallon-custom').focus();
    refreshGallonUI();
}
function syncCustomGallon() { refreshGallonUI(); }
function refreshGallonUI() {
    const v = document.getElementById('entry-gallon').value;
    document.querySelectorAll('#gallon-grid .gal-chip').forEach(c => c.classList.toggle('active', c.dataset.value === v && v !== ''));
    document.getElementById('gallon-selected-text').textContent = getGallonValue() || 'NONE';
}
function getGallonValue() {
    const v = document.getElementById('entry-gallon').value;
    if (v === '__CUSTOM__') return document.getElementById('entry-gallon-custom').value.trim().toUpperCase();
    return v;
}
function setGallonValue(val) {
    const hidden = document.getElementById('entry-gallon');
    const customInput = document.getElementById('entry-gallon-custom');
    const wrap = document.getElementById('custom-gallon-wrap');
    if (!val) { hidden.value = ''; customInput.value = ''; wrap.classList.add('hidden'); }
    else if (GALLON_SIZES.includes(val)) { hidden.value = val; customInput.value = ''; wrap.classList.add('hidden'); }
    else { hidden.value = '__CUSTOM__'; customInput.value = val; wrap.classList.remove('hidden'); }
    refreshGallonUI();
}
function gallonBadge(g) {
    return g ? `<span class="gal-badge"><i class="fa-solid fa-droplet mr-1"></i>${esc(g)}</span>` : '-';
}

// ---------- 12-hour time helpers (stored internally as 24h "HH:MM") ----------
function fmt12(v) {
    if (!v) return '';
    const m = String(v).match(/^(\d{1,2}):(\d{2})/);
    if (!m) return String(v);
    let h = parseInt(m[1], 10);
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${m[2]} ${ap}`;
}
function fmtDate(d) {
    const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : (d || '');
}
function buildTimePicker(prefix) {
    const wrap = document.getElementById(prefix + '-time');
    const hSel = document.createElement('select'); hSel.id = prefix + '-h'; hSel.title = 'Hour';
    hSel.add(new Option('HH', ''));
    for (let h = 1; h <= 12; h++) hSel.add(new Option(String(h).padStart(2, '0'), h));
    const mSel = document.createElement('select'); mSel.id = prefix + '-m'; mSel.title = 'Minute';
    mSel.add(new Option('MM', ''));
    for (let m = 0; m < 60; m++) mSel.add(new Option(String(m).padStart(2, '0'), m));
    const aSel = document.createElement('select'); aSel.id = prefix + '-ap'; aSel.className = 'tp-ap'; aSel.title = 'AM / PM';
    aSel.add(new Option('AM', 'AM')); aSel.add(new Option('PM', 'PM'));
    const colon = document.createElement('span'); colon.className = 'tp-colon'; colon.textContent = ':';
    [hSel, mSel, aSel].forEach(s => s.addEventListener('change', updateLiveDuration));
    wrap.append(hSel, colon, mSel, aSel);
}
function getTime(prefix) {
    const h = document.getElementById(prefix + '-h').value;
    if (h === '') return '';
    const m = document.getElementById(prefix + '-m').value || '0';
    const ap = document.getElementById(prefix + '-ap').value;
    let hh = parseInt(h, 10) % 12; if (ap === 'PM') hh += 12;
    return `${String(hh).padStart(2, '0')}:${String(parseInt(m, 10)).padStart(2, '0')}`;
}
function setTime(prefix, val) {
    const hS = document.getElementById(prefix + '-h'), mS = document.getElementById(prefix + '-m'), aS = document.getElementById(prefix + '-ap');
    const m = String(val || '').match(/^(\d{1,2}):(\d{2})/);
    if (!m) { hS.value = ''; mS.value = ''; aS.value = 'AM'; return; }
    let h = parseInt(m[1], 10);
    aS.value = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    hS.value = h; mS.value = parseInt(m[2], 10);
}

function calcDuration(start, end) {
    if (!start || !end) return '';
    const [sh, sm] = String(start).split(':').map(Number);
    const [eh, em] = String(end).split(':').map(Number);
    if ([sh, sm, eh, em].some(isNaN)) return '';
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff < 0) diff += 24 * 60;
    return `${Math.floor(diff / 60)}h ${String(diff % 60).padStart(2, '0')}m`;
}
function updateLiveDuration() {
    const d = calcDuration(getTime('entry-start'), getTime('entry-end'));
    document.getElementById('live-duration').textContent = d || '-';
}
function normRt(v) {
    const s = String(v || '').trim();
    if (/^accepted$/i.test(s)) return 'Pass';
    if (/^rejected$/i.test(s)) return 'Fail';
    return s;
}
function normRtRound(v) {
    const s = normRt(v).toLowerCase();
    if (s === 'pass' || s === 'p') return 'Pass';
    if (s === 'fail' || s === 'f') return 'Fail';
    if (s === 'repair' || s === 'r') return 'Repair';
    return '';
}
function rtBadge(status) {
    const s = normRt(status) || '-';
    const cls = { 'Pass': 'bg-emerald-100 text-emerald-800', 'Fail': 'bg-red-100 text-red-800', 'Repair': 'bg-orange-100 text-orange-800',
                  'Pending': 'bg-yellow-100 text-yellow-800', 'Not Required': 'bg-slate-200 text-slate-700' }[s] || 'bg-slate-100 text-slate-500';
    return `<span class="${cls} text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap">${esc(s)}</span>`;
}
function rtRoundBadge(v) {
    const s = normRtRound(v);
    return s ? rtBadge(s) : '<span class="text-slate-300">-</span>';
}
function syncRtStatus() {
    for (let n = 4; n >= 1; n--) {
        const v = document.getElementById('entry-rt' + n).value;
        if (v) { document.getElementById('entry-rt-status').value = v; return; }
    }
}
function handleJointChange() {
    toggleCustomInput('entry-joint', 'custom-joint-wrap');
    const isLS = document.getElementById('entry-joint').value === 'LS';
    document.getElementById('ls-length-wrap').classList.toggle('hidden', !isLS);
    const idInput = document.getElementById('entry-id');
    const idStar = document.getElementById('id-req-star');
    if (isLS) {
        idInput.removeAttribute('required');
        idStar.classList.add('hidden');
    } else {
        idInput.setAttribute('required', 'required');
        idStar.classList.remove('hidden');
    }
    updateLiveRunningLength();
}
function getRunningLength(e) {
    if (String(e.jointNo || '').toUpperCase() === 'LS') {
        const baseLen = parseFloat(e.lsLength) || 0;
        const passNum = parseInt(e.weldPasses, 10) || 1;
        return baseLen * passNum;
    }
    return calculateRunningLength(e.innerDiameter, e.thickness, e.weldPasses);
}
function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function qtyOf(e) { return parseInt(e.qty, 10) || 1; }
function welderKey(e) { return `${e.welderName}|${e.welderNo}`; }
function welderLabel(key) { const [n, no] = key.split('|'); return `${n} (${no})`; }
function monthOf(dateStr) { return (dateStr || '').slice(5, 7); }

function getWelderKeys() {
    const set = new Set(jobEntries.map(welderKey));
    return Array.from(set).sort();
}

// Animated number counter for KPI cards
function animateNumber(el, target, decimals = 0, suffix = '') {
    const from = parseFloat(el.dataset.val || '0') || 0;
    el.dataset.val = target;
    const start = performance.now(), dur = 700;
    function step(now) {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = (from + (target - from) * eased).toFixed(decimals) + suffix;
        if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

// ==========================================
// 3. INITIALIZATION & STORAGE
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    buildTimePicker('entry-start');
    buildTimePicker('entry-end');
    buildGallonChips();
    populateDropdownLists();
    loadEntriesFromStorage();
    loadLastWelder();
    document.getElementById('entry-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('hero-date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    updateLiveRunningLength();
    refreshGallonUI();
    refreshAllViews();
});

window.addEventListener('beforeprint', () => {
    const n = new Date();
    document.getElementById('print-on').textContent = `${fmtDate(n.toISOString().slice(0, 10))} ${fmt12(`${n.getHours()}:${String(n.getMinutes()).padStart(2, '0')}`)}`;
});

function populateDropdownLists() {
    const entryThk = document.getElementById('entry-thickness');
    const filterThk = document.getElementById('filter-thickness');
    for (let i = 1; i <= 100; i++) {
        const o1 = new Option(`${i} mm`, i); if (i === 4) o1.selected = true; entryThk.add(o1);
        filterThk.add(new Option(`${i} mm`, i));
    }
    const entryPasses = document.getElementById('entry-passes');
    const filterPasses = document.getElementById('filter-passes');
    for (let p = 1; p <= 10; p++) {
        const label = `${p} Pass${p > 1 ? 'es' : ''}`;
        entryPasses.add(new Option(label, p));
        filterPasses.add(new Option(label, p));
    }
    const filterGal = document.getElementById('filter-gallon');
    GALLON_SIZES.forEach(g => filterGal.add(new Option(g, g)));
}

function loadEntriesFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_ENTRIES);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) { jobEntries = parsed; return; }
        }
        const oldRaw = localStorage.getItem(STORAGE_KEY_OLD_ENTRIES);
        if (oldRaw) {
            const old = JSON.parse(oldRaw);
            let meta = {};
            try { meta = JSON.parse(localStorage.getItem(STORAGE_KEY_OLD_META)) || {}; } catch (e) {}
            if (Array.isArray(old) && old.length > 0) {
                jobEntries = old.map(e => ({ ...e,
                    welderName: e.welderName || meta.welderName || DEFAULT_WELDER_NAME,
                    welderNo: e.welderNo || meta.welderNo || DEFAULT_WELDER_NO,
                    qty: e.qty || 1 }));
                saveEntriesToStorage();
                return;
            }
        }
    } catch (e) { console.error('Error reading entries:', e); }
    jobEntries = JSON.parse(JSON.stringify(DEFAULT_SAMPLE_ENTRIES));
    saveEntriesToStorage();
}
function saveEntriesToStorage() { localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(jobEntries)); }

function loadLastWelder() {
    let w = null;
    try { w = JSON.parse(localStorage.getItem(STORAGE_KEY_LAST_WELDER)); } catch (e) {}
    document.getElementById('entry-welder-name').value = (w && w.name) || DEFAULT_WELDER_NAME;
    document.getElementById('entry-welder-no').value = (w && w.no) || DEFAULT_WELDER_NO;
}

function resetToSampleData() {
    jobEntries = JSON.parse(JSON.stringify(DEFAULT_SAMPLE_ENTRIES));
    saveEntriesToStorage();
    clearAllFilters();
    refreshAllViews();
    showToast('Default sample job card restored');
}

function autoFillWelderNo() {
    const name = document.getElementById('entry-welder-name').value.trim().toUpperCase();
    const match = jobEntries.find(e => e.welderName === name);
    if (match) document.getElementById('entry-welder-no').value = match.welderNo;
}

// ==========================================
// 4. NAVIGATION & UI HELPERS
// ==========================================
function switchPage(pageKey) {
    document.querySelectorAll('.page-section').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(`page-${pageKey}`).classList.remove('hidden');
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.remove('bg-amber-500', 'text-slate-900', 'font-bold', 'shadow');
        tab.classList.add('text-slate-300', 'hover:bg-slate-700', 'hover:text-white', 'font-semibold');
    });
    const activeTab = document.getElementById(`nav-${pageKey}`);
    activeTab.classList.remove('text-slate-300', 'hover:bg-slate-700', 'hover:text-white', 'font-semibold');
    activeTab.classList.add('bg-amber-500', 'text-slate-900', 'font-bold', 'shadow');
    if (pageKey === 'dashboard') renderCharts();
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const bgColor = type === 'error' ? 'bg-red-600' : 'bg-slate-900 border border-amber-500';
    const icon = type === 'error' ? 'fa-circle-exclamation text-white' : 'fa-circle-check text-amber-400';
    toast.className = `toast-pro ${bgColor} text-white px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-all duration-300 transform translate-y-2 opacity-0`;
    toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${esc(message)}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));
    setTimeout(() => { toast.classList.add('opacity-0', 'translate-y-2'); setTimeout(() => toast.remove(), 300); }, 3000);
}

function toggleCustomInput(selectId, wrapperId) {
    const v = document.getElementById(selectId).value;
    document.getElementById(wrapperId).classList.toggle('hidden', v !== '__CUSTOM__');
}

function updateLiveRunningLength() {
    const joint = document.getElementById('entry-joint').value;
    const displayEl = document.getElementById('live-running-length');
    const breakdownEl = document.getElementById('formula-breakdown-text');
    if (joint === 'LS') {
        const lsVal = parseFloat(document.getElementById('entry-ls-length').value);
        const passVal = parseInt(document.getElementById('entry-passes').value, 10) || 1;
        if (!isNaN(lsVal) && lsVal >= 0) {
            const total = lsVal * passVal;
            displayEl.textContent = total.toFixed(2);
            breakdownEl.textContent = `LS Length: ${lsVal.toFixed(2)} mm/pass × ${passVal} pass${passVal > 1 ? 'es' : ''} = ${total.toFixed(2)} mm`;
        } else {
            displayEl.textContent = '0.00';
            breakdownEl.textContent = 'Enter LS Length per pass (e.g., 1000) and select Passes...';
        }
        return;
    }
    const idVal = parseFloat(document.getElementById('entry-id').value);
    const thkVal = parseFloat(document.getElementById('entry-thickness').value);
    const passVal = parseInt(document.getElementById('entry-passes').value, 10) || 1;
    if (!isNaN(idVal) && !isNaN(thkVal)) {
        const single = calculateRunningLength(idVal, thkVal, 1);
        const total = calculateRunningLength(idVal, thkVal, passVal);
        displayEl.textContent = total.toFixed(2);
        breakdownEl.textContent = `(${idVal} + ${thkVal} × 2) × π = ${single.toFixed(2)} mm/pass × ${passVal} pass${passVal > 1 ? 'es' : ''} = ${total.toFixed(2)} mm`;
    } else {
        displayEl.textContent = '0.00';
        breakdownEl.textContent = 'Enter ID, Thickness, and Passes to preview exact calculation...';
    }
}

// ==========================================
// 5. FORM SUBMIT / EDIT / DELETE
// ==========================================
function resolveCustom(selectId, customId, label) {
    let v = document.getElementById(selectId).value;
    if (v === '__CUSTOM__') {
        v = document.getElementById(customId).value.trim().toUpperCase();
        if (!v) { showToast(`Please enter a custom ${label}`, 'error'); return null; }
    }
    return v;
}

function handleFormSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById('edit-entry-id').value;

    const welderName = document.getElementById('entry-welder-name').value.trim().toUpperCase();
    const welderNo = document.getElementById('entry-welder-no').value.trim().toUpperCase();
    if (!welderName || !welderNo) { showToast('Welder Name and Welder No are required', 'error'); return; }

    const materialGrade = resolveCustom('entry-material', 'entry-material-custom', 'Material Grade'); if (materialGrade === null) return;
    const jointNo = resolveCustom('entry-joint', 'entry-joint-custom', 'Joint No'); if (jointNo === null) return;
    const process = resolveCustom('entry-process', 'entry-process-custom', 'Process'); if (process === null) return;

    if (document.getElementById('entry-gallon').value === '__CUSTOM__' && !getGallonValue()) {
        showToast('Please enter a custom Gallon size', 'error'); return;
    }
    const gallon = getGallonValue();

    const isLS = jointNo === 'LS';
    const rawId = parseFloat(document.getElementById('entry-id').value);
    const innerDiameter = isNaN(rawId) ? 0 : rawId;
    if (!isLS && (isNaN(rawId) || rawId < 0)) { showToast('Please enter a valid ID value', 'error'); return; }

    const lsLength = isLS ? parseFloat(document.getElementById('entry-ls-length').value) : 0;
    if (isLS && (isNaN(lsLength) || lsLength <= 0)) { showToast('Please enter a valid LS Length per Pass (mm)', 'error'); return; }

    const qty = parseInt(document.getElementById('entry-qty').value, 10);
    if (isNaN(qty) || qty < 1) { showToast('QTY must be 1 or more', 'error'); return; }

    const entryObj = {
        id: editId || 'job-' + Date.now(),
        date: document.getElementById('entry-date').value,
        welderName, welderNo,
        woMsnNo: document.getElementById('entry-womsn').value.trim().toUpperCase(),
        materialGrade, jointNo, process, innerDiameter,
        thickness: parseFloat(document.getElementById('entry-thickness').value),
        qty,
        weldPasses: parseInt(document.getElementById('entry-passes').value, 10),
        lsLength: isLS ? lsLength : 0,
        gallon,
        proEnggName: document.getElementById('entry-pro-engg').value.trim().toUpperCase(),
        qcWeldEngg: document.getElementById('entry-qc-engg').value.trim().toUpperCase(),
        remarks: document.getElementById('entry-remarks').value.trim(),
        startTime: getTime('entry-start'),
        endTime: getTime('entry-end'),
        rtStatus: document.getElementById('entry-rt-status').value,
        rt1: document.getElementById('entry-rt1').value,
        rt2: document.getElementById('entry-rt2').value,
        rt3: document.getElementById('entry-rt3').value,
        rt4: document.getElementById('entry-rt4').value,
        rtReportNo: document.getElementById('entry-rt-report').value.trim().toUpperCase(),
        rtDate: document.getElementById('entry-rt-date').value
    };

    localStorage.setItem(STORAGE_KEY_LAST_WELDER, JSON.stringify({ name: welderName, no: welderNo }));

    if (editId) {
        const idx = jobEntries.findIndex(item => item.id === editId);
        if (idx !== -1) { jobEntries[idx] = entryObj; showToast('Job Card entry updated successfully'); }
    } else {
        jobEntries.unshift(entryObj);
        showToast('New Job Card entry saved');
    }
    saveEntriesToStorage();
    resetForm();
    refreshAllViews();
}

function resetForm() {
    document.getElementById('edit-entry-id').value = '';
    document.getElementById('form-mode-title').textContent = 'New Welder Job Card Entry';
    document.getElementById('form-submit-btn').innerHTML = '<i class="fa-solid fa-floppy-disk"></i><span>Save Job Card Entry</span>';
    document.getElementById('entry-womsn').value = '';
    document.getElementById('entry-id').value = '';
    document.getElementById('entry-thickness').value = '4';
    document.getElementById('entry-passes').value = '1';
    document.getElementById('entry-qty').value = '1';
    document.getElementById('entry-remarks').value = '';
    document.getElementById('entry-ls-length').value = '';
    setGallonValue('');
    setTime('entry-start', '');
    setTime('entry-end', '');
    document.getElementById('entry-rt-status').value = 'Pending';
    for (let n = 1; n <= 4; n++) document.getElementById('entry-rt' + n).value = '';
    document.getElementById('entry-rt-report').value = '';
    document.getElementById('entry-rt-date').value = '';
    ['custom-material-wrap', 'custom-joint-wrap', 'custom-process-wrap', 'ls-length-wrap'].forEach(id => document.getElementById(id).classList.add('hidden'));
    document.getElementById('entry-id').setAttribute('required', 'required');
    document.getElementById('id-req-star').classList.remove('hidden');
    updateLiveRunningLength();
    updateLiveDuration();
}

function editEntry(id) {
    const entry = jobEntries.find(e => e.id === id);
    if (!entry) return;
    switchPage('entry');
    document.getElementById('edit-entry-id').value = entry.id;
    document.getElementById('form-mode-title').textContent = `Editing Job Card: ${entry.woMsnNo}`;
    document.getElementById('form-submit-btn').innerHTML = '<i class="fa-solid fa-check"></i><span>Update Job Card Entry</span>';
    document.getElementById('entry-welder-name').value = entry.welderName;
    document.getElementById('entry-welder-no').value = entry.welderNo;
    document.getElementById('entry-date').value = entry.date;
    document.getElementById('entry-womsn').value = entry.woMsnNo;
    setSelectOrCustom('entry-material', 'custom-material-wrap', 'entry-material-custom', entry.materialGrade);
    setSelectOrCustom('entry-joint', 'custom-joint-wrap', 'entry-joint-custom', entry.jointNo);
    setSelectOrCustom('entry-process', 'custom-process-wrap', 'entry-process-custom', entry.process);
    document.getElementById('entry-id').value = entry.innerDiameter;
    document.getElementById('entry-thickness').value = entry.thickness;
    document.getElementById('entry-ls-length').value = entry.lsLength || '';
    document.getElementById('entry-qty').value = qtyOf(entry);
    document.getElementById('entry-passes').value = entry.weldPasses;
    setGallonValue(entry.gallon || '');
    document.getElementById('entry-pro-engg').value = entry.proEnggName;
    document.getElementById('entry-qc-engg').value = entry.qcWeldEngg;
    document.getElementById('entry-remarks').value = entry.remarks;
    setTime('entry-start', entry.startTime);
    setTime('entry-end', entry.endTime);
    document.getElementById('entry-rt-status').value = normRt(entry.rtStatus) || 'Pending';
    for (let n = 1; n <= 4; n++) document.getElementById('entry-rt' + n).value = normRtRound(entry['rt' + n]);
    document.getElementById('entry-rt-report').value = entry.rtReportNo || '';
    document.getElementById('entry-rt-date').value = entry.rtDate || '';
    handleJointChange();
    updateLiveDuration();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setSelectOrCustom(selectId, wrapId, customInputId, value) {
    const sel = document.getElementById(selectId);
    const wrap = document.getElementById(wrapId);
    const exists = Array.from(sel.options).some(opt => opt.value === value);
    if (exists) { sel.value = value; wrap.classList.add('hidden'); }
    else { sel.value = '__CUSTOM__'; wrap.classList.remove('hidden'); document.getElementById(customInputId).value = value; }
}

function deleteEntry(id) {
    jobEntries = jobEntries.filter(e => e.id !== id);
    saveEntriesToStorage();
    refreshAllViews();
    showToast('Job card entry deleted');
}

// ==========================================
// 6. RENDERING
// ==========================================
function refreshAllViews() {
    document.getElementById('nav-history-badge').textContent = jobEntries.length;
    syncDynamicOptions();
    renderDashboard();
    renderEntryLiveTable();
    renderHistoryTable();
    renderReports();
}

function fillWelderSelect(selectId, allLabel) {
    const sel = document.getElementById(selectId);
    const current = sel.value;
    sel.innerHTML = '';
    sel.add(new Option(allLabel, ''));
    getWelderKeys().forEach(k => sel.add(new Option(welderLabel(k), k)));
    sel.value = Array.from(sel.options).some(o => o.value === current) ? current : '';
}

function syncDynamicOptions() {
    fillWelderSelect('dash-welder', 'All Welders');
    fillWelderSelect('filter-welder', 'All Welders');
    fillWelderSelect('report-welder', 'All Welders');

    const dl = document.getElementById('welder-name-list');
    dl.innerHTML = '';
    Array.from(new Set(jobEntries.map(e => e.welderName))).sort().forEach(n => { const o = document.createElement('option'); o.value = n; dl.appendChild(o); });

    const matFilter = document.getElementById('filter-material');
    const jointFilter = document.getElementById('filter-joint');
    const galFilter = document.getElementById('filter-gallon');
    const mats = new Set(Array.from(matFilter.options).map(o => o.value));
    const joints = new Set(Array.from(jointFilter.options).map(o => o.value));
    const gals = new Set(Array.from(galFilter.options).map(o => o.value));
    jobEntries.forEach(item => {
        if (item.materialGrade && !mats.has(item.materialGrade)) { matFilter.add(new Option(item.materialGrade, item.materialGrade)); mats.add(item.materialGrade); }
        if (item.jointNo && !joints.has(item.jointNo)) { jointFilter.add(new Option(item.jointNo, item.jointNo)); joints.add(item.jointNo); }
        if (item.gallon && !gals.has(item.gallon)) { galFilter.add(new Option(item.gallon, item.gallon)); gals.add(item.gallon); }
    });
}

function getDashEntries() {
    const w = document.getElementById('dash-welder').value;
    return w ? jobEntries.filter(e => welderKey(e) === w) : jobEntries;
}

function renderDashboard() {
    const list = getDashEntries();
    let totalLength = 0, totalThk = 0, totalPasses = 0, totalQty = 0;
    const rt = { Pass: 0, Fail: 0, Repair: 0, Pending: 0, 'Not Required': 0 };
    list.forEach(e => {
        totalLength += getRunningLength(e);
        totalThk += parseFloat(e.thickness) || 0;
        totalPasses += parseInt(e.weldPasses, 10) || 0;
        totalQty += qtyOf(e);
        const s = normRt(e.rtStatus) || 'Pending';
        if (rt[s] !== undefined) rt[s]++; else rt.Pending++;
    });
    animateNumber(document.getElementById('kpi-total-jobs'), list.length, 0);
    animateNumber(document.getElementById('kpi-total-qty'), totalQty, 0);
    animateNumber(document.getElementById('kpi-total-length'), totalLength, 2);
    animateNumber(document.getElementById('kpi-avg-thk'), list.length ? totalThk / list.length : 0, 1);
    animateNumber(document.getElementById('kpi-total-passes'), totalPasses, 0);

    // RT strip + hero stats
    document.getElementById('rt-pass').textContent = rt.Pass;
    document.getElementById('rt-fail').textContent = rt.Fail;
    document.getElementById('rt-repair').textContent = rt.Repair;
    document.getElementById('rt-pending').textContent = rt.Pending;
    document.getElementById('rt-nr').textContent = rt['Not Required'];
    const tested = rt.Pass + rt.Fail + rt.Repair;
    document.getElementById('hero-passrate').textContent = tested ? Math.round((rt.Pass / tested) * 100) + '%' : '—';
    document.getElementById('hero-welders').textContent = new Set(list.map(welderKey)).size;
    document.getElementById('hero-wos').textContent = new Set(list.map(e => e.woMsnNo)).size;

    const tbody = document.getElementById('dashboard-recent-tbody');
    tbody.innerHTML = '';
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="py-10 text-center text-slate-400"><i class="fa-solid fa-inbox text-2xl block mb-2"></i>No job cards recorded yet. Click "+ Add New Entry" to begin.</td></tr>`;
    } else {
        list.slice(0, 8).forEach(e => {
            const runLen = getRunningLength(e);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">${esc(e.date)}</td>
                <td class="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">${esc(e.welderName)}</td>
                <td class="py-3 px-4 font-mono text-xs font-semibold">${esc(e.welderNo)}</td>
                <td class="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">${esc(e.woMsnNo)}</td>
                <td class="py-3 px-4 text-xs font-semibold text-slate-700">${esc(e.materialGrade)}</td>
                <td class="py-3 px-4"><span class="bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold px-2 py-0.5 rounded-md">${esc(e.jointNo)}</span></td>
                <td class="py-3 px-4"><span class="bg-amber-100 text-amber-900 text-xs font-bold px-2 py-0.5 rounded-md">${esc(e.process)}</span></td>
                <td class="py-3 px-4 text-right font-mono">${esc(e.innerDiameter)}</td>
                <td class="py-3 px-4 text-right font-mono">${esc(e.thickness)}</td>
                <td class="py-3 px-4 text-center font-mono font-semibold text-blue-700">${qtyOf(e)}</td>
                <td class="py-3 px-4 text-center font-mono font-semibold">${esc(e.weldPasses)}</td>
                <td class="py-3 px-4 text-right font-mono font-extrabold text-emerald-700 bg-emerald-50/60">${runLen.toFixed(2)}</td>
                <td class="py-3 px-4 text-center">${gallonBadge(e.gallon)}</td>
                <td class="py-3 px-4 text-xs text-slate-600">${esc(e.proEnggName) || '-'}</td>
                <td class="py-3 px-4 text-xs text-slate-600">${esc(e.qcWeldEngg) || '-'}</td>`;
            tbody.appendChild(tr);
        });
    }
    renderCharts();
}

function makeGradient(ctx, c1, c2, horizontal = false) {
    const g = horizontal ? ctx.createLinearGradient(0, 0, ctx.canvas.width, 0) : ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    return g;
}

function renderCharts() {
    const list = getDashEntries();
    const welderMap = {}, processMap = {}, jointMap = {};
    list.forEach(e => {
        const len = getRunningLength(e);
        welderMap[e.welderName] = (welderMap[e.welderName] || 0) + len;
        processMap[e.process] = (processMap[e.process] || 0) + len;
        jointMap[e.jointNo] = (jointMap[e.jointNo] || 0) + qtyOf(e);
    });
    const fix = o => Object.values(o).map(v => Number(v.toFixed(2)));

    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.weight = '600';
    Chart.defaults.color = '#64748b';
    const tooltip = { backgroundColor: '#0b1220', titleColor: '#fde68a', bodyColor: '#fff', padding: 12, cornerRadius: 10, borderColor: '#f59e0b', borderWidth: 1, displayColors: true, boxPadding: 4 };
    const grid = { color: 'rgba(148,163,184,.2)', drawBorder: false };

    if (charts.welder) charts.welder.destroy();
    const cw = document.getElementById('chart-welder');
    charts.welder = new Chart(cw, {
        type: 'bar',
        data: { labels: Object.keys(welderMap), datasets: [{ label: 'Running Length (mm)', data: fix(welderMap),
            backgroundColor: makeGradient(cw.getContext('2d'), '#34d399', '#047857', true), borderRadius: 10, borderSkipped: false, barThickness: 26 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: { duration: 900, easing: 'easeOutQuart' },
            plugins: { legend: { display: false }, tooltip }, scales: { x: { beginAtZero: true, grid }, y: { grid: { display: false } } } }
    });

    if (charts.process) charts.process.destroy();
    const cp = document.getElementById('chart-process');
    const ctxp = cp.getContext('2d');
    const gradPalette = [['#fbbf24', '#d97706'], ['#334155', '#0f172a'], ['#34d399', '#059669'], ['#818cf8', '#4f46e5'], ['#f472b6', '#db2777']];
    charts.process = new Chart(cp, {
        type: 'bar',
        data: { labels: Object.keys(processMap), datasets: [{ label: 'Running Length (mm)', data: fix(processMap),
            backgroundColor: Object.keys(processMap).map((_, i) => makeGradient(ctxp, gradPalette[i % 5][0], gradPalette[i % 5][1])), borderRadius: 10, borderSkipped: false, maxBarThickness: 46 }] },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 900, easing: 'easeOutQuart' },
            plugins: { legend: { display: false }, tooltip }, scales: { y: { beginAtZero: true, grid }, x: { grid: { display: false } } } }
    });

    if (charts.joint) charts.joint.destroy();
    charts.joint = new Chart(document.getElementById('chart-joint'), {
        type: 'doughnut',
        data: { labels: Object.keys(jointMap), datasets: [{ data: Object.values(jointMap),
            backgroundColor: ['#0f172a', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6'], borderWidth: 4, borderColor: '#fff', hoverOffset: 10 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '68%', animation: { animateRotate: true, duration: 1000 },
            plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } }, tooltip } }
    });
}

function renderEntryLiveTable() {
    const tbody = document.getElementById('entry-live-tbody');
    tbody.innerHTML = '';
    if (jobEntries.length === 0) {
        tbody.innerHTML = `<tr><td colspan="21" class="py-6 text-center text-slate-400">No entries yet. Use the form above to add your first weld joint.</td></tr>`;
        return;
    }
    jobEntries.forEach(e => {
        const runLen = getRunningLength(e);
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-2.5 px-4 font-mono text-xs">${esc(e.date)}</td>
            <td class="py-2.5 px-4 text-xs font-bold whitespace-nowrap">${esc(e.welderName)} <span class="font-mono text-slate-500">(${esc(e.welderNo)})</span></td>
            <td class="py-2.5 px-4 font-bold">${esc(e.woMsnNo)}</td>
            <td class="py-2.5 px-4 text-xs font-semibold">${esc(e.materialGrade)}</td>
            <td class="py-2.5 px-4 text-xs font-bold">${esc(e.jointNo)}</td>
            <td class="py-2.5 px-4 text-xs font-bold text-amber-700">${esc(e.process)}</td>
            <td class="py-2.5 px-4 text-right font-mono">${esc(e.innerDiameter)}</td>
            <td class="py-2.5 px-4 text-right font-mono">${esc(e.thickness)}</td>
            <td class="py-2.5 px-4 text-center font-mono text-blue-700 font-bold">${qtyOf(e)}</td>
            <td class="py-2.5 px-4 text-center font-mono">${esc(e.weldPasses)}</td>
            <td class="py-2.5 px-4 text-right font-mono font-extrabold text-emerald-700 bg-emerald-50/50">${runLen.toFixed(2)}</td>
            <td class="py-2.5 px-4 text-center">${gallonBadge(e.gallon)}</td>
            <td class="py-2.5 px-4 text-center font-mono text-xs whitespace-nowrap">${esc(fmt12(e.startTime)) || '-'}</td>
            <td class="py-2.5 px-4 text-center font-mono text-xs whitespace-nowrap">${esc(fmt12(e.endTime)) || '-'}</td>
            <td class="py-2.5 px-4 text-center font-mono text-xs font-bold text-sky-700 whitespace-nowrap">${esc(calcDuration(e.startTime, e.endTime)) || '-'}</td>
            <td class="py-2.5 px-4 text-center">${rtBadge(e.rtStatus)}</td>
            <td class="py-2.5 px-3 text-center">${rtRoundBadge(e.rt1)}</td>
            <td class="py-2.5 px-3 text-center">${rtRoundBadge(e.rt2)}</td>
            <td class="py-2.5 px-3 text-center">${rtRoundBadge(e.rt3)}</td>
            <td class="py-2.5 px-3 text-center">${rtRoundBadge(e.rt4)}</td>
            <td class="py-2.5 px-4 text-center whitespace-nowrap">
                <button onclick="editEntry('${esc(e.id)}')" class="text-blue-600 hover:text-blue-800 p-1.5" title="Edit"><i class="fa-solid fa-pen"></i></button>
                <button onclick="deleteEntry('${esc(e.id)}')" class="text-red-500 hover:text-red-700 p-1.5" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </td>`;
        tbody.appendChild(tr);
    });
}

// ==========================================
// 7. FILTERING & HISTORY
// ==========================================
function getFilteredEntries() {
    const search = document.getElementById('filter-search').value.trim().toLowerCase();
    const welder = document.getElementById('filter-welder').value;
    const thk = document.getElementById('filter-thickness').value;
    const material = document.getElementById('filter-material').value;
    const joint = document.getElementById('filter-joint').value;
    const process = document.getElementById('filter-process').value;
    const passes = document.getElementById('filter-passes').value;
    const gallon = document.getElementById('filter-gallon').value;
    const rt = document.getElementById('filter-rt').value;
    const dateFrom = document.getElementById('filter-date-from').value;
    const dateTo = document.getElementById('filter-date-to').value;

    return jobEntries.filter(e => {
        if (search) {
            const hay = `${e.welderName} ${e.welderNo} ${e.woMsnNo} ${e.proEnggName} ${e.qcWeldEngg} ${e.remarks} ${e.materialGrade} ${e.rtReportNo || ''} ${e.gallon || ''}`.toLowerCase();
            if (!hay.includes(search)) return false;
        }
        if (welder && welderKey(e) !== welder) return false;
        if (thk && Number(e.thickness) !== Number(thk)) return false;
        if (material && e.materialGrade !== material) return false;
        if (joint && e.jointNo !== joint) return false;
        if (process && e.process !== process) return false;
        if (passes && Number(e.weldPasses) !== Number(passes)) return false;
        if (gallon && (e.gallon || '') !== gallon) return false;
        if (rt && normRt(e.rtStatus) !== rt) return false;
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;
        return true;
    });
}

function clearAllFilters() {
    ['filter-search','filter-welder','filter-thickness','filter-material','filter-joint','filter-process','filter-passes','filter-gallon','filter-rt','filter-date-from','filter-date-to']
        .forEach(id => document.getElementById(id).value = '');
    renderHistoryTable();
}

function renderHistoryTable() {
    const filtered = getFilteredEntries();
    const tbody = document.getElementById('history-tbody');
    tbody.innerHTML = '';
    let sumLength = 0, sumPasses = 0, sumQty = 0;

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="28" class="py-10 text-center text-slate-400"><i class="fa-solid fa-magnifying-glass text-2xl block mb-2"></i>No job card records match your active filters.</td></tr>`;
    } else {
        filtered.forEach((e, index) => {
            const runLen = getRunningLength(e);
            sumLength += runLen;
            sumPasses += Number(e.weldPasses) || 0;
            sumQty += qtyOf(e);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="py-3 px-4 font-mono text-xs text-slate-400">${index + 1}</td>
                <td class="py-3 px-4 font-mono text-xs whitespace-nowrap">${esc(e.date)}</td>
                <td class="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">${esc(e.welderName)}</td>
                <td class="py-3 px-4 font-mono text-xs font-semibold">${esc(e.welderNo)}</td>
                <td class="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">${esc(e.woMsnNo)}</td>
                <td class="py-3 px-4 text-xs font-semibold">${esc(e.materialGrade)}</td>
                <td class="py-3 px-4"><span class="bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold px-2 py-0.5 rounded">${esc(e.jointNo)}</span></td>
                <td class="py-3 px-4"><span class="bg-amber-100 text-amber-900 text-xs font-bold px-2 py-0.5 rounded">${esc(e.process)}</span></td>
                <td class="py-3 px-4 text-right font-mono">${esc(e.innerDiameter)}</td>
                <td class="py-3 px-4 text-right font-mono">${esc(e.thickness)}</td>
                <td class="py-3 px-4 text-center font-mono font-bold text-blue-700">${qtyOf(e)}</td>
                <td class="py-3 px-4 text-center font-mono font-bold">${esc(e.weldPasses)}</td>
                <td class="py-3 px-4 text-right font-mono font-extrabold text-emerald-700 bg-emerald-50/70">${runLen.toFixed(2)}</td>
                <td class="py-3 px-4 text-center">${gallonBadge(e.gallon)}</td>
                <td class="py-3 px-4 text-xs">${esc(e.proEnggName) || '-'}</td>
                <td class="py-3 px-4 text-xs">${esc(e.qcWeldEngg) || '-'}</td>
                <td class="py-3 px-4 text-xs text-slate-500 max-w-[160px] truncate" title="${esc(e.remarks)}">${esc(e.remarks) || '-'}</td>
                <td class="py-3 px-4 text-center font-mono text-xs whitespace-nowrap">${esc(fmt12(e.startTime)) || '-'}</td>
                <td class="py-3 px-4 text-center font-mono text-xs whitespace-nowrap">${esc(fmt12(e.endTime)) || '-'}</td>
                <td class="py-3 px-4 text-center font-mono text-xs font-bold text-sky-700 whitespace-nowrap">${esc(calcDuration(e.startTime, e.endTime)) || '-'}</td>
                <td class="py-3 px-4 text-center">${rtBadge(e.rtStatus)}</td>
                <td class="py-3 px-3 text-center">${rtRoundBadge(e.rt1)}</td>
                <td class="py-3 px-3 text-center">${rtRoundBadge(e.rt2)}</td>
                <td class="py-3 px-3 text-center">${rtRoundBadge(e.rt3)}</td>
                <td class="py-3 px-3 text-center">${rtRoundBadge(e.rt4)}</td>
                <td class="py-3 px-4 text-center font-mono text-xs">${esc(e.rtReportNo) || '-'}</td>
                <td class="py-3 px-4 text-center font-mono text-xs whitespace-nowrap">${esc(e.rtDate) || '-'}</td>
                <td class="py-3 px-4 text-center whitespace-nowrap">
                    <button onclick="editEntry('${esc(e.id)}')" class="bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1 rounded-lg text-xs font-bold mr-1" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteEntry('${esc(e.id)}')" class="bg-red-50 hover:bg-red-100 text-red-700 px-2.5 py-1 rounded-lg text-xs font-bold" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </td>`;
            tbody.appendChild(tr);
        });
    }
    document.getElementById('history-footer-count').textContent = filtered.length;
    document.getElementById('history-footer-qty').textContent = sumQty;
    document.getElementById('history-footer-passes').textContent = sumPasses;
    document.getElementById('history-footer-length').textContent = sumLength.toFixed(2);
}

// ==========================================
// 8. REPORTS (welder + month filter) & PRINT
// ==========================================
function getMonthEntries() {
    const m = document.getElementById('report-month').value;
    return m ? jobEntries.filter(e => monthOf(e.date) === m) : jobEntries;
}
function getReportEntries() {
    const w = document.getElementById('report-welder').value;
    const list = getMonthEntries();
    return w ? list.filter(e => welderKey(e) === w) : list;
}
function reportMonthLabel() {
    const m = document.getElementById('report-month').value;
    return m ? MONTHS[parseInt(m, 10) - 1] : 'ALL';
}

function renderReports() {
    const list = getReportEntries();
    const wKey = document.getElementById('report-welder').value;

    if (wKey) {
        const [n, no] = wKey.split('|');
        document.getElementById('print-welder-name').textContent = n;
        document.getElementById('print-welder-no').textContent = no;
    } else {
        document.getElementById('print-welder-name').textContent = 'ALL WELDERS';
        document.getElementById('print-welder-no').textContent = '-';
    }
    document.getElementById('print-month').textContent = reportMonthLabel();

    const matStats = {}, procStats = {}, jointStats = {};
    const printTbody = document.getElementById('print-sheet-tbody');
    printTbody.innerHTML = '';
    let totalPasses = 0, totalLength = 0, totalQty = 0;

    const add = (map, key, qty, passes, len) => {
        if (!map[key]) map[key] = { count: 0, qty: 0, passes: 0, length: 0 };
        map[key].count++; map[key].qty += qty; map[key].passes += passes; map[key].length += len;
    };

    if (list.length === 0) {
        printTbody.innerHTML = `<tr><td colspan="26" class="py-6 text-center text-slate-400">No records for the selected welder / month.</td></tr>`;
    }

    list.forEach(e => {
        const len = getRunningLength(e);
        const passes = Number(e.weldPasses) || 0;
        const qty = qtyOf(e);
        totalPasses += passes; totalLength += len; totalQty += qty;
        add(matStats, e.materialGrade, qty, passes, len);
        add(procStats, e.process, qty, passes, len);
        add(jointStats, e.jointNo, qty, passes, len);

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-1.5 px-1.5 font-mono">${esc(fmtDate(e.date))}</td>
            <td class="py-1.5 px-1.5 font-bold">${esc(e.welderName)}</td>
            <td class="py-1.5 px-1.5 font-mono">${esc(e.welderNo)}</td>
            <td class="py-1.5 px-1.5 font-bold">${esc(e.woMsnNo)}</td>
            <td class="py-1.5 px-1.5">${esc(e.materialGrade)}</td>
            <td class="py-1.5 px-1.5 font-semibold">${esc(e.jointNo)}</td>
            <td class="py-1.5 px-1.5 font-semibold">${esc(e.process)}</td>
            <td class="py-1.5 px-1.5 text-right font-mono">${esc(e.innerDiameter)}</td>
            <td class="py-1.5 px-1.5 text-right font-mono">${esc(e.thickness)}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${qty}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${esc(e.weldPasses)}</td>
            <td class="py-1.5 px-1.5 text-right font-mono ps-len">${len.toFixed(2)}</td>
            <td class="py-1.5 px-1.5">${esc(e.proEnggName)}</td>
            <td class="py-1.5 px-1.5">${esc(e.qcWeldEngg)}</td>
            <td class="py-1.5 px-1.5">${esc(e.remarks)}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${esc(fmt12(e.startTime))}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${esc(fmt12(e.endTime))}</td>
            <td class="py-1.5 px-1.5 text-center font-mono font-bold">${esc(calcDuration(e.startTime, e.endTime))}</td>
            <td class="py-1.5 px-1.5 text-center font-semibold">${esc(normRt(e.rtStatus))}</td>
            <td class="py-1.5 px-1.5 text-center font-semibold">${esc(normRtRound(e.rt1))}</td>
            <td class="py-1.5 px-1.5 text-center font-semibold">${esc(normRtRound(e.rt2))}</td>
            <td class="py-1.5 px-1.5 text-center font-semibold">${esc(normRtRound(e.rt3))}</td>
            <td class="py-1.5 px-1.5 text-center font-semibold">${esc(normRtRound(e.rt4))}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${esc(e.rtReportNo)}</td>
            <td class="py-1.5 px-1.5 text-center font-mono">${esc(fmtDate(e.rtDate))}</td>
            <td class="py-1.5 px-1.5 text-center font-mono font-bold">${esc(e.gallon || '')}</td>`;
        printTbody.appendChild(tr);
    });

    document.getElementById('print-total-qty').textContent = totalQty;
    document.getElementById('print-total-passes').textContent = totalPasses;
    document.getElementById('print-total-length').textContent = totalLength.toFixed(2);

    fillSummaryTable('report-material-tbody', matStats);
    fillSummaryTable('report-process-tbody', procStats);
    fillSummaryTable('report-joint-tbody', jointStats);
    renderWelderSummary();
}

function renderWelderSummary() {
    const tbody = document.getElementById('report-welder-tbody');
    tbody.innerHTML = '';
    const stats = {};
    getMonthEntries().forEach(e => {
        const k = welderKey(e);
        if (!stats[k]) stats[k] = { count: 0, qty: 0, passes: 0, length: 0 };
        stats[k].count++;
        stats[k].qty += qtyOf(e);
        stats[k].passes += Number(e.weldPasses) || 0;
        stats[k].length += getRunningLength(e);
    });
    const keys = Object.keys(stats).sort();
    if (keys.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="py-4 text-center text-slate-400">No data</td></tr>`; return; }
    let tq = 0, tc = 0, tp = 0, tl = 0;
    keys.forEach(k => {
        const s = stats[k]; const [n, no] = k.split('|');
        tc += s.count; tq += s.qty; tp += s.passes; tl += s.length;
        const tr = document.createElement('tr');
        tr.className = 'cursor-pointer';
        tr.title = 'Click to open this welder\'s report';
        tr.onclick = () => { document.getElementById('report-welder').value = k; renderReports(); window.scrollTo({ top: document.getElementById('print-area').offsetTop - 20, behavior: 'smooth' }); };
        tr.innerHTML = `
            <td class="py-2.5 px-4 font-bold text-slate-800">${esc(n)}</td>
            <td class="py-2.5 px-4 font-mono">${esc(no)}</td>
            <td class="py-2.5 px-3 text-center font-mono">${s.count}</td>
            <td class="py-2.5 px-3 text-center font-mono text-blue-700 font-bold">${s.qty}</td>
            <td class="py-2.5 px-3 text-center font-mono">${s.passes}</td>
            <td class="py-2.5 px-4 text-right font-mono font-bold text-emerald-700">${s.length.toFixed(2)}</td>`;
        tbody.appendChild(tr);
    });
    const tot = document.createElement('tr');
    tot.className = 'bg-slate-100 font-extrabold';
    tot.innerHTML = `<td class="py-2.5 px-4" colspan="2">TOTAL</td><td class="py-2.5 px-3 text-center font-mono">${tc}</td><td class="py-2.5 px-3 text-center font-mono text-blue-700">${tq}</td><td class="py-2.5 px-3 text-center font-mono">${tp}</td><td class="py-2.5 px-4 text-right font-mono text-emerald-700">${tl.toFixed(2)}</td>`;
    tbody.appendChild(tot);
}

function fillSummaryTable(tbodyId, statsObj) {
    const tbody = document.getElementById(tbodyId);
    tbody.innerHTML = '';
    const keys = Object.keys(statsObj);
    if (keys.length === 0) { tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-400">No data</td></tr>`; return; }
    keys.forEach(k => {
        const s = statsObj[k];
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-2.5 px-4 font-bold text-slate-800">${esc(k)}</td>
            <td class="py-2.5 px-2 text-center font-mono">${s.count}</td>
            <td class="py-2.5 px-2 text-center font-mono text-blue-700 font-bold">${s.qty}</td>
            <td class="py-2.5 px-2 text-center font-mono">${s.passes}</td>
            <td class="py-2.5 px-4 text-right font-mono font-bold text-emerald-700">${s.length.toFixed(2)}</td>`;
        tbody.appendChild(tr);
    });
}

// ==========================================
// 9. EXCEL EXPORT  (source: 'all' | 'filtered' | 'report')
// ==========================================
function exportToExcel(source = 'all') {
    try {
        let data = jobEntries;
        if (source === 'filtered') data = getFilteredEntries();
        if (source === 'report') data = getReportEntries();
        if (data.length === 0) { showToast('No records available to export', 'error'); return; }

        const keys = Array.from(new Set(data.map(welderKey)));
        const single = keys.length === 1;
        const welderName = single ? keys[0].split('|')[0] : 'ALL WELDERS';
        const welderNo = single ? keys[0].split('|')[1] : '-';
        const months = Array.from(new Set(data.map(e => monthOf(e.date)))).filter(Boolean);
        const month = months.length === 1 ? MONTHS[parseInt(months[0], 10) - 1] : 'ALL';

        const borderThin = {
            top: { style: 'thin', color: { rgb: '94A3B8' } },
            bottom: { style: 'thin', color: { rgb: '94A3B8' } },
            left: { style: 'thin', color: { rgb: '94A3B8' } },
            right: { style: 'thin', color: { rgb: '94A3B8' } }
        };
        const borderThick = {
            top: { style: 'medium', color: { rgb: '0F172A' } },
            bottom: { style: 'medium', color: { rgb: '0F172A' } },
            left: { style: 'thin', color: { rgb: '0F172A' } },
            right: { style: 'thin', color: { rgb: '0F172A' } }
        };

        const titleStyle = {
            font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
            fill: { fgColor: { rgb: '0F172A' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: borderThick
        };
        const metaLabelStyle = {
            font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '334155' } },
            fill: { fgColor: { rgb: 'FEF3C7' } },
            alignment: { horizontal: 'left', vertical: 'center' },
            border: borderThin
        };
        const metaValStyle = {
            font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '0F172A' } },
            fill: { fgColor: { rgb: 'FFFBEB' } },
            alignment: { horizontal: 'left', vertical: 'center' },
            border: borderThin
        };
        const thStyle = {
            font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
            fill: { fgColor: { rgb: 'F59E0B' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: borderThick
        };
        const thRtStyle = { ...thStyle, fill: { fgColor: { rgb: '7DD3FC' } } };
        const thGalStyle = { ...thStyle, fill: { fgColor: { rgb: 'FDE68A' } } };

        const ws_rows = [
            [{ v: 'KRR ENGINEERING PVT LTD — JOB CARD FOR WELDERS', s: titleStyle }, ...Array(25).fill({ v: '', s: titleStyle })],
            [
                { v: 'WELDER NAME :', s: metaLabelStyle }, { v: welderName, s: metaValStyle }, { v: '', s: metaValStyle },
                { v: 'WELDER NO :', s: metaLabelStyle }, { v: welderNo, s: metaValStyle }, { v: '', s: metaValStyle },
                { v: 'MONTH :', s: metaLabelStyle }, { v: month, s: metaValStyle }, { v: '', s: metaValStyle },
                { v: 'TOTAL JOINTS :', s: metaLabelStyle }, { v: data.length, s: metaValStyle }, { v: '', s: metaValStyle },
                { v: 'DOC NO :', s: metaLabelStyle }, { v: 'KRR/QC/WJC-01', s: metaValStyle }, { v: '', s: metaValStyle }
            ],
            [
                ...['DATE', 'WELDER NAME', 'WELDER NO', 'WO MSN NO', 'MATERIAL GRADE', 'JOINT NO', 'PROCESS', 'ID (mm)', 'THICKNESS (mm)', 'QTY', 'WELD NO OF PASS', 'RUNING LENGTH (mm)', 'PRO.ENGG NAME', 'QC.WELD ENGG', 'REMARKS']
                    .map(h => ({ v: h, s: thStyle })),
                ...['START TIME', 'END TIME', 'DURATION', 'RT STATUS', 'RT1', 'RT2', 'RT3', 'RT4', 'RT REPORT NO', 'RT DATE']
                    .map(h => ({ v: h, s: thRtStyle })),
                { v: 'GALLON', s: thGalStyle }
            ]
        ];

        data.forEach((e, idx) => {
            const r = idx + 4;
            const len = Number(getRunningLength(e).toFixed(2));
            const isEven = idx % 2 === 1;
            const rowBg = isEven ? 'F8FAFC' : 'FFFFFF';
            const cellBase = (align = 'left', bold = false, bg = rowBg, numFmt = null, color = '0F172A') => ({
                font: { name: 'Calibri', sz: 10, bold, color: { rgb: color } },
                fill: { fgColor: { rgb: bg } },
                alignment: { horizontal: align, vertical: 'center' },
                border: borderThin,
                ...(numFmt ? { z: numFmt } : {})
            });

            const lenCell = String(e.jointNo || '').toUpperCase() === 'LS'
                ? { t: 'n', f: `${Number(e.lsLength) || 0}*K${r}`, v: len, s: cellBase('right', true, 'ECFDF5', '#,##0.00', '065F46') }
                : { t: 'n', f: `(H${r}+I${r}*2)*PI()*K${r}`, v: len, s: cellBase('right', true, 'ECFDF5', '#,##0.00', '065F46') };

            ws_rows.push([
                { v: e.date, s: cellBase('center') },
                { v: e.welderName, s: cellBase('left', true) },
                { v: e.welderNo, s: cellBase('center', true) },
                { v: e.woMsnNo, s: cellBase('center', true) },
                { v: e.materialGrade, s: cellBase('left') },
                { v: e.jointNo, s: cellBase('center', true, 'FEF3C7', null, '92400E') },
                { v: e.process, s: cellBase('center', true, 'E0F2FE', null, '075985') },
                { t: 'n', v: Number(e.innerDiameter), s: cellBase('right', false, rowBg, '#,##0') },
                { t: 'n', v: Number(e.thickness), s: cellBase('right', false, rowBg, '#,##0.0') },
                { t: 'n', v: qtyOf(e), s: cellBase('center', true, rowBg, '#,##0') },
                { t: 'n', v: Number(e.weldPasses), s: cellBase('center', true, rowBg, '#,##0') },
                lenCell,
                { v: e.proEnggName || '', s: cellBase('center') },
                { v: e.qcWeldEngg || '', s: cellBase('center') },
                { v: e.remarks || '', s: cellBase('left') },
                { v: fmt12(e.startTime), s: cellBase('center') },
                { v: fmt12(e.endTime), s: cellBase('center') },
                { v: calcDuration(e.startTime, e.endTime), s: cellBase('center', true, 'E0F2FE', null, '075985') },
                { v: normRt(e.rtStatus), s: cellBase('center', true) },
                { v: normRtRound(e.rt1), s: cellBase('center', true) },
                { v: normRtRound(e.rt2), s: cellBase('center', true) },
                { v: normRtRound(e.rt3), s: cellBase('center', true) },
                { v: normRtRound(e.rt4), s: cellBase('center', true) },
                { v: e.rtReportNo || '', s: cellBase('center') },
                { v: e.rtDate || '', s: cellBase('center') },
                { v: e.gallon || '', s: cellBase('center', true, 'FEF3C7', null, '92400E') }
            ]);
        });

        const last = data.length + 3;
        const sumQty = data.reduce((a, c) => a + qtyOf(c), 0);
        const sumPass = data.reduce((a, c) => a + (Number(c.weldPasses) || 0), 0);
        const sumLen = data.reduce((a, c) => a + getRunningLength(c), 0);
        const totStyle = (align = 'right', numFmt = null) => ({
            font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
            fill: { fgColor: { rgb: '0F172A' } },
            alignment: { horizontal: align, vertical: 'center' },
            border: borderThick,
            ...(numFmt ? { z: numFmt } : {})
        });

        ws_rows.push([
            ...Array(8).fill({ v: '', s: totStyle('right') }),
            { v: 'TOTAL', s: totStyle('right') },
            { t: 'n', f: `SUM(J4:J${last})`, v: sumQty, s: totStyle('center', '#,##0') },
            { t: 'n', f: `SUM(K4:K${last})`, v: sumPass, s: totStyle('center', '#,##0') },
            { t: 'n', f: `SUM(L4:L${last})`, v: Number(sumLen.toFixed(2)), s: { ...totStyle('right', '#,##0.00'), fill: { fgColor: { rgb: '065F46' } } } },
            ...Array(14).fill({ v: '', s: totStyle('left') })
        ]);

        ws_rows.push([]);
        ws_rows.push([
            { v: 'PREPARED BY (WELDER): ___________________', s: { font: { bold: true, sz: 10 } } }, '', '', '', '',
            { v: 'VERIFIED BY (PRO. ENGG): ___________________', s: { font: { bold: true, sz: 10 } } }, '', '', '', '',
            { v: 'APPROVED BY (QC. WELD ENGG): ___________________', s: { font: { bold: true, sz: 10 } } }
        ]);

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(ws_rows);
        ws['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 25 } },
            { s: { r: 1, c: 1 }, e: { r: 1, c: 2 } },
            { s: { r: 1, c: 4 }, e: { r: 1, c: 5 } },
            { s: { r: 1, c: 7 }, e: { r: 1, c: 8 } },
            { s: { r: 1, c: 10 }, e: { r: 1, c: 11 } },
            { s: { r: 1, c: 13 }, e: { r: 1, c: 14 } }
        ];
        ws['!rows'] = [{ hpt: 30 }, { hpt: 22 }, { hpt: 26 }, ...data.map(() => ({ hpt: 20 })), { hpt: 24 }];
        ws['!cols'] = [13, 18, 13, 14, 20, 11, 11, 11, 14, 9, 16, 20, 17, 17, 22, 12, 12, 12, 14, 8, 8, 8, 8, 16, 13, 12].map(w => ({ wch: w }));
        ws['!pageSetup'] = { orientation: 'landscape', paperSize: 9, fitToWidth: 1, fitToHeight: 0 };
        ws['!sheetPr'] = { pageSetUpPr: { fitToPage: true } };
        XLSX.utils.book_append_sheet(wb, ws, 'WELDER JOB CARD');

        const stats = {};
        data.forEach(e => {
            const k = welderKey(e);
            if (!stats[k]) stats[k] = { j: 0, q: 0, p: 0, l: 0 };
            stats[k].j++; stats[k].q += qtyOf(e); stats[k].p += Number(e.weldPasses) || 0;
            stats[k].l += getRunningLength(e);
        });
        const sumRows = [
            [{ v: 'KRR ENGINEERING PVT LTD — WELDER PERFORMANCE SUMMARY', s: titleStyle }, ...Array(5).fill({ v: '', s: titleStyle })],
            ['WELDER NAME', 'WELDER NO', 'TOTAL JOINTS', 'TOTAL QTY', 'TOTAL PASSES', 'TOTAL RUNNING LENGTH (mm)'].map(h => ({ v: h, s: thStyle }))
        ];
        Object.keys(stats).sort().forEach((k, i) => {
            const [n, no] = k.split('|'); const s = stats[k];
            const bg = i % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
            const cs = (al, b = false, fmt = null) => ({ font: { name: 'Calibri', sz: 10, bold: b }, fill: { fgColor: { rgb: bg } }, alignment: { horizontal: al, vertical: 'center' }, border: borderThin, ...(fmt ? { z: fmt } : {}) });
            sumRows.push([
                { v: n, s: cs('left', true) },
                { v: no, s: cs('center', true) },
                { t: 'n', v: s.j, s: cs('center', false, '#,##0') },
                { t: 'n', v: s.q, s: cs('center', true, '#,##0') },
                { t: 'n', v: s.p, s: cs('center', false, '#,##0') },
                { t: 'n', v: Number(s.l.toFixed(2)), s: { ...cs('right', true, '#,##0.00'), fill: { fgColor: { rgb: 'ECFDF5' } }, font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '065F46' } } } }
            ]);
        });
        const ws2 = XLSX.utils.aoa_to_sheet(sumRows);
        ws2['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];
        ws2['!rows'] = [{ hpt: 28 }, { hpt: 24 }, ...Object.keys(stats).map(() => ({ hpt: 20 }))];
        ws2['!cols'] = [22, 14, 15, 14, 15, 26].map(w => ({ wch: w }));
        XLSX.utils.book_append_sheet(wb, ws2, 'WELDER SUMMARY');

        const fileName = `WELDER_JOB_CARD_${single ? welderNo : 'ALL'}_${month}.xlsx`;
        XLSX.writeFile(wb, fileName);
        showToast(`Downloaded Styled Excel: ${fileName}`);
    } catch (err) {
        console.error('Excel export failed:', err);
        showToast('Failed to generate Excel file', 'error');
    }
}

// ==========================================
// 10. EXCEL IMPORT (rows are ADDED to existing entries)
// ==========================================
function timeFromCell(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') {
        const total = Math.round((v % 1) * 1440);
        return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }
    const m = String(v).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/);
    if (!m) return '';
    let h = parseInt(m[1], 10);
    if (m[3]) { const pm = m[3].toUpperCase() === 'PM'; h = h % 12; if (pm) h += 12; }
    return `${String(h).padStart(2, '0')}:${m[2]}`;
}
function dateFromCell(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') {
        const p = XLSX.SSF.parse_date_code(v);
        return p ? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` : '';
    }
    return String(v).trim();
}

function handleExcelImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
        try {
            const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });

            let headerIdx = rows.findIndex(r => r.some(c => String(c).toUpperCase().includes('WO MSN')));
            if (headerIdx === -1) { showToast('Header row (WO MSN NO) not found', 'error'); return; }
            const hdr = rows[headerIdx].map(c => String(c).trim().toUpperCase());
            const col = (...names) => hdr.findIndex(h => names.some(n => h === n || (n.length > 3 && h.includes(n))));
            const c = {
                date: hdr.findIndex(h => h === 'DATE'), wName: col('WELDER NAME'), wNo: col('WELDER NO'), wo: col('WO MSN'),
                mat: col('MATERIAL'), joint: col('JOINT'), proc: col('PROCESS'), id: hdr.findIndex(h => h === 'ID' || h === 'ID (MM)'),
                thk: col('THICK'), qty: col('QTY'), pass: col('PASS'), len: col('RUNING LENGTH', 'RUNNING LENGTH'), pro: col('PRO.ENGG'), qc: col('QC.WELD'), rem: col('REMARKS'),
                start: col('START TIME'), end: col('END TIME'), rtStatus: col('RT STATUS'), rt1: col('RT1'), rt2: col('RT2'), rt3: col('RT3'), rt4: col('RT4'), rtReport: col('RT REPORT'), rtDate: col('RT DATE'),
                gallon: col('GALLON')
            };
            if (c.date === -1) c.date = col('DATE');

            let fbName = DEFAULT_WELDER_NAME, fbNo = DEFAULT_WELDER_NO;
            for (let i = 0; i < headerIdx; i++) {
                const cells = rows[i].map(x => String(x).trim());
                const a = cells.findIndex(x => x.toUpperCase().includes('WELDER NAME'));
                if (a !== -1 && cells[a + 1]) fbName = cells[a + 1].toUpperCase();
                const b = cells.findIndex(x => x.toUpperCase().includes('WELDER NO'));
                if (b !== -1 && cells[b + 1]) fbNo = cells[b + 1].toUpperCase();
            }

            const get = (r, i) => (i >= 0 ? r[i] : '');
            const imported = [];
            for (let i = headerIdx + 1; i < rows.length; i++) {
                const r = rows[i];
                const wo = String(get(r, c.wo) || '').trim();
                const idNum = parseFloat(get(r, c.id));
                const thkNum = parseFloat(get(r, c.thk));
                if (!wo || isNaN(idNum) || isNaN(thkNum)) continue;

                const dateStr = dateFromCell(get(r, c.date)) || new Date().toISOString().slice(0, 10);

                imported.push({
                    id: 'imp-' + Date.now() + '-' + i,
                    date: dateStr,
                    welderName: String(get(r, c.wName) || fbName).trim().toUpperCase(),
                    welderNo: String(get(r, c.wNo) || fbNo).trim().toUpperCase(),
                    woMsnNo: wo.toUpperCase(),
                    materialGrade: String(get(r, c.mat) || 'IS 2062 E250A').trim().toUpperCase(),
                    jointNo: String(get(r, c.joint) || 'B1').trim().toUpperCase(),
                    process: String(get(r, c.proc) || 'GTAW').trim().toUpperCase(),
                    innerDiameter: idNum,
                    thickness: thkNum,
                    qty: parseInt(get(r, c.qty), 10) || 1,
                    weldPasses: parseInt(get(r, c.pass), 10) || 1,
                    lsLength: String(get(r, c.joint) || '').trim().toUpperCase() === 'LS' ? ((parseFloat(get(r, c.len)) || 0) / (parseInt(get(r, c.pass), 10) || 1)) : 0,
                    gallon: String(get(r, c.gallon) || '').trim().toUpperCase(),
                    proEnggName: String(get(r, c.pro) || '').trim().toUpperCase(),
                    qcWeldEngg: String(get(r, c.qc) || '').trim().toUpperCase(),
                    remarks: String(get(r, c.rem) || '').trim(),
                    startTime: timeFromCell(get(r, c.start)),
                    endTime: timeFromCell(get(r, c.end)),
                    rtStatus: normRt(get(r, c.rtStatus)) || 'Pending',
                    rt1: normRtRound(get(r, c.rt1)), rt2: normRtRound(get(r, c.rt2)), rt3: normRtRound(get(r, c.rt3)), rt4: normRtRound(get(r, c.rt4)),
                    rtReportNo: String(get(r, c.rtReport) || '').trim().toUpperCase(),
                    rtDate: dateFromCell(get(r, c.rtDate))
                });
            }

            if (imported.length > 0) {
                jobEntries = imported.concat(jobEntries);
                saveEntriesToStorage();
                refreshAllViews();
                showToast(`Imported ${imported.length} job card entries`);
            } else {
                showToast('No valid data rows found in the Excel file', 'error');
            }
        } catch (err) {
            console.error('Excel import error:', err);
            showToast('Error reading Excel file. Please verify format.', 'error');
        }
        event.target.value = '';
    };
    reader.readAsArrayBuffer(file);
}

// ==========================================
// CLOUD API + EMAIL CONFIG LAYER
// ==========================================
const STORAGE_KEY_API_CFG = 'krr_api_config_v1';
const STORAGE_KEY_EMAIL_CFG = 'krr_email_config_v1';

function getApiConfig() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_API_CFG)) || {
            endpoint: '', // e.g., https://script.google.com/macros/s/.../exec or https://api.example.com/jobs
            apiKey: '',
            autoSync: false
        };
    } catch {
        return { endpoint: '', apiKey: '', autoSync: false };
    }
}

function getEmailConfig() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_EMAIL_CFG)) || {
            primaryEmail: '',
            secondaryEmail: ''
        };
    } catch {
        return { primaryEmail: '', secondaryEmail: '' };
    }
}

function saveApiAndEmailSettings(event) {
    event.preventDefault();
    const apiCfg = {
        endpoint: document.getElementById('cfg-api-endpoint').value.trim(),
        apiKey: document.getElementById('cfg-api-key').value.trim(),
        autoSync: document.getElementById('cfg-api-autosync').checked
    };
    const emailCfg = {
        primaryEmail: document.getElementById('cfg-email-primary').value.trim(),
        secondaryEmail: document.getElementById('cfg-email-secondary').value.trim()
    };
    localStorage.setItem(STORAGE_KEY_API_CFG, JSON.stringify(apiCfg));
    localStorage.setItem(STORAGE_KEY_EMAIL_CFG, JSON.stringify(emailCfg));
    showToast('API storage & email IDs saved');
}

function loadSettingsUI() {
    const api = getApiConfig();
    const emails = getEmailConfig();
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('cfg-api-endpoint', api.endpoint);
    setVal('cfg-api-key', api.apiKey);
    const chk = document.getElementById('cfg-api-autosync');
    if (chk) chk.checked = Boolean(api.autoSync);
    setVal('cfg-email-primary', emails.primaryEmail);
    setVal('cfg-email-secondary', emails.secondaryEmail);
}

async function syncWithApi(direction = 'push') {
    const { endpoint, apiKey } = getApiConfig();
    if (!endpoint) {
        showToast('Add an API Endpoint URL first (stored locally for now)', 'error');
        return;
    }
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    try {
        if (direction === 'pull') {
            const res = await fetch(endpoint, { headers });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const rows = Array.isArray(data) ? data : data.entries;
            if (!Array.isArray(rows)) throw new Error('Invalid API response format');
            jobEntries = rows;
            localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(jobEntries));
            refreshAllViews();
            showToast(`Pulled ${rows.length} entries from API`);
            return;
        }

        const emails = getEmailConfig();
        const res = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                action: 'sync_entries',
                emails,
                entries: jobEntries
            })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showToast('Synced entries & email recipients to API');
    } catch (err) {
        console.error('API sync error:', err);
        showToast(`API sync failed: ${err.message}`, 'error');
    }
}

function emailReportSummary() {
    const { primaryEmail, secondaryEmail } = getEmailConfig();
    const to = [primaryEmail, secondaryEmail].filter(Boolean).join(',');
    const subject = encodeURIComponent('KRR Engineering — Welder Job Card Report');
    const body = encodeURIComponent(
        `Total Entries: ${jobEntries.length}\n` +
        `Primary QC Email: ${primaryEmail || '-'}\n` +
        `Backup Email: ${secondaryEmail || '-'}`
    );
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${subject}&body=${body}`;
}

// Wrap saveEntriesToStorage to also push if autoSync is enabled
const _origSaveEntries = saveEntriesToStorage;
saveEntriesToStorage = function () {
    _origSaveEntries();
    if (getApiConfig().autoSync) {
        syncWithApi('push');
    }
};