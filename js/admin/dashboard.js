// ============================================================
// ADMIN DASHBOARD — Kati estatistik, grafik, lòd resan
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  initRealtimeNotifications();
  await updateNotifBadge();
  await loadDashboardStats();
  await loadRecentOrders();
  await loadCharts();
});

// ============================================================
// DASHBOARD STATS
// ============================================================
async function loadDashboardStats() {
  try {
    const { data, error } = await _supabase.rpc('get_dashboard_stats');
    if (error) throw error;

    const stats = data;
    const setStatValue = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setStatValue('stat-revenus', formatPrix(stats.revenus_aujourd_hui || 0));
    setStatValue('stat-commandes-attente', stats.commandes_en_attente || 0);
    setStatValue('stat-en-livraison', stats.commandes_en_livraison || 0);
    setStatValue('stat-stock-bas', stats.stock_bas || 0);
    setStatValue('stat-ordonnances', stats.ordonnances_en_attente || 0);
    setStatValue('stat-messages', stats.messages_non_lus || 0);
    setStatValue('stat-revenus-mois', formatPrix(stats.revenus_ce_mois || 0));
    setStatValue('stat-nouveaux-clients', stats.nouveaux_clients_ce_mois || 0);

  } catch (err) {
    console.error('Error loading stats:', err);
    showToast('Erreur chargement statistiques', 'error');
  }
}

// ============================================================
// RECENT ORDERS
// ============================================================
async function loadRecentOrders() {
  const container = document.getElementById('recent-orders-body');
  if (!container) return;

  try {
    const { data: orders, error } = await _supabase
      .from('commandes')
      .select(`
        id, numero_commande, total, statut, statut_paiement,
        methode_paiement, created_at,
        profiles(full_name)
      `)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    if (!orders || orders.length === 0) {
      container.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding:24px">Aucune commande récente</td></tr>';
      return;
    }

    container.innerHTML = orders.map(o => `
      <tr>
        <td><a href="commande-detail.html?id=${o.id}" style="font-weight:600;color:var(--blue)">${o.numero_commande}</a></td>
        <td>${o.profiles?.full_name || 'N/A'}</td>
        <td><strong>${formatPrix(o.total)}</strong></td>
        <td><span class="status-badge status-${o.statut_paiement}">${getStatusLabel(o.statut_paiement)}</span></td>
        <td><span class="status-badge status-${o.statut}">${getStatusLabel(o.statut)}</span></td>
        <td>${timeAgo(o.created_at)}</td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('Error loading orders:', err);
  }
}

// ============================================================
// CHARTS (Chart.js)
// ============================================================
async function loadCharts() {
  if (typeof Chart === 'undefined') return;

  await loadRevenueChart();
  await loadOrderStatusChart();
}

async function loadRevenueChart() {
  const canvas = document.getElementById('revenue-chart');
  if (!canvas) return;

  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: orders, error } = await _supabase
      .from('commandes')
      .select('total, created_at')
      .eq('statut_paiement', 'paye')
      .gte('created_at', thirtyDaysAgo.toISOString())
      .order('created_at');

    if (error) throw error;

    // Group by day
    const dailyRevenue = {};
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().split('T')[0];
      dailyRevenue[key] = 0;
    }

    (orders || []).forEach(o => {
      const key = new Date(o.created_at).toISOString().split('T')[0];
      if (dailyRevenue[key] !== undefined) {
        dailyRevenue[key] += parseFloat(o.total);
      }
    });

    const labels = Object.keys(dailyRevenue).map(d => {
      const date = new Date(d);
      return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    });

    new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Revenus (HTG)',
          data: Object.values(dailyRevenue),
          borderColor: '#00A651',
          backgroundColor: 'rgba(0,166,81,0.1)',
          fill: true,
          tension: 0.4,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => 'HTG ' + ctx.parsed.y.toLocaleString('fr-HT', { minimumFractionDigits: 2 })
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 11 } } },
          y: { grid: { color: '#f0f0f0' }, ticks: { callback: (v) => 'HTG ' + (v / 1000).toFixed(0) + 'k', font: { size: 11 } } }
        }
      }
    });

  } catch (err) {
    console.error('Error loading revenue chart:', err);
  }
}

async function loadOrderStatusChart() {
  const canvas = document.getElementById('status-chart');
  if (!canvas) return;

  try {
    const { data: orders, error } = await _supabase
      .from('commandes')
      .select('statut');

    if (error) throw error;

    const statusCounts = {};
    (orders || []).forEach(o => {
      statusCounts[o.statut] = (statusCounts[o.statut] || 0) + 1;
    });

    const statusColors = {
      'en_attente': '#F59E0B',
      'confirmee': '#3B82F6',
      'en_preparation': '#8B5CF6',
      'prete': '#06B6D4',
      'en_livraison': '#F97316',
      'livree': '#00A651',
      'annulee': '#EF4444',
      'remboursee': '#6B7280'
    };

    const labels = Object.keys(statusCounts).map(s => getStatusLabel(s));
    const data = Object.values(statusCounts);
    const colors = Object.keys(statusCounts).map(s => statusColors[s] || '#9AA5B4');

    new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 12, font: { size: 11 } }
          }
        }
      }
    });

  } catch (err) {
    console.error('Error loading status chart:', err);
  }
}
