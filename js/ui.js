/**
 * UI Controller and Rendering Module
 */

import { formatRupiah, formatFriendlyDate, calculatePercentageChange } from './utils.js';
import { CATEGORIES } from './storage.js';

function summarizeTransactions(transactions) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  transactions.forEach(t => {
    const amt = Number(t.amount);
    if (t.type === 'income') {
      income += amt;
      incomeCount++;
    } else {
      expense += amt;
      expenseCount++;
    }
  });

  return { income, expense, balance: income - expense, incomeCount, expenseCount };
}

function formatDeltaBadge(current, previous, label, invertColors = false) {
  const change = calculatePercentageChange(current, previous);
  if (!change) return '';

  const formattedVal = Number.isInteger(change.value)
    ? String(change.value)
    : change.value.toFixed(1).replace('.', ',');

  if (change.direction === 'neutral') {
    return `<span class="stat-delta neutral">0% ${label}</span>`;
  }

  const isUp = change.direction === 'up';
  const arrow = isUp ? '▲' : '▼';
  const sign = isUp ? '+' : '-';
  const isPositive = invertColors ? !isUp : isUp;
  const toneClass = isPositive ? 'positive' : 'negative';

  return `<span class="stat-delta ${toneClass}">${arrow} ${sign}${formattedVal}% ${label}</span>`;
}

export function updateStats(transactions, mode, comparison = null) {
  const { income, expense, balance, incomeCount, expenseCount } = summarizeTransactions(transactions);

  const elBalance = document.getElementById('totalBalance');
  const elIncome = document.getElementById('totalIncome');
  const elExpense = document.getElementById('totalExpense');

  const elIncomeCount = document.getElementById('incomeCount');
  const elExpenseCount = document.getElementById('expenseCount');
  const elBalanceSub = document.getElementById('balanceSubtext');

  if (elBalance) elBalance.textContent = formatRupiah(balance);
  if (elIncome) elIncome.textContent = formatRupiah(income);
  if (elExpense) elExpense.textContent = formatRupiah(expense);

  let balanceDelta = '';
  let incomeDelta = '';
  let expenseDelta = '';

  if (comparison) {
    const prev = summarizeTransactions(comparison.transactions);
    balanceDelta = formatDeltaBadge(balance, prev.balance, comparison.label, false);
    incomeDelta = formatDeltaBadge(income, prev.income, comparison.label, false);
    expenseDelta = formatDeltaBadge(expense, prev.expense, comparison.label, true);
  }

  if (elIncomeCount) {
    elIncomeCount.innerHTML = `<span>${incomeCount} transaksi masuk</span>${incomeDelta}`;
  }
  if (elExpenseCount) {
    elExpenseCount.innerHTML = `<span>${expenseCount} transaksi keluar</span>${expenseDelta}`;
  }
  if (elBalanceSub) {
    const baseText = mode === 'weekly' ? 'Saldo periode minggu ini' : 'Akumulasi seluruh transaksi';
    elBalanceSub.innerHTML = `<span>${baseText}</span>${balanceDelta}`;
  }
}

