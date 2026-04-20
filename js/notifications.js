// ============================================================
// NOTIFICATIONS — Realtime Supabase (admin)
// ============================================================

let notifChannel = null;

function initRealtimeNotifications() {
  if (notifChannel) return;

  notifChannel = _supabase
    .channel('admin-notifs')
    .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications' },
      (payload) => {
        updateNotifBadge();
        showToast(payload.new.titre, 'info');
        addNotifToList(payload.new);
      }
    )
    .subscribe();
}

function stopRealtimeNotifications() {
  if (notifChannel) {
    _supabase.removeChannel(notifChannel);
    notifChannel = null;
  }
}

async function loadNotifications() {
  try {
    const { data, error } = await _supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Error loading notifications:', err);
    return [];
  }
}

async function updateNotifBadge() {
  try {
    const { count, error } = await _supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('est_lu', false);

    if (error) throw error;

    const badges = document.querySelectorAll('.notif-badge-count');
    badges.forEach(badge => {
      if (count > 0) {
        badge.textContent = count > 99 ? '99+' : count;
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    });

    const dots = document.querySelectorAll('.notif-dot');
    dots.forEach(dot => {
      dot.style.display = count > 0 ? 'block' : 'none';
    });

  } catch (err) {
    console.error('Error updating notif badge:', err);
  }
}

async function markNotificationRead(notifId) {
  try {
    await _supabase
      .from('notifications')
      .update({ est_lu: true })
      .eq('id', notifId);
    await updateNotifBadge();
  } catch (err) {
    console.error('Error marking notification read:', err);
  }
}

async function markAllNotificationsRead() {
  try {
    await _supabase
      .from('notifications')
      .update({ est_lu: true })
      .eq('est_lu', false);
    await updateNotifBadge();
    showToast('Toutes les notifications marquées comme lues', 'success');
  } catch (err) {
    console.error('Error marking all read:', err);
  }
}

function addNotifToList(notif) {
  const list = document.getElementById('notif-list');
  if (!list) return;

  const typeIcons = {
    'nouvelle_commande': '📦',
    'nouveau_message': '💬',
    'stock_bas': '⚠️',
    'ordonnance_soumise': '📋',
    'paiement_recu': '💰',
    'livraison_retard': '🚚'
  };

  const html = `
    <div class="notif-item ${notif.est_lu ? '' : 'unread'}" data-id="${notif.id}" onclick="handleNotifClick('${notif.id}', '${notif.reference_table}', '${notif.reference_id}')">
      <span class="notif-icon">${typeIcons[notif.type] || '🔔'}</span>
      <div class="notif-content">
        <div class="notif-title">${notif.titre}</div>
        ${notif.corps ? `<div class="notif-body">${notif.corps}</div>` : ''}
        <div class="notif-time">${timeAgo(notif.created_at)}</div>
      </div>
    </div>
  `;

  list.insertAdjacentHTML('afterbegin', html);
}

function handleNotifClick(notifId, table, refId) {
  markNotificationRead(notifId);

  const routes = {
    'commandes': `/admin/commande-detail.html?id=${refId}`,
    'messages': '/admin/messages.html',
    'produits': `/admin/produit-form.html?id=${refId}`,
    'ordonnances': '/admin/ordonnances.html'
  };

  if (routes[table]) {
    window.location.href = routes[table];
  }
}

function renderNotificationsList(notifications, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const typeIcons = {
    'nouvelle_commande': '📦',
    'nouveau_message': '💬',
    'stock_bas': '⚠️',
    'ordonnance_soumise': '📋',
    'paiement_recu': '💰',
    'livraison_retard': '🚚'
  };

  if (!notifications || notifications.length === 0) {
    container.innerHTML = '<p class="text-muted text-center" style="padding:24px">Aucune notification</p>';
    return;
  }

  container.innerHTML = notifications.map(n => `
    <div class="notif-item ${n.est_lu ? '' : 'unread'}" data-id="${n.id}" onclick="handleNotifClick('${n.id}', '${n.reference_table || ''}', '${n.reference_id || ''}')">
      <span class="notif-icon">${typeIcons[n.type] || '🔔'}</span>
      <div class="notif-content">
        <div class="notif-title">${n.titre}</div>
        ${n.corps ? `<div class="notif-body">${n.corps}</div>` : ''}
        <div class="notif-time">${timeAgo(n.created_at)}</div>
      </div>
    </div>
  `).join('');
}
