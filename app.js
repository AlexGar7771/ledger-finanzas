// =========================================================
// 1. CONFIGURACIÓN SUPABASE Y VARIABLES GLOBALES
// =========================================================
const SUPABASE_URL = "https://udwtfwicbwpdbxefnmth.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_S582CVeyAW6QzN_5RwTXRA_cFBxQloI";

if (SUPABASE_URL) localStorage.setItem('SUPABASE_URL', SUPABASE_URL);
if (SUPABASE_ANON_KEY) localStorage.setItem('SUPABASE_ANON_KEY', SUPABASE_ANON_KEY);

const supabaseClient = (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const T_CUENTAS = 'cuentas';
const T_MOVS = 'movimientos';
const T_CUOTAS = 'cuotas';
const T_FIJOS = 'fijos';

const FREEZE_STORAGE_KEY = 'ledger_v2_frozen_purchases';
let privacyMode = false;
let selectedSalaryFocusCardId = 'ALL_CUTS';
let purchaseAdvisorAmount = '';
let purchaseAdvisorCurrency = 'GTQ';
let purchaseAdvisorConcept = '';

// =========================================================
// 2. HELPERS DE UI, TOASTS, CONFIRMACIÓN Y NAVEGACIÓN MÓVIL
// =========================================================
function showToast(message, type = 'good') {
  let container = document.getElementById('proToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'proToastContainer';
    container.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;width:92vw;max-width:420px;pointer-events:none;';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  const border = type === 'warn' ? '#f59e0b' : (type === 'danger' ? '#ef4444' : '#10b981');
  toast.style.cssText = `background:#111520;color:#f3f4f6;border:1px solid #262c3d;border-left:4px solid ${border};padding:10px 14px;border-radius:10px;font-size:0.84rem;box-shadow:0 10px 25px rgba(0,0,0,0.55);transition:opacity 0.25s ease;`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}

function showDarkConfirm(message, onConfirm) {
  let dlg = document.getElementById('proConfirmDialog');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'proConfirmDialog';
    document.body.appendChild(dlg);
  }
  dlg.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px;color:#f3f4f6;">
      <strong style="font-size:0.98rem;">Confirmar acción</strong>
      <p style="margin:0;font-size:0.86rem;color:#d1d5db;line-height:1.45;">${message}</p>
      <div class="modal-actions" style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-ghost btn-sm" id="proConfirmCancel">Cancelar</button>
        <button type="button" class="btn btn-primary btn-sm" id="proConfirmOk">Confirmar</button>
      </div>
    </div>
  `;
  dlg.showModal();
  document.getElementById('proConfirmCancel').onclick = () => dlg.close();
  document.getElementById('proConfirmOk').onclick = () => {
    dlg.close();
    if (typeof onConfirm === 'function') onConfirm();
  };
}

function findViewIdByKeyword(keywords = []) {
  const sections = Array.from(document.querySelectorAll('.view-section'));
  for (const sec of sections) {
    const hay = `${sec.id} ${sec.dataset.title || ''}`.toLowerCase();
    if (keywords.some(k => hay.includes(k.toLowerCase()))) return sec.id;
  }
  return null;
}

function findCardBoxByHeadingText(text) {
  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, strong, .panel-title'));
  const match = headings.find(el => el.textContent && el.textContent.trim().includes(text));
  return match ? (match.closest('.panel, .card, section, div') || match.parentElement) : null;
}

function cleanHeaderElements() {
  const header = document.querySelector('header, .topbar, .app-header, .top-bar');
  if (!header) return;

  header.querySelectorAll('div, span, button, a').forEach(el => {
    if (el.id === 'btnNewTx' || el.id === 'syncStatusBtn' || el.id === 'proPrivacyBtn') return;
    if (el.closest('#btnNewTx') || el.closest('#syncStatusBtn')) return;
    const txt = (el.textContent || '').trim();
    if (
      (txt.includes('Sueldo') && txt.length < 45) ||
      (/^Q\/\s*\d+/.test(txt) && txt.length < 45)
    ) {
      el.style.display = 'none';
    }
  });

  const newTxBtn = document.getElementById('btnNewTx');
  if (newTxBtn) {
    newTxBtn.style.display = 'inline-flex';
    newTxBtn.style.alignItems = 'center';
    newTxBtn.style.justifyContent = 'center';
    newTxBtn.style.whiteSpace = 'nowrap';
    newTxBtn.style.padding = '7px 11px';
    newTxBtn.style.fontSize = '0.8rem';
    newTxBtn.style.flexShrink = '0';
    if (window.innerWidth <= 520) {
      newTxBtn.textContent = '+ Consumo';
    }
  }
}

function setupHeaderControls() {
  const header = document.querySelector('header, .topbar, .app-header, .top-bar');
  if (!header) return;
  cleanHeaderElements();

  if (document.getElementById('proPrivacyBtn')) return;
  const targetGroup = header.querySelector('.header-actions, .topbar-actions') || header;
  const btn = document.createElement('button');
  btn.id = 'proPrivacyBtn';
  btn.type = 'button';
  btn.className = 'btn btn-ghost btn-sm';
  btn.style.cssText = 'padding:6px 8px; flex-shrink:0;';
  btn.textContent = '👁';
  btn.title = 'Ocultar / mostrar montos';
  btn.onclick = () => {
    privacyMode = !privacyMode;
    btn.textContent = privacyMode ? '🙈' : '👁';
    renderAll();
  };
  targetGroup.appendChild(btn);
}

function buildProMobileNavigation() {
  const oldFab = document.getElementById('proFabAddTx');
  if (oldFab) oldFab.remove();

  document.querySelectorAll('.mobile-nav, .bottom-nav, .mob-tabs').forEach(el => {
    if (el.id !== 'proMobileDock') el.remove();
  });

  if (document.getElementById('proMobileDock')) return;

  const homeId = findViewIdByKeyword(['resumen', 'home', 'inicio']) || 'viewHome';
  const cuentasId = findViewIdByKeyword(['cuenta', 'tarjeta']) || 'viewAccounts';
  const pagosId = findViewIdByKeyword(['pago']) || 'viewPagos';
  const cuotasId = findViewIdByKeyword(['cuota']) || 'viewCuotas';
  const histId = findViewIdByKeyword(['historial', 'mov']) || 'viewHistory';

  const tabs = [
    { view: homeId, icon: '🏠', label: 'Inicio' },
    { view: cuentasId, icon: '💳', label: 'Cuentas' },
    { view: pagosId, icon: '⚖️', label: 'Cuadre', badgeId: 'dockPagosBadge' },
    { view: cuotasId, icon: '🔄', label: 'Fijos' },
    { view: histId, icon: '📜', label: 'Historial' }
  ];

  const dock = document.createElement('nav');
  dock.id = 'proMobileDock';
  dock.innerHTML = tabs.map((t, i) => `
    <button type="button" class="pro-dock-btn ${i === 0 ? 'active' : ''}" data-view="${t.view}">
      <span class="dock-icon">${t.icon}${t.badgeId ? `<span class="dock-badge" id="${t.badgeId}">0</span>` : ''}</span>
      <span class="dock-label">${t.label}</span>
    </button>
  `).join('');

  dock.querySelectorAll('.pro-dock-btn').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.body.appendChild(dock);
}

function injectQuickExpenseChips() {
  const notaEl = document.getElementById('txNota');
  if (!notaEl || document.getElementById('proQuickChips')) return;
  const wrap = document.createElement('div');
  wrap.id = 'proQuickChips';
  wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;';
  ['Gasolina', 'Comida', 'Supermercado', 'Parqueo', 'Transferencia'].forEach(label => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'btn btn-ghost btn-sm';
    chip.style.fontSize = '0.73rem';
    chip.textContent = label;
    chip.onclick = () => { notaEl.value = label; };
    wrap.appendChild(chip);
  });
  notaEl.parentElement.appendChild(wrap);
}

function enhanceHistoryFiltersAndCSV() {
  const fType = document.getElementById('filterType');
  if (!fType || document.getElementById('filterSearch')) return;
  const bar = fType.parentElement;
  const search = document.createElement('input');
  search.id = 'filterSearch';
  search.type = 'search';
  search.className = 'hist-search-input';
  search.placeholder = 'Buscar nota o categoría...';
  search.oninput = renderTransactionsTable;
  bar.appendChild(search);
}

function cleanRedundantDOMTexts() {
  document.querySelectorAll('.acc-card').forEach(card => {
    card.querySelectorAll('div, span').forEach(el => {
      if (el.children.length === 0 && el.textContent.trim() === 'DEBITO') {
        el.remove();
      }
    });
  });
}

// =========================================================
// 3. ESTILOS RESPONSIVOS MÓVIL, DARK INPUTS Y CONTENEDORES
// =========================================================
function ensureExtraStylesAndContainers() {
  if (!document.getElementById('proLedgerExtraStyles')) {
    const style = document.createElement('style');
    style.id = 'proLedgerExtraStyles';
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        max-width: 100vw;
        overflow-x: hidden;
      }

      /* Inputs y Selects integrados al tema oscuro */
      input[type="text"],
      input[type="number"],
      input[type="date"],
      input[type="search"],
      select,
      textarea {
        background-color: #0b0e14 !important;
        color: #f3f4f6 !important;
        border: 1px solid #283044 !important;
        border-radius: 10px !important;
        padding: 10px 12px !important;
        font-family: inherit;
        outline: none;
        min-width: 0;
        max-width: 100%;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      input:focus, select:focus, textarea:focus {
        border-color: #10b981 !important;
        box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.16) !important;
      }
      select {
        text-overflow: ellipsis;
        white-space: nowrap;
        overflow: hidden;
      }
      option {
        background-color: #111520;
        color: #f3f4f6;
      }

      .view-section, .panel, .card, main, .main-content, .app-container, .container {
        min-width: 0 !important;
        max-width: 100% !important;
      }

      .debit-clean-balance {
        display: flex;
        justify-content: flex-start;
        align-items: center;
        padding: 12px 14px;
        margin-top: 8px;
        border-radius: 10px;
        background: rgba(16, 185, 129, 0.06);
        border: 1px solid rgba(16, 185, 129, 0.22);
      }
      .tx-pay-summary-box {
        background: #0d111a;
        border: 1px solid #263044;
        border-radius: 10px;
        padding: 10px 12px;
        margin: 8px 0;
        font-size: 0.82rem;
      }
      .pro-alert-banner {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 11px 14px;
        border-radius: 12px;
        background: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(245, 158, 11, 0.45);
        margin-bottom: 12px;
        flex-wrap: wrap;
      }
      .pro-alert-banner.urgent {
        background: rgba(239, 68, 68, 0.14);
        border-color: rgba(239, 68, 68, 0.55);
      }
      .buy-window-card, .sim-card, .salary-cov-box {
        background: #111520;
        border: 1px solid #232836;
        border-radius: 14px;
        padding: 13px;
        margin-bottom: 14px;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        overflow: hidden;
      }
      .sim-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }
      .sim-grid-inputs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-bottom: 12px;
      }
      .sim-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .sim-field label { font-size: 0.76rem; color: #9ca3af; }
      .sim-field input, .sim-field select { width: 100%; min-width: 0; }
      .sim-results-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        background: #0b0e14;
        border: 1px solid #1f2533;
        border-radius: 10px;
        padding: 12px;
      }
      .sim-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-top: 10px;
        flex-wrap: wrap;
      }
      .home-urgent-card {
        background: #0d111a;
        border: 1px solid #262e40;
        border-left: 3px solid #f59e0b;
        border-radius: 12px;
        padding: 12px;
        margin-top: 10px;
      }
      .home-urgent-card.urgent { border-left-color: #ef4444; }
      .home-urgent-card.clear { border-left-color: #10b981; }
      .home-urgent-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
        flex-wrap: wrap;
      }
      .home-urgent-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px dashed #232836;
        flex-wrap: wrap;
      }
      .advisor-inputs-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 96px;
        gap: 8px;
        margin-bottom: 8px;
        width: 100%;
      }
      .adv-card-row {
        background: #0b0e14;
        border: 1px solid #232836;
        border-radius: 10px;
        padding: 10px;
        margin-bottom: 8px;
      }
      .adv-card-row.is-best { border-color: rgba(16, 185, 129, 0.55); }
      .adv-card-row.is-over-alert { border-color: rgba(245, 158, 11, 0.55); }
      .adv-card-row.is-over-limit { border-color: rgba(239, 68, 68, 0.60); }
      .adv-reality-check {
        background: rgba(245, 158, 11, 0.08);
        border: 1px solid rgba(245, 158, 11, 0.35);
        border-radius: 10px;
        padding: 10px 12px;
        margin-top: 8px;
        font-size: 0.82rem;
        line-height: 1.4;
      }
      .adv-btn-freeze {
        margin-top: 8px;
        background: #1e293b;
        color: #93c5fd;
        border: 1px solid #334155;
        border-radius: 8px;
        padding: 8px 10px;
        font-size: 0.78rem;
        cursor: pointer;
        width: 100%;
      }
      .card-auto-strip {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        background: rgba(59, 130, 246, 0.08);
        border: 1px solid rgba(59, 130, 246, 0.25);
        border-radius: 8px;
        padding: 6px 10px;
        margin-top: 6px;
        font-size: 0.76rem;
        color: #93c5fd;
        flex-wrap: wrap;
      }
      .salary-cov-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 8px;
      }
      .due-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 12px;
      }
      .due-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 12px;
        border-radius: 10px;
        background: #0f1219;
        border: 1px solid #232733;
        flex-wrap: wrap;
      }
      .due-row.urgent { border-left: 3px solid #ef4444; }
      .due-row.soon { border-left: 3px solid #f59e0b; }
      .due-row.normal { border-left: 3px solid #3b82f6; }
      .due-left { flex: 1 1 200px; min-width: 0; }
      .due-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .due-name { font-weight: 600; font-size: 0.92rem; }
      .due-date-meta { font-size: 0.77rem; color: #9ca3af; margin-top: 4px; line-height: 1.35; }
      .due-right { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; }
      .due-amount-stack { display: flex; flex-direction: column; align-items: flex-end; }
      .due-amount { font-size: 1rem; font-weight: 700; }
      .due-sub-amt { font-size: 0.73rem; color: #9ca3af; }
      .usd-sub-box {
        background: rgba(59, 130, 246, 0.06);
        border: 1px solid rgba(59, 130, 246, 0.25);
        border-radius: 8px;
        padding: 8px 10px;
        margin-top: 6px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .manual-badge {
        display: inline-block;
        font-size: 0.65rem;
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(59, 130, 246, 0.16);
        color: #93c5fd;
        border: 1px solid rgba(59, 130, 246, 0.35);
        margin-left: 4px;
      }
      .buy-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 10px;
        font-size: 0.72rem;
        color: #d1d5db;
        margin-bottom: 10px;
      }
      .buy-legend-item { display: inline-flex; align-items: center; gap: 5px; }
      .buy-dot { width: 8px; height: 8px; border-radius: 3px; display: inline-block; flex-shrink: 0; }
      .buy-chart-wrap {
        position: relative;
        height: 170px;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
      }
      .buy-strip {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 3px;
        margin-top: 10px;
        width: 100%;
      }
      .buy-day-pill {
        background: #0b0e14;
        border: 1px solid #232733;
        border-radius: 7px;
        padding: 5px 1px;
        text-align: center;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.62rem;
        line-height: 1.25;
        min-width: 0;
        overflow: hidden;
      }
      .buy-day-pill.optimal { border-color: rgba(16,185,129,0.55); background: rgba(16,185,129,0.10); color: #6ee7b7; }
      .buy-day-pill.normal  { border-color: rgba(59,130,246,0.45); background: rgba(59,130,246,0.08); color: #93c5fd; }
      .buy-day-pill.warn    { border-color: rgba(245,158,11,0.55); background: rgba(245,158,11,0.10); color: #fcd34d; }
      .buy-day-pill.avoid   { border-color: rgba(239,68,68,0.60);  background: rgba(239,68,68,0.12);  color: #fca5a5; }
      .buy-day-pill.is-today { box-shadow: 0 0 0 1.5px #f3f4f6; }

      #proMobileDock { display: none; }

      @media (max-width: 820px) {
        header nav,
        nav:not(#proMobileDock),
        .nav-tabs,
        .tabs,
        .header-nav,
        .topbar nav,
        .app-header nav,
        #mainNav {
          display: none !important;
        }

        header, .topbar, .app-header, .top-bar {
          padding: 10px 10px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          flex-wrap: nowrap !important;
          gap: 6px !important;
          width: 100% !important;
        }

        .status-tag {
          white-space: nowrap !important;
          line-height: 1.25 !important;
          font-size: 0.72rem !important;
        }

        main, .main-content, .app-container, .container {
          padding: 10px 10px 92px 10px !important;
          width: 100% !important;
          max-width: 100vw !important;
        }

        .panel, .card {
          padding: 12px !important;
          border-radius: 12px !important;
          width: 100% !important;
          max-width: 100% !important;
          overflow: hidden !important;
        }

        .panel-header, .section-header {
          flex-wrap: wrap !important;
          gap: 8px !important;
        }

        #proMobileDock {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 999;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          background: rgba(13, 16, 23, 0.98);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-top: 1px solid #232836;
          padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
        }

        .pro-dock-btn {
          background: transparent;
          border: none;
          color: #8b93a7;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          padding: 5px 2px;
          border-radius: 10px;
          cursor: pointer;
        }
        .pro-dock-btn.active {
          color: #10b981;
          background: rgba(16, 185, 129, 0.12);
        }
        .dock-icon {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.05rem;
        }
        .dock-label {
          font-size: 0.66rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .dock-badge {
          position: absolute;
          top: -4px;
          right: -9px;
          background: #3b82f6;
          color: #fff;
          font-size: 0.58rem;
          font-weight: 700;
          padding: 1px 4px;
          border-radius: 999px;
          line-height: 1.1;
        }
      }

      @media (max-width: 520px) {
        input, select, textarea { font-size: 15px !important; width: 100%; max-width: 100%; }

        .kpi-grid, .stats-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
        }
        .kpi-card {
          padding: 10px !important;
          min-width: 0 !important;
          border-radius: 12px !important;
        }
        .kpi-value, .acc-metric-val {
          font-size: 0.96rem !important;
          word-break: break-word;
        }

        .accounts-grid, .cards-grid {
          grid-template-columns: 1fr !important;
          gap: 10px !important;
        }
        .acc-card { padding: 12px !important; border-radius: 12px !important; }
        .acc-top { flex-wrap: wrap !important; gap: 8px !important; }
        .acc-amounts-3 {
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 6px !important;
        }
        .usd-sub-box {
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 6px !important;
          padding: 8px !important;
        }
        .acc-footer {
          flex-direction: column !important;
          align-items: flex-start !important;
          gap: 6px !important;
        }

        .buy-card-select { width: 100% !important; max-width: 100% !important; min-width: 0 !important; }
        .buy-chart-wrap { height: 155px; }
        .buy-strip { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
        .buy-day-pill { font-size: 0.58rem; padding: 4px 0; }

        .sim-grid-inputs { grid-template-columns: 1fr !important; gap: 8px !important; }
        .sim-results-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
          padding: 10px !important;
        }
        .sim-actions .btn { flex: 1 1 45%; justify-content: center; }

        .due-right {
          width: 100%;
          margin-left: 0;
          justify-content: space-between;
          padding-top: 8px;
          border-top: 1px dashed #232733;
        }
        .due-amount-stack { align-items: flex-start; }

        .filter-bar, .filters-row {
          display: flex !important;
          flex-direction: column !important;
          gap: 8px !important;
        }
        .filter-bar select, .filter-bar input, .filters-row select, .filters-row input {
          width: 100% !important;
        }

        .table-wrapper, .tx-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        table { font-size: 0.78rem !important; }
        th, td { padding: 8px 6px !important; }

        dialog {
          width: 94vw !important;
          max-width: 94vw !important;
          margin: auto !important;
          padding: 14px !important;
          border-radius: 14px !important;
        }
        .modal-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .modal-actions .btn { flex: 1 1 45%; justify-content: center; }
      }
    `;
    document.head.appendChild(style);
  }

  setupHeaderControls();
  buildProMobileNavigation();
  injectQuickExpenseChips();
  enhanceHistoryFiltersAndCSV();
  cleanRedundantDOMTexts();

  const homeSec = document.getElementById(findViewIdByKeyword(['resumen', 'home', 'inicio']) || '');
  if (homeSec && !document.getElementById('homePreventiveAlertMount')) {
    const alertDiv = document.createElement('div');
    alertDiv.id = 'homePreventiveAlertMount';
    homeSec.insertBefore(alertDiv, homeSec.firstChild);
  }

  const formAcc = document.getElementById('formAccount');
  if (formAcc && !document.getElementById('accLimiteUSD')) {
    const anchor = document.getElementById('fieldLimiteAlerta') || formAcc.querySelector('.modal-actions') || formAcc.lastElementChild;

    const currencyField = document.createElement('div');
    currencyField.className = 'form-group';
    currencyField.id = 'fieldAccMoneda';
    currencyField.innerHTML = `
      <label for="accMoneda">Moneda de la Cuenta</label>
      <select id="accMoneda">
        <option value="GTQ">Quetzales (GTQ · Q)</option>
        <option value="USD">Dólares (USD · $)</option>
      </select>
    `;

    const limitUsdField = document.createElement('div');
    limitUsdField.className = 'form-group';
    limitUsdField.id = 'fieldLimiteUSD';
    limitUsdField.innerHTML = `
      <label for="accLimiteUSD">Límite en Dólares ($ USD) — 0 = vinculado al límite en Q</label>
      <input type="number" step="0.01" id="accLimiteUSD" placeholder="0.00 (vinculado con Quetzales)">
    `;

    const manualAvailQField = document.createElement('div');
    manualAvailQField.className = 'form-group';
    manualAvailQField.id = 'fieldManualDispQ';
    manualAvailQField.innerHTML = `
      <label for="accManualDispQ">Disponible Real en Banco Hoy (Q) — Se ajusta dinámicamente después</label>
      <input type="number" step="0.01" id="accManualDispQ" placeholder="Vacío = calcular solo por movimientos">
    `;

    const manualAvailUsdField = document.createElement('div');
    manualAvailUsdField.className = 'form-group';
    manualAvailUsdField.id = 'fieldManualDispUSD';
    manualAvailUsdField.innerHTML = `
      <label for="accManualDispUSD">Disponible Real en Banco Hoy ($ USD)</label>
      <input type="number" step="0.01" id="accManualDispUSD" placeholder="Vacío = vinculado al disponible en Q">
    `;

    if (anchor && anchor.parentElement === formAcc) {
      formAcc.insertBefore(currencyField, anchor);
      formAcc.insertBefore(limitUsdField, anchor);
      formAcc.insertBefore(manualAvailQField, anchor);
      formAcc.insertBefore(manualAvailUsdField, anchor);
    } else {
      formAcc.append(currencyField, limitUsdField, manualAvailQField, manualAvailUsdField);
    }
  }

  const homeBlock = findCardBoxByHeadingText('Qué Tarjeta Pagar, Cuánto y Cobertura');
  if (homeBlock) {
    if (!document.getElementById('buyWindowChartMount') && homeBlock.parentElement) {
      const chartMount = document.createElement('div');
      chartMount.id = 'buyWindowChartMount';
      homeBlock.parentElement.insertBefore(chartMount, homeBlock);
    }
    if (!document.getElementById('purchaseAdvisorMount') && homeBlock.parentElement) {
      const advMount = document.createElement('div');
      advMount.id = 'purchaseAdvisorMount';
      homeBlock.parentElement.insertBefore(advMount, homeBlock);
    }
    if (!document.getElementById('homeCompactNextDue')) {
      const compactDiv = document.createElement('div');
      compactDiv.id = 'homeCompactNextDue';
      homeBlock.appendChild(compactDiv);
    }
  }

  const covBlock = findCardBoxByHeadingText('Cobertura de Pagos con tu Sueldo');
  if (covBlock) {
    if (!document.getElementById('simulatorMountPoint') && covBlock.parentElement) {
      const simDiv = document.createElement('div');
      simDiv.id = 'simulatorMountPoint';
      covBlock.parentElement.insertBefore(simDiv, covBlock);
    }
    if (!document.getElementById('pagosSalaryCoverage')) {
      const div = document.createElement('div');
      div.id = 'pagosSalaryCoverage';
      covBlock.appendChild(div);
    }
  }

  const activeDueBlock = findCardBoxByHeadingText('A Pagar en Este Vencimiento');
  if (activeDueBlock && !document.getElementById('fullDueContainer')) {
    const div = document.createElement('div');
    div.id = 'fullDueContainer';
    div.className = 'due-list';
    activeDueBlock.appendChild(div);
  }

  const futureDueBlock = findCardBoxByHeadingText('Cargado Post-Corte (Se Paga en el Siguiente Ciclo)');
  if (futureDueBlock && !document.getElementById('futureDueContainer')) {
    const div = document.createElement('div');
    div.id = 'futureDueContainer';
    div.className = 'due-list';
    futureDueBlock.appendChild(div);
  }
}

