/**
 * Calendar Module
 * Renders an interactive monthly calendar with income/expense ratio rings.
 */

import { formatRupiah, formatFriendlyDate } from './utils.js';
import { CATEGORIES } from './storage.js';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth(); // 0-indexed
let selectedDateStr = null;
let getTransactionsFn = () => [];

/**
 * Initialize calendar modal listeners and state.
 */
export function initCalendar({ getTransactions }) {
  getTransactionsFn = getTransactions;

  const btnOpen = document.getElementById('btnOpenCalendar');
  const modal = document.getElementById('calendarModal');
  const btnClose = document.getElementById('btnCloseCalendar');
  const btnPrev = document.getElementById('btnCalPrev');
  const btnNext = document.getElementById('btnCalNext');
  const btnToday = document.getElementById('btnCalToday');

  if (!btnOpen || !modal) return;

  btnOpen.addEventListener('click', () => {
    const now = new Date();
    calYear = now.getFullYear();
    calMonth = now.getMonth();
    selectedDateStr = toLocalDateStr(now);
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    renderCalendar();
  });

  const closeModal = () => {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  };

  if (btnClose) btnClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      calMonth--;
      if (calMonth < 0) {
        calMonth = 11;
        calYear--;
      }
      selectedDateStr = null;
      renderCalendar();
    });
  }

  if (btnNext) {
    btnNext.addEventListener('click', () => {
      calMonth++;
      if (calMonth > 11) {
        calMonth = 0;
        calYear++;
      }
      selectedDateStr = null;
      renderCalendar();
    });
  }

  if (btnToday) {
    btnToday.addEventListener('click', () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      selectedDateStr = toLocalDateStr(now);
      renderCalendar();
    });
  }
}

function toLocalDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Group transactions by YYYY-MM-DD with income & expense totals.
 */
function groupTransactionsByDate(transactions) {
  const map = {};
  transactions.forEach(tx => {
    if (!tx.date) return;
    if (!map[tx.date]) {
      map[tx.date] = { income: 0, expense: 0, items: [] };
    }
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      map[tx.date].income += amt;
    } else {
      map[tx.date].expense += amt;
    }
    map[tx.date].items.push(tx);
  });
  return map;
}

/**
 * Render the monthly calendar grid and selected day details.
 */
function renderCalendar() {
  const titleEl = document.getElementById('calMonthTitle');
  const gridEl = document.getElementById('calGrid');
  if (!titleEl || !gridEl) return;

  titleEl.textContent = `${MONTH_NAMES[calMonth]} ${calYear}`;

  const transactions = getTransactionsFn();
  const dateMap = groupTransactionsByDate(transactions);
  const todayStr = toLocalDateStr(new Date());

  const firstDay = new Date(calYear, calMonth, 1);
  // Convert JS Sunday=0..Saturday=6 to Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  let html = WEEKDAYS.map(d => `<div class="cal-weekday">${d}</div>`).join('');

  // Empty cells before day 1
  for (let i = 0; i < startOffset; i++) {
    html += `<div class="cal-day empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const data = dateMap[dateStr];
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedDateStr;

    let ringSvg = '';
    let hasDataClass = '';

    if (data && (data.income > 0 || data.expense > 0)) {
      hasDataClass = 'has-data';
      const r = 19;
      const c = 2 * Math.PI * r; // ~119.38
      const total = data.income + data.expense;

      if (data.income > 0 && data.expense === 0) {
        ringSvg = `
          <svg class="cal-ring-svg" viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--income)" stroke-width="3.5" />
          </svg>
        `;
      } else if (data.expense > 0 && data.income === 0) {
        ringSvg = `
          <svg class="cal-ring-svg" viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--expense)" stroke-width="3.5" />
          </svg>
        `;
      } else {
        const gap = 7; // Space for rounded caps + visible separation
        const usable = c - gap * 2;
        const incomeLen = Math.max(4, (data.income / total) * usable);
        const expenseLen = Math.max(4, usable - incomeLen);
        const expenseOffset = -(incomeLen + gap);

        ringSvg = `
          <svg class="cal-ring-svg" viewBox="0 0 44 44" aria-hidden="true">
            <circle
              cx="22" cy="22" r="${r}" fill="none"
              stroke="var(--income)" stroke-width="3.5" stroke-linecap="round"
              stroke-dasharray="${incomeLen.toFixed(2)} ${c.toFixed(2)}"
              transform="rotate(-90 22 22)"
            />
            <circle
              cx="22" cy="22" r="${r}" fill="none"
              stroke="var(--expense)" stroke-width="3.5" stroke-linecap="round"
              stroke-dasharray="${expenseLen.toFixed(2)} ${c.toFixed(2)}"
              stroke-dashoffset="${expenseOffset.toFixed(2)}"
              transform="rotate(-90 22 22)"
            />
          </svg>
        `;
      }
    }

    html += `
      <button
        type="button"
        class="cal-day ${hasDataClass} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
        data-date="${dateStr}"
        aria-label="Tanggal ${day} ${MONTH_NAMES[calMonth]} ${calYear}"
      >
        <span class="cal-day-ring">
          ${ringSvg}
          <span class="cal-day-inner">${day}</span>
        </span>
      </button>
    `;
  }

  gridEl.innerHTML = html;

  gridEl.querySelectorAll('.cal-day[data-date]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedDateStr = btn.dataset.date;
      renderCalendar();
    });
  });

  renderSelectedDayDetails(dateMap);
}

function renderSelectedDayDetails(dateMap) {
  const detailsEl = document.getElementById('calDayDetails');
  if (!detailsEl) return;

  if (!selectedDateStr) {
    detailsEl.innerHTML = `<p class="cal-empty-hint">Pilih tanggal untuk melihat rincian transaksi.</p>`;
    return;
  }

  const data = dateMap[selectedDateStr];
  const friendlyDate = formatFriendlyDate(selectedDateStr);

  if (!data || data.items.length === 0) {
    detailsEl.innerHTML = `
      <div class="cal-details-header">
        <strong>${friendlyDate}</strong>
      </div>
      <p class="cal-empty-hint">Belum ada transaksi tercatat pada tanggal ini.</p>
    `;
    return;
  }

  const allCategories = [...CATEGORIES.income, ...CATEGORIES.expense];
  const catMap = {};
  allCategories.forEach(c => { catMap[c.id] = c; });

  detailsEl.innerHTML = `
    <div class="cal-details-header">
      <strong>${friendlyDate}</strong>
      <div class="cal-details-summary">
        ${data.income > 0 ? `<span class="cal-sum-income">+${formatRupiah(data.income)}</span>` : ''}
        ${data.expense > 0 ? `<span class="cal-sum-expense">-${formatRupiah(data.expense)}</span>` : ''}
      </div>
    </div>
    <div class="cal-details-list">
      ${data.items.map(tx => {
        const isIncome = tx.type === 'income';
        const cat = catMap[tx.category] || { label: tx.category, icon: isIncome ? '📥' : '📤' };
        return `
          <div class="cal-tx-row">
            <div class="cal-tx-left">
              <span class="cal-tx-icon">${cat.icon}</span>
              <div>
                <div class="cal-tx-desc">${escapeHtml(tx.description)}</div>
                <div class="cal-tx-cat">${escapeHtml(cat.label)}</div>
              </div>
            </div>
            <div class="cal-tx-amt ${isIncome ? 'income' : 'expense'}">
              ${isIncome ? '+' : '-'} ${formatRupiah(tx.amount)}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
