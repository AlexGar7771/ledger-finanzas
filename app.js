// =========================================================
// 1. CONFIGURACIÓN SUPABASE
// =========================================================
const SUPABASE_URL = "https://udwtfwicbwpdbxefnmth.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_S582CVeyAW6QzN_5RwTXRA_cFBxQloI";

const TABLE_CUENTAS = "ledger_cuentas";
const TABLE_MOVIMIENTOS = "ledger_movimientos";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =========================================================
// 2. ESTADO LOCAL & COLA OFFLINE
// =========================================================
const CACHE_KEY = 'ledger_clean_cache_v1';
const QUEUE_KEY = 'ledger_sync_queue_v1';

const today = new Date();
today.setHours(0, 0, 0, 0);

let state = loadCache();
let syncQueue = loadQueue();
let isSyncing = false;

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error leyendo caché local:', e);
  }
  return { accounts: [], transactions: [] };
}

function saveCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(state));
}

function loadQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error leyendo cola offline:', e);
  }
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

  if (customState === 'syncing') {
    dot.classList.add('pending');
    text.textContent = `Sincronizando (${syncQueue.length})...`;
    return;
  }

  if (customState === 'error') {
    dot.classList.add('offline');
    text.textContent = 'Error de tabla · Revisa SQL en Supabase';
    return;
  }

  if (!navigator.onLine) {
    dot.classList.add('offline');
    text.textContent = syncQueue.length > 0
      ? `Sin internet · ${syncQueue.length} pendiente(s)`
      : 'Sin internet (Guardado local activo)';
    return;
  }

  if (syncQueue.length > 0) {
    dot.classList.add('pending');
    text.textContent = `Pendiente subir: ${syncQueue.length}`;
  } else {
    dot.classList.add('online');
    text.textContent = 'En línea · Sincronizado';
  }
}

// =========================================================
// 3. MOTOR DE SINCRONIZACIÓN BIDIRECCIONAL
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
        const res = await supabaseClient.from(op.table).upsert(op.payload);
        error = res.error;
      } else if (op.action === 'delete') {
        const res = await supabaseClient.from(op.table).delete().eq('id', op.payload.id);
        error = res.error;
      }

      if (error) {
        console.error('Error sincronizando operación:', op, error);
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      syncQueue.shift();
      saveQueue();
    }

    if (syncQueue.length === 0) {
      const [accRes, txRes] = await Promise.all([
        supabaseClient.from(TABLE_CUENTAS).select('*').order('created_at', { ascending: true }),
        supabaseClient.from(TABLE_MOVIMIENTOS).select('*').order('fecha', { ascending: false })
      ]);

      if (accRes.error || txRes.error) {
        console.error('Error descargando datos:', accRes.error || txRes.error);
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      state.accounts = accRes.data.map(a => ({
        id: a.id,
        nombre: a.nombre,
        tipo: a.tipo,
        saldoInicial: Number(a.saldo_inicial || 0),
        limite: Number(a.limite || 0),
        diaCorte: Number(a.dia_corte || 15),
        diaPago: Number(a.dia_pago || 5)
      }));

      state.transactions = txRes.data.map(t => ({
        id: t.id,
        tipo: t.tipo,
        monto: Number(t.monto),
        cuentaId: t.cuenta_id,
        tarjetaDestinoId: t.tarjeta_destino_id,
        categoria: t.categoria || 'Compras / Otros',
        fecha: t.fecha,
        nota: t.nota
      }));

      saveCache();
      renderAll();
    }
  } catch (err) {
    console.error('Fallo de red durante sincronización:', err);
  } finally {
    isSyncing = false;
    updateSyncIndicator();
  }
}

window.addEventListener('online', () => {
  updateSyncIndicator();
  syncWithSupabase();
});

window.addEventListener('offline', () => {
  updateSyncIndicator();
});