window.openQuickSettingsModal = function () {
  const cfgQ = document.getElementById('cfgQuincena');
  const cfgTC = document.getElementById('cfgTipoCambio');
  if (cfgQ) cfgQ.value = settings.baseQuincena;
  if (cfgTC) cfgTC.value = settings.tipoCambio;
  const modal = document.getElementById('modalSettings');
  if (modal) modal.showModal();
};

window.saveInlineSettings = function () {
  const qVal = parseFloat(document.getElementById('inlineCfgQuincena')?.value);
  const tcVal = parseFloat(document.getElementById('inlineCfgTipoCambio')?.value);
  if (Number.isFinite(qVal) && qVal >= 0) settings.baseQuincena = qVal;
  if (Number.isFinite(tcVal) && tcVal > 0) settings.tipoCambio = tcVal;
  saveSettings();
  renderAll();
  showToast('Sueldo y tipo de cambio guardados');
};

function setTextSafe(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// =========================================================
// 4. ESTADO LOCAL, RECUPERACIÓN Y COLA OFFLINE
// =========================================================
const CACHE_KEY = 'ledger_v2_cache';
const QUEUE_KEY = 'ledger_v2_queue';
const SETTINGS_KEY = 'ledger_v2_settings';

const today = new Date();
today.setHours(0, 0, 0, 0);

let settings = loadSettings();
let state = loadCache();
let syncQueue = loadQueue();
let isSyncing = false;

function loadSettings() {
  const possibleKeys = [SETTINGS_KEY, 'ledger_clean_settings_v1', 'ledger_settings', 'finanzas_settings'];
  for (const k of possibleKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.baseQuincena || parsed.tipoCambio)) {
          return {
            baseQuincena: Number(parsed.baseQuincena || 2029),
            tipoCambio: Number(parsed.tipoCambio || 7.75)
          };
        }
      }
    } catch (e) {}
  }
  return { baseQuincena: 2029, tipoCambio: 7.75 };
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function parseNullableNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizeLoadedCache(parsed) {
  return {
    accounts: (parsed.accounts || []).map(a => ({
      ...a,
      moneda: a.moneda || 'GTQ',
      limiteUSD: Number(a.limiteUSD || 0),
      disponibleManualQ: parseNullableNum(a.disponibleManualQ),
      disponibleManualUSD: parseNullableNum(a.disponibleManualUSD),
      manualBaseDeudaQ: parseNullableNum(a.manualBaseDeudaQ),
      manualBaseDeudaUSD: parseNullableNum(a.manualBaseDeudaUSD),
      limiteAlerta: Number(a.limiteAlerta || 0)
    })),
    transactions: (parsed.transactions || []).map(t => ({
      ...t,
      moneda: t.moneda || 'GTQ',
      tasaCambio: Number(t.tasaCambio || settings.tipoCambio || 7.75)
    })),
    cuotas: parsed.cuotas || [],
    fijos: parsed.fijos || []
  };
}

function loadCache() {
  const knownKeys = [CACHE_KEY, 'ledger_clean_cache_v1', 'ledger_v1_cache', 'ledger_cache'];
  for (const k of knownKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if ((parsed.accounts && parsed.accounts.length > 0) || (parsed.transactions && parsed.transactions.length > 0) || (parsed.cuotas && parsed.cuotas.length > 0) || (parsed.fijos && parsed.fijos.length > 0)) {
        const normalized = normalizeLoadedCache(parsed);
        if (k !== CACHE_KEY) {
          localStorage.setItem(CACHE_KEY, JSON.stringify(normalized));
          localStorage.setItem('ledger_needs_v1_upload', 'true');
        }
        return normalized;
      }
    } catch (e) {}
  }

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === QUEUE_KEY || key === SETTINGS_KEY) continue;
      const raw = localStorage.getItem(key);
      if (raw && raw.includes('"accounts"') && raw.includes('"transactions"')) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.accounts) && (parsed.accounts.length > 0 || (parsed.transactions && parsed.transactions.length > 0))) {
          const normalized = normalizeLoadedCache(parsed);
          localStorage.setItem(CACHE_KEY, JSON.stringify(normalized));
          return normalized;
        }
      }
    }
  } catch (e) {}

  return { accounts: [], transactions: [], cuotas: [], fijos: [] };
}

function saveCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(state));
}

function loadQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return [];
}

function saveQueue() {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(syncQueue));
  updateSyncIndicator();
}

function updateSyncIndicator(customState = null) {
  const dot = document.getElementById('syncDot');
  const text = document.getElementById('syncText');
  if (!dot || !text) return;

  dot.className = 'sync-dot';

  if (!supabaseClient) {
    dot.classList.add('offline');
    text.textContent = 'Sin URL';
    return;
  }
  if (customState === 'syncing') {
    dot.classList.add('pending');
    text.textContent = `Subiendo (${syncQueue.length})`;
    return;
  }
  if (customState === 'error') {
    dot.classList.add('offline');
    text.textContent = 'Error SQL';
    return;
  }
  if (!navigator.onLine) {
    dot.classList.add('offline');
    text.textContent = syncQueue.length > 0 ? `Offline (${syncQueue.length})` : 'Offline';
    return;
  }
  if (syncQueue.length > 0) {
    dot.classList.add('pending');
    text.textContent = `Pendiente: ${syncQueue.length}`;
  } else {
    dot.classList.add('online');
    text.textContent = 'En línea';
  }
}

// =========================================================
// 5. SINCRONIZACIÓN BIDIRECCIONAL CON SUPABASE
// =========================================================
function enqueueOperation(table, action, payload) {
  syncQueue.push({
    queueId: crypto.randomUUID(),
    table,
    action,
    payload,
    timestamp: Date.now()
  });
  saveQueue();
  syncWithSupabase();
}

async function safeUpsertWithFallback(table, payload) {
  let res = await supabaseClient.from(table).upsert(payload);
  if (!res.error) return null;

  if (table === T_CUENTAS) {
    const baseCuenta = {
      id: payload.id,
      nombre: payload.nombre,
      tipo: payload.tipo,
      saldo_inicial: payload.saldo_inicial ?? 0,
      limite: payload.limite ?? 0,
      dia_corte: payload.dia_corte ?? 8,
      dia_pago: payload.dia_pago ?? 2,
      moneda: payload.moneda || 'GTQ',
      limite_alerta: payload.limite_alerta ?? 0
    };
    const retry = await supabaseClient.from(table).upsert(baseCuenta);
    return retry.error;
  }

  if (table === T_MOVS) {
    const baseMov = {
      id: payload.id,
      tipo: payload.tipo,
      monto: payload.monto,
      cuenta_id: payload.cuenta_id,
      tarjeta_destino_id: payload.tarjeta_destino_id ?? null,
      categoria: payload.categoria ?? null,
      fecha: payload.fecha,
      nota: payload.nota
    };
    const retry = await supabaseClient.from(table).upsert(baseMov);
    return retry.error;
  }

  return res.error;
}

