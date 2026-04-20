// ============================================================
// LIVRAISON — Kalkil frè livrezon selon zòn
// ============================================================

let zonesLivraison = [];

async function loadZonesLivraison() {
  if (zonesLivraison.length > 0) return zonesLivraison;

  try {
    const { data, error } = await _supabase
      .from('zones_livraison')
      .select('*')
      .eq('actif', true)
      .order('frais', { ascending: true });

    if (error) throw error;
    zonesLivraison = data || [];
    return zonesLivraison;
  } catch (err) {
    console.error('Error loading zones:', err);
    return [];
  }
}

function getZoneById(zoneId) {
  return zonesLivraison.find(z => z.id === zoneId) || null;
}

function calculateDeliveryFee(zoneId, sousTotal) {
  const zone = getZoneById(zoneId);
  if (!zone) return 0;

  // Livraison gratuite si sous-total >= minimum
  if (sousTotal >= CONFIG.LIVRAISON_GRATUITE_MIN) {
    return 0;
  }

  return parseFloat(zone.frais);
}

function getDeliveryDelay(zoneId) {
  const zone = getZoneById(zoneId);
  if (!zone) return 'Non défini';

  if (zone.delai_heures < 24) {
    return `${zone.delai_heures}h`;
  } else {
    const days = Math.ceil(zone.delai_heures / 24);
    return `${days} jour${days > 1 ? 's' : ''}`;
  }
}

function renderZoneCards(containerId, selectedZoneId, onSelect) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = zonesLivraison.map(z => `
    <div class="zone-card ${z.id === selectedZoneId ? 'selected' : ''}" 
         data-zone-id="${z.id}" onclick="selectZone('${z.id}')">
      <div class="zone-name">${z.nom}</div>
      <div class="zone-price">${formatPrix(z.frais)}</div>
      <div class="zone-delay">≈ ${z.delai_heures}h</div>
    </div>
  `).join('');

  // Attach click handler
  container.querySelectorAll('.zone-card').forEach(card => {
    card.addEventListener('click', () => {
      const zoneId = card.dataset.zoneId;
      container.querySelectorAll('.zone-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      if (typeof onSelect === 'function') onSelect(zoneId);
    });
  });
}
