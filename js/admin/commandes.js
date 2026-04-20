// ============================================================
// ADMIN — Jere lòd, filtre, estati
// ============================================================

let adminOrders = [];
let orderFilters = { statut: '', paiement: '', search: '' };

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAdminOrders();
  initOrderFilters();
});

async function loadAdminOrders() {
  const tbody = document.getElementById('orders-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="7" class="text-center" style="padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>';

  try {
    const { data, error } = await _supabase
      .from('commandes')
      .select(`
        *,
        profiles(full_name, phone),
        zones_livraison(nom),
        commande_items(quantite)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminOrders = data || [];
    renderOrdersTable(adminOrders);

  } catch (err) {
    console.error('Error loading orders:', err);
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:40px">Erreur de chargement</td></tr>';
  }
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('orders-tbody');
  if (!tbody) return;

  const countEl = document.getElementById('orders-count');
  if (countEl) countEl.textContent = `${orders.length} commande${orders.length !== 1 ? 's' : ''}`;

  if (orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:40px">Aucune commande</td></tr>';
    return;
  }

  tbody.innerHTML = orders.map(o => {
    const itemCount = (o.commande_items || []).reduce((s, i) => s + i.quantite, 0);
    return `
      <tr>
        <td>
          <a href="commande-detail.html?id=${o.id}" style="font-weight:600;color:var(--blue)">
            ${o.numero_commande}
          </a>
        </td>
        <td>
          <div style="font-weight:500">${o.profiles?.full_name || 'N/A'}</div>
          <div style="font-size:0.75rem;color:var(--gray-400)">${o.profiles?.phone || ''}</div>
        </td>
        <td>${itemCount} article${itemCount !== 1 ? 's' : ''}</td>
        <td><strong style="color:var(--green)">${formatPrix(o.total)}</strong></td>
        <td>
          <span class="status-badge status-${o.statut_paiement}">${getStatusLabel(o.statut_paiement)}</span>
          <div style="font-size:0.7rem;color:var(--gray-400);margin-top:2px">${getPaymentMethodLabel(o.methode_paiement)}</div>
        </td>
        <td><span class="status-badge status-${o.statut}">${getStatusLabel(o.statut)}</span></td>
        <td>
          <div>${timeAgo(o.created_at)}</div>
          <a href="commande-detail.html?id=${o.id}" class="btn btn-sm btn-ghost" style="margin-top:4px">Voir →</a>
        </td>
      </tr>
    `;
  }).join('');
}

function initOrderFilters() {
  const statutFilter = document.getElementById('filter-order-statut');
  const paiementFilter = document.getElementById('filter-order-paiement');
  const searchInput = document.getElementById('order-search');

  if (statutFilter) {
    statutFilter.addEventListener('change', () => {
      orderFilters.statut = statutFilter.value;
      applyOrderFilters();
    });
  }

  if (paiementFilter) {
    paiementFilter.addEventListener('change', () => {
      orderFilters.paiement = paiementFilter.value;
      applyOrderFilters();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', debounce((e) => {
      orderFilters.search = e.target.value.toLowerCase().trim();
      applyOrderFilters();
    }, 300));
  }

  const exportBtn = document.getElementById('export-orders-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportOrdersCSV);
  }
}

function applyOrderFilters() {
  let filtered = adminOrders;

  if (orderFilters.statut) {
    filtered = filtered.filter(o => o.statut === orderFilters.statut);
  }
  if (orderFilters.paiement) {
    filtered = filtered.filter(o => o.statut_paiement === orderFilters.paiement);
  }
  if (orderFilters.search) {
    filtered = filtered.filter(o => {
      const searchable = `${o.numero_commande} ${o.profiles?.full_name || ''} ${o.profiles?.phone || ''}`.toLowerCase();
      return searchable.includes(orderFilters.search);
    });
  }

  renderOrdersTable(filtered);
}

function exportOrdersCSV() {
  if (adminOrders.length === 0) {
    showToast('Aucune commande à exporter', 'warning');
    return;
  }

  const headers = ['Numéro', 'Client', 'Total', 'Paiement', 'Statut Paiement', 'Statut', 'Méthode', 'Date'];
  const rows = adminOrders.map(o => [
    o.numero_commande,
    o.profiles?.full_name || 'N/A',
    o.total,
    getStatusLabel(o.statut_paiement),
    getStatusLabel(o.statut),
    o.methode_paiement,
    new Date(o.created_at).toLocaleDateString('fr-FR')
  ]);

  let csv = headers.join(',') + '\n';
  rows.forEach(row => {
    csv += row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `commandes_${new Date().toISOString().split('T')[0]}.csv`;
  link.click();

  showToast('Export CSV téléchargé', 'success');
}