async function syncWithSupabase() {
  if (!supabaseClient || !navigator.onLine || isSyncing) {
    updateSyncIndicator();
    return;
  }

  isSyncing = true;
  updateSyncIndicator('syncing');

  try {
    while (syncQueue.length > 0) {
      const op = syncQueue[0];
      let error = null;

      if (op.action === 'upsert') {
        error = await safeUpsertWithFallback(op.table, op.payload);
      } else if (op.action === 'delete') {
        const res = await supabaseClient.from(op.table).delete().eq('id', op.payload.id);
        error = res.error;
      }

      if (error) {
        console.error('Error sincronizando:', op, error);
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      syncQueue.shift();
      saveQueue();
    }

    if (syncQueue.length === 0) {
      const [accRes, txRes, cuotasRes, fijosRes] = await Promise.all([
        supabaseClient.from(T_CUENTAS).select('*').order('created_at', { ascending: true }),
        supabaseClient.from(T_MOVS).select('*').order('fecha', { ascending: false }),
        supabaseClient.from(T_CUOTAS).select('*').order('created_at', { ascending: true }),
        supabaseClient.from(T_FIJOS).select('*').order('dia_vencimiento', { ascending: true })
      ]);

      if (accRes.error && txRes.error) {
        console.error('Error leyendo cuentas/movimientos:', accRes.error, txRes.error);
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      const prevAccMap = Object.fromEntries(state.accounts.map(a => [a.id, a]));

      if (!accRes.error && Array.isArray(accRes.data)) {
        state.accounts = accRes.data.map(a => {
          const prev = prevAccMap[a.id];
          const manQ = parseNullableNum(a.disponible_manual_q) ?? prev?.disponibleManualQ ?? null;
          const manUSD = parseNullableNum(a.disponible_manual_usd) ?? prev?.disponibleManualUSD ?? null;
          return {
            id: a.id,
            nombre: a.nombre,
            tipo: a.tipo,
            moneda: a.moneda || 'GTQ',
            saldoInicial: Number(a.saldo_inicial || 0),
            limite: Number(a.limite || 0),
            limiteUSD: Number(a.limite_usd || prev?.limiteUSD || 0),
            disponibleManualQ: manQ,
            disponibleManualUSD: manUSD,
            manualBaseDeudaQ: manQ !== null ? (prev?.manualBaseDeudaQ ?? null) : null,
            manualBaseDeudaUSD: manUSD !== null ? (prev?.manualBaseDeudaUSD ?? null) : null,
            diaCorte: Number(a.dia_corte || 8),
            diaPago: Number(a.dia_pago || 2),
            limiteAlerta: Number(a.limite_alerta || 0)
          };
        });
      }

      if (!txRes.error && Array.isArray(txRes.data)) {
        state.transactions = txRes.data.map(t => ({
          id: t.id,
          tipo: t.tipo,
          monto: Number(t.monto),
          moneda: t.moneda || 'GTQ',
          tasaCambio: Number(t.tasa_cambio || settings.tipoCambio),
          cuentaId: t.cuenta_id,
          tarjetaDestinoId: t.tarjeta_destino_id,
          categoria: t.categoria || 'Compras / Otros',
          fecha: t.fecha,
          nota: t.nota
        }));
      }

      if (!cuotasRes.error && Array.isArray(cuotasRes.data)) {
        state.cuotas = cuotasRes.data.map(c => ({
          id: c.id,
          tipoPlan: c.tipo_plan,
          nombre: c.nombre,
          cuentaId: c.cuenta_id,
          moneda: c.moneda || 'GTQ',
          montoTotal: Number(c.monto_total || 0),
          montoCuota: Number(c.monto_cuota || 0),
          cuotasTotales: Number(c.cuotas_totales || 1),
          cuotasPagadas: Number(c.cuotas_pagadas || 0),
          diaCobro: Number(c.dia_cobro || 15),
          ultimoMesAplicado: c.ultimo_mes_aplicado || ''
        }));
      }

      if (!fijosRes.error && Array.isArray(fijosRes.data)) {
        state.fijos = fijosRes.data.map(f => ({
          id: f.id,
          nombre: f.nombre,
          moneda: f.moneda || 'GTQ',
          montoObjetivo: Number(f.monto_objetivo || 0),
          montoAbonado: Number(f.monto_abonado || 0),
          diaVencimiento: Number(f.dia_vencimiento || 15)
        }));
      }

      saveCache();
      processAutoCharges(false);
      renderAll();
    }
  } catch (err) {
    console.error('Fallo de red:', err);
  } finally {
    isSyncing = false;
    updateSyncIndicator();
  }
}

window.addEventListener('online', () => { updateSyncIndicator(); syncWithSupabase(); });
window.addEventListener('offline', () => { updateSyncIndicator(); });

// =========================================================
// 6. UTILIDADES DE CONVERSIÓN BIMONEDA, PRIVACIDAD Y FECHAS
// =========================================================
function toGTQ(monto, moneda = 'GTQ', tasaCustom = null) {
  const val = Number(monto || 0);
  if (moneda === 'USD') return val * (tasaCustom || settings.tipoCambio || 7.75);
  return val;
}

function toUSD(montoGTQ, tasaCustom = null) {
  const val = Number(montoGTQ || 0);
  const tasa = tasaCustom || settings.tipoCambio || 7.75;
  return tasa > 0 ? val / tasa : 0;
}

function toAccountCurrency(montoTx, monedaTx = 'GTQ', monedaCuenta = 'GTQ', tasaCustom = null) {
  const val = Number(montoTx || 0);
  const tasa = tasaCustom || settings.tipoCambio || 7.75;
  if (monedaTx === monedaCuenta) return val;
  if (monedaTx === 'USD' && monedaCuenta === 'GTQ') return val * tasa;
  if (monedaTx === 'GTQ' && monedaCuenta === 'USD') return val / tasa;
  return val;
}

function formatMoney(num, moneda = 'GTQ', bypassPrivacy = false) {
  const prefix = moneda === 'USD' ? '$ ' : 'Q ';
  if (privacyMode && !bypassPrivacy) {
    return `${prefix}•••••`;
  }
  return prefix + Number(num || 0).toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatHumanDate(dateObj) {
  return dateObj.toLocaleDateString('es-GT', { day: '2-digit', month: 'short' });
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function getNextOccurrenceDate(dayOfMonth) {
  const y = today.getFullYear();
  const m = today.getMonth();
  let target = new Date(y, m, dayOfMonth);
  if (target < today) {
    target = new Date(y, m + 1, dayOfMonth);
  }
  const daysLeft = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  return { dateObj: target, daysLeft };
}

// =========================================================
// 7. MOTOR BANCARIO BIMONEDA DINÁMICO + DÉBITO SIN NEGATIVOS
// =========================================================
function getCardVisacuotasMetrics(cardId) {
  const plans = state.cuotas.filter(c => c.cuentaId === cardId && c.tipoPlan === 'visacuota');
  let saldoPendienteTotalQ = 0;
  let cuotaMensualQ = 0;

  plans.forEach(p => {
    const restantes = Math.max(0, p.cuotasTotales - p.cuotasPagadas);
    if (restantes > 0) {
      const cuotaQ = toGTQ(p.montoCuota, p.moneda);
      cuotaMensualQ += cuotaQ;
      saldoPendienteTotalQ += cuotaQ * restantes;
    }
  });

  return { saldoPendienteTotalQ, cuotaMensualQ, activeCount: plans.length };
}

function getCardAutoChargesMetrics(cardId) {
  const autos = state.cuotas.filter(c => c.cuentaId === cardId && c.tipoPlan === 'automatico');
  const totalMensualQ = autos.reduce((acc, a) => acc + toGTQ(a.montoCuota, a.moneda), 0);
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const appliedThisMonth = autos.filter(a => a.ultimoMesAplicado === currentMonthKey);
  const pendingThisMonth = autos.filter(a => a.ultimoMesAplicado !== currentMonthKey);
  return { autos, totalMensualQ, appliedThisMonth, pendingThisMonth };
}

function evaluatePurchaseDate(card, targetDate) {
  const dObj = new Date(targetDate);
  dObj.setHours(0, 0, 0, 0);
  const y = dObj.getFullYear();
  const m = dObj.getMonth();
  const d = dObj.getDate();

  let corteQueAplica;
  if (d >= card.diaCorte) {
    corteQueAplica = new Date(y, m + 1, card.diaCorte);
  } else {
    corteQueAplica = new Date(y, m, card.diaCorte);
  }

  let pagoQueAplica;
  if (card.diaPago > card.diaCorte) {
    pagoQueAplica = new Date(corteQueAplica.getFullYear(), corteQueAplica.getMonth(), card.diaPago);
  } else {
    pagoQueAplica = new Date(corteQueAplica.getFullYear(), corteQueAplica.getMonth() + 1, card.diaPago);
  }

  const diasPlazo = Math.ceil((pagoQueAplica - dObj) / (1000 * 60 * 60 * 24));
  const diasAntesDelCorte = Math.ceil((corteQueAplica - dObj) / (1000 * 60 * 60 * 24));

  let zone = 'normal';
  let statusText = 'Plazo normal';
  let colorHex = '#3b82f6';

  if (diasPlazo >= 45) {
    zone = 'optimal';
    statusText = 'Óptimo (45-55d plazo)';
    colorHex = '#10b981';
  } else if (diasAntesDelCorte <= 3) {
    zone = 'avoid';
    statusText = `Evitar · Corta en ${diasAntesDelCorte}d`;
    colorHex = '#ef4444';
  } else if (diasAntesDelCorte <= 7) {
    zone = 'warn';
    statusText = `Corta en ${diasAntesDelCorte}d`;
    colorHex = '#f59e0b';
  }

  return {
    dateObj: dObj,
    corteQueAplica,
    pagoQueAplica,
    diasPlazo,
    diasAntesDelCorte,
    zone,
    statusText,
    colorHex
  };
}

function getCardCycleMetrics(card) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  let ultimoCorte;
  if (d >= card.diaCorte) {
    ultimoCorte = new Date(y, m, card.diaCorte);
  } else {
    ultimoCorte = new Date(y, m - 1, card.diaCorte);
  }

  const corteAnterior = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() - 1, card.diaCorte);
  const proximoCorte = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() + 1, card.diaCorte);

  let fechaPago;
  if (card.diaPago > card.diaCorte) {
    fechaPago = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth(), card.diaPago);
  } else {
    fechaPago = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() + 1, card.diaPago);
  }

  let fechaPagoSiguiente;
  if (card.diaPago > card.diaCorte) {
    fechaPagoSiguiente = new Date(proximoCorte.getFullYear(), proximoCorte.getMonth(), card.diaPago);
  } else {
    fechaPagoSiguiente = new Date(proximoCorte.getFullYear(), proximoCorte.getMonth() + 1, card.diaPago);
  }

  const cardTxs = state.transactions.filter(
    t => t.cuentaId === card.id || t.tarjetaDestinoId === card.id
  );

  let consumosCortadosQ = 0;
  let consumosPostCorteQ = 0;
  let pagosPostCorteQ = 0;
  let historicoAnteriorQ = 0;

  let consumosCortadosUSD = 0;
  let consumosPostCorteUSD = 0;
  let pagosPostCorteUSD = 0;
  let historicoAnteriorUSD = 0;

  cardTxs.forEach(tx => {
    const txDate = new Date(tx.fecha + 'T00:00:00');
    const montoQ = toGTQ(tx.monto, tx.moneda, tx.tasaCambio);
    const isUSD = tx.moneda === 'USD';
    const montoUSD = isUSD ? Number(tx.monto || 0) : 0;

    if (tx.tipo === 'gasto' && tx.cuentaId === card.id) {
      if (txDate > ultimoCorte) {
        consumosPostCorteQ += montoQ;
        if (isUSD) consumosPostCorteUSD += montoUSD;
      } else if (txDate > corteAnterior && txDate <= ultimoCorte) {
        consumosCortadosQ += montoQ;
        if (isUSD) consumosCortadosUSD += montoUSD;
      } else {
        historicoAnteriorQ += montoQ;
        if (isUSD) historicoAnteriorUSD += montoUSD;
      }
    } else if (tx.tipo === 'pago_tarjeta' && tx.tarjetaDestinoId === card.id) {
      if (txDate > ultimoCorte) {
        pagosPostCorteQ += montoQ;
        if (isUSD) pagosPostCorteUSD += montoUSD;
      } else {
        historicoAnteriorQ -= montoQ;
        if (isUSD) historicoAnteriorUSD -= montoUSD;
      }
    }
  });

  const vc = getCardVisacuotasMetrics(card.id);
  const autoInfo = getCardAutoChargesMetrics(card.id);

  const saldoBrutoCorte = Math.max(0, consumosCortadosQ + historicoAnteriorQ + vc.cuotaMensualQ);
  const saldoAlCorte = Math.max(0, saldoBrutoCorte - pagosPostCorteQ);
  const paraDespues = Math.max(0, consumosPostCorteQ);
  const saldoCargadoActual = saldoAlCorte + paraDespues;
  const deudaTotalLimite = Math.max(0, saldoCargadoActual + Math.max(0, vc.saldoPendienteTotalQ - vc.cuotaMensualQ));

  const saldoBrutoCorteUSD = Math.max(0, consumosCortadosUSD + historicoAnteriorUSD);
  const saldoAlCorteUSD = Math.max(0, saldoBrutoCorteUSD - pagosPostCorteUSD);
  const paraDespuesUSD = Math.max(0, consumosPostCorteUSD);
  const deudaTotalUSD = saldoAlCorteUSD + paraDespuesUSD;

  const disponibleCalcQ = Math.max(0, card.limite - deudaTotalLimite);
  const hasManualQ = card.disponibleManualQ !== null && card.disponibleManualQ !== undefined;
  let disponible = disponibleCalcQ;
  if (hasManualQ) {
    if (card.manualBaseDeudaQ === null || card.manualBaseDeudaQ === undefined) {
      card.manualBaseDeudaQ = deudaTotalLimite;
    }
    const variacionDeudaQ = deudaTotalLimite - Number(card.manualBaseDeudaQ || 0);
    disponible = Math.max(0, Math.min(card.limite, Number(card.disponibleManualQ) - variacionDeudaQ));
  }

  const limiteUSD = Number(card.limiteUSD || 0);
  const limiteVinculadoUSD = limiteUSD > 0 ? limiteUSD : toUSD(card.limite);
  const disponibleCalcUSD = limiteUSD > 0
    ? Math.max(0, limiteUSD - deudaTotalUSD)
    : toUSD(disponible);
  const hasManualUSD = card.disponibleManualUSD !== null && card.disponibleManualUSD !== undefined;
  let disponibleUSD = disponibleCalcUSD;
  if (hasManualUSD) {
    if (card.manualBaseDeudaUSD === null || card.manualBaseDeudaUSD === undefined) {
      card.manualBaseDeudaUSD = deudaTotalUSD;
    }
    const variacionDeudaUSD = deudaTotalUSD - Number(card.manualBaseDeudaUSD || 0);
    disponibleUSD = Math.max(0, Number(card.disponibleManualUSD) - variacionDeudaUSD);
  }

  const usadoSobreLimiteQ = hasManualQ ? Math.max(0, card.limite - disponible) : deudaTotalLimite;
  const utilizacion = card.limite > 0 ? (usadoSobreLimiteQ / card.limite) * 100 : 0;

  const diasParaPago = Math.ceil((fechaPago - today) / (1000 * 60 * 60 * 24));
  const diasParaCorte = Math.ceil((proximoCorte - today) / (1000 * 60 * 60 * 24));
  const diasDesdeCorte = Math.floor((today - ultimoCorte) / (1000 * 60 * 60 * 24));
  const diasFinanciamientoHoy = Math.ceil((fechaPagoSiguiente - today) / (1000 * 60 * 60 * 24));

  let biAdvice = {
    status: 'neutral',
    label: `Corta en ${diasParaCorte}d (${diasFinanciamientoHoy}d plazo)`,
    detail: `Si compras hoy, pagas hasta el ${formatHumanDate(fechaPagoSiguiente)} (${diasFinanciamientoHoy} días sin intereses).`
  };

  if (diasDesdeCorte >= 0 && diasDesdeCorte <= 7) {
    biAdvice = {
      status: 'optimal',
      label: `Óptima hoy (${diasFinanciamientoHoy}d plazo)`,
      detail: `Cortó hace ${diasDesdeCorte}d. Máximo plazo sin intereses (${diasFinanciamientoHoy} días hasta ${formatHumanDate(fechaPagoSiguiente)}).`
    };
  } else if (diasParaCorte <= 3) {
    biAdvice = {
      status: 'wait',
      label: `Espera ${diasParaCorte}d (Corta pronto)`,
      detail: `Si compras hoy, pagas en ${diasFinanciamientoHoy}d. Si esperas ${diasParaCorte}d al corte, ganas ~30 días extra.`
    };
  }

  return {
    corteAnterior,
    ultimoCorte,
    proximoCorte,
    fechaPago,
    fechaPagoSiguiente,
    saldoBrutoCorte,
    pagosPostCorte: pagosPostCorteQ,
    saldoAlCorte,
    paraDespues,
    saldoCargadoActual,
    deudaTotalLimite,
    usadoSobreLimiteQ,
    disponible,
    disponibleCalcQ,
    hasManualQ,
    limiteUSD,
    limiteVinculadoUSD,
    saldoAlCorteUSD,
    paraDespuesUSD,
    deudaTotalUSD,
    disponibleUSD,
    hasManualUSD,
    utilizacion,
    diasParaPago,
    diasParaCorte,
    diasDesdeCorte,
    diasFinanciamientoHoy,
    vc,
    autoInfo,
    biAdvice
  };
}

function getLiquidBalance(account) {
  const accCurrency = account.moneda || 'GTQ';
  let balance = Number(account.saldoInicial || 0);
  state.transactions.forEach(tx => {
    const montoEnMonedaCuenta = toAccountCurrency(tx.monto, tx.moneda, accCurrency, tx.tasaCambio);
    if (tx.cuentaId === account.id) {
      if (tx.tipo === 'ingreso') balance += montoEnMonedaCuenta;
      if (tx.tipo === 'gasto' || tx.tipo === 'pago_tarjeta') balance -= montoEnMonedaCuenta;
    }
  });
  return Math.max(0, balance);
}

// =========================================================
// 8. GRÁFICO VISUAL DE DÍAS ADECUADOS PARA COMPRAR
// =========================================================
let selectedBuyWindowCardId = '';
let buyWindowChartInstance = null;

window.onBuyWindowCardChange = function (newId) {
  selectedBuyWindowCardId = newId;
  renderBuyWindowChartSection();
};

function renderBuyWindowChartSection() {
  const mount = document.getElementById('buyWindowChartMount');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (creditCards.length > 0 && !creditCards.some(c => c.id === selectedBuyWindowCardId)) {
    selectedBuyWindowCardId = creditCards[0].id;
  }

  const card = creditCards.find(c => c.id === selectedBuyWindowCardId) || {
    id: 'demo-card',
    nombre: 'Tarjeta Ejemplo (Corte 8 / Pago 2)',
    diaCorte: 8,
    diaPago: 2,
    limite: 5000
  };

  const todayEval = evaluatePurchaseDate(card, today);
  const statusPillClass = todayEval.zone === 'optimal'
    ? 'status-good'
    : (todayEval.zone === 'avoid' ? 'status-danger' : (todayEval.zone === 'warn' ? 'status-warn' : 'status-blue'));

  const selectorHTML = creditCards.length > 0
    ? `<select class="buy-card-select" onchange="onBuyWindowCardChange(this.value)">
        ${creditCards.map(c => `<option value="${c.id}" ${c.id === card.id ? 'selected' : ''}>${c.nombre} (Corte ${c.diaCorte} / Pago ${c.diaPago})</option>`).join('')}
       </select>`
    : `<span class="acc-type-pill">Vista previa (Corte 8 / Pago 2)</span>`;

  const daysData = [];
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, i);
    daysData.push(evaluatePurchaseDate(card, d));
  }

  const stripHTML = daysData.slice(0, 14).map((item, idx) => {
    const dayNum = String(item.dateObj.getDate()).padStart(2, '0');
    const monthShort = item.dateObj.toLocaleDateString('es-GT', { month: 'short' }).replace('.', '');
    const isCutDay = item.dateObj.getDate() === card.diaCorte;
    const isPayDay = item.dateObj.getDate() === card.diaPago;
    const tag = idx === 0 ? 'HOY' : (isCutDay ? 'CORTE' : (isPayDay ? 'PAGO' : `${item.diasPlazo}d`));
    return `
      <div class="buy-day-pill ${item.zone} ${idx === 0 ? 'is-today' : ''}" title="${formatHumanDate(item.dateObj)}: ${item.statusText} (${item.diasPlazo} días plazo)">
        <div style="font-weight:700;">${dayNum} ${monthShort}</div>
        <div style="opacity:0.9;">${tag}</div>
      </div>
    `;
  }).join('');

  mount.innerHTML = `
    <div class="buy-window-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:0.95rem;">Mejores Días para Comprar (30 días)</strong>
          <div class="due-date-meta">Hoy: <strong>${todayEval.diasPlazo}d sin intereses</strong> · Pagas ${formatHumanDate(todayEval.pagoQueAplica)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; width:100%;">
          <div style="display:flex; justify-content:flex-start;">
            <span class="status-tag ${statusPillClass}">${todayEval.statusText}</span>
          </div>
          ${selectorHTML}
        </div>
      </div>

      <div class="buy-legend">
        <span class="buy-legend-item"><span class="buy-dot" style="background:#10b981;"></span>Óptimo (45-55d)</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#3b82f6;"></span>Normal (34-44d)</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#f59e0b;"></span>Cerca corte</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#ef4444;"></span>Evitar</span>
      </div>

      <div class="buy-chart-wrap">
        <canvas id="buyWindowCanvas"></canvas>
      </div>

      <div class="buy-strip">${stripHTML}</div>
    </div>
  `;

  if (typeof Chart === 'undefined') return;
  const canvas = document.getElementById('buyWindowCanvas');
  if (!canvas) return;

  const labels = daysData.map((item, idx) => {
    const base = formatHumanDate(item.dateObj);
    if (idx === 0) return `HOY`;
    if (item.dateObj.getDate() === card.diaCorte) return `${base} ★`;
    return base;
  });

  if (buyWindowChartInstance) buyWindowChartInstance.destroy();
  buyWindowChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Días sin intereses',
        data: daysData.map(d => d.diasPlazo),
        backgroundColor: daysData.map(d => d.colorHex),
        borderRadius: 4,
        barPercentage: 0.78
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => {
              const idx = items[0].dataIndex;
              const info = daysData[idx];
              return `${idx === 0 ? 'HOY · ' : ''}${formatHumanDate(info.dateObj)} (${info.statusText})`;
            },
            label: item => {
              const info = daysData[item.dataIndex];
              return ` Plazo sin intereses: ${info.diasPlazo} días (Pagas ${formatHumanDate(info.pagoQueAplica)})`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { maxRotation: 45, minRotation: 0, autoSkip: true, maxTicksLimit: 7 }
        },
        y: {
          min: 20,
          max: 58,
          grid: { color: '#1f232d' },
          border: { display: false }
        }
      }
    }
  });
}

// =========================================================
// 8B. ASESOR "¿EN QUÉ TARJETA CONVIENE COMPRAR?"
// =========================================================
function getFrozenPurchases() {
  try {
    return JSON.parse(localStorage.getItem(FREEZE_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

window.freezeImpulsePurchase = function (amountGTQ, label) {
  if (!amountGTQ || amountGTQ <= 0) return;
  const list = getFrozenPurchases();
  list.unshift({
    id: Date.now(),
    amount: amountGTQ,
    label: label || 'Compra pensada 48h',
    createdAt: new Date().toISOString(),
    unlockAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    saved: false
  });
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
  updatePurchaseAdvisorResults();
  showToast('Compra congelada por 48h para pensarlo mejor');
};

window.markFrozenAsSaved = function (id) {
  const list = getFrozenPurchases().map(item =>
    item.id === id ? { ...item, saved: true } : item
  );
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list));
  updatePurchaseAdvisorResults();
  showToast('¡Excelente! Sumado a tu ahorro evitado');
};

window.removeFrozenItem = function (id) {
  const list = getFrozenPurchases().filter(item => item.id !== id);
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list));
  updatePurchaseAdvisorResults();
};

window.useRecommendedCardForPurchase = function (cardId, amount, currency, concept = '') {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) {
    txTipo.value = 'gasto';
    toggleTxFields(false);
  }
  const txCuenta = document.getElementById('txCuenta');
  if (txCuenta) txCuenta.value = cardId;
  const txMoneda = document.getElementById('txMoneda');
  if (txMoneda) txMoneda.value = currency;
  const txMonto = document.getElementById('txMonto');
  if (txMonto && amount > 0) txMonto.value = Number(amount).toFixed(2);
  const txNota = document.getElementById('txNota');
  if (txNota && concept) txNota.value = concept;
};

function renderPurchaseAdvisorCard() {
  const mount = document.getElementById('purchaseAdvisorMount');
  if (!mount) return;

  if (document.getElementById('advPurchaseAmount')) {
    updatePurchaseAdvisorResults();
    return;
  }

  mount.innerHTML = `
    <div class="buy-window-card">
      <div class="sim-header" style="margin-bottom:8px;">
        <div>
          <strong style="font-size:0.95rem;">💳 ¿En qué tarjeta me conviene comprar?</strong>
          <div class="due-date-meta">Control de límites, días sin intereses y filtro anti-impulsos</div>
        </div>
        <span class="acc-type-pill">ASESOR</span>
      </div>
      <div class="advisor-inputs-row">
        <input
          type="number"
          inputmode="decimal"
          step="0.01"
          min="0"
          id="advPurchaseAmount"
          placeholder="Monto (ej. 350)"
          autocomplete="off"
          value="${purchaseAdvisorAmount}"
        >
        <select id="advPurchaseCurrency">
          <option value="GTQ" ${purchaseAdvisorCurrency === 'GTQ' ? 'selected' : ''}>GTQ (Q)</option>
          <option value="USD" ${purchaseAdvisorCurrency === 'USD' ? 'selected' : ''}>USD ($)</option>
        </select>
      </div>
      <input
        type="text"
        id="advPurchaseConcept"
        style="width:100%; margin-bottom:8px;"
        placeholder="¿Qué vas a comprar? (opcional)"
        value="${purchaseAdvisorConcept}"
      >
      <div id="purchaseAdvisorResult"></div>
    </div>
  `;

  const amtEl = document.getElementById('advPurchaseAmount');
  const curEl = document.getElementById('advPurchaseCurrency');
  const conEl = document.getElementById('advPurchaseConcept');

  amtEl.addEventListener('input', () => {
    purchaseAdvisorAmount = amtEl.value;
    updatePurchaseAdvisorResults();
  });
  curEl.addEventListener('change', () => {
    purchaseAdvisorCurrency = curEl.value;
    updatePurchaseAdvisorResults();
  });
  conEl.addEventListener('input', () => {
    purchaseAdvisorConcept = conEl.value;
    updatePurchaseAdvisorResults();
  });

  updatePurchaseAdvisorResults();
}

