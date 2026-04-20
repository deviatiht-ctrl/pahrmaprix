// ============================================================
// ADMIN — Paramèt sit (kle peman, enfòmasyon, zòn livrezon)
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadParametres();
  await loadZonesAdmin();
  initParametresForm();
  initZoneForm();
});

async function loadParametres() {
  try {
    const { data, error } = await _supabase
      .from('parametres')
      .select('*')
      .order('cle');

    if (error) throw error;

    (data || []).forEach(p => {
      const el = document.getElementById('param-' + p.cle);
      if (el) el.value = p.valeur || '';
    });

  } catch (err) {
    console.error('Error loading parametres:', err);
    showToast('Erreur chargement paramètres', 'error');
  }
}

function initParametresForm() {
  const form = document.getElementById('parametres-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement...'; }

    try {
      const fields = form.querySelectorAll('[id^="param-"]');
      for (const field of fields) {
        const cle = field.id.replace('param-', '');
        const valeur = field.value.trim();

        const { error } = await _supabase
          .from('parametres')
          .upsert({ cle, valeur }, { onConflict: 'cle' });

        if (error) throw error;
      }

      showToast('Paramètres enregistrés ✓', 'success');

    } catch (err) {
      console.error('Error saving parametres:', err);
      showToast('Erreur lors de l\'enregistrement', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer les paramètres'; }
    }
  });
}

// ============================================================
// ZONES DE LIVRAISON
// ============================================================
async function loadZonesAdmin() {
  const tbody = document.getElementById('zones-tbody');
  if (!tbody) return;

  try {
    const { data, error } = await _supabase
      .from('zones_livraison')
      .select('*')
      .order('frais', { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted" style="padding:24px">Aucune zone</td></tr>';
      return;
    }

    tbody.innerHTML = data.map(z => `
      <tr>
        <td style="font-weight:600">${z.nom}</td>
        <td>${formatPrix(z.frais)}</td>
        <td>${z.delai_heures}h</td>
        <td>
          <label class="toggle">
            <input type="checkbox" ${z.actif ? 'checked' : ''} onchange="toggleZone('${z.id}', this.checked)">
            <span class="toggle-slider"></span>
          </label>
        </td>
        <td>
          <button class="btn btn-sm btn-ghost" style="color:var(--danger)" onclick="deleteZone('${z.id}', '${z.nom}')">🗑</button>
        </td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('Error loading zones:', err);
  }
}

function initZoneForm() {
  const form = document.getElementById('zone-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const nom = document.getElementById('zone-nom')?.value?.trim();
    const frais = parseFloat(document.getElementById('zone-frais')?.value);
    const delai = parseInt(document.getElementById('zone-delai')?.value);

    if (!nom) { showToast('Nom de zone obligatoire', 'warning'); return; }
    if (isNaN(frais) || frais < 0) { showToast('Frais invalides', 'warning'); return; }
    if (isNaN(delai) || delai < 1) { showToast('Délai invalide', 'warning'); return; }

    try {
      const { error } = await _supabase
        .from('zones_livraison')
        .insert({ nom, frais, delai_heures: delai, actif: true });

      if (error) throw error;

      showToast('Zone ajoutée ✓', 'success');
      form.reset();
      await loadZonesAdmin();

    } catch (err) {
      console.error('Error adding zone:', err);
      showToast('Erreur', 'error');
    }
  });
}

async function toggleZone(zoneId, actif) {
  try {
    const { error } = await _supabase
      .from('zones_livraison')
      .update({ actif })
      .eq('id', zoneId);

    if (error) throw error;
    showToast(actif ? 'Zone activée' : 'Zone désactivée', 'success');

  } catch (err) {
    console.error('Error toggling zone:', err);
    showToast('Erreur', 'error');
  }
}

async function deleteZone(zoneId, zoneName) {
  if (!confirm(`Supprimer la zone "${zoneName}" ?`)) return;

  try {
    const { error } = await _supabase
      .from('zones_livraison')
      .delete()
      .eq('id', zoneId);

    if (error) throw error;

    showToast('Zone supprimée', 'success');
    await loadZonesAdmin();

  } catch (err) {
    console.error('Error deleting zone:', err);
    showToast('Erreur', 'error');
  }
}
