// ============================================================
// ADMIN — Jere livrezon, swiv estati
// ============================================================

let adminDeliveries = [];

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAdminDeliveries();
});

async function loadAdminDeliveries() {
  const tbody = document.getElementById('deliveries-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="7" class="text-center" style="padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>';

  try {
    const { data, error } = await _supabase
      .from('commandes')
      .select(`
        id, numero_commande, statut, total, created_at,
        adresse_livraison, livree_at,
        profiles(full_name, phone),
        zones_livraison(nom, delai_heures)
      `)
      .in('statut', ['confirmee', 'en_preparation', 'prete', 'en_livraison', 'livree'])
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminDeliveries = data || [];
    renderDeliveriesTable(adminDeliveries);

  } catch (err) {
    console.error('Error loading deliveries:', err);
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Erreur de chargement</td></tr>';
  }
}

function renderDeliveriesTable(deliveries) {
  const tbody = document.getElementById('deliveries-tbody');
  if (!tbody) return;

  const countEl = document.getElementById('deliveries-count');
  if (countEl) countEl.textContent = `${deliveries.length} livraison${deliveries.length !== 1 ? 's' : ''}`;

  if (deliveries.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:40px">Aucune livraison</td></tr>';
    return;
  }

  tbody.innerHTML = deliveries.map(d => {
    const addr = d.adresse_livraison || {};
    return `
      <tr>
        <td><a href="commande-detail.html?id=${d.id}" style="font-weight:600;color:var(--blue)">${d.numero_commande}</a></td>
        <td>
          <div style="font-weight:500">${d.profiles?.full_name || 'N/A'}</div>
          <div style="font-size:0.75rem;color:var(--gray-400)">${d.profiles?.phone || ''}</div>
        </td>
        <td>
          <div style="font-size:0.85rem">${addr.adresse || '—'}</div>
          <div style="font-size:0.75rem;color:var(--gray-400)">${d.zones_livraison?.nom || ''}</div>
        </td>
        <td>${d.zones_livraison ? d.zones_livraison.delai_heures + 'h' : '—'}</td>
        <td><span class="status-badge status-${d.statut}">${getStatusLabel(d.statut)}</span></td>
        <td>${d.livree_at ? formatDateTime(d.livree_at) : '—'}</td>
        <td>
          ${d.statut !== 'livree' ? `
            <select class="form-select" style="font-size:0.8rem;padding:6px 8px" onchange="updateDeliveryStatus('${d.id}', this.value)">
              <option value="confirmee" ${d.statut === 'confirmee' ? 'selected' : ''}>Confirmée</option>
              <option value="en_preparation" ${d.statut === 'en_preparation' ? 'selected' : ''}>En préparation</option>
              <option value="prete" ${d.statut === 'prete' ? 'selected' : ''}>Prête</option>
              <option value="en_livraison" ${d.statut === 'en_livraison' ? 'selected' : ''}>En livraison</option>
              <option value="livree" ${d.statut === 'livree' ? 'selected' : ''}>Livrée</option>
            </select>
          ` : '<span class="text-success" style="font-weight:600">✅ Livrée</span>'}
        </td>
      </tr>
    `;
  }).join('');
}

async function updateDeliveryStatus(orderId, newStatus) {
  try {
    const updateData = { statut: newStatus };
    if (newStatus === 'livree') {
      updateData.livree_at = new Date().toISOString();
    }

    const { error } = await _supabase
      .from('commandes')
      .update(updateData)
      .eq('id', orderId);

    if (error) throw error;

    showToast(`Statut mis à jour: ${getStatusLabel(newStatus)}`, 'success');
    await loadAdminDeliveries();

  } catch (err) {
    console.error('Error updating delivery:', err);
    showToast('Erreur', 'error');
  }
}