function renderFrozenListHTML(frozenList, totalSavedImpulse) {
  if (!frozenList.length) return '';

  const itemsHTML = frozenList.slice(0, 4).map(item => {
    const hoursLeft = Math.max(0, Math.ceil((new Date(item.unlockAt) - new Date()) / 3600000));
    if (item.saved) {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid #22293a; font-size:0.8rem;">
          <span style="color:#6ee7b7;">✅ Evitado: ${item.label} (<strong class="mono">${formatMoney(item.amount)}</strong>)</span>
          <button type="button" onclick="removeFrozenItem(${item.id})" style="background:none; border:none; color:#6b7280; cursor:pointer;">✕</button>
        </div>
      `;
    }
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:6px 0; border-bottom:1px solid #22293a; font-size:0.8rem;">
        <span style="color:#e5e7eb;">⏳ ${item.label} — <strong class="mono">${formatMoney(item.amount)}</strong> (${hoursLeft}h)</span>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button type="button" onclick="markFrozenAsSaved(${item.id})" style="background:#065f46; color:#ecfdf5; border:none; border-radius:6px; padding:3px 7px; font-size:0.73rem; cursor:pointer;">No lo compré</button>
          <button type="button" onclick="removeFrozenItem(${item.id})" style="background:#1f2937; color:#9ca3af; border:none; border-radius:6px; padding:3px 7px; font-size:0.73rem; cursor:pointer;">✕</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:#0b0e14; border:1px solid #232a3d;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:0.8rem;">
        <strong style="color:#93c5fd;">🧊 Compras en pausa (48h)</strong>
        <span class="mono" style="color:#34d399; font-weight:700;">Ahorrado: ${formatMoney(totalSavedImpulse)}</span>
      </div>
      ${itemsHTML}
    </div>
  `;
}

function updatePurchaseAdvisorResults() {
  const resultBox = document.getElementById('purchaseAdvisorResult');
  if (!resultBox) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const rawAmt = parseFloat(purchaseAdvisorAmount);
  const validAmt = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 0;
  const amountGTQ = validAmt > 0 ? toGTQ(validAmt, purchaseAdvisorCurrency) : 0;

  const frozenList = getFrozenPurchases();
  const totalSavedImpulse = frozenList
    .filter(i => i.saved)
    .reduce((acc, i) => acc + Number(i.amount || 0), 0);

  if (validAmt <= 0) {
    resultBox.innerHTML = `
      <div class="due-date-meta">Escribe el monto arriba para ver cuánto llevas gastado en cada tarjeta y cuántas horas de trabajo te cuesta.</div>
      ${renderFrozenListHTML(frozenList, totalSavedImpulse)}
    `;
    return;
  }

  if (creditCards.length === 0) {
    resultBox.innerHTML = `<div class="due-date-meta">Registra tus tarjetas en <strong>Cuentas</strong> para comparar cuál te conviene más.</div>`;
    return;
  }

  const evaluated = creditCards.map(cc => {
    const m = getCardCycleMetrics(cc);
    const evalToday = evaluatePurchaseDate(cc, today);

    const limiteTotal = Number(cc.limite || 0);
    const usadoActual = Number(m.usadoSobreLimiteQ || 0);
    const nuevoSaldo = usadoActual + amountGTQ;
    const excesoLimite = limiteTotal > 0 ? Math.max(0, nuevoSaldo - limiteTotal) : 0;

    const topeAlerta = Number(cc.limiteAlerta || 0);
    const gastoCicloActual = m.saldoAlCorte + m.paraDespues;
    const nuevoGastoCiclo = gastoCicloActual + amountGTQ;
    const excesoAlerta = topeAlerta > 0 ? Math.max(0, nuevoGastoCiclo - topeAlerta) : 0;

    const pctUsoNuevo = limiteTotal > 0 ? (nuevoSaldo / limiteTotal) * 100 : 0;
    const viable = excesoLimite === 0;

    return {
      cc,
      m,
      evalToday,
      limiteTotal,
      usadoActual,
      nuevoSaldo,
      excesoLimite,
      topeAlerta,
      gastoCicloActual,
      nuevoGastoCiclo,
      excesoAlerta,
      pctUsoNuevo,
      viable
    };
  }).sort((a, b) => {
    if (a.viable !== b.viable) return a.viable ? -1 : 1;
    if ((a.excesoAlerta === 0) !== (b.excesoAlerta === 0)) return a.excesoAlerta === 0 ? -1 : 1;
    if (a.evalToday.diasPlazo !== b.evalToday.diasPlazo) return b.evalToday.diasPlazo - a.evalToday.diasPlazo;
    return a.pctUsoNuevo - b.pctUsoNuevo;
  });

  const bestCard = evaluated.find(e => e.viable);
  const safeConceptEscaped = (purchaseAdvisorConcept.trim() || `Compra ${formatMoney(amountGTQ, 'GTQ', true)}`).replace(/'/g, "\\'");

  const cardsHTML = evaluated.map((item, idx) => {
    const isBest = bestCard && idx === 0 && item.viable;
    const rowClass = item.excesoLimite > 0
      ? 'adv-card-row is-over-limit'
      : item.excesoAlerta > 0
        ? 'adv-card-row is-over-alert'
        : isBest
          ? 'adv-card-row is-best'
          : 'adv-card-row';

    let badgeHTML = '';
    if (item.excesoLimite > 0) {
      badgeHTML = `<span style="color:#fca5a5; font-weight:700; font-size:0.78rem;">🚫 EXCEDE LÍMITE</span>`;
    } else if (item.excesoAlerta > 0) {
      badgeHTML = `<span style="color:#fcd34d; font-weight:700; font-size:0.78rem;">⚠️ SUPERA TOPE PERSONAL</span>`;
    } else if (isBest) {
      badgeHTML = `<span style="color:#6ee7b7; font-weight:700; font-size:0.78rem;">✅ MEJOR OPCIÓN (${item.evalToday.diasPlazo}d)</span>`;
    } else {
      badgeHTML = `<span style="color:#9ca3af; font-size:0.78rem;">${item.evalToday.diasPlazo}d sin intereses</span>`;
    }

    let detailHTML = '';
    if (item.excesoLimite > 0) {
      detailHTML = `
        <div style="margin-top:6px; padding:7px 9px; border-radius:8px; background:rgba(239,68,68,0.16); color:#fecaca; font-size:0.8rem; line-height:1.4;">
          Llevas gastado <strong class="mono">${formatMoney(item.usadoActual)}</strong> de <strong class="mono">${formatMoney(item.limiteTotal)}</strong>.
          Te pasarías por <strong class="mono">${formatMoney(item.excesoLimite)}</strong>.
        </div>
      `;
    } else if (item.excesoAlerta > 0) {
      detailHTML = `
        <div style="margin-top:6px; padding:7px 9px; border-radius:8px; background:rgba(245,158,11,0.16); color:#fde68a; font-size:0.8rem; line-height:1.4;">
          Llevas <strong class="mono">${formatMoney(item.gastoCicloActual)}</strong> en el ciclo. Supera tu tope personal de <strong class="mono">${formatMoney(item.topeAlerta)}</strong>.
        </div>
      `;
    } else {
      const dispDespues = Math.max(0, item.limiteTotal - item.nuevoSaldo);
      detailHTML = `
        <div class="due-date-meta" style="margin-top:5px;">
          Gastado: <strong class="mono">${formatMoney(item.usadoActual)}</strong> → Quedarías en <strong class="mono">${formatMoney(item.nuevoSaldo)}</strong> (Disp: <strong class="mono text-green">${formatMoney(dispDespues)}</strong>).
          Pagas hasta <strong>${formatHumanDate(item.evalToday.pagoQueAplica)}</strong>.
        </div>
      `;
    }

    const actionBtn = item.viable
      ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top:7px; width:100%;" onclick="useRecommendedCardForPurchase('${item.cc.id}', ${validAmt}, '${purchaseAdvisorCurrency}', '${safeConceptEscaped}')">Usar ${item.cc.nombre} →</button>`
      : '';

    return `
      <div class="${rowClass}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong style="color:#f9fafb; font-size:0.9rem;">${item.cc.nombre}</strong>
          ${badgeHTML}
        </div>
        ${detailHTML}
        ${actionBtn}
      </div>
    `;
  }).join('');

  const sueldoQuincenal = Number(settings.baseQuincena || 2029);
  const pagoPorHora = sueldoQuincenal > 0 ? sueldoQuincenal / 104 : 19.5;
  const horasTrabajo = amountGTQ / pagoPorHora;
  const pctQuincena = sueldoQuincenal > 0 ? (amountGTQ / sueldoQuincenal) * 100 : 0;

  resultBox.innerHTML = `
    <div style="margin-top:6px;">${cardsHTML}</div>
    <div class="adv-reality-check">
      <div style="font-weight:700; color:#fbbf24; margin-bottom:4px;">🧠 Filtro Anti-Impulso</div>
      <div style="color:#e5e7eb;">Equivale a <strong>${horasTrabajo.toFixed(1)} horas</strong> de trabajo (${pctQuincena.toFixed(0)}% de tu quincena).</div>
      <button type="button" class="adv-btn-freeze" onclick="freezeImpulsePurchase(${amountGTQ.toFixed(2)}, '${safeConceptEscaped}')">
        ❄️ Congelar compra 48h (Pensarlo antes)
      </button>
    </div>
    ${renderFrozenListHTML(frozenList, totalSavedImpulse)}
  `;
}

// =========================================================
// 8C. ASESOR AL INGRESAR DINERO
// =========================================================
window.openIncomeAdvisorModal = function (incomeAmountGTQ = null, accountName = '') {
  let dlg = document.getElementById('proIncomeAdvisorDialog');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'proIncomeAdvisorDialog';
    document.body.appendChild(dlg);
  }

  const baseMoney = incomeAmountGTQ !== null && incomeAmountGTQ > 0
    ? incomeAmountGTQ
    : Number(settings.baseQuincena || 2029);

  const { activeItems } = buildDueSchedule();
  let remaining = baseMoney;
  const planRows = [];

  activeItems.forEach(item => {
    if (remaining <= 0) {
      planRows.push({
        title: item.title,
        due: formatHumanDate(item.dateObj),
        suggested: 0,
        total: item.amountQ,
        status: 'Pendiente para siguiente ingreso'
      });
      return;
    }
    const payNow = Math.min(remaining, item.amountQ);
    remaining = Number((remaining - payNow).toFixed(2));
    planRows.push({
      title: item.title,
      due: formatHumanDate(item.dateObj),
      suggested: payNow,
      total: item.amountQ,
      status: payNow >= item.amountQ ? 'Cubre 100% del corte' : `Abono parcial (falta ${formatMoney(item.amountQ - payNow)})`,
      cardId: item.kind === 'tarjeta' ? item.id : null
    });
  });

  const metaAhorro20 = baseMoney * 0.20;
  const ahorroSugerido = Math.min(remaining, metaAhorro20);
  const gastoSeguroLibre = Math.max(0, remaining - ahorroSugerido);

  dlg.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:12px; color:#f3f4f6;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong style="font-size:1rem; color:#f9fafb;">💡 Consejo de Pago y Ahorro</strong>
        <span class="status-tag status-good mono">${formatMoney(baseMoney)}</span>
      </div>
      <div class="due-date-meta" style="margin:0; color:#9ca3af;">
        ${accountName ? `Ingresado en <strong style="color:#e5e7eb;">${accountName}</strong>. ` : ''}Prioridad por vencimiento:
      </div>

      <div style="display:flex; flex-direction:column; gap:8px; max-height:40vh; overflow-y:auto;">
        ${planRows.length === 0
          ? `<div style="background:#0f131c; border:1px solid #10b981; border-radius:10px; padding:11px;"><strong class="text-green">¡Todo al día!</strong><div class="due-date-meta">No tienes cortes pendientes.</div></div>`
          : planRows.map(r => `
            <div class="due-row ${r.suggested > 0 ? 'soon' : 'normal'}" style="padding:10px; background:#0f131c; border:1px solid #252c3f;">
              <div class="due-left">
                <div class="due-name" style="color:#f3f4f6;">${r.title} <span class="due-date-meta">· Vence ${r.due}</span></div>
                <div class="due-date-meta">${r.status}</div>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <strong class="mono ${r.suggested > 0 ? 'text-green' : ''}">${formatMoney(r.suggested)}</strong>
                ${r.cardId && r.suggested > 0 ? `<button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('proIncomeAdvisorDialog').close(); quickPayCard('${r.cardId}')">Pagar</button>` : ''}
              </div>
            </div>
          `).join('')}
      </div>

      <div style="background:rgba(16,185,129,0.09); border:1px solid #059669; border-radius:11px; padding:11px 12px; font-size:0.84rem; line-height:1.45;">
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
          <span style="color:#d1d5db;">Sobrante tras pagos:</span>
          <strong class="mono text-green">${formatMoney(remaining)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
          <span style="color:#6ee7b7;">🎯 Ahorro recomendado (20%):</span>
          <strong class="mono" style="color:#6ee7b7;">${formatMoney(ahorroSugerido)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; padding-top:5px; border-top:1px dashed rgba(16,185,129,0.35);">
          <span style="color:#e5e7eb;">Libre para gastos:</span>
          <strong class="mono" style="color:#fbbf24;">${formatMoney(gastoSeguroLibre)}</strong>
        </div>
      </div>

      <div class="modal-actions" style="display:flex; justify-content:flex-end;">
        <button type="button" class="btn btn-primary" onclick="document.getElementById('proIncomeAdvisorDialog').close()">Entendido</button>
      </div>
    </div>
  `;

  dlg.showModal();
};

// =========================================================
// 9. SIMULADOR Y CUADRE REAL CON BANCA VIRTUAL (LIMPIO)
// =========================================================
let simState = {
  cardId: '',
  cortePasado: '0.00',
  postCorte: '0.00',
  pagado: '0.00',
  dispManualQ: ''
};

function initSimulatorDefaults(forceCardId = null) {
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (creditCards.length === 0) {
    simState = {
      cardId: 'sim-temp',
      cortePasado: '0.00',
      postCorte: '0.00',
      pagado: '0.00',
      dispManualQ: ''
    };
    return;
  }

  const selectedId = forceCardId || simState.cardId || creditCards[0].id;
  const cc = creditCards.find(c => c.id === selectedId) || creditCards[0];
  const m = getCardCycleMetrics(cc);

  simState = {
    cardId: cc.id,
    cortePasado: m.saldoBrutoCorte.toFixed(2),
    postCorte: m.paraDespues.toFixed(2),
    pagado: m.pagosPostCorte.toFixed(2),
    dispManualQ: m.disponible.toFixed(2)
  };
}

window.onSimCardChange = function (newCardId) {
  initSimulatorDefaults(newCardId);
  renderSimulator();
};

window.recalcSimulator = function () {
  const cardSel = document.getElementById('simCardSelect');
  if (!cardSel) return;

  simState.cardId = cardSel.value;
  simState.cortePasado = document.getElementById('simCortePasado').value;
  simState.postCorte = document.getElementById('simPostCorte').value;
  simState.pagado = document.getElementById('simPagado').value;
  simState.dispManualQ = document.getElementById('simDispManualQ').value;

  updateSimulatorOutput();
};

function updateSimulatorOutput() {
  const outEl = document.getElementById('simOutputArea');
  if (!outEl) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const cc = creditCards.find(a => a.id === simState.cardId) || creditCards[0] || {
    id: 'sim-temp',
    nombre: 'Tarjeta Simulada',
    limite: 5000,
    limiteUSD: 0,
    diaCorte: 8,
    diaPago: 2
  };

  const m = getCardCycleMetrics(cc);
  const realCortePasado = Math.max(0, parseFloat(simState.cortePasado) || 0);
  const realPostCorte = Math.max(0, parseFloat(simState.postCorte) || 0);
  const realPagado = Math.max(0, parseFloat(simState.pagado) || 0);
  const manualDispInput = simState.dispManualQ !== '' ? parseFloat(simState.dispManualQ) : null;

  const netoAPagarAhora = Math.max(0, realCortePasado - realPagado);
  const deudaTotalSimulada = netoAPagarAhora + realPostCorte;
  const disponibleCalculado = Math.max(0, cc.limite - deudaTotalSimulada - Math.max(0, m.vc.saldoPendienteTotalQ - m.vc.cuotaMensualQ));
  const disponibleSimulado = (manualDispInput !== null && Number.isFinite(manualDispInput)) ? Math.max(0, manualDispInput) : disponibleCalculado;

  const deltaCorte = Number((realCortePasado - m.saldoBrutoCorte).toFixed(2));
  const deltaPost = Number((realPostCorte - m.paraDespues).toFixed(2));
  const deltaPago = Number((realPagado - m.pagosPostCorte).toFixed(2));
  const changedDisp = manualDispInput !== null && Number.isFinite(manualDispInput) && Math.abs(manualDispInput - m.disponible) >= 0.01;
  const hayDiferencia = Math.abs(deltaCorte) >= 0.01 || Math.abs(deltaPost) >= 0.01 || Math.abs(deltaPago) >= 0.01 || changedDisp;

  outEl.innerHTML = `
    <div class="sim-results-grid">
      <div>
        <div class="acc-metric-label">Pagar Ahorita (${formatHumanDate(m.fechaPago)})</div>
        <div class="acc-metric-val mono text-amber">${formatMoney(netoAPagarAhora)}</div>
        <div class="due-date-meta">En <strong>${m.diasParaPago}d</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Siguiente Ciclo</div>
        <div class="acc-metric-val mono text-blue">${formatMoney(realPostCorte)}</div>
        <div class="due-date-meta">Corta ${formatHumanDate(m.proximoCorte)}</div>
      </div>
      <div>
        <div class="acc-metric-label">Disponible Real</div>
        <div class="acc-metric-val mono text-green">${formatMoney(disponibleSimulado)}</div>
        <div class="due-date-meta">Límite ${formatMoney(cc.limite)}</div>
      </div>
    </div>

    <div class="sim-actions">
      <div class="due-date-meta">
        ${creditCards.length === 0
          ? 'Crea tu tarjeta en Cuentas para guardar el cuadre.'
          : (hayDiferencia ? 'Hay ajustes listos para aplicar a tu tarjeta.' : '✓ Sincronizado y variando con tus gastos.')}
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; width:100%;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="resetSimulatorToReal()">Restaurar</button>
        ${creditCards.length > 0
          ? `<button type="button" class="btn btn-primary btn-sm" onclick="applySimulationToRealAccount()">Aplicar Cuadre</button>`
          : `<button type="button" class="btn btn-primary btn-sm" onclick="openAccountModal()">+ Crear Tarjeta</button>`}
      </div>
    </div>
  `;
}

window.resetSimulatorToReal = function () {
  initSimulatorDefaults(simState.cardId);
  renderSimulator();
  showToast('Valores restaurados');
};

window.applySimulationToRealAccount = function () {
  const cc = state.accounts.find(a => a.id === simState.cardId);
  if (!cc) return;

  const m = getCardCycleMetrics(cc);
  const realCortePasado = Math.max(0, parseFloat(simState.cortePasado) || 0);
  const realPostCorte = Math.max(0, parseFloat(simState.postCorte) || 0);
  const realPagado = Math.max(0, parseFloat(simState.pagado) || 0);
  const manualDispVal = simState.dispManualQ !== '' ? parseFloat(simState.dispManualQ) : null;

  const deltaCorte = Number((realCortePasado - m.saldoBrutoCorte).toFixed(2));
  const deltaPost = Number((realPostCorte - m.paraDespues).toFixed(2));
  const deltaPago = Number((realPagado - m.pagosPostCorte).toFixed(2));
  const changedDisp = manualDispVal !== null && Number.isFinite(manualDispVal) && Math.abs(manualDispVal - m.disponible) >= 0.01;

  if (Math.abs(deltaCorte) < 0.01 && Math.abs(deltaPost) < 0.01 && Math.abs(deltaPago) < 0.01 && !changedDisp) {
    showToast('Tu tarjeta ya tiene esos montos', 'warn');
    return;
  }

  const fechaCorteISO = formatISO(m.ultimoCorte);
  const fechaHoyISO = formatISO(today);
  const liquidAcc = state.accounts.find(a => a.tipo !== 'credito' && (a.moneda || 'GTQ') === 'GTQ') || state.accounts.find(a => a.tipo !== 'credito');
  const origenId = liquidAcc ? liquidAcc.id : null;

  if (Math.abs(deltaCorte) >= 0.01) {
    const txId = crypto.randomUUID();
    if (deltaCorte > 0) {
      const tx = {
        id: txId, tipo: 'gasto', monto: deltaCorte, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: cc.id, tarjetaDestinoId: null, categoria: 'Compras / Otros',
        fecha: fechaCorteISO, nota: `[Cuadre Real] Corte ${formatHumanDate(m.ultimoCorte)}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: null,
        categoria: tx.categoria, fecha: tx.fecha, nota: tx.nota
      });
    } else {
      const abonoMonto = Math.abs(deltaCorte);
      const tx = {
        id: txId, tipo: 'pago_tarjeta', monto: abonoMonto, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
        fecha: fechaCorteISO, nota: `[Cuadre Real] Ajuste corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
        categoria: null, fecha: tx.fecha, nota: tx.nota
      });
    }
  }

  if (Math.abs(deltaPost) >= 0.01) {
    const txId = crypto.randomUUID();
    if (deltaPost > 0) {
      const tx = {
        id: txId, tipo: 'gasto', monto: deltaPost, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: cc.id, tarjetaDestinoId: null, categoria: 'Compras / Otros',
        fecha: fechaHoyISO, nota: `[Cuadre Real] Post-corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: null,
        categoria: tx.categoria, fecha: tx.fecha, nota: tx.nota
      });
    } else {
      const abonoMonto = Math.abs(deltaPost);
      const tx = {
        id: txId, tipo: 'pago_tarjeta', monto: abonoMonto, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
        fecha: fechaHoyISO, nota: `[Cuadre Real] Ajuste post-corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
        categoria: null, fecha: tx.fecha, nota: tx.nota
      });
    }
  }

  if (Math.abs(deltaPago) >= 0.01 && deltaPago > 0) {
    const txId = crypto.randomUUID();
    const tx = {
      id: txId, tipo: 'pago_tarjeta', monto: deltaPago, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
      cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
      fecha: fechaHoyISO, nota: `[Cuadre Real] Pago ${cc.nombre}`
    };
    state.transactions.push(tx);
    enqueueOperation(T_MOVS, 'upsert', {
      id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
      tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
      categoria: null, fecha: tx.fecha, nota: tx.nota
    });
  }

  if (changedDisp) {
    const mAfter = getCardCycleMetrics(cc);
    cc.disponibleManualQ = Math.max(0, manualDispVal);
    cc.manualBaseDeudaQ = mAfter.deudaTotalLimite;

    enqueueOperation(T_CUENTAS, 'upsert', {
      id: cc.id,
      nombre: cc.nombre,
      tipo: cc.tipo,
      moneda: cc.moneda || 'GTQ',
      saldo_inicial: 0,
      limite: cc.limite,
      limite_usd: cc.limiteUSD || 0,
      disponible_manual_q: cc.disponibleManualQ,
      disponible_manual_usd: cc.disponibleManualUSD ?? null,
      dia_corte: cc.diaCorte,
      dia_pago: cc.diaPago,
      limite_alerta: cc.limiteAlerta || 0
    });
  }

  saveCache();
  initSimulatorDefaults(cc.id);
  renderAll();
  showToast(`Cuadre aplicado a ${cc.nombre}`);
};

function renderSimulator() {
  const mount = document.getElementById('simulatorMountPoint');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (!simState.cardId || (creditCards.length > 0 && !creditCards.some(c => c.id === simState.cardId))) {
    initSimulatorDefaults(creditCards[0]?.id || null);
  }

  const optionsHTML = creditCards.length > 0
    ? creditCards.map(c => `<option value="${c.id}" ${c.id === simState.cardId ? 'selected' : ''}>${c.nombre}</option>`).join('')
    : `<option value="sim-temp">Simulación General</option>`;

  mount.innerHTML = `
    <div class="sim-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:0.95rem;">Cuadre Real con Banca Virtual</strong>
          <div class="due-date-meta">Ajusta si olvidaste anotar algo; el saldo seguirá variando con tus gastos</div>
        </div>
        <span class="status-tag status-good">Dinámico</span>
      </div>

      <div class="sim-grid-inputs">
        <div class="sim-field">
          <label>Tarjeta</label>
          <select id="simCardSelect" onchange="onSimCardChange(this.value)">${optionsHTML}</select>
        </div>
        <div class="sim-field">
          <label>Corte Pasado / Por Pagar (Q)</label>
          <input type="number" step="0.01" id="simCortePasado" value="${simState.cortePasado}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Cargado Post-Corte (Q)</label>
          <input type="number" step="0.01" id="simPostCorte" value="${simState.postCorte}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Ya Pagado / Abonado (Q)</label>
          <input type="number" step="0.01" id="simPagado" value="${simState.pagado}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Disponible Real en Banco (Q)</label>
          <input type="number" step="0.01" id="simDispManualQ" value="${simState.dispManualQ}" oninput="recalcSimulator()" placeholder="Automático">
        </div>
      </div>

      <div id="simOutputArea"></div>
    </div>
  `;

  updateSimulatorOutput();
}

// =========================================================
// 10. AGENDA DE TARJETAS A PAGAR Y COBERTURA CON SUELDO
// =========================================================
function buildDueSchedule() {
  const activeItems = [];
  const futureItems = [];
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));

  state.accounts.filter(a => a.tipo === 'credito').forEach(cc => {
    const m = getCardCycleMetrics(cc);

    if (m.saldoAlCorte > 0) {
      const usdPart = m.saldoAlCorteUSD > 0 ? ` (${formatMoney(m.saldoAlCorteUSD, 'USD')})` : ` (≈ ${formatMoney(toUSD(m.saldoAlCorte), 'USD')})`;
      activeItems.push({
        kind: 'tarjeta',
        id: cc.id,
        title: cc.nombre,
        subtitle: `Cortó ${formatHumanDate(m.ultimoCorte)} · Pagar antes del ${formatHumanDate(m.fechaPago)}${usdPart}`,
        extraNote: m.paraDespues > 0 ? `+ ${formatMoney(m.paraDespues)} post-corte` : `Disp: ${formatMoney(m.disponible)}`,
        dateObj: m.fechaPago,
        daysLeft: m.diasParaPago,
        amountQ: m.saldoAlCorte,
        displayAmount: formatMoney(m.saldoAlCorte, 'GTQ')
      });
    }

    if (m.paraDespues > 0) {
      const daysToNextPay = Math.ceil((m.fechaPagoSiguiente - today) / (1000 * 60 * 60 * 24));
      const usdPost = m.paraDespuesUSD > 0 ? ` (${formatMoney(m.paraDespuesUSD, 'USD')})` : ` (≈ ${formatMoney(toUSD(m.paraDespues), 'USD')})`;
      futureItems.push({
        kind: 'tarjeta_futura',
        id: cc.id,
        title: `${cc.nombre} (Post-corte)`,
        subtitle: `Corta ${formatHumanDate(m.proximoCorte)} · Paga ${formatHumanDate(m.fechaPagoSiguiente)}${usdPost}`,
        extraNote: `${m.diasFinanciamientoHoy}d plazo`,
        dateObj: m.fechaPagoSiguiente,
        daysLeft: daysToNextPay,
        amountQ: m.paraDespues,
        displayAmount: formatMoney(m.paraDespues, 'GTQ')
      });
    }
  });

  state.fijos.forEach(f => {
    const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
    if (falta > 0.01) {
      const { dateObj, daysLeft } = getNextOccurrenceDate(f.diaVencimiento);
      const faltaQ = toGTQ(falta, f.moneda);
      activeItems.push({
        kind: 'fijo',
        id: f.id,
        title: f.nombre,
        subtitle: `Abonado ${formatMoney(f.montoAbonado, f.moneda)} / ${formatMoney(f.montoObjetivo, f.moneda)}`,
        extraNote: '',
        dateObj,
        daysLeft,
        amountQ: faltaQ,
        displayAmount: formatMoney(falta, f.moneda)
      });
    }
  });

  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  state.cuotas.filter(c => c.tipoPlan === 'automatico').forEach(auto => {
    if (auto.ultimoMesAplicado !== currentMonthKey) {
      const { dateObj, daysLeft } = getNextOccurrenceDate(auto.diaCobro);
      const montoQ = toGTQ(auto.montoCuota, auto.moneda);
      activeItems.push({
        kind: 'automatico',
        id: auto.id,
        title: auto.nombre,
        subtitle: `Cobro auto en ${accMap[auto.cuentaId] || 'Cuenta'}`,
        extraNote: '',
        dateObj,
        daysLeft,
        amountQ: montoQ,
        displayAmount: formatMoney(auto.montoCuota, auto.moneda)
      });
    }
  });

  activeItems.sort((a, b) => a.dateObj - b.dateObj);
  futureItems.sort((a, b) => a.dateObj - b.dateObj);

  const totalActiveQ = activeItems.reduce((acc, item) => acc + item.amountQ, 0);
  const totalCardsDueQ = activeItems.filter(i => i.kind === 'tarjeta').reduce((acc, item) => acc + item.amountQ, 0);
  const totalFutureQ = futureItems.reduce((acc, item) => acc + item.amountQ, 0);

  return { activeItems, futureItems, totalActiveQ, totalCardsDueQ, totalFutureQ };
}

window.quickPayCard = function (cardId) {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) txTipo.value = 'pago_tarjeta';
  const dest = document.getElementById('txTarjetaDestino');
  if (dest) dest.value = cardId;
  toggleTxFields(true);
};