// =========================================================
// 4. UTILIDADES DE FECHA Y MONEDA
// =========================================================
function formatISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function formatQ(num) {
  return 'Q ' + Number(num || 0).toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// =========================================================
// 5. MOTOR FINANCIERO: FECHAS DE CORTE Y SALDOS REALES
// =========================================================
function getCardCycleMetrics(card) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  let ultimoCorte;
  if (d > card.diaCorte) {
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

  const cardTxs = state.transactions.filter(
    t => t.cuentaId === card.id || t.tarjetaDestinoId === card.id
  );

  let consumosCortados = 0;
  let consumosPostCorte = 0;
  let pagosPostCorte = 0;
  let historicoAnterior = 0;

  cardTxs.forEach(tx => {
    const txDate = new Date(tx.fecha + 'T00:00:00');
    if (tx.tipo === 'gasto' && tx.cuentaId === card.id) {
      if (txDate > ultimoCorte) {
        consumosPostCorte += tx.monto;
      } else if (txDate > corteAnterior && txDate <= ultimoCorte) {
        consumosCortados += tx.monto;
      } else {
        historicoAnterior += tx.monto;
      }
    } else if (tx.tipo === 'pago_tarjeta' && tx.tarjetaDestinoId === card.id) {
      if (txDate > ultimoCorte) {
        pagosPostCorte += tx.monto;
      } else {
        historicoAnterior -= tx.monto;
      }
    }
  });

  const saldoAlCorte = Math.max(0, consumosCortados + historicoAnterior - pagosPostCorte);
  const deudaTotal = Math.max(0, saldoAlCorte + consumosPostCorte);
  const disponible = Math.max(0, card.limite - deudaTotal);
  const utilizacion = card.limite > 0 ? (deudaTotal / card.limite) * 100 : 0;

  const diasParaPago = Math.ceil((fechaPago - today) / (1000 * 60 * 60 * 24));
  const diasParaCorte = Math.ceil((proximoCorte - today) / (1000 * 60 * 60 * 24));
  const diasDesdeCorte = Math.floor((today - ultimoCorte) / (1000 * 60 * 60 * 24));

  return {
    ultimoCorte,
    proximoCorte,
    fechaPago,
    saldoAlCorte,
    consumosPostCorte,
    deudaTotal,
    disponible,
    utilizacion,
    diasParaPago,
    diasParaCorte,
    diasDesdeCorte
  };
}

function getLiquidBalance(account) {
  let balance = Number(account.saldoInicial || 0);
  state.transactions.forEach(tx => {
    if (tx.cuentaId === account.id) {
      if (tx.tipo === 'ingreso') balance += tx.monto;
      if (tx.tipo === 'gasto' || tx.tipo === 'pago_tarjeta') balance -= tx.monto;
    }
  });
  return balance;
}

// =========================================================
// 6. MOTOR DE CONSEJOS Y ALERTAS
// =========================================================
function generateInsightsAndAlerts() {
  const insights = [];
  const notifications = [];

  let totalLiquidez = 0;
  let totalPorPagar = 0;

  if (state.accounts.length === 0) {
    insights.push({
      level: 'good',
      title: 'Paso 1: Agrega tus cuentas',
      desc: 'Haz clic en "+ Cuenta / Tarjeta" para registrar tu cuenta de débito, efectivo y tarjetas de crédito con su día de corte y pago.'
    });
    return { insights, notifications, totalLiquidez: 0, totalPorPagar: 0, monthTotal: 0, catTotals: {} };
  }

  state.accounts.forEach(acc => {
    if (acc.tipo !== 'credito') {
      totalLiquidez += getLiquidBalance(acc);
    } else {
      const m = getCardCycleMetrics(acc);
      totalPorPagar += m.saldoAlCorte;

      if (m.saldoAlCorte > 0 && m.diasParaPago >= 0 && m.diasParaPago <= 5) {
        const msg = `${acc.nombre}: Debes pagar ${formatQ(m.saldoAlCorte)} en ${m.diasParaPago === 0 ? 'HOY' : m.diasParaPago + ' días'} (${formatISO(m.fechaPago)}).`;
        insights.push({
          level: 'danger',
          title: `Pago inminente · ${acc.nombre}`,
          desc: `${msg} Cubre el saldo al corte para evitar intereses.`
        });
        notifications.push(msg);
      }

      if (m.diasParaCorte <= 3) {
        const msg = `${acc.nombre} corta en ${m.diasParaCorte} días. Pospón compras grandes para ganar 30 días extra de financiamiento.`;
        insights.push({
          level: 'warn',
          title: `Corte próximo · ${acc.nombre}`,
          desc: msg
        });
        notifications.push(msg);
      } else if (m.diasDesdeCorte >= 0 && m.diasDesdeCorte <= 5) {
        insights.push({
          level: 'good',
          title: `Ventana óptima de compra · ${acc.nombre}`,
          desc: `Recién cortó hace ${m.diasDesdeCorte} día(s). Lo que compres hoy se pagará hasta el ${formatISO(m.fechaPago)}.`
        });
      }

      if (m.utilizacion > 30) {
        insights.push({
          level: 'warn',
          title: `Utilización alta (${m.utilizacion.toFixed(0)}%) en ${acc.nombre}`,
          desc: `Llevas ${formatQ(m.deudaTotal)} de ${formatQ(acc.limite)}. Procura no pasar del 30% de tu límite.`
        });
      }
    }
  });

  if (totalPorPagar > totalLiquidez) {
    insights.push({
      level: 'danger',
      title: 'Déficit de liquidez para cubrir cortes',
      desc: `Tus pagos al corte suman ${formatQ(totalPorPagar)}, pero tu disponible en débito/efectivo es ${formatQ(totalLiquidez)}.`
    });
  }

  const sevenDaysAgo = addDays(today, -7);
  const antExpenses = state.transactions.filter(t => {
    const d = new Date(t.fecha + 'T00:00:00');
    return t.tipo === 'gasto' && t.monto <= 50 && d >= sevenDaysAgo;
  });

  if (antExpenses.length >= 3) {
    const sumAnt = antExpenses.reduce((acc, t) => acc + t.monto, 0);
    const projectedMonth = sumAnt * 4.3;
    insights.push({
      level: 'warn',
      title: `Gasto hormiga detectado (${antExpenses.length} compras esta semana)`,
      desc: `Has gastado ${formatQ(sumAnt)} en compras menores a Q50 en 7 días (~${formatQ(projectedMonth)} proyectados al mes).`
    });
  }

  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const catTotals = {};
  let monthTotal = 0;

  state.transactions.forEach(t => {
    const d = new Date(t.fecha + 'T00:00:00');
    if (t.tipo === 'gasto' && d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
      catTotals[t.categoria] = (catTotals[t.categoria] || 0) + t.monto;
      monthTotal += t.monto;
    }
  });

  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  if (sortedCats.length > 0 && monthTotal > 0) {
    const [topCat, topVal] = sortedCats[0];
    const pct = ((topVal / monthTotal) * 100).toFixed(0);
    insights.push({
      level: pct > 45 ? 'warn' : 'good',
      title: `Mayor fuga de dinero: ${topCat} (${pct}%)`,
      desc: `Absorbe ${formatQ(topVal)} de tus ${formatQ(monthTotal)} gastados este mes.`
    });
  } else if (insights.length === 0) {
    insights.push({
      level: 'good',
      title: 'Sin anomalías detectadas',
      desc: 'Registra tus gastos diarios para que el sistema evalúe tu ritmo de consumo y fechas de corte.'
    });
  }

  return { insights, notifications, totalLiquidez, totalPorPagar, monthTotal, catTotals };
}

// =========================================================
// 7. RENDERIZADO DE INTERFAZ Y GRÁFICAS
// =========================================================
let categoryChartInstance = null;
let dailyChartInstance = null;

function renderAll() {
  document.getElementById('currentDateLabel').textContent = today.toLocaleDateString('es-GT', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  const analysis = generateInsightsAndAlerts();

  let totalDeuda = 0;
  let totalLimite = 0;
  let nextDueText = 'Sin pagos pendientes';

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  creditCards.forEach(cc => {
    const m = getCardCycleMetrics(cc);
    totalDeuda += m.deudaTotal;
    totalLimite += cc.limite;
  });

  const cardsWithDue = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (cardsWithDue.length > 0) {
    const first = cardsWithDue[0];
    nextDueText = `Próximo: ${first.cc.nombre} en ${first.m.diasParaPago}d`;
  }

  const globalUtil = totalLimite > 0 ? ((totalDeuda / totalLimite) * 100).toFixed(1) : '0.0';

  document.getElementById('kpiLiquidez').textContent = formatQ(analysis.totalLiquidez);
  document.getElementById('kpiDeudaTotal').textContent = formatQ(totalDeuda);
  document.getElementById('kpiUtilizacion').textContent = `Utilización global: ${globalUtil}% de ${formatQ(totalLimite)}`;
  document.getElementById('kpiPorPagar').textContent = formatQ(analysis.totalPorPagar);
  document.getElementById('kpiProximoVencimiento').textContent = nextDueText;
  document.getElementById('kpiGastoMes').textContent = formatQ(analysis.monthTotal);
  document.getElementById('alertCount').textContent = analysis.notifications.length;

  const accContainer = document.getElementById('accountsContainer');
  accContainer.innerHTML = '';

  if (state.accounts.length === 0) {
    accContainer.innerHTML = `
      <div class="empty-state">
        <p>Aún no has registrado cuentas de débito, efectivo ni tarjetas de crédito.</p>
        <button class="btn btn-secondary" onclick="document.getElementById('btnNewAccount').click()">+ Agregar mi primera cuenta</button>
      </div>
    `;
  } else {
    state.accounts.forEach(acc => {
      const div = document.createElement('div');
      if (acc.tipo !== 'credito') {
        const bal = getLiquidBalance(acc);
        div.className = 'acc-card';
        div.innerHTML = `
          <div class="acc-top">
            <div class="acc-name">${acc.nombre}</div>
            <div class="acc-top-right">
              <span class="acc-type-pill">${acc.tipo}</span>
              <button class="btn-del" onclick="deleteAccount('${acc.id}')" title="Eliminar cuenta">✕</button>
            </div>
          </div>
          <div class="acc-amounts">
            <div>
              <div class="acc-metric-label">Saldo Disponible</div>
              <div class="acc-metric-val mono text-green">${formatQ(bal)}</div>
            </div>
            <div>
              <div class="acc-metric-label">Disponibilidad</div>
              <div class="acc-metric-val mono">Inmediata</div>
            </div>
          </div>
          <div class="acc-footer">
            <span>Liquidez directa</span>
            <span class="status-tag status-good">Activa</span>
          </div>
        `;
      } else {
        const m = getCardCycleMetrics(acc);
        const urgentClass = m.saldoAlCorte > 0 && m.diasParaPago <= 4 ? 'urgent-pay' : (m.diasParaCorte <= 3 ? 'near-cut' : '');
        const barClass = m.utilizacion > 60 ? 'danger' : (m.utilizacion > 30 ? 'warn' : '');

        let badgeHtml = `<span class="status-tag status-good">Corta en ${m.diasParaCorte}d</span>`;
        if (m.saldoAlCorte > 0 && m.diasParaPago <= 5) {
          badgeHtml = `<span class="status-tag status-danger">Pagar en ${m.diasParaPago}d (${formatISO(m.fechaPago).slice(5)})</span>`;
        } else if (m.diasParaCorte <= 3) {
          badgeHtml = `<span class="status-tag status-warn">Corta en ${m.diasParaCorte}d</span>`;
        }

        div.className = `acc-card ${urgentClass}`;
        div.innerHTML = `
          <div class="acc-top">
            <div>
              <div class="acc-name">${acc.nombre}</div>
              <div class="acc-metric-label">Corte día ${acc.diaCorte} · Pago día ${acc.diaPago}</div>
            </div>
            <div class="acc-top-right">
              <span class="acc-type-pill">CRÉDITO</span>
              <button class="btn-del" onclick="deleteAccount('${acc.id}')" title="Eliminar tarjeta">✕</button>
            </div>
          </div>

          <div class="acc-amounts">
            <div>
              <div class="acc-metric-label">Saldo al Corte (Pagar)</div>
              <div class="acc-metric-val mono ${m.saldoAlCorte > 0 ? 'text-amber' : ''}">${formatQ(m.saldoAlCorte)}</div>
            </div>
            <div>
              <div class="acc-metric-label">Post-Corte (Próx. mes)</div>
              <div class="acc-metric-val mono">${formatQ(m.consumosPostCorte)}</div>
            </div>
          </div>

          <div>
            <div class="acc-footer" style="margin-bottom:4px;">
              <span>Disponible: <strong class="mono">${formatQ(m.disponible)}</strong></span>
              <span class="mono">${m.utilizacion.toFixed(0)}% usado</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${barClass}" style="width: ${Math.min(100, m.utilizacion)}%"></div>
            </div>
          </div>

          <div class="acc-footer">
            <span>Límite: <span class="mono">${formatQ(acc.limite)}</span></span>
            ${badgeHtml}
          </div>
        `;
      }
      accContainer.appendChild(div);
    });
  }

  const insightsEl = document.getElementById('insightsContainer');
  insightsEl.innerHTML = analysis.insights.map(item => `
    <div class="insight-item ${item.level}">
      <div class="insight-title">${item.title}</div>
      <div class="insight-desc">${item.desc}</div>
    </div>
  `).join('');

  populateSelects();
  renderTransactionsTable();
  renderCharts(analysis.catTotals);
}

function populateSelects() {
  const filterAcc = document.getElementById('filterAccount');
  const currentFilter = filterAcc.value;
  filterAcc.innerHTML = `<option value="ALL">Todas las cuentas</option>` +
    state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
  filterAcc.value = currentFilter || 'ALL';

  const txCuenta = document.getElementById('txCuenta');
  const txTarjetaDestino = document.getElementById('txTarjetaDestino');
  const tipo = document.getElementById('txTipo').value;

  if (tipo === 'pago_tarjeta' || tipo === 'ingreso') {
    const liquidAccs = state.accounts.filter(a => a.tipo !== 'credito');
    txCuenta.innerHTML = liquidAccs.map(a => `<option value="${a.id}">${a.nombre} (${formatQ(getLiquidBalance(a))})</option>`).join('');
  } else {
    txCuenta.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
  }

  const creditAccs = state.accounts.filter(a => a.tipo === 'credito');
  txTarjetaDestino.innerHTML = creditAccs.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
}

function renderTransactionsTable() {
  const tbody = document.getElementById('txTableBody');
  const fAcc = document.getElementById('filterAccount').value;
  const fType = document.getElementById('filterType').value;

  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));

  const filtered = [...state.transactions]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .filter(tx => {
      if (fAcc !== 'ALL' && tx.cuentaId !== fAcc && tx.tarjetaDestinoId !== fAcc) return false;
      if (fType !== 'ALL' && tx.tipo !== fType) return false;
      return true;
    });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center; padding: 28px 10px; color: var(--text-muted);">
          No hay movimientos registrados todavía.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(tx => {
    let sign = '-';
    let amountClass = '';
    let accountLabel = accMap[tx.cuentaId] || 'Cuenta eliminada';

    if (tx.tipo === 'ingreso') {
      sign = '+';
      amountClass = 'text-green';
    } else if (tx.tipo === 'pago_tarjeta') {
      sign = '⇄ ';
      amountClass = 'text-amber';
      accountLabel = `${accMap[tx.cuentaId] || '?'} → ${accMap[tx.tarjetaDestinoId] || '?'}`;
    }

    return `
      <tr>
        <td class="mono" style="color:var(--text-secondary); white-space:nowrap;">${tx.fecha}</td>
        <td>
          <strong>${tx.nota}</strong>
          <span class="tx-cat">${tx.tipo === 'pago_tarjeta' ? 'Pago de Tarjeta' : tx.categoria}</span>
        </td>
        <td style="color:var(--text-secondary);">${accountLabel}</td>
        <td class="text-right mono ${amountClass}" style="font-weight:600; white-space:nowrap;">${sign}${formatQ(tx.monto)}</td>
        <td class="text-right">
          <button class="btn-del" onclick="deleteTransaction('${tx.id}')" title="Eliminar">✕</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderCharts(catTotals) {
  Chart.defaults.color = '#9ca3af';
  Chart.defaults.font.family = "'JetBrains Mono', monospace";
  Chart.defaults.font.size = 11;

  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const labels = entries.length ? entries.map(e => e[0]) : ['Sin gastos'];
  const data = entries.length ? entries.map(e => e[1]) : [0];

  if (categoryChartInstance) categoryChartInstance.destroy();
  categoryChartInstance = new Chart(document.getElementById('categoryChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: entries.length ? '#f3f4f6' : '#222630',
        borderRadius: 4,
        barThickness: 14
      }]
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
      .reduce((acc, t) => acc + t.monto, 0);
    dayValues.push(sum);
  }

  if (dailyChartInstance) dailyChartInstance.destroy();
  dailyChartInstance = new Chart(document.getElementById('dailyChart'), {
    type: 'bar',
    data: {
      labels: dayLabels,
      datasets: [{
        data: dayValues,
        backgroundColor: '#10b981',
        borderRadius: 3,
        barThickness: 18
      }]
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

// =========================================================
// 8. CRUD OFFLINE-FIRST (Cuentas y Movimientos)
// =========================================================
window.deleteTransaction = function (id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(TABLE_MOVIMIENTOS, 'delete', { id });
};

window.deleteAccount = function (id) {
  if (!confirm('¿Eliminar esta cuenta y sus movimientos asociados?')) return;
  state.accounts = state.accounts.filter(a => a.id !== id);
  state.transactions = state.transactions.filter(t => t.cuentaId !== id && t.tarjetaDestinoId !== id);
  saveCache();
  renderAll();
  enqueueOperation(TABLE_CUENTAS, 'delete', { id });
};

document.getElementById('btnNewTx').addEventListener('click', () => {
  if (state.accounts.length === 0) {
    alert('Primero crea al menos una cuenta o tarjeta.');
    document.getElementById('btnNewAccount').click();
    return;
  }
  document.getElementById('txFecha').value = formatISO(today);
  document.getElementById('txTipo').value = 'gasto';
  toggleTxFields();
  document.getElementById('modalTx').showModal();
});

document.getElementById('btnNewAccount').addEventListener('click', () => {
  document.getElementById('accTipo').value = 'credito';
  toggleAccountFields();
  document.getElementById('modalAccount').showModal();
});

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).close();
  });
});

function toggleTxFields() {
  const tipo = document.getElementById('txTipo').value;
  const isPay = tipo === 'pago_tarjeta';
  const isIncome = tipo === 'ingreso';

  document.getElementById('fieldTarjetaDestino').classList.toggle('hidden', !isPay);
  document.getElementById('fieldCategoria').classList.toggle('hidden', isPay || isIncome);
  document.getElementById('labelCuentaOrigen').textContent = isPay ? 'Pagar desde (Débito/Efectivo)' : 'Cuenta / Tarjeta';
  populateSelects();
}

document.getElementById('txTipo').addEventListener('change', toggleTxFields);

function toggleAccountFields() {
  const isCredit = document.getElementById('accTipo').value === 'credito';
  document.getElementById('fieldSaldoInicial').classList.toggle('hidden', isCredit);
  document.getElementById('fieldLimite').classList.toggle('hidden', !isCredit);
  document.getElementById('fieldDiaCorte').classList.toggle('hidden', !isCredit);
  document.getElementById('fieldDiaPago').classList.toggle('hidden', !isCredit);
}

document.getElementById('accTipo').addEventListener('change', toggleAccountFields);

document.getElementById('formTx').addEventListener('submit', e => {
  e.preventDefault();
  const tipo = document.getElementById('txTipo').value;
  const monto = parseFloat(document.getElementById('txMonto').value);
  const cuentaId = document.getElementById('txCuenta').value;
  const tarjetaDestinoId = tipo === 'pago_tarjeta' ? document.getElementById('txTarjetaDestino').value : null;
  const categoria = (tipo === 'pago_tarjeta' || tipo === 'ingreso') ? null : document.getElementById('txCategoria').value;
  const fecha = document.getElementById('txFecha').value;
  const nota = document.getElementById('txNota').value.trim();

  if (!cuentaId || (tipo === 'pago_tarjeta' && !tarjetaDestinoId)) {
    alert('Selecciona las cuentas correspondientes.');
    return;
  }

  const id = crypto.randomUUID();

  state.transactions.push({
    id,
    tipo,
    monto,
    cuentaId,
    tarjetaDestinoId,
    categoria: categoria || 'Compras / Otros',
    fecha,
    nota
  });
  saveCache();

  e.target.reset();
  document.getElementById('modalTx').close();
  renderAll();

  enqueueOperation(TABLE_MOVIMIENTOS, 'upsert', {
    id,
    tipo,
    monto,
    cuenta_id: cuentaId,
    tarjeta_destino_id: tarjetaDestinoId,
    categoria,
    fecha,
    nota
  });
});

document.getElementById('formAccount').addEventListener('submit', e => {
  e.preventDefault();
  const tipo = document.getElementById('accTipo').value;
  const nombre = document.getElementById('accNombre').value.trim();
  const id = crypto.randomUUID();

  const localAcc = { id, nombre, tipo };
  const dbPayload = { id, nombre, tipo };

  if (tipo === 'credito') {
    localAcc.limite = parseFloat(document.getElementById('accLimite').value) || 5000;
    localAcc.diaCorte = parseInt(document.getElementById('accCorte').value, 10) || 15;
    localAcc.diaPago = parseInt(document.getElementById('accPago').value, 10) || 5;

    dbPayload.limite = localAcc.limite;
    dbPayload.dia_corte = localAcc.diaCorte;
    dbPayload.dia_pago = localAcc.diaPago;
    dbPayload.saldo_inicial = 0;
  } else {
    localAcc.saldoInicial = parseFloat(document.getElementById('accSaldo').value) || 0;
    dbPayload.saldo_inicial = localAcc.saldoInicial;
  }

  state.accounts.push(localAcc);
  saveCache();

  e.target.reset();
  document.getElementById('modalAccount').close();
  renderAll();

  enqueueOperation(TABLE_CUENTAS, 'upsert', dbPayload);
});

document.getElementById('filterAccount').addEventListener('change', renderTransactionsTable);
document.getElementById('filterType').addEventListener('change', renderTransactionsTable);
document.getElementById('syncStatusBtn').addEventListener('click', syncWithSupabase);

document.getElementById('btnTestNotify').addEventListener('click', async () => {
  const { notifications } = generateInsightsAndAlerts();
  if (!('Notification' in window)) {
    alert('Tu navegador no soporta notificaciones nativas.');
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    if (notifications.length === 0) {
      new Notification('LEDGER · Todo en orden', {
        body: 'No tienes fechas de corte ni pagos urgentes en los próximos días.'
      });
    } else {
      notifications.forEach(msg => {
        new Notification('LEDGER · Alerta Financiera', { body: msg });
      });
    }
  } else {
    alert('Activa los permisos de notificación en tu navegador.');
  }
});

// =========================================================
// 9. SERVICE WORKER & ARRANQUE
// =========================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => {
      console.warn('Service Worker no registrado:', err);
    });
  });
}

renderAll();
updateSyncIndicator();
syncWithSupabase();