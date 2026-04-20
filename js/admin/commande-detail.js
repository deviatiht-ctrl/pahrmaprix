// ============================================================
// ADMIN — Detay lòd, konfime peman, chanje estati
// ============================================================

let currentOrder = null;

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();

  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('id');
  if (!orderId) {
    window.location.href = '/admin/commandes.html';
    return;
  }

  await loadOrderDetail(orderId);
});

async function loadOrderDetail(orderId) {
  const container = document.getElementById('order-detail-container');
  if (!container) return;

  try {
    const { data: order, error } = await _supabase
      .from('commandes')
      .select(`
        *,
        profiles(full_name, phone, email:id),
        commande_items(*, produits(nom, slug)),
        zones_livraison(nom, delai_heures),
        ordonnances(id, statut, image_url)
      `)
      .eq('id', orderId)
      .single();

    if (error || !order) {
      container.innerHTML = '<div class="empty-state"><h3>Commande introuvable</h3><a href="commandes.html" class="btn btn-primary">Retour aux commandes</a></div>';
      return;
    }

    currentOrder = order;
    renderOrderDetail(order);

  } catch (err) {
    console.error('Error loading order:', err);
    showToast('Erreur de chargement', 'error');
  }
}

function renderOrderDetail(o) {
  // Header
  const headerEl = document.getElementById('order-header');
  if (headerEl) {
    headerEl.innerHTML = `
      <div>
        <h1 style="font-size:1.3rem;margin-bottom:4px">Commande ${o.numero_commande}</h1>
        <span class="text-sm text-muted">${formatDateTime(o.created_at)}</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="status-badge status-${o.statut}">${getStatusLabel(o.statut)}</span>
        <span class="status-badge status-${o.statut_paiement}">${getStatusLabel(o.statut_paiement)}</span>
      </div>
    `;
  }

  // Items
  const itemsEl = document.getElementById('order-items');
  if (itemsEl) {
    itemsEl.innerHTML = (o.commande_items || []).map(item => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:40px;height:40px;border-radius:6px;overflow:hidden;background:var(--gray-50);flex-shrink:0">
              ${item.produit_image ? `<img src="${item.produit_image}" style="width:100%;height:100%;object-fit:cover"/>` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1rem">💊</div>'}
            </div>
            <div>
              <div style="font-weight:600;font-size:0.85rem">${item.produit_nom}</div>
              ${item.produit_dosage ? `<div style="font-size:0.75rem;color:var(--gray-400)">${item.produit_dosage}</div>` : ''}
              ${item.necessite_ordo ? '<span class="badge badge-warning" style="font-size:0.65rem">Ordonnance</span>' : ''}
            </div>
          </div>
        </td>
        <td>${formatPrix(item.prix_unitaire)}</td>
        <td>${item.quantite}</td>
        <td><strong>${formatPrix(item.prix_total)}</strong></td>
      </tr>
    `).join('');
  }

  // Totals
  const totalsEl = document.getElementById('order-totals-detail');
  if (totalsEl) {
    totalsEl.innerHTML = `
      <div class="total-row"><span class="label">Sous-total</span><span class="value">${formatPrix(o.sous_total)}</span></div>
      <div class="total-row"><span class="label">Livraison${o.zones_livraison ? ' (' + o.zones_livraison.nom + ')' : ''}</span><span class="value">${o.frais_livraison == 0 ? 'Gratuite' : formatPrix(o.frais_livraison)}</span></div>
      ${o.remise > 0 ? `<div class="total-row"><span class="label">Remise</span><span class="value" style="color:var(--danger)">-${formatPrix(o.remise)}</span></div>` : ''}
      <div class="total-row grand-total"><span class="label">Total</span><span class="value">${formatPrix(o.total)}</span></div>
    `;
  }

  // Client info
  const clientEl = document.getElementById('order-client-info');
  if (clientEl && o.adresse_livraison) {
    const addr = o.adresse_livraison;
    clientEl.innerHTML = `
      <p><strong>${addr.nom || o.profiles?.full_name || 'N/A'}</strong></p>
      <p>📞 ${addr.telephone || o.profiles?.phone || 'N/A'}</p>
      ${addr.whatsapp ? `<p>💬 WhatsApp: ${addr.whatsapp}</p>` : ''}
      <p>📍 ${addr.adresse || ''}</p>
      ${addr.ville ? `<p>${addr.ville}</p>` : ''}
      ${addr.repere ? `<p>Repère: ${addr.repere}</p>` : ''}
      ${o.zones_livraison ? `<p>Zone: <strong>${o.zones_livraison.nom}</strong> (≈${o.zones_livraison.delai_heures}h)</p>` : ''}
      ${o.notes_client ? `<p style="margin-top:8px;font-style:italic;color:var(--gray-400)">Note: ${o.notes_client}</p>` : ''}
    `;
  }

  // Payment info
  const payEl = document.getElementById('order-payment-info');
  if (payEl) {
    let payHtml = `
      <p><strong>Méthode:</strong> ${getPaymentMethodLabel(o.methode_paiement)}</p>
      <p><strong>Statut:</strong> <span class="status-badge status-${o.statut_paiement}">${getStatusLabel(o.statut_paiement)}</span></p>
    `;

    if (o.stripe_payment_intent_id) {
      payHtml += `<p><strong>Stripe ID:</strong> <code>${o.stripe_payment_intent_id}</code></p>`;
    }

    if (o.preuve_paiement_url) {
      payHtml += `
        <div style="margin-top:12px">
          <p><strong>Preuve de paiement:</strong></p>
          <img src="${o.preuve_paiement_url}" alt="Preuve" class="proof-image" onclick="window.open('${o.preuve_paiement_url}', '_blank')" style="max-width:300px;border-radius:8px;cursor:pointer;margin-top:8px"/>
        </div>
      `;
    }

    if (o.statut_paiement === 'non_paye' && o.methode_paiement !== 'stripe') {
      payHtml += `
        <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="confirmPayment('${o.id}')">
          ✅ Confirmer le paiement
        </button>
      `;
    }

    payEl.innerHTML = payHtml;
  }

  // Ordonnance
  const ordoEl = document.getElementById('order-ordonnance-info');
  if (ordoEl) {
    if (o.ordonnances) {
      ordoEl.innerHTML = `
        <p><strong>Statut:</strong> <span class="status-badge status-${o.ordonnances.statut === 'approuvee' ? 'paye' : 'non_paye'}">${getStatusLabel(o.ordonnances.statut)}</span></p>
        <img src="${o.ordonnances.image_url}" alt="Ordonnance" style="max-width:200px;border-radius:8px;cursor:pointer;margin-top:8px" onclick="window.open('${o.ordonnances.image_url}', '_blank')"/>
      `;
    } else {
      ordoEl.innerHTML = '<p class="text-muted">Aucune ordonnance liée</p>';
    }
  }

  // Status change
  const statusSelect = document.getElementById('order-status-select');
  if (statusSelect) {
    statusSelect.value = o.statut;
  }

  // Admin notes
  const notesEl = document.getElementById('order-admin-notes');
  if (notesEl) {
    notesEl.value = o.notes_admin || '';
  }
}

async function confirmPayment(orderId) {
  if (!confirm('Confirmer la réception du paiement ?')) return;

  try {
    const { error } = await _supabase
      .from('commandes')
      .update({
        statut_paiement: 'paye',
        statut: 'confirmee'
      })
      .eq('id', orderId);

    if (error) throw error;

    showToast('Paiement confirmé ✓', 'success');
    await loadOrderDetail(orderId);

  } catch (err) {
    console.error('Error confirming payment:', err);
    showToast('Erreur', 'error');
  }
}

async function updateOrderStatus() {
  if (!currentOrder) return;

  const statusSelect = document.getElementById('order-status-select');
  const notesEl = document.getElementById('order-admin-notes');
  if (!statusSelect) return;

  const newStatus = statusSelect.value;
  const notes = notesEl?.value?.trim() || null;

  try {
    const updateData = { statut: newStatus, notes_admin: notes };

    if (newStatus === 'livree') {
      updateData.livree_at = new Date().toISOString();
    }

    const { error } = await _supabase
      .from('commandes')
      .update(updateData)
      .eq('id', currentOrder.id);

    if (error) throw error;

    showToast('Statut mis à jour ✓', 'success');
    await loadOrderDetail(currentOrder.id);

  } catch (err) {
    console.error('Error updating status:', err);
    showToast('Erreur lors de la mise à jour', 'error');
  }
}