window.loadCardIntoSimulator = function (cardId) {
  initSimulatorDefaults(cardId);
  const pagosId = findViewIdByKeyword(['pago']) || 'viewPagos';
  switchView(pagosId);
  renderSimulator();
};

// =========================================================
// 11. CÁLCULO QUINCENAL ENFOCADO
// =========================================================
function getQuincenaMetrics() {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  let startQuincena, endQuincena;
  if (d <= 15) {
    startQuincena = new Date(y, m, 1);
    endQuincena = new Date(y, m, 15);
  } else {
    startQuincena = new Date(y, m, 16);
    endQuincena = new Date(y, m + 1, 0);
  }

  const diasRestantes = Math.max(1, Math.ceil((endQuincena - today) / (1000 * 60 * 60 * 24)) + 1);
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');

  let comprometidoCorte = 0;
  let focusLabel = 'Solo cortes próximos';

  if (selectedSalaryFocusCardId !== 'ALL_CUTS') {
    const targetCard = creditCards.find(c => c.id === selectedSalaryFocusCardId);
    if (targetCard) {
      const metrics = getCardCycleMetrics(targetCard);
      comprometidoCorte = metrics.saldoAlCorte;
      focusLabel = `Corte ${targetCard.nombre}`;
    } else {
      selectedSalaryFocusCardId = 'ALL_CUTS';
    }
  }

  if (selectedSalaryFocusCardId === 'ALL_CUTS') {
    comprometidoCorte = creditCards.reduce((sum, cc) => sum + getCardCycleMetrics(cc).saldoAlCorte, 0);
    focusLabel = 'Cortes próximos (tarjetas)';
  }

  const base = Number(settings.baseQuincena || 2029);
  const restante = base - comprometidoCorte;
  const pct = base > 0 ? (comprometidoCorte / base) * 100 : 0;
  const diarioSugerido = Math.max(0, restante / diasRestantes);

  return {
    startQuincena,
    endQuincena,
    diasRestantes,
    base,
    gastadoQuincena: comprometidoCorte,
    restante,
    pct,
    diarioSugerido,
    focusLabel
  };
}

// =========================================================
// 12. MOTOR DE CONSEJOS Y ALERTAS
// =========================================================
function generateInsightsAndAlerts() {
  const insights = [];
  const notifications = [];

  let totalLiquidez = 0;
  let totalLiquidezUSD = 0;
  let totalPorPagar = 0;
  let totalParaDespues = 0;

  const qm = getQuincenaMetrics();
  if (qm.restante < 0) {
    const msg = `El corte seleccionado (${formatMoney(qm.gastadoQuincena, 'GTQ', true)}) supera tu sueldo base de ${formatMoney(qm.base, 'GTQ', true)} por ${formatMoney(Math.abs(qm.restante), 'GTQ', true)}.`;
    insights.push({ level: 'danger', title: 'Corte supera sueldo quincenal', desc: msg });
    notifications.push(msg);
  } else if (qm.pct >= 80) {
    insights.push({
      level: 'warn',
      title: `Sueldo comprometido al ${qm.pct.toFixed(0)}%`,
      desc: `Te quedan ${formatMoney(qm.restante)} libres (${formatMoney(qm.diarioSugerido)}/día).`
    });
  } else {
    insights.push({
      level: 'good',
      title: `Sueldo cubierto (${qm.pct.toFixed(0)}% en cortes)`,
      desc: `Te quedan ${formatMoney(qm.restante)} libres después de cubrir el corte.`
    });
  }

  state.accounts.forEach(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';
      totalLiquidez += toGTQ(bal, mon);
      if (mon === 'USD') totalLiquidezUSD += bal;

      if (acc.limiteAlerta > 0 && bal <= acc.limiteAlerta) {
        const msg = `${acc.nombre}: Saldo (${formatMoney(bal, mon, true)}) bajo el mínimo de ${formatMoney(acc.limiteAlerta, mon, true)}.`;
        insights.push({ level: 'warn', title: `Saldo bajo · ${acc.nombre}`, desc: msg });
        notifications.push(msg);
      }
    } else {
      const m = getCardCycleMetrics(acc);
      totalPorPagar += m.saldoAlCorte;
      totalParaDespues += m.paraDespues;

      if (acc.limiteAlerta > 0) {
        const gastoCiclo = m.saldoAlCorte + m.paraDespues;
        if (gastoCiclo >= acc.limiteAlerta) {
          const msg = `${acc.nombre}: Tope alcanzado (${formatMoney(gastoCiclo, 'GTQ', true)} / ${formatMoney(acc.limiteAlerta, 'GTQ', true)}).`;
          insights.push({ level: 'danger', title: `Tope alcanzado · ${acc.nombre}`, desc: msg });
          notifications.push(msg);
        }
      }

      if (m.saldoAlCorte > 0 && m.diasParaPago >= 0 && m.diasParaPago <= 7) {
        const msg = `${acc.nombre}: Pagar ${formatMoney(m.saldoAlCorte, 'GTQ', true)} en ${m.diasParaPago === 0 ? 'HOY' : m.diasParaPago + 'd'} (${formatHumanDate(m.fechaPago)}).`;
        insights.push({ level: 'danger', title: `Pago próximo · ${acc.nombre}`, desc: msg });
        notifications.push(msg);
      }

      if (m.autoInfo.appliedThisMonth.length > 0) {
        const names = m.autoInfo.appliedThisMonth.map(a => a.nombre).join(', ');
        insights.push({
          level: 'good',
          title: `Cargos automáticos en ${acc.nombre}`,
          desc: `Ya reflejados este mes: ${names} (${formatMoney(m.autoInfo.totalMensualQ)}/mes).`
        });
      }

      if (m.biAdvice.status === 'optimal') {
        insights.push({
          level: 'good',
          title: `Buen momento · ${acc.nombre}`,
          desc: `${m.biAdvice.detail} Disponible: ${formatMoney(m.disponible)}.`
        });
      } else if (m.biAdvice.status === 'wait') {
        insights.push({
          level: 'warn',
          title: `Espera antes de usar ${acc.nombre}`,
          desc: m.biAdvice.detail
        });
      }
    }
  });

  return { insights, notifications, totalLiquidez, totalLiquidezUSD, totalPorPagar, totalParaDespues };
}

// =========================================================
// 13. PAGOS AUTOMÁTICOS Y AVANCE DE VISACUOTAS
// =========================================================
function processAutoCharges(manualTrigger = false) {
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const currentDay = today.getDate();
  let appliedCount = 0;

  state.cuotas.forEach(plan => {
    if (plan.tipoPlan === 'automatico' && plan.diaCobro <= currentDay && plan.ultimoMesAplicado !== currentMonthKey) {
      const fechaCobro = `${currentMonthKey}-${String(plan.diaCobro).padStart(2, '0')}`;
      const txId = crypto.randomUUID();

      state.transactions.push({
        id: txId,
        tipo: 'gasto',
        monto: plan.montoCuota,
        moneda: plan.moneda,
        tasaCambio: settings.tipoCambio,
        cuentaId: plan.cuentaId,
        tarjetaDestinoId: null,
        categoria: 'Suscripciones / Tech',
        fecha: fechaCobro,
        nota: `[Auto] ${plan.nombre}`
      });

      plan.ultimoMesAplicado = currentMonthKey;
      appliedCount++;

      enqueueOperation(T_MOVS, 'upsert', {
        id: txId, tipo: 'gasto', monto: plan.montoCuota, moneda: plan.moneda,
        tasa_cambio: settings.tipoCambio, cuenta_id: plan.cuentaId,
        categoria: 'Suscripciones / Tech', fecha: fechaCobro, nota: `[Auto] ${plan.nombre}`
      });

      enqueueOperation(T_CUOTAS, 'upsert', {
        id: plan.id, tipo_plan: plan.tipoPlan, nombre: plan.nombre, cuenta_id: plan.cuentaId,
        moneda: plan.moneda, monto_total: plan.montoTotal, monto_cuota: plan.montoCuota,
        cuotas_totales: plan.cuotasTotales, cuotas_pagadas: plan.cuotasPagadas,
        dia_cobro: plan.diaCobro, ultimo_mes_aplicado: currentMonthKey
      });
    }
  });

  if (appliedCount > 0) {
    saveCache();
    renderAll();
    showToast(`${appliedCount} cobro(s) automático(s) aplicado(s)`);
  } else if (manualTrigger) {
    showToast('Cobros automáticos al día', 'warn');
  }
}

window.advanceAllActiveVisacuotas = function () {
  const activePlans = state.cuotas.filter(c => c.tipoPlan === 'visacuota' && c.cuotasPagadas < c.cuotasTotales);
  if (activePlans.length === 0) {
    showToast('No hay Visacuotas pendientes por avanzar', 'warn');
    return;
  }

  showDarkConfirm(`¿Sumar +1 cuota pagada a tus ${activePlans.length} plan(es) de Visacuotas activos?`, () => {
    activePlans.forEach(c => {
      c.cuotasPagadas += 1;
      enqueueOperation(T_CUOTAS, 'upsert', {
        id: c.id,
        tipo_plan: c.tipoPlan,
        nombre: c.nombre,
        cuenta_id: c.cuentaId,
        moneda: c.moneda,
        monto_total: c.montoTotal,
        monto_cuota: c.montoCuota,
        cuotas_totales: c.cuotasTotales,
        cuotas_pagadas: c.cuotasPagadas,
        dia_cobro: c.diaCobro,
        ultimo_mes_aplicado: c.ultimoMesAplicado || null
      });
    });
    saveCache();
    renderAll();
    showToast(`+1 cuota aplicada a ${activePlans.length} plan(es)`);
  });
};

// =========================================================
// 14. RENDERIZADO DE VISTAS Y GRÁFICAS
// =========================================================
let categoryChartInstance = null;
let dailyChartInstance = null;

function renderPreventiveAlertBanner() {
  const mount = document.getElementById('homePreventiveAlertMount');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const urgentCards = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0 && x.m.diasParaPago <= 7)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (urgentCards.length === 0) {
    mount.innerHTML = '';
    return;
  }

  const top = urgentCards[0];
  const isUrgent = top.m.diasParaPago <= 3;
  const daysStr = top.m.diasParaPago < 0
    ? `venció hace ${Math.abs(top.m.diasParaPago)}d`
    : (top.m.diasParaPago === 0 ? 'vence HOY' : `vence en ${top.m.diasParaPago}d (${formatHumanDate(top.m.fechaPago)})`);

  mount.innerHTML = `
    <div class="pro-alert-banner ${isUrgent ? 'urgent' : ''}">
      <div>
        <strong class="${isUrgent ? 'text-red' : 'text-amber'}">⏰ Recordatorio: ${top.cc.nombre}</strong>
        <div class="due-date-meta" style="margin-top:2px;">
          Corte de <strong class="mono">${formatMoney(top.m.saldoAlCorte)}</strong> ${daysStr}.
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-sm" onclick="quickPayCard('${top.cc.id}')">Pagar ahora</button>
    </div>
  `;
}

