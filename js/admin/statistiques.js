// ============================================================
// ADMIN — Paj estatistik avanse
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAllStats();
});

async function loadAllStats() {
  await Promise.all([
    loadStatCards(),
    loadTopProducts(),
    loadPaymentMethodsStats(),
    loadZoneStats()
  ]);
}

async function loadStatCards() {
  try {
    // Total revenue
    const { data: revData } = await _supabase
      .from('commandes')
      .select('total')
      .eq('statut_paiement', 'paye');

    const totalRevenue = (revData || []).reduce((s, o) => s + parseFloat(o.total), 0);
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('stat-total-revenue', formatPrix(totalRevenue));

    // Total orders
    const { count: totalOrders } = await _supabase
      .from('commandes')
      .select('*', { count: 'exact', head: true });
    setEl('stat-total-orders', totalOrders || 0);

    // Total customers
    const { count: totalCustomers } = await _supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('is_admin', false);
    setEl('stat-total-customers', totalCustomers || 0);

    // Total products
    const { count: totalProducts } = await _supabase
      .from('produits')
      .select('*', { count: 'exact', head: true })
      .eq('est_actif', true);
    setEl('stat-total-products', totalProducts || 0);

    // Average order value
    const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    setEl('stat-avg-order', formatPrix(avgOrder));

    // Conversion rate (orders with payment / total orders)
    const { count: paidOrders } = await _supabase
      .from('commandes')
      .select('*', { count: 'exact', head: true })
      .eq('statut_paiement', 'paye');
    const conversionRate = totalOrders > 0 ? ((paidOrders / totalOrders) * 100).toFixed(1) : 0;
    setEl('stat-conversion', conversionRate + '%');

  } catch (err) {
    console.error('Error loading stat cards:', err);
  }
}

async function loadTopProducts() {
  const container = document.getElementById('top-products-list');
  if (!container) return;

  try {
    const { data, error } = await _supabase
      .from('produits')
      .select('nom, vendu_count, prix, images')
      .eq('est_actif', true)
      .order('vendu_count', { ascending: false })
      .limit(10);

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = '<p class="text-muted text-center">Aucune donnée</p>';
      return;
    }

    container.innerHTML = data.map((p, i) => `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;${i < data.length - 1 ? 'border-bottom:1px solid var(--gray-100)' : ''}">
        <span style="font-weight:700;color:var(--gray-400);width:24px;text-align:center">${i + 1}</span>
        <div style="width:36px;height:36px;border-radius:6px;overflow:hidden;background:var(--gray-50);flex-shrink:0">
          ${p.images && p.images[0] ? `<img src="${p.images[0]}" style="width:100%;height:100%;object-fit:cover"/>` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1rem">💊</div>'}
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:0.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.nom}</div>
          <div style="font-size:0.75rem;color:var(--gray-400)">${p.vendu_count || 0} vendus</div>
        </div>
        <div style="font-weight:600;color:var(--green);font-size:0.85rem">${formatPrix(p.prix)}</div>
      </div>
    `).join('');

  } catch (err) {
    console.error('Error loading top products:', err);
  }
}

async function loadPaymentMethodsStats() {
  const container = document.getElementById('payment-stats');
  if (!container) return;

  try {
    const { data: orders, error } = await _supabase
      .from('commandes')
      .select('methode_paiement, total')
      .eq('statut_paiement', 'paye');

    if (error) throw error;

    const stats = {};
    (orders || []).forEach(o => {
      if (!stats[o.methode_paiement]) {
        stats[o.methode_paiement] = { count: 0, total: 0 };
      }
      stats[o.methode_paiement].count++;
      stats[o.methode_paiement].total += parseFloat(o.total);
    });

    const totalOrders = Object.values(stats).reduce((s, v) => s + v.count, 0);

    if (totalOrders === 0) {
      container.innerHTML = '<p class="text-muted text-center">Aucune donnée</p>';
      return;
    }

    container.innerHTML = Object.entries(stats)
      .sort((a, b) => b[1].count - a[1].count)
      .map(([method, data]) => {
        const pct = ((data.count / totalOrders) * 100).toFixed(1);
        return `
          <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--gray-100)">
            <div style="flex:1">
              <div style="font-weight:600;font-size:0.85rem">${getPaymentMethodLabel(method)}</div>
              <div style="font-size:0.75rem;color:var(--gray-400)">${data.count} commandes (${pct}%)</div>
              <div style="height:6px;background:var(--gray-100);border-radius:3px;margin-top:6px;overflow:hidden">
                <div style="height:100%;width:${pct}%;background:var(--green);border-radius:3px"></div>
              </div>
            </div>
            <div style="font-weight:700;color:var(--green);font-size:0.9rem;white-space:nowrap">${formatPrix(data.total)}</div>
          </div>
        `;
      }).join('');

  } catch (err) {
    console.error('Error loading payment stats:', err);
  }
}

async function loadZoneStats() {
  const container = document.getElementById('zone-stats');
  if (!container) return;

  try {
    const { data: orders, error } = await _supabase
      .from('commandes')
      .select('zone_livraison_id, total, zones_livraison(nom)');

    if (error) throw error;

    const stats = {};
    (orders || []).forEach(o => {
      const zoneName = o.zones_livraison?.nom || 'Inconnue';
      if (!stats[zoneName]) stats[zoneName] = { count: 0, total: 0 };
      stats[zoneName].count++;
      stats[zoneName].total += parseFloat(o.total);
    });

    if (Object.keys(stats).length === 0) {
      container.innerHTML = '<p class="text-muted text-center">Aucune donnée</p>';
      return;
    }

    container.innerHTML = Object.entries(stats)
      .sort((a, b) => b[1].count - a[1].count)
      .map(([zone, data]) => `
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--gray-100)">
          <div>
            <span style="font-weight:600;font-size:0.85rem">${zone}</span>
            <span style="font-size:0.75rem;color:var(--gray-400);margin-left:8px">${data.count} commandes</span>
          </div>
          <span style="font-weight:600;color:var(--green)">${formatPrix(data.total)}</span>
        </div>
      `).join('');

  } catch (err) {
    console.error('Error loading zone stats:', err);
  }
}
