// ============================================================
// ADMIN — Jere òdonans, apwouve, rejete
// ============================================================

let adminOrdonnances = [];

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAdminOrdonnances();
});

async function loadAdminOrdonnances() {
  const tbody = document.getElementById('ordonnances-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>';

  try {
    const { data, error } = await _supabase
      .from('ordonnances')
      .select(`*, profiles(full_name, phone)`)
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminOrdonnances = data || [];
    renderOrdonnancesTable(adminOrdonnances);

  } catch (err) {
    console.error('Error loading ordonnances:', err);
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Erreur de chargement</td></tr>';
  }
}

function renderOrdonnancesTable(ordonnances) {
  const tbody = document.getElementById('ordonnances-tbody');
  if (!tbody) return;

  const countEl = document.getElementById('ordonnances-count');
  if (countEl) countEl.textContent = `${ordonnances.length} ordonnance${ordonnances.length !== 1 ? 's' : ''}`;

  if (ordonnances.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding:40px">Aucune ordonnance</td></tr>';
    return;
  }

  tbody.innerHTML = ordonnances.map(o => `
    <tr>
      <td>
        <img src="${o.image_url}" alt="Ordonnance" style="width:60px;height:60px;object-fit:cover;border-radius:8px;cursor:pointer" onclick="window.open('${o.image_url}', '_blank')"/>
      </td>
      <td>
        <div style="font-weight:500">${o.profiles?.full_name || 'N/A'}</div>
        <div style="font-size:0.75rem;color:var(--gray-400)">${o.profiles?.phone || ''}</div>
      </td>
      <td><span class="ordo-status ${o.statut}">${getStatusLabel(o.statut)}</span></td>
      <td>${o.valide_jusqu ? formatDate(o.valide_jusqu) : '—'}</td>
      <td>${timeAgo(o.created_at)}</td>
      <td>
        ${o.statut === 'en_attente' ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm btn-primary" onclick="approveOrdonnance('${o.id}')">✅ Approuver</button>
            <button class="btn btn-sm btn-ghost" style="color:var(--danger)" onclick="rejectOrdonnance('${o.id}')">❌ Rejeter</button>
          </div>
        ` : `
          ${o.notes_admin ? `<span style="font-size:0.8rem;color:var(--gray-400)">${o.notes_admin}</span>` : '—'}
        `}
      </td>
    </tr>
  `).join('');
}

async function approveOrdonnance(ordoId) {
  const validDays = prompt('Validité en jours (ex: 30):', '30');
  if (!validDays) return;

  const days = parseInt(validDays);
  if (isNaN(days) || days <= 0) {
    showToast('Nombre de jours invalide', 'warning');
    return;
  }

  const validJusqu = new Date();
  validJusqu.setDate(validJusqu.getDate() + days);

  try {
    const { error } = await _supabase
      .from('ordonnances')
      .update({
        statut: 'approuvee',
        valide_jusqu: validJusqu.toISOString().split('T')[0],
        notes_admin: `Approuvée pour ${days} jours`
      })
      .eq('id', ordoId);

    if (error) throw error;

    showToast('Ordonnance approuvée ✓', 'success');
    await loadAdminOrdonnances();

  } catch (err) {
    console.error('Error approving ordonnance:', err);
    showToast('Erreur', 'error');
  }
}

async function rejectOrdonnance(ordoId) {
  const reason = prompt('Raison du rejet:');
  if (reason === null) return;

  try {
    const { error } = await _supabase
      .from('ordonnances')
      .update({
        statut: 'rejetee',
        notes_admin: reason || 'Ordonnance non conforme'
      })
      .eq('id', ordoId);

    if (error) throw error;

    showToast('Ordonnance rejetée', 'success');
    await loadAdminOrdonnances();

  } catch (err) {
    console.error('Error rejecting ordonnance:', err);
    showToast('Erreur', 'error');
  }
}