function renderSalaryCoverageHTML(totalCardsDueQ) {
  const sueldo = Number(settings.baseQuincena || 2029);
  const diff = sueldo - totalCardsDueQ;
  const pctSalaryUsed = sueldo > 0 ? (totalCardsDueQ / sueldo) * 100 : 0;
  const pctCovered = totalCardsDueQ > 0 ? Math.min(100, (sueldo / totalCardsDueQ) * 100) : 100;

  let statusTag = '';
  let barClass = 'good';

  if (totalCardsDueQ === 0) {
    statusTag = `<span class="status-tag status-good">Sueldo 100% libre</span>`;
  } else if (diff >= 0) {
    statusTag = `<span class="status-tag status-good">Cubre 100% · Sobra ${formatMoney(diff)}</span>`;
    barClass = pctSalaryUsed >= 80 ? 'warn' : 'good';
  } else {
    statusTag = `<span class="status-tag status-danger">Cubre ${pctCovered.toFixed(0)}% · Falta ${formatMoney(Math.abs(diff))}</span>`;
    barClass = 'danger';
  }

  return `
    <div class="salary-cov-box">
      <div class="acc-footer" style="margin-bottom:8px;">
        <strong>Cobertura de Cortes (${formatMoney(sueldo)})</strong>
        ${statusTag}
      </div>
      <div class="salary-cov-grid">
        <div>
          <div class="acc-metric-label">Sueldo Base</div>
          <div class="acc-metric-val mono text-green">${formatMoney(sueldo)}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(sueldo), 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">A Pagar en Cortes</div>
          <div class="acc-metric-val mono text-amber">${formatMoney(totalCardsDueQ)}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(totalCardsDueQ), 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">${diff >= 0 ? 'Sobra Libre' : 'Falta Cubrir'}</div>
          <div class="acc-metric-val mono ${diff >= 0 ? 'text-green' : 'text-red'}">${formatMoney(Math.abs(diff))}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(Math.abs(diff)), 'USD')}</div>
        </div>
        <div style="display:flex; align-items:center; justify-content:flex-end;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="openIncomeAdvisorModal()">Consejo</button>
        </div>
      </div>
      <div class="progress-track" style="height:6px; margin-top:10px;">
        <div class="progress-fill ${barClass}" style="width:${Math.min(100, pctSalaryUsed)}%"></div>
      </div>
    </div>
  `;
}

function renderHomeCompactUrgentCard(activeItems, futureItems, totalCardsDueQ) {
  const el = document.getElementById('homeCompactNextDue');
  if (!el) return;

  const pagosId = findViewIdByKeyword(['pago']) || 'viewPagos';
  const cardDueItems = activeItems.filter(i => i.kind === 'tarjeta');
  const nextItem = cardDueItems[0] || activeItems[0] || futureItems[0];

  if (!nextItem) {
    el.innerHTML = `
      <div class="home-urgent-card clear">
        <div class="home-urgent-top">
          <div>
            <strong style="font-size:0.9rem;">Sin cortes pendientes</strong>
            <div class="due-date-meta">Tus tarjetas están al día.</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="switchView('${pagosId}')">Abrir Cuadre →</button>
        </div>
      </div>
    `;
    return;
  }

  const isUrgent = nextItem.daysLeft <= 3;
  const tagClass = isUrgent ? 'status-danger' : (nextItem.daysLeft <= 7 ? 'status-warn' : 'status-blue');
  const daysText = nextItem.daysLeft < 0
    ? `Venció hace ${Math.abs(nextItem.daysLeft)}d`
    : (nextItem.daysLeft === 0 ? 'HOY' : `en ${nextItem.daysLeft}d`);

  const extraCount = Math.max(0, cardDueItems.length - 1);
  const payBtn = (nextItem.kind === 'tarjeta' || nextItem.kind === 'tarjeta_futura')
    ? `<button type="button" class="btn btn-primary btn-sm" onclick="quickPayCard('${nextItem.id}')">Pagar</button>`
    : (nextItem.kind === 'fijo' ? `<button type="button" class="btn btn-primary btn-sm" onclick="openAbonoModal('${nextItem.id}')">Abonar</button>` : '');

  el.innerHTML = `
    <div class="home-urgent-card ${isUrgent ? 'urgent' : ''}">
      <div class="home-urgent-top">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="acc-type-pill">PAGAR ESTE CORTE</span>
            <strong style="font-size:0.95rem;">${nextItem.title}</strong>
            <span class="status-tag ${tagClass} mono">${formatHumanDate(nextItem.dateObj)} · ${daysText}</span>
          </div>
          <div class="due-date-meta">${nextItem.subtitle}</div>
        </div>
        <div>
          <div class="mono ${isUrgent ? 'text-red' : 'text-amber'}" style="font-size:1.05rem; font-weight:700;">${nextItem.displayAmount}</div>
          <div class="due-date-meta mono">≈ ${formatMoney(toUSD(nextItem.amountQ), 'USD')}</div>
        </div>
      </div>
      <div class="home-urgent-footer">
        <span class="due-date-meta" style="margin:0;">
          ${extraCount > 0 ? `+${extraCount} tarjeta(s) más · Total: <strong>${formatMoney(totalCardsDueQ)}</strong>` : `Total cortes: <strong>${formatMoney(totalCardsDueQ)}</strong>`}
        </span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="switchView('${pagosId}')">Desglose →</button>
          ${payBtn}
        </div>
      </div>
    </div>
  `;
}

function renderDueItemRow(item, includeActionBtn = true) {
  const urgencyClass = item.daysLeft <= 3 ? 'urgent' : (item.daysLeft <= 7 ? 'soon' : 'normal');
  const tagClass = item.daysLeft <= 3 ? 'status-danger' : (item.daysLeft <= 7 ? 'status-warn' : 'status-blue');
  const daysText = item.daysLeft < 0
    ? `Venció hace ${Math.abs(item.daysLeft)}d`
    : (item.daysLeft === 0 ? 'HOY' : `${item.daysLeft}d`);

  const typeLabel = item.kind === 'tarjeta' ? 'CORTE'
    : (item.kind === 'fijo' ? 'FIJO'
    : (item.kind === 'automatico' ? 'AUTO' : 'POST-CORTE'));

  let actionBtn = '';
  if (includeActionBtn) {
    if (item.kind === 'tarjeta' || item.kind === 'tarjeta_futura') {
      actionBtn = `
        <button class="btn btn-ghost btn-sm" onclick="loadCardIntoSimulator('${item.id}')">Cuadrar</button>
        <button class="btn btn-primary btn-sm" onclick="quickPayCard('${item.id}')">Pagar</button>
      `;
    } else if (item.kind === 'fijo') {
      actionBtn = `<button class="btn btn-secondary btn-sm" onclick="openAbonoModal('${item.id}')">Abonar</button>`;
    }
  }

  return `
    <div class="due-row ${urgencyClass}">
      <div class="due-left">
        <div class="due-title-row">
          <span class="acc-type-pill">${typeLabel}</span>
          <span class="due-name">${item.title}</span>
          <span class="status-tag ${tagClass} mono">${formatHumanDate(item.dateObj)} · ${daysText}</span>
        </div>
        <div class="due-date-meta">${item.subtitle}</div>
      </div>
      <div class="due-right">
        <div class="due-amount-stack">
          <span class="due-amount mono ${item.daysLeft <= 3 ? 'text-red' : 'text-amber'}">${item.displayAmount}</span>
          <span class="due-sub-amt mono">≈ ${formatMoney(toUSD(item.amountQ), 'USD')}${item.extraNote ? ' · ' + item.extraNote : ''}</span>
        </div>
        <div style="display:flex; gap:6px;">${actionBtn}</div>
      </div>
    </div>
  `;
}