export function renderTransactionsList(transactions, onDeleteCallback) {
  const container = document.getElementById('transactionsList');
  if (!container) return;

  if (transactions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📂</div>
        <p>Belum ada catatan transaksi pada tampilan ini.</p>
        <span style="font-size: 0.8rem; color: var(--text-sub);">Klik tombol "+ Tambah Transaksi" untuk memulai.</span>
      </div>
    `;
    return;
  }

  // Find category icon & label
  const allCategories = [...CATEGORIES.income, ...CATEGORIES.expense];
  const catMap = {};
  allCategories.forEach(c => {
    catMap[c.id] = c;
  });

  container.innerHTML = transactions.map(tx => {
    const isIncome = tx.type === 'income';
    const cat = catMap[tx.category] || { label: tx.category, icon: isIncome ? '📥' : '📤' };
    const sign = isIncome ? '+' : '-';
    const amountClass = isIncome ? 'income' : 'expense';
    const iconClass = isIncome ? 'tx-icon-income' : 'tx-icon-expense';

    return `
      <div class="tx-item" data-id="${tx.id}">
        <div class="tx-left">
          <div class="tx-icon-circle ${iconClass}">
            ${cat.icon}
          </div>
          <div class="tx-info">
            <span class="tx-desc">${escapeHtml(tx.description)}</span>
            <div class="tx-meta">
              <span class="tx-tag">${escapeHtml(cat.label)}</span>
              <span>•</span>
              <span>${formatFriendlyDate(tx.date)}</span>
            </div>
          </div>
        </div>

        <div class="tx-right">
          <div class="tx-amount ${amountClass}">
            ${sign} ${formatRupiah(tx.amount)}
          </div>
          <button class="btn-delete-tx" data-id="${tx.id}" title="Hapus Transaksi">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Attach delete handlers
  const deleteButtons = container.querySelectorAll('.btn-delete-tx');
  deleteButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = btn.dataset.id;
      if (confirm('Yakin ingin menghapus transaksi ini?')) {
        onDeleteCallback(id);
      }
    });
  });
}

export function renderPagination({ currentPage, totalItems, itemsPerPage, onPageChange }) {
  const container = document.getElementById('paginationControls');
  if (!container) return;

  const totalPages = Math.ceil(totalItems / itemsPerPage);
  if (totalItems === 0 || totalPages <= 1) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  container.classList.remove('hidden');

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const pages = getVisiblePages(currentPage, totalPages);

  container.innerHTML = `
    <div class="pagination-info">
      Menampilkan <strong>${startItem}–${endItem}</strong> dari <strong>${totalItems}</strong> transaksi
    </div>
    <div class="pagination-buttons">
      <button
        type="button"
        class="page-btn page-nav"
        data-page="${currentPage - 1}"
        ${currentPage === 1 ? 'disabled' : ''}
        aria-label="Halaman sebelumnya"
        title="Halaman sebelumnya"
      >
        ‹
      </button>
      <div class="page-numbers">
        ${pages.map(p => {
          if (p === '...') {
            return `<span class="page-ellipsis">…</span>`;
          }
          const isActive = p === currentPage;
          return `
            <button
              type="button"
              class="page-btn ${isActive ? 'active' : ''}"
              data-page="${p}"
              ${isActive ? 'aria-current="page"' : ''}
            >
              ${p}
            </button>
          `;
        }).join('')}
      </div>
      <button
        type="button"
        class="page-btn page-nav"
        data-page="${currentPage + 1}"
        ${currentPage === totalPages ? 'disabled' : ''}
        aria-label="Halaman berikutnya"
        title="Halaman berikutnya"
      >
        ›
      </button>
    </div>
  `;

  container.querySelectorAll('.page-btn[data-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const targetPage = parseInt(btn.dataset.page, 10);
      if (!Number.isNaN(targetPage) && targetPage !== currentPage) {
        onPageChange(targetPage);
      }
    });
  });
}

function getVisiblePages(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  if (current > 3) pages.push('...');

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

export function populateCategoryDropdown(type) {
  const catSelect = document.getElementById('txCategory');
  const filterCat = document.getElementById('filterCategory');
  if (!catSelect) return;

  const categories = CATEGORIES[type] || [];
  catSelect.innerHTML = categories.map(c => 
    `<option value="${c.id}">${c.icon} ${c.label}</option>`
  ).join('');

  if (filterCat) {
    const all = [...CATEGORIES.income, ...CATEGORIES.expense];
    const unique = [];
    const seen = new Set();
    all.forEach(c => {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        unique.push(c);
      }
    });
    const currentVal = filterCat.value;
    filterCat.innerHTML = `<option value="all">Semua Kategori</option>` +
      unique.map(c => `<option value="${c.id}">${c.icon} ${c.label}</option>`).join('');
    filterCat.value = currentVal;
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
