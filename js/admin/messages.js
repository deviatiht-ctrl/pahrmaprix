// ============================================================
// ADMIN — Jere mesaj kontakt
// ============================================================

let adminMessages = [];

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAdminMessages();
});

async function loadAdminMessages() {
  const tbody = document.getElementById('messages-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>';

  try {
    const { data, error } = await _supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminMessages = data || [];
    renderMessagesTable(adminMessages);

  } catch (err) {
    console.error('Error loading messages:', err);
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Erreur de chargement</td></tr>';
  }
}

function renderMessagesTable(messages) {
  const tbody = document.getElementById('messages-tbody');
  if (!tbody) return;

  const countEl = document.getElementById('messages-count');
  if (countEl) countEl.textContent = `${messages.length} message${messages.length !== 1 ? 's' : ''}`;

  if (messages.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding:40px">Aucun message</td></tr>';
    return;
  }

  tbody.innerHTML = messages.map(m => `
    <tr class="${m.est_lu ? '' : 'unread-row'}" style="${m.est_lu ? '' : 'background:var(--green-pale)'}">
      <td>
        <div style="font-weight:${m.est_lu ? '400' : '600'}">${m.nom}</div>
        <div style="font-size:0.75rem;color:var(--gray-400)">${m.email}</div>
        ${m.telephone ? `<div style="font-size:0.75rem;color:var(--gray-400)">📞 ${m.telephone}</div>` : ''}
      </td>
      <td style="font-weight:${m.est_lu ? '400' : '600'}">${m.sujet || '(sans sujet)'}</td>
      <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.contenu}</td>
      <td>
        ${m.est_lu
          ? '<span class="badge badge-gray">Lu</span>'
          : '<span class="badge badge-green">Nouveau</span>'}
      </td>
      <td>${timeAgo(m.created_at)}</td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-sm btn-ghost" onclick="viewMessage('${m.id}')" title="Voir">👁</button>
          ${!m.est_lu ? `<button class="btn btn-sm btn-ghost" onclick="markMessageRead('${m.id}')" title="Marquer lu">✓</button>` : ''}
          <button class="btn btn-sm btn-ghost" onclick="deleteMessage('${m.id}')" title="Supprimer" style="color:var(--danger)">🗑</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function viewMessage(messageId) {
  const msg = adminMessages.find(m => m.id === messageId);
  if (!msg) return;

  // Mark as read
  if (!msg.est_lu) markMessageRead(messageId);

  // Show in modal
  const modal = document.getElementById('message-modal');
  if (modal) {
    document.getElementById('modal-message-nom').textContent = msg.nom;
    document.getElementById('modal-message-email').textContent = msg.email;
    document.getElementById('modal-message-tel').textContent = msg.telephone || 'N/A';
    document.getElementById('modal-message-sujet').textContent = msg.sujet || '(sans sujet)';
    document.getElementById('modal-message-date').textContent = formatDateTime(msg.created_at);
    document.getElementById('modal-message-contenu').textContent = msg.contenu;

    const replyLink = document.getElementById('modal-reply-link');
    if (replyLink) replyLink.href = `mailto:${msg.email}?subject=Re: ${msg.sujet || 'Pharma prix'}`;

    modal.classList.add('active');
  }
}

function closeMessageModal() {
  const modal = document.getElementById('message-modal');
  if (modal) modal.classList.remove('active');
}

async function markMessageRead(messageId) {
  try {
    const { error } = await _supabase
      .from('messages')
      .update({ est_lu: true })
      .eq('id', messageId);

    if (error) throw error;

    const msg = adminMessages.find(m => m.id === messageId);
    if (msg) msg.est_lu = true;
    renderMessagesTable(adminMessages);

  } catch (err) {
    console.error('Error marking message read:', err);
  }
}

async function deleteMessage(messageId) {
  if (!confirm('Supprimer ce message ?')) return;

  try {
    const { error } = await _supabase
      .from('messages')
      .delete()
      .eq('id', messageId);

    if (error) throw error;

    adminMessages = adminMessages.filter(m => m.id !== messageId);
    renderMessagesTable(adminMessages);
    showToast('Message supprimé', 'success');

  } catch (err) {
    console.error('Error deleting message:', err);
    showToast('Erreur', 'error');
  }
}