function renderDueSections() {
  ensureExtraStylesAndContainers();
  renderPreventiveAlertBanner();
  renderBuyWindowChartSection();
  renderPurchaseAdvisorCard();
  renderSimulator();

  const { activeItems, futureItems, totalCardsDueQ } = buildDueSchedule();

  setTextSafe('navPagosBadge', activeItems.length + futureItems.length);
  setTextSafe('dockPagosBadge', activeItems.length + futureItems.length);
  setTextSafe('pagosTotalActivoBadge', `Cortes: ${formatMoney(totalCardsDueQ)}`);

  renderHomeCompactUrgentCard(activeItems, futureItems, totalCardsDueQ);

  const covHTML = renderSalaryCoverageHTML(totalCardsDueQ);
  const pagosCovEl = document.getElementById('pagosSalaryCoverage');
  if (pagosCovEl) pagosCovEl.innerHTML = covHTML;

  const fullEl = document.getElementById('fullDueContainer');
  if (fullEl) {
    if (activeItems.length === 0) {
      fullEl.innerHTML = `<div class="empty-state" style="padding:12px;">Sin cortes pendientes por pagar ahora.</div>`;
    } else {
      fullEl.innerHTML = activeItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }

  const futureEl = document.getElementById('futureDueContainer');
  if (futureEl) {
    if (futureItems.length === 0) {
      futureEl.innerHTML = `<div class="empty-state" style="padding:12px;">Sin consumos post-corte acumulados.</div>`;
    } else {
      futureEl.innerHTML = futureItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }
}

function renderAll() {
  ensureExtraStylesAndContainers();

  const focusSel = document.getElementById('salaryFocusSelect');
  if (focusSel) {
    const creditCards = state.accounts.filter(a => a.tipo === 'credito');
    focusSel.innerHTML = `<option value="ALL_CUTS">Todas las tarjetas (Solo corte)</option>` +
      creditCards.map(c => `<option value="${c.id}">Solo ${c.nombre} (Corte)</option>`).join('');
    focusSel.value = selectedSalaryFocusCardId;
  }

  setTextSafe('qInlineBase', formatMoney(settings.baseQuincena));
  setTextSafe('qInlineRate', `Q ${Number(settings.tipoCambio).toFixed(2)}`);
  const inQ = document.getElementById('inlineCfgQuincena');
  const inTC = document.getElementById('inlineCfgTipoCambio');
  if (inQ && document.activeElement !== inQ) inQ.value = Number(settings.baseQuincena).toFixed(2);
  if (inTC && document.activeElement !== inTC) inTC.value = Number(settings.tipoCambio).toFixed(2);

  setTextSafe('recCountCuotas', state.cuotas.length);
  setTextSafe('recCountFijos', state.fijos.length);

  const analysis = generateInsightsAndAlerts();
  setTextSafe('navAlertBadge', analysis.notifications.length);
  const bellBadge = document.getElementById('headerBellBadge');
  if (bellBadge) {
    bellBadge.textContent = analysis.notifications.length;
    bellBadge.classList.toggle('hidden', analysis.notifications.length === 0);
  }

  let totalDisponibleTarjetasQ = 0;
  let totalDisponibleTarjetasUSD = 0;
  let nextDueText = 'Sin pagos urgentes';

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  creditCards.forEach(cc => {
    const m = getCardCycleMetrics(cc);
    totalDisponibleTarjetasQ += m.disponible;
    totalDisponibleTarjetasUSD += m.disponibleUSD;
  });

  const cardsWithDue = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (cardsWithDue.length > 0) {
    const first = cardsWithDue[0];
    const extraCards = cardsWithDue.length > 1 ? ` (+${cardsWithDue.length - 1})` : '';
    nextDueText = `${first.cc.nombre}: ${formatMoney(first.m.saldoAlCorte)} en ${first.m.diasParaPago}d${extraCards}`;
  } else {
    const cardsWithPostCut = creditCards
      .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
      .filter(x => x.m.paraDespues > 0)
      .sort((a, b) => a.m.fechaPagoSiguiente - b.m.fechaPagoSiguiente);
    if (cardsWithPostCut.length > 0) {
      const firstPost = cardsWithPostCut[0];
      nextDueText = `${firstPost.cc.nombre}: ${formatMoney(firstPost.m.paraDespues)} post-corte`;
    }
  }

  setTextSafe('kpiLiquidez', formatMoney(analysis.totalLiquidez));
  const kpiLiqEl = document.getElementById('kpiLiquidez');
  if (kpiLiqEl && kpiLiqEl.parentElement) {
    kpiLiqEl.classList.remove('text-red');
    let subLiq = kpiLiqEl.parentElement.querySelector('.kpi-usd-sub');
    if (!subLiq) {
      subLiq = document.createElement('div');
      subLiq.className = 'kpi-sub mono kpi-usd-sub';
      kpiLiqEl.parentElement.appendChild(subLiq);
    }
    subLiq.textContent = `≈ ${formatMoney(toUSD(analysis.totalLiquidez), 'USD')}`;
  }

  setTextSafe('kpiPorPagar', formatMoney(analysis.totalPorPagar));
  setTextSafe('kpiProximoVencimiento', nextDueText);

  setTextSafe('secKpiParaDespues', formatMoney(analysis.totalParaDespues));
  setTextSafe('secKpiParaDespuesUSD', `≈ ${formatMoney(toUSD(analysis.totalParaDespues), 'USD')}`);
  setTextSafe('secKpiDisponibleTotal', formatMoney(totalDisponibleTarjetasQ));
  setTextSafe('secKpiDisponibleTotalUSD', `≈ ${formatMoney(totalDisponibleTarjetasUSD, 'USD')}`);

  const qm = getQuincenaMetrics();
  setTextSafe('quincenaPeriodoLabel', `${qm.focusLabel} · ${formatISO(qm.startQuincena)} al ${formatISO(qm.endQuincena)}`);
  setTextSafe('quincenaDiasBadge', `Faltan ${qm.diasRestantes}d`);
  setTextSafe('qBaseVal', formatMoney(qm.base));
  setTextSafe('qGastadoVal', formatMoney(qm.gastadoQuincena));

  const qRestEl = document.getElementById('qRestanteVal');
  if (qRestEl) {
    qRestEl.textContent = formatMoney(qm.restante);
    qRestEl.className = `acc-metric-val mono ${qm.restante < 0 ? 'text-red' : 'text-green'}`;
  }

  const qBar = document.getElementById('qProgressBar');
  if (qBar) {
    qBar.style.width = `${Math.min(100, qm.pct)}%`;
    qBar.className = `progress-fill ${qm.pct > 100 ? 'danger' : (qm.pct >= 80 ? 'warn' : 'good')}`;
  }

  setTextSafe('qRitmoText', `Libre: ${formatMoney(qm.restante)} (≈ ${formatMoney(toUSD(Math.max(0, qm.restante)), 'USD')})`);
  setTextSafe('qPctText', `${qm.pct.toFixed(0)}% del sueldo`);

  renderDueSections();
  renderAccounts();
  renderCuotas();
  renderFijos();
  populateSelects();
  renderTransactionsTable();
  renderInsights(analysis.insights);
  renderCharts();
  cleanRedundantDOMTexts();
  cleanHeaderElements();
}

function renderAccounts() {
  const container = document.getElementById('accountsContainer');
  if (!container) return;

  if (state.accounts.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin cuentas registradas.</p><button class="btn btn-secondary" onclick="openAccountModal()">+ Agregar Cuenta</button></div>`;
    return;
  }

  container.innerHTML = state.accounts.map(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';

      return `
        <div class="acc-card">
          <div class="acc-top">
            <div class="acc-name">${acc.nombre}</div>
            <div class="acc-top-right">
              <button class="icon-btn" onclick="openAccountModal('${acc.id}')" title="Editar">✎</button>
              <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
            </div>
          </div>
          <div class="debit-clean-balance">
            <div class="acc-metric-val mono text-green" style="font-size:1.3rem;">${formatMoney(bal, mon)}</div>
          </div>
        </div>
      `;
    }

    const m = getCardCycleMetrics(acc);
    const cardStateClass = m.saldoAlCorte > 0 && m.diasParaPago <= 4
      ? 'urgent-pay'
      : (m.biAdvice.status === 'optimal' ? 'optimal-use' : (m.biAdvice.status === 'wait' ? 'near-cut' : ''));

    const biTagClass = m.biAdvice.status === 'optimal' ? 'status-good' : (m.biAdvice.status === 'wait' ? 'status-warn' : 'status-blue');
    const barClass = m.utilizacion > 60 ? 'danger' : (m.utilizacion > 30 ? 'warn' : 'good');

    let payBadgeText = `Sin saldo cortado (${formatHumanDate(m.fechaPago)})`;
    if (m.saldoAlCorte > 0) {
      payBadgeText = `Pagar ${formatMoney(m.saldoAlCorte)} en ${m.diasParaPago}d (${formatHumanDate(m.fechaPago)})`;
    } else if (m.paraDespues > 0) {
      payBadgeText = `Próx. pago ${formatMoney(m.paraDespues)} (${formatHumanDate(m.fechaPagoSiguiente)})`;
    }

    const usdSectionHTML = `
      <div class="usd-sub-box">
        <div>
          <div class="acc-metric-label">Deuda $</div>
          <div class="acc-metric-val mono text-blue" style="font-size:0.88rem;">${formatMoney(m.deudaTotalUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Disp. $</div>
          <div class="acc-metric-val mono text-green" style="font-size:0.88rem;">${formatMoney(m.disponibleUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Límite $</div>
          <div class="acc-metric-val mono" style="font-size:0.88rem;">${formatMoney(m.limiteVinculadoUSD, 'USD')}</div>
        </div>
      </div>
    `;

    const autoStripHTML = m.autoInfo.autos.length > 0 ? `
      <div class="card-auto-strip">
        <span>🔄 Auto: <strong>${m.autoInfo.autos.map(a => a.nombre).join(', ')}</strong></span>
        <span class="mono">${formatMoney(m.autoInfo.totalMensualQ)}/mes</span>
      </div>
    ` : '';

    const topeLineHTML = acc.limiteAlerta > 0
      ? `<div class="due-date-meta" style="margin-top:4px;">Gasto ciclo vs. tope: <strong class="mono">${formatMoney(m.saldoAlCorte + m.paraDespues)}</strong> / <span class="mono">${formatMoney(acc.limiteAlerta)}</span></div>`
      : '';

    return `
      <div class="acc-card ${cardStateClass}">
        <div class="acc-top">
          <div>
            <div class="acc-name">${acc.nombre}</div>
            <div class="acc-metric-label">Corte ${acc.diaCorte} · Pago ${acc.diaPago} · Límite <strong class="mono">${formatMoney(acc.limite)}</strong></div>
          </div>
          <div class="acc-top-right">
            <button class="btn btn-ghost btn-sm" onclick="openAccountModal('${acc.id}')">Ajustar</button>
            <button class="icon-btn" onclick="loadCardIntoSimulator('${acc.id}')" title="Cuadrar">⇄</button>
            <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts-3">
          <div>
            <div class="acc-metric-label">Pagar Ahorita</div>
            <div class="acc-metric-val mono ${m.saldoAlCorte > 0 ? 'text-amber' : ''}">${formatMoney(m.saldoAlCorte)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.saldoAlCorte), 'USD')}</div>
          </div>
          <div>
            <div class="acc-metric-label">Para Después</div>
            <div class="acc-metric-val mono">${formatMoney(m.paraDespues)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.paraDespues), 'USD')}</div>
          </div>
          <div>
            <div class="acc-metric-label">Visacuotas</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(m.vc.cuotaMensualQ)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.vc.cuotaMensualQ), 'USD')}</div>
          </div>
        </div>

        ${usdSectionHTML}
        ${autoStripHTML}

        <div style="margin-top:6px;">
          <div class="acc-footer" style="margin-bottom:4px;">
            <span>Gastado: <strong class="mono text-amber">${formatMoney(m.usadoSobreLimiteQ)}</strong> <span class="due-date-meta mono">(${m.utilizacion.toFixed(0)}%)</span></span>
            <span>Disponible: <strong class="mono text-green">${formatMoney(m.disponible)}</strong>${m.hasManualQ ? '<span class="manual-badge">Ajustado</span>' : ''}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${barClass}" style="width:${Math.min(100, m.utilizacion)}%"></div>
          </div>
          ${topeLineHTML}
        </div>

        <div class="acc-footer">
          <span class="status-tag ${m.saldoAlCorte > 0 && m.diasParaPago <= 5 ? 'status-danger' : 'status-warn'} mono">
            ${payBadgeText}
          </span>
          <span class="status-tag ${biTagClass}">${m.biAdvice.label}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderCuotas() {
  const summaryEl = document.getElementById('visacuotasSummary');
  const container = document.getElementById('cuotasContainer');
  if (!summaryEl || !container) return;

  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');

  if (creditCards.length === 0) {
    summaryEl.innerHTML = `<span class="panel-meta">Agrega una tarjeta para ver Visacuotas.</span>`;
  } else {
    summaryEl.innerHTML = creditCards.map(cc => {
      const vc = getCardVisacuotasMetrics(cc.id);
      return `
        <div class="vc-pill">
          <strong>${cc.nombre}:</strong>
          <span class="mono text-blue">${formatMoney(vc.cuotaMensualQ)}/mes</span>
          <span class="panel-meta">(Restante: <span class="mono">${formatMoney(vc.saldoPendienteTotalQ)}</span>)</span>
        </div>
      `;
    }).join('');
  }

  if (state.cuotas.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin Visacuotas ni pagos automáticos.</p><button class="btn btn-secondary" onclick="openCuotaModal()">+ Agregar Plan</button></div>`;
    return;
  }

  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  container.innerHTML = state.cuotas.map(c => {
    const isVC = c.tipoPlan === 'visacuota';
    const restantes = Math.max(0, c.cuotasTotales - c.cuotasPagadas);
    const saldoPendiente = c.montoCuota * restantes;
    const pct = c.cuotasTotales > 0 ? (c.cuotasPagadas / c.cuotasTotales) * 100 : 0;
    const autoApplied = !isVC && c.ultimoMesAplicado === currentMonthKey;

    return `
      <div class="acc-card">
        <div class="acc-top">
          <div>
            <div class="acc-name">${c.nombre}</div>
            <div class="acc-metric-label">${accMap[c.cuentaId] || 'Cuenta'} · Día ${c.diaCobro}</div>
          </div>
          <div class="acc-top-right">
            <span class="acc-type-pill">${isVC ? 'CUOTA' : 'AUTO'}</span>
            <button class="icon-btn" onclick="openCuotaModal('${c.id}')" title="Editar">✎</button>
            <button class="icon-btn del" onclick="deleteCuota('${c.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts">
          <div>
            <div class="acc-metric-label">Mensual</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(c.montoCuota, c.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">${isVC ? 'Pendiente' : 'Estado del mes'}</div>
            <div class="acc-metric-val mono">${isVC ? formatMoney(saldoPendiente, c.moneda) : (autoApplied ? '✓ Cargado' : 'Programado')}</div>
          </div>
        </div>

        ${isVC ? `
          <div>
            <div class="acc-footer" style="margin-bottom:4px;">
              <span><strong>${c.cuotasPagadas}/${c.cuotasTotales}</strong> pagadas</span>
              <button class="btn btn-ghost btn-sm" onclick="advanceVisacuota('${c.id}')">+1 Cuota</button>
            </div>
            <div class="progress-track">
              <div class="progress-fill good" style="width:${Math.min(100, pct)}%"></div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function renderFijos() {
  const container = document.getElementById('fijosContainer');
  if (!container) return;

  if (state.fijos.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin gastos fijos registrados.</p><button class="btn btn-secondary" onclick="openFijoModal()">+ Agregar Fijo</button></div>`;
    return;
  }

  container.innerHTML = state.fijos.map(f => {
    const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
    const pct = f.montoObjetivo > 0 ? (f.montoAbonado / f.montoObjetivo) * 100 : 0;
    const completado = falta <= 0.01;

    return `
      <div class="acc-card ${completado ? 'optimal-use' : ''}">
        <div class="acc-top">
          <div>
            <div class="acc-name">${f.nombre}</div>
            <div class="acc-metric-label">Vence día ${f.diaVencimiento}</div>
          </div>
          <div class="acc-top-right">
            <button class="icon-btn" onclick="openFijoModal('${f.id}')" title="Editar">✎</button>
            <button class="icon-btn del" onclick="deleteFijo('${f.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts-3">
          <div>
            <div class="acc-metric-label">Total</div>
            <div class="acc-metric-val mono">${formatMoney(f.montoObjetivo, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Abonado</div>
            <div class="acc-metric-val mono text-green">${formatMoney(f.montoAbonado, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Falta</div>
            <div class="acc-metric-val mono ${completado ? 'text-green' : 'text-amber'}">${formatMoney(falta, f.moneda)}</div>
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill ${completado ? 'good' : 'warn'}" style="width:${Math.min(100, pct)}%"></div>
        </div>

        <div class="acc-footer">
          <span class="status-tag ${completado ? 'status-good' : 'status-warn'}">${completado ? 'Cubierto 100%' : pct.toFixed(0) + '%'}</span>
          ${!completado ? `<button class="btn btn-primary btn-sm" onclick="openAbonoModal('${f.id}')">+ Abonar</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderTransactionsTable() {
  const tbody = document.getElementById('txTableBody');
  const fAccEl = document.getElementById('filterAccount');
  const fTypeEl = document.getElementById('filterType');
  if (!tbody || !fAccEl || !fTypeEl) return;

  const fAcc = fAccEl.value;
  const fType = fTypeEl.value;
  const searchQuery = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
  const periodVal = document.getElementById('filterPeriod')?.value || 'ALL';
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));
  const qm = getQuincenaMetrics();

  const filtered = [...state.transactions]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .filter(tx => {
      if (fAcc !== 'ALL' && tx.cuentaId !== fAcc && tx.tarjetaDestinoId !== fAcc) return false;
      if (fType !== 'ALL' && tx.tipo !== fType) return false;
      if (periodVal === 'QUINCENA') {
        const d = new Date(tx.fecha + 'T00:00:00');
        if (d < qm.startQuincena || d > qm.endQuincena) return false;
      } else if (periodVal === 'MES') {
        const d = new Date(tx.fecha + 'T00:00:00');
        if (d.getMonth() !== today.getMonth() || d.getFullYear() !== today.getFullYear()) return false;
      }
      if (searchQuery) {
        const hay = `${tx.nota || ''} ${tx.categoria || ''} ${accMap[tx.cuentaId] || ''}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

  const summaryEl = document.getElementById('histSummaryStrip');
  if (summaryEl) {
    const totalGastosQ = filtered
      .filter(t => t.tipo === 'gasto')
      .reduce((s, t) => s + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    const totalIngresosQ = filtered
      .filter(t => t.tipo === 'ingreso')
      .reduce((s, t) => s + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    summaryEl.innerHTML = `
      <span>Mostrando <strong>${filtered.length}</strong> mov.</span>
      <span>Gastos: <strong class="mono text-amber">${formatMoney(totalGastosQ)}</strong> · Ingresos: <strong class="mono text-green">${formatMoney(totalIngresosQ)}</strong></span>
    `;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">Sin movimientos con esos filtros.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(tx => {
    let sign = '-';
    let amountClass = '';
    const origenNombre = tx.cuentaId ? (accMap[tx.cuentaId] || 'Cuenta eliminada') : 'Pago directo';
    let accLabel = origenNombre;

    if (tx.tipo === 'ingreso') {
      sign = '+';
      amountClass = 'text-green';
    } else if (tx.tipo === 'pago_tarjeta') {
      sign = '⇄ ';
      amountClass = 'text-amber';
      accLabel = `${origenNombre} → ${accMap[tx.tarjetaDestinoId] || 'Tarjeta'}`;
    }

    const eqAlt = tx.moneda === 'USD'
      ? `<span class="tx-cat">≈ ${formatMoney(toGTQ(tx.monto, 'USD', tx.tasaCambio))}</span>`
      : `<span class="tx-cat">≈ ${formatMoney(toUSD(tx.monto, tx.tasaCambio), 'USD')}</span>`;

    return `
      <tr>
        <td class="mono" style="color:var(--text-secondary); white-space:nowrap;">${tx.fecha}</td>
        <td>
          <strong>${tx.nota}</strong>
          <span class="tx-cat">${tx.tipo === 'pago_tarjeta' ? 'Pago Tarjeta' : tx.categoria} · ${accLabel}</span>
        </td>
        <td style="color:var(--text-secondary);">${accLabel}</td>
        <td class="text-right mono ${amountClass}" style="font-weight:600; white-space:nowrap;">
          ${sign}${formatMoney(tx.monto, tx.moneda)}
          ${eqAlt}
        </td>
        <td class="text-right" style="white-space:nowrap;">
          <button class="icon-btn" onclick="openTxModal('${tx.id}')" title="Editar">✎</button>
          <button class="icon-btn del" onclick="deleteTransaction('${tx.id}')" title="Eliminar">✕</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderInsights(insights) {
  const el = document.getElementById('insightsContainer');
  if (!el) return;
  el.innerHTML = insights.map(i => `
    <div class="insight-item ${i.level}">
      <div class="insight-title">${i.title}</div>
      <div class="insight-desc">${i.desc}</div>
    </div>
  `).join('');
}

function renderCharts() {
  if (typeof Chart === 'undefined') return;
  const catCanvas = document.getElementById('categoryChart');
  const dailyCanvas = document.getElementById('dailyChart');
  if (!catCanvas || !dailyCanvas) return;

  Chart.defaults.color = '#9ca3af';
  Chart.defaults.font.family = "'JetBrains Mono', monospace";
  Chart.defaults.font.size = 11;

  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const catTotals = {};

  state.transactions.forEach(t => {
    const d = new Date(t.fecha + 'T00:00:00');
    if (t.tipo === 'gasto' && d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
      catTotals[t.categoria] = (catTotals[t.categoria] || 0) + toGTQ(t.monto, t.moneda, t.tasaCambio);
    }
  });

  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const labels = entries.length ? entries.map(e => e[0]) : ['Sin gastos'];
  const data = entries.length ? entries.map(e => e[1]) : [0];

  if (categoryChartInstance) categoryChartInstance.destroy();
  categoryChartInstance = new Chart(catCanvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ data, backgroundColor: entries.length ? '#f3f4f6' : '#222630', borderRadius: 4, barThickness: 14 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: '#1f232d' }, border: { display: false }, beginAtZero: true },
        y: { grid: { display: false }, border: { display: false } }
      }
    }
  });

  const dayLabels = [];
  const dayValues = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const iso = formatISO(d);
    dayLabels.push(iso.slice(5));
    const sum = state.transactions
      .filter(t => t.tipo === 'gasto' && t.fecha === iso)
      .reduce((acc, t) => acc + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    dayValues.push(sum);
  }

  if (dailyChartInstance) dailyChartInstance.destroy();
  dailyChartInstance = new Chart(dailyCanvas, {
    type: 'bar',
    data: {
      labels: dayLabels,
      datasets: [{ data: dayValues, backgroundColor: '#10b981', borderRadius: 3, barThickness: 18 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: { grid: { color: '#1f232d' }, border: { display: false }, beginAtZero: true }
      }
    }
  });
}

function populateSelects() {
  const filterAcc = document.getElementById('filterAccount');
  if (filterAcc) {
    const prevFilter = filterAcc.value;
    filterAcc.innerHTML = `<option value="ALL">Todas las cuentas</option>` +
      state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
    filterAcc.value = prevFilter || 'ALL';
  }

  const txCuenta = document.getElementById('txCuenta');
  const txTarjetaDestino = document.getElementById('txTarjetaDestino');
  const txTipoEl = document.getElementById('txTipo');
  if (!txCuenta || !txTarjetaDestino || !txTipoEl) return;

  const prevCuenta = txCuenta.value;
  const prevDest = txTarjetaDestino.value;

  const tipo = txTipoEl.value;
  if (tipo === 'pago_tarjeta' || tipo === 'ingreso') {
    const liquidAccs = state.accounts.filter(a => a.tipo !== 'credito');
    if (liquidAccs.length > 0) {
      txCuenta.innerHTML = liquidAccs.map(a => {
        const mon = a.moneda || 'GTQ';
        return `<option value="${a.id}">${a.nombre} (${formatMoney(getLiquidBalance(a), mon)})</option>`;
      }).join('');
    } else if (tipo === 'pago_tarjeta') {
      txCuenta.innerHTML = `<option value="">Pago directo / Efectivo (sin cuenta débito)</option>`;
    } else {
      txCuenta.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
    }
  } else {
    txCuenta.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
  }
  if (prevCuenta && Array.from(txCuenta.options).some(o => o.value === prevCuenta)) {
    txCuenta.value = prevCuenta;
  }

  const creditAccs = state.accounts.filter(a => a.tipo === 'credito');
  txTarjetaDestino.innerHTML = creditAccs.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
  if (prevDest && Array.from(txTarjetaDestino.options).some(o => o.value === prevDest)) {
    txTarjetaDestino.value = prevDest;
  }
}

// =========================================================
// 15. MODALES DE CREACIÓN Y EDICIÓN + CRUD SEGURO
// =========================================================
function updateCardPaymentHelperBox(autoFillAmount = false) {
  const txTipo = document.getElementById('txTipo');
  const destEl = document.getElementById('txTarjetaDestino');
  const editId = document.getElementById('txEditId')?.value;
  if (!txTipo || !destEl) return;

  let helperBox = document.getElementById('txCardPayHelperBox');
  if (txTipo.value !== 'pago_tarjeta') {
    if (helperBox) helperBox.remove();
    return;
  }

  if (!helperBox) {
    helperBox = document.createElement('div');
    helperBox.id = 'txCardPayHelperBox';
    helperBox.className = 'tx-pay-summary-box';
    const destWrap = document.getElementById('fieldTarjetaDestino') || destEl.parentElement;
    if (destWrap && destWrap.parentElement) {
      destWrap.insertAdjacentElement('afterend', helperBox);
    }
  }

  const cc = state.accounts.find(a => a.id === destEl.value);
  if (!cc) {
    helperBox.innerHTML = '';
    return;
  }

  const m = getCardCycleMetrics(cc);
  const amountToPayNow = m.saldoAlCorte > 0 ? m.saldoAlCorte : m.paraDespues;

  if (autoFillAmount && !editId) {
    const montoEl = document.getElementById('txMonto');
    const notaEl = document.getElementById('txNota');
    const monEl = document.getElementById('txMoneda');
    if (monEl) monEl.value = 'GTQ';
    if (montoEl && amountToPayNow > 0) {
      montoEl.value = amountToPayNow.toFixed(2);
    }
    if (notaEl && (!notaEl.value.trim() || notaEl.value.startsWith('Pago '))) {
      notaEl.value = `Pago ${cc.nombre}`;
    }
  }

  helperBox.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
      <span style="color:#9ca3af;">A pagar este corte (${formatHumanDate(m.fechaPago)}):</span>
      <strong class="mono text-amber">${formatMoney(m.saldoAlCorte)}</strong>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <span style="color:#9ca3af;">Ya gastado para el siguiente corte:</span>
      <strong class="mono text-blue">${formatMoney(m.paraDespues)}</strong>
    </div>
  `;
}

window.openTxModal = function (editId = null) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una cuenta o tarjeta', 'warn');
    openAccountModal();
    return;
  }

  const form = document.getElementById('formTx');
  if (!form) return;
  form.reset();
  document.getElementById('txEditId').value = editId || '';
  setTextSafe('modalTxTitle', editId ? 'Editar Movimiento' : 'Registrar Movimiento');

  if (editId) {
    const tx = state.transactions.find(t => t.id === editId);
    if (tx) {
      document.getElementById('txTipo').value = tx.tipo;
      toggleTxFields(false);
      document.getElementById('txMoneda').value = tx.moneda || 'GTQ';
      document.getElementById('txMonto').value = tx.monto;
      document.getElementById('txFecha').value = tx.fecha;
      if (tx.cuentaId) document.getElementById('txCuenta').value = tx.cuentaId;
      if (tx.tarjetaDestinoId) document.getElementById('txTarjetaDestino').value = tx.tarjetaDestinoId;
      document.getElementById('txCategoria').value = tx.categoria || 'Compras / Otros';
      document.getElementById('txNota').value = tx.nota;
      updateCardPaymentHelperBox(false);
    }
  } else {
    document.getElementById('txTipo').value = 'gasto';
    document.getElementById('txMoneda').value = 'GTQ';
    document.getElementById('txFecha').value = formatISO(today);
    toggleTxFields(true);
  }

  document.getElementById('modalTx').showModal();
};

window.openAccountModal = function (editId = null) {
  ensureExtraStylesAndContainers();
  const form = document.getElementById('formAccount');
  if (!form) return;
  form.reset();
  document.getElementById('accEditId').value = editId || '';
  setTextSafe('modalAccTitle', editId ? 'Editar Cuenta / Tarjeta' : 'Nueva Cuenta o Tarjeta');

  if (editId) {
    const acc = state.accounts.find(a => a.id === editId);
    if (acc) {
      document.getElementById('accNombre').value = acc.nombre;
      document.getElementById('accTipo').value = acc.tipo;
      if (document.getElementById('accMoneda')) document.getElementById('accMoneda').value = acc.moneda || 'GTQ';
      toggleAccountFields();
      document.getElementById('accSaldo').value = acc.saldoInicial || 0;
      document.getElementById('accLimite').value = acc.limite || 5000;
      if (document.getElementById('accLimiteUSD')) document.getElementById('accLimiteUSD').value = acc.limiteUSD || 0;

      if (acc.tipo === 'credito') {
        const m = getCardCycleMetrics(acc);
        if (document.getElementById('accManualDispQ')) {
          document.getElementById('accManualDispQ').value = acc.hasManualQ ? m.disponible.toFixed(2) : '';
        }
        if (document.getElementById('accManualDispUSD')) {
          document.getElementById('accManualDispUSD').value = acc.hasManualUSD ? m.disponibleUSD.toFixed(2) : '';
        }
      }

      document.getElementById('accCorte').value = acc.diaCorte || 8;
      document.getElementById('accPago').value = acc.diaPago || 2;
      document.getElementById('accLimiteAlerta').value = acc.limiteAlerta || 0;
    }
  } else {
    document.getElementById('accTipo').value = 'credito';
    if (document.getElementById('accMoneda')) document.getElementById('accMoneda').value = 'GTQ';
    toggleAccountFields();
  }

  document.getElementById('modalAccount').showModal();
};

window.openCuotaModal = function (editId = null) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una tarjeta o cuenta', 'warn');
    return;
  }

  const form = document.getElementById('formCuota');
  if (!form) return;
  form.reset();
  document.getElementById('cuotaEditId').value = editId || '';
  setTextSafe('modalCuotaTitle', editId ? 'Editar Cuota / Automático' : 'Nueva Visacuota o Automático');

  const selectAcc = document.getElementById('cuotaCuentaId');
  selectAcc.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');

  if (editId) {
    const c = state.cuotas.find(x => x.id === editId);
    if (c) {
      document.getElementById('cuotaTipoPlan').value = c.tipoPlan;
      toggleCuotaFields();
      selectAcc.value = c.cuentaId;
      document.getElementById('cuotaNombre').value = c.nombre;
      document.getElementById('cuotaMoneda').value = c.moneda || 'GTQ';
      document.getElementById('cuotaMontoTotal').value = c.montoTotal || '';
      document.getElementById('cuotaTotales').value = c.cuotasTotales;
      document.getElementById('cuotaPagadas').value = c.cuotasPagadas;
      document.getElementById('cuotaMensual').value = c.montoCuota;
      document.getElementById('cuotaDiaCobro').value = c.diaCobro;
    }
  } else {
    document.getElementById('cuotaTipoPlan').value = 'visacuota';
    toggleCuotaFields();
  }

  document.getElementById('modalCuota').showModal();
};

window.openFijoModal = function (editId = null) {
  const form = document.getElementById('formFijo');
  if (!form) return;
  form.reset();
  document.getElementById('fijoEditId').value = editId || '';
  setTextSafe('modalFijoTitle', editId ? 'Editar Gasto Fijo' : 'Nuevo Gasto Fijo');

  if (editId) {
    const f = state.fijos.find(x => x.id === editId);
    if (f) {
      document.getElementById('fijoNombre').value = f.nombre;
      document.getElementById('fijoMoneda').value = f.moneda || 'GTQ';
      document.getElementById('fijoMontoObjetivo').value = f.montoObjetivo;
      document.getElementById('fijoMontoAbonado').value = f.montoAbonado;
      document.getElementById('fijoDiaVenc').value = f.diaVencimiento;
    }
  }

  document.getElementById('modalFijo').showModal();
};

window.openAbonoModal = function (fijoId) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una cuenta o tarjeta', 'warn');
    return;
  }
  const f = state.fijos.find(x => x.id === fijoId);
  if (!f) return;

  const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
  document.getElementById('abonoFijoId').value = f.id;
  setTextSafe('abonoFijoResumen', `${f.nombre} · Falta por cubrir: ${formatMoney(falta, f.moneda)}`);
  document.getElementById('abonoMonto').value = falta.toFixed(2);
  document.getElementById('abonoFecha').value = formatISO(today);

  const sel = document.getElementById('abonoCuentaId');
  sel.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre} (${a.tipo.toUpperCase()})</option>`).join('');

  document.getElementById('modalAbonoFijo').showModal();
};

window.deleteTransaction = function (id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_MOVS, 'delete', { id });
  showToast('Movimiento eliminado');
};

window.deleteAccount = function (id) {
  const acc = state.accounts.find(a => a.id === id);
  if (!acc) return;

  const isCredit = acc.tipo === 'credito';
  const msg = isCredit
    ? `¿Eliminar la tarjeta "${acc.nombre}" y sus cuotas asociadas?`
    : `¿Eliminar la cuenta "${acc.nombre}"? Tus pagos hechos a tarjetas de crédito se conservarán intactos.`;

  showDarkConfirm(msg, () => {
    state.accounts = state.accounts.filter(a => a.id !== id);

    if (isCredit) {
      state.transactions = state.transactions.filter(t => t.cuentaId !== id && t.tarjetaDestinoId !== id);
      state.cuotas = state.cuotas.filter(c => c.cuentaId !== id);
    } else {
      state.transactions.forEach(t => {
        if (t.cuentaId === id) {
          t.cuentaId = null;
          enqueueOperation(T_MOVS, 'upsert', {
            id: t.id, tipo: t.tipo, monto: t.monto, moneda: t.moneda || 'GTQ',
            tasa_cambio: t.tasaCambio || settings.tipoCambio, cuenta_id: null,
            tarjeta_destino_id: t.tarjetaDestinoId || null,
            categoria: t.categoria || null, fecha: t.fecha, nota: t.nota
          });
        }
      });
    }

    saveCache();
    renderAll();
    enqueueOperation(T_CUENTAS, 'delete', { id });
    showToast('Cuenta eliminada sin afectar tus tarjetas');
  });
};

window.deleteCuota = function (id) {
  state.cuotas = state.cuotas.filter(c => c.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_CUOTAS, 'delete', { id });
  showToast('Plan eliminado');
};

window.advanceVisacuota = function (id) {
  const c = state.cuotas.find(x => x.id === id);
  if (!c || c.cuotasPagadas >= c.cuotasTotales) return;
  c.cuotasPagadas += 1;
  saveCache();
  renderAll();
  enqueueOperation(T_CUOTAS, 'upsert', {
    id: c.id,
    tipo_plan: c.tipoPlan,
    nombre: c.nombre,
    cuenta_id: c.cuentaId,
    moneda: c.moneda,
    monto_total: c.montoTotal,
    monto_cuota: c.montoCuota,
    cuotas_totales: c.cuotasTotales,
    cuotas_pagadas: c.cuotasPagadas,
    dia_cobro: c.diaCobro,
    ultimo_mes_aplicado: c.ultimoMesAplicado || null
  });
  showToast(`Cuota ${c.cuotasPagadas}/${c.cuotasTotales} registrada`);
};

window.deleteFijo = function (id) {
  state.fijos = state.fijos.filter(f => f.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_FIJOS, 'delete', { id });
  showToast('Gasto fijo eliminado');
};

function toggleTxFields(autoFillPayment = true) {
  const tipoEl = document.getElementById('txTipo');
  if (!tipoEl) return;
  const tipo = tipoEl.value;
  const isPay = tipo === 'pago_tarjeta';
  const isIncome = tipo === 'ingreso';

  const dest = document.getElementById('fieldTarjetaDestino');
  const cat = document.getElementById('fieldCategoria');
  if (dest) dest.classList.toggle('hidden', !isPay);
  if (cat) cat.classList.toggle('hidden', isPay || isIncome);
  setTextSafe('labelCuentaOrigen', isPay ? 'Pagar desde (Débito/Efectivo)' : (isIncome ? 'Depositar en' : 'Cuenta / Tarjeta'));
  populateSelects();
  updateCardPaymentHelperBox(autoFillPayment && isPay);
}

function toggleAccountFields() {
  const accTipo = document.getElementById('accTipo');
  if (!accTipo) return;
  const isCredit = accTipo.value === 'credito';
  ['fieldSaldoInicial', 'fieldAccMoneda'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', isCredit);
  });
  ['fieldLimite', 'fieldLimiteUSD', 'fieldManualDispQ', 'fieldManualDispUSD', 'fieldDiaCorte', 'fieldDiaPago'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !isCredit);
  });
}

function toggleCuotaFields() {
  const planEl = document.getElementById('cuotaTipoPlan');
  if (!planEl) return;
  const isVC = planEl.value === 'visacuota';
  ['fieldCuotaMontoTotal', 'fieldCuotaMeses', 'fieldCuotaPagadas'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !isVC);
  });
}

function recalcVisacuotaMonthly() {
  const totalEl = document.getElementById('cuotaMontoTotal');
  const mesesEl = document.getElementById('cuotaTotales');
  const mensualEl = document.getElementById('cuotaMensual');
  if (!totalEl || !mesesEl || !mensualEl) return;
  const total = parseFloat(totalEl.value) || 0;
  const meses = parseInt(mesesEl.value, 10) || 1;
  if (total > 0 && meses > 0) {
    mensualEl.value = (total / meses).toFixed(2);
  }
}

const bindEvent = (id, evt, fn) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener(evt, fn);
};

bindEvent('cuotaMontoTotal', 'input', recalcVisacuotaMonthly);
bindEvent('cuotaTotales', 'input', recalcVisacuotaMonthly);
bindEvent('txTipo', 'change', () => toggleTxFields(true));
bindEvent('txTarjetaDestino', 'change', () => updateCardPaymentHelperBox(true));
bindEvent('accTipo', 'change', toggleAccountFields);
bindEvent('cuotaTipoPlan', 'change', toggleCuotaFields);

bindEvent('formTx', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('txEditId').value;
  const id = editId || crypto.randomUUID();
  const tipo = document.getElementById('txTipo').value;
  const moneda = document.getElementById('txMoneda').value;
  const monto = parseFloat(document.getElementById('txMonto').value);
  const fecha = document.getElementById('txFecha').value;
  const rawCuentaId = document.getElementById('txCuenta').value;
  const cuentaId = rawCuentaId || null;
  const tarjetaDestinoId = tipo === 'pago_tarjeta' ? document.getElementById('txTarjetaDestino').value : null;
  const categoria = (tipo === 'pago_tarjeta' || tipo === 'ingreso') ? null : document.getElementById('txCategoria').value;
  const nota = document.getElementById('txNota').value.trim();

  const item = {
    id, tipo, moneda, tasaCambio: settings.tipoCambio, monto,
    cuentaId, tarjetaDestinoId, categoria: categoria || 'Compras / Otros', fecha, nota
  };

  if (editId) {
    const idx = state.transactions.findIndex(t => t.id === editId);
    if (idx >= 0) state.transactions[idx] = item;
  } else {
    state.transactions.push(item);
  }

  saveCache();
  document.getElementById('modalTx').close();
  renderAll();
  showToast(editId ? 'Movimiento actualizado' : `Guardado: ${formatMoney(monto, moneda, true)}`);

  enqueueOperation(T_MOVS, 'upsert', {
    id, tipo, monto, moneda, tasa_cambio: settings.tipoCambio,
    cuenta_id: cuentaId, tarjeta_destino_id: tarjetaDestinoId, categoria, fecha, nota
  });

  if (!editId && tipo === 'ingreso') {
    const accObj = state.accounts.find(a => a.id === cuentaId);
    openIncomeAdvisorModal(toGTQ(monto, moneda), accObj ? accObj.nombre : '');
  }
});

bindEvent('formAccount', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('accEditId').value;
  const id = editId || crypto.randomUUID();
  const tipo = document.getElementById('accTipo').value;
  const nombre = document.getElementById('accNombre').value.trim();
  const limiteAlerta = parseFloat(document.getElementById('accLimiteAlerta').value) || 0;
  const moneda = tipo === 'credito' ? 'GTQ' : (document.getElementById('accMoneda')?.value || 'GTQ');

  const localAcc = { id, nombre, tipo, moneda, limiteAlerta };
  const dbPayload = { id, nombre, tipo, moneda, limite_alerta: limiteAlerta };

  if (tipo === 'credito') {
    localAcc.limite = parseFloat(document.getElementById('accLimite').value) || 5000;
    localAcc.limiteUSD = parseFloat(document.getElementById('accLimiteUSD')?.value) || 0;

    const rawManQ = document.getElementById('accManualDispQ')?.value ?? '';
    const rawManUSD = document.getElementById('accManualDispUSD')?.value ?? '';
    localAcc.disponibleManualQ = rawManQ !== '' ? parseFloat(rawManQ) : null;
    localAcc.disponibleManualUSD = rawManUSD !== '' ? parseFloat(rawManUSD) : null;

    localAcc.diaCorte = parseInt(document.getElementById('accCorte').value, 10) || 8;
    localAcc.diaPago = parseInt(document.getElementById('accPago').value, 10) || 2;

    const mTemp = getCardCycleMetrics(localAcc);
    localAcc.manualBaseDeudaQ = localAcc.disponibleManualQ !== null ? mTemp.deudaTotalLimite : null;
    localAcc.manualBaseDeudaUSD = localAcc.disponibleManualUSD !== null ? mTemp.deudaTotalUSD : null;

    dbPayload.limite = localAcc.limite;
    dbPayload.limite_usd = localAcc.limiteUSD;
    dbPayload.disponible_manual_q = localAcc.disponibleManualQ;
    dbPayload.disponible_manual_usd = localAcc.disponibleManualUSD;
    dbPayload.dia_corte = localAcc.diaCorte;
    dbPayload.dia_pago = localAcc.diaPago;
    dbPayload.saldo_inicial = 0;
  } else {
    localAcc.saldoInicial = Math.max(0, parseFloat(document.getElementById('accSaldo').value) || 0);
    localAcc.limiteUSD = 0;
    localAcc.disponibleManualQ = null;
    localAcc.disponibleManualUSD = null;
    localAcc.manualBaseDeudaQ = null;
    localAcc.manualBaseDeudaUSD = null;

    dbPayload.saldo_inicial = localAcc.saldoInicial;
    dbPayload.limite_usd = 0;
    dbPayload.disponible_manual_q = null;
    dbPayload.disponible_manual_usd = null;
  }

  if (editId) {
    const idx = state.accounts.findIndex(a => a.id === editId);
    if (idx >= 0) state.accounts[idx] = localAcc;
  } else {
    state.accounts.push(localAcc);
  }

  saveCache();
  document.getElementById('modalAccount').close();
  renderAll();
  showToast(editId ? 'Cuenta actualizada' : 'Cuenta creada');
  enqueueOperation(T_CUENTAS, 'upsert', dbPayload);
});

bindEvent('formCuota', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('cuotaEditId').value;
  const id = editId || crypto.randomUUID();
  const tipoPlan = document.getElementById('cuotaTipoPlan').value;
  const cuentaId = document.getElementById('cuotaCuentaId').value;
  const nombre = document.getElementById('cuotaNombre').value.trim();
  const moneda = document.getElementById('cuotaMoneda').value;
  const montoTotal = parseFloat(document.getElementById('cuotaMontoTotal').value) || 0;
  const cuotasTotales = parseInt(document.getElementById('cuotaTotales').value, 10) || 1;
  const cuotasPagadas = parseInt(document.getElementById('cuotaPagadas').value, 10) || 0;
  const montoCuota = parseFloat(document.getElementById('cuotaMensual').value);
  const diaCobro = parseInt(document.getElementById('cuotaDiaCobro').value, 10) || 15;

  const prev = editId ? state.cuotas.find(x => x.id === editId) : null;
  const item = {
    id, tipoPlan, nombre, cuentaId, moneda, montoTotal, montoCuota,
    cuotasTotales, cuotasPagadas, diaCobro,
    ultimoMesAplicado: prev ? prev.ultimoMesAplicado : ''
  };

  if (editId) {
    const idx = state.cuotas.findIndex(x => x.id === editId);
    if (idx >= 0) state.cuotas[idx] = item;
  } else {
    state.cuotas.push(item);
  }

  saveCache();
  document.getElementById('modalCuota').close();
  renderAll();
  showToast('Plan recurrente guardado');

  enqueueOperation(T_CUOTAS, 'upsert', {
    id, tipo_plan: tipoPlan, nombre, cuenta_id: cuentaId, moneda,
    monto_total: montoTotal, monto_cuota: montoCuota, cuotas_totales: cuotasTotales,
    cuotas_pagadas: cuotasPagadas, dia_cobro: diaCobro,
    ultimo_mes_aplicado: item.ultimoMesAplicado || null
  });
});

bindEvent('formFijo', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('fijoEditId').value;
  const id = editId || crypto.randomUUID();
  const nombre = document.getElementById('fijoNombre').value.trim();
  const moneda = document.getElementById('fijoMoneda').value;
  const montoObjetivo = parseFloat(document.getElementById('fijoMontoObjetivo').value);
  const montoAbonado = parseFloat(document.getElementById('fijoMontoAbonado').value) || 0;
  const diaVencimiento = parseInt(document.getElementById('fijoDiaVenc').value, 10) || 15;

  const item = { id, nombre, moneda, montoObjetivo, montoAbonado, diaVencimiento };

  if (editId) {
    const idx = state.fijos.findIndex(x => x.id === editId);
    if (idx >= 0) state.fijos[idx] = item;
  } else {
    state.fijos.push(item);
  }

  saveCache();
  document.getElementById('modalFijo').close();
  renderAll();
  showToast('Gasto fijo guardado');

  enqueueOperation(T_FIJOS, 'upsert', {
    id, nombre, moneda, monto_objetivo: montoObjetivo,
    monto_abonado: montoAbonado, dia_vencimiento: diaVencimiento
  });
});

bindEvent('formAbonoFijo', 'submit', e => {
  e.preventDefault();
  const fijoId = document.getElementById('abonoFijoId').value;
  const f = state.fijos.find(x => x.id === fijoId);
  if (!f) return;

  const monto = parseFloat(document.getElementById('abonoMonto').value);
  const cuentaId = document.getElementById('abonoCuentaId').value;
  const fecha = document.getElementById('abonoFecha').value;

  f.montoAbonado = Number((f.montoAbonado + monto).toFixed(2));

  const txId = crypto.randomUUID();
  state.transactions.push({
    id: txId, tipo: 'gasto', moneda: f.moneda, tasaCambio: settings.tipoCambio,
    monto, cuentaId, tarjetaDestinoId: null, categoria: 'Gastos Fijos',
    fecha, nota: `Abono fijo: ${f.nombre}`
  });

  saveCache();
  document.getElementById('modalAbonoFijo').close();
  renderAll();
  showToast(`Abono registrado a ${f.nombre}`);

  enqueueOperation(T_FIJOS, 'upsert', {
    id: f.id, nombre: f.nombre, moneda: f.moneda,
    monto_objetivo: f.montoObjetivo, monto_abonado: f.montoAbonado,
    dia_vencimiento: f.diaVencimiento
  });

  enqueueOperation(T_MOVS, 'upsert', {
    id: txId, tipo: 'gasto', monto, moneda: f.moneda,
    tasa_cambio: settings.tipoCambio, cuenta_id: cuentaId,
    categoria: 'Gastos Fijos', fecha, nota: `Abono fijo: ${f.nombre}`
  });
});

bindEvent('formSettings', 'submit', e => {
  e.preventDefault();
  settings.baseQuincena = parseFloat(document.getElementById('cfgQuincena').value) || 2029;
  settings.tipoCambio = parseFloat(document.getElementById('cfgTipoCambio').value) || 7.75;
  saveSettings();
  document.getElementById('modalSettings').close();
  renderAll();
  showToast('Parámetros actualizados');
});

// =========================================================
// 16. NAVEGACIÓN POR PESTAÑAS
// =========================================================
window.switchView = function (viewId) {
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  const target = document.getElementById(viewId);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-tab, .mob-tab, .pro-dock-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

document.querySelectorAll('.nav-tab, .mob-tab').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

bindEvent('btnNewTx', 'click', () => openTxModal());
bindEvent('btnNewTxFromPagos', 'click', () => {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) {
    txTipo.value = 'pago_tarjeta';
    toggleTxFields(true);
  }
});
bindEvent('btnNewAccount', 'click', () => openAccountModal());
bindEvent('btnNewCuota', 'click', () => openCuotaModal());
bindEvent('btnNewFijo', 'click', () => openFijoModal());
bindEvent('btnRunAutoCharges', 'click', () => processAutoCharges(true));

bindEvent('btnResetFijos', 'click', () => {
  showDarkConfirm('¿Reiniciar todos los abonos de gastos fijos a Q0.00?', () => {
    state.fijos.forEach(f => {
      f.montoAbonado = 0;
      enqueueOperation(T_FIJOS, 'upsert', {
        id: f.id, nombre: f.nombre, moneda: f.moneda,
        monto_objetivo: f.montoObjetivo, monto_abonado: 0,
        dia_vencimiento: f.diaVencimiento
      });
    });
    saveCache();
    renderAll();
    showToast('Abonos reiniciados a Q 0.00');
  });
});

bindEvent('btnSettings', 'click', () => openQuickSettingsModal());

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.close);
    if (dlg) dlg.close();
  });
});

bindEvent('filterAccount', 'change', renderTransactionsTable);
bindEvent('filterType', 'change', renderTransactionsTable);
bindEvent('syncStatusBtn', 'click', syncWithSupabase);

bindEvent('btnTestNotify', 'click', async () => {
  const { notifications } = generateInsightsAndAlerts();
  if (!('Notification' in window)) {
    showToast('Tu navegador no soporta notificaciones', 'warn');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    if (notifications.length === 0) {
      new Notification('LEDGER · Todo bajo control', { body: 'No tienes pagos urgentes.' });
    } else {
      notifications.forEach(msg => new Notification('LEDGER · Alerta', { body: msg }));
    }
    showToast('Notificación enviada');
  }
});

// =========================================================
// 17. SERVICE WORKER & INICIALIZACIÓN
// =========================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) {
      navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
}

processAutoCharges(false);
renderAll();
updateSyncIndicator();
syncWithSupabase();

if (localStorage.getItem('ledger_needs_v1_upload') === 'true') {
  state.accounts.forEach(acc => {
    enqueueOperation(T_CUENTAS, 'upsert', {
      id: acc.id, nombre: acc.nombre, tipo: acc.tipo,
      saldo_inicial: acc.saldoInicial || 0, limite: acc.limite || 0,
      limite_usd: acc.limiteUSD || 0,
      disponible_manual_q: acc.disponibleManualQ ?? null,
      disponible_manual_usd: acc.disponibleManualUSD ?? null,
      dia_corte: acc.diaCorte || 8, dia_pago: acc.diaPago || 2,
      moneda: acc.moneda || 'GTQ', limite_alerta: acc.limiteAlerta || 0
    });
  });

  state.transactions.forEach(tx => {
    enqueueOperation(T_MOVS, 'upsert', {
      id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda || 'GTQ',
      tasa_cambio: tx.tasaCambio || settings.tipoCambio, cuenta_id: tx.cuentaId,
      tarjeta_destino_id: tx.tarjetaDestinoId || null,
      categoria: tx.categoria || 'Compras / Otros', fecha: tx.fecha, nota: tx.nota
    });
  });

  localStorage.removeItem('ledger_needs_v1_upload');
}