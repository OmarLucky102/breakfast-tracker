import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Edit2,
  Trash2,
  Check,
  X,
  Search,
  CreditCard,
} from 'lucide-react';
import api from '../services/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

export default function Members({ currentUser, setCurrentPage, showToast }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [newName, setNewName] = useState('');
  const [newPaymentInfo, setNewPaymentInfo] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingPaymentInfo, setEditingPaymentInfo] = useState('');
  const [updating, setUpdating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadMembers = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.getMembers();
      setMembers(res.data || []);
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Failed to load members', 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  useRealtimeEvents(['member:updated', 'order:created', 'order:deleted'], () => {
    loadMembers({ silent: true });
  });

  const handleAddMember = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    try {
      setAdding(true);
      await api.createMember(trimmed, newPaymentInfo.trim());
      setNewName('');
      setNewPaymentInfo('');
      showToast(`Member "${trimmed}" added to breakfast group!`, 'success');
      loadMembers({ silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to add member', 'error');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (member) => {
    setEditingId(member.id);
    setEditingName(member.name);
    setEditingPaymentInfo(member.payment_info || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setEditingPaymentInfo('');
  };

  const handleUpdateMember = async (id) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      showToast('Name cannot be empty', 'error');
      return;
    }

    try {
      setUpdating(true);
      await api.updateMember(id, {
        name: trimmed,
        payment_info: editingPaymentInfo.trim(),
      });
      showToast('Member updated successfully', 'success');
      setEditingId(null);
      loadMembers({ silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to update member', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteMember = async (member) => {
    if (!window.confirm(`Are you sure you want to delete "${member.name}"?`)) {
      return;
    }

    try {
      setDeletingId(member.id);
      await api.deleteMember(member.id);
      showToast(`Member "${member.name}" removed`, 'success');
      loadMembers({ silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to delete member', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredMembers = members.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading group members...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
          <Users className="w-7 h-7 text-[#6897FF]" />
          Breakfast Group Members
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          Manage group friends and save InstaPay / Vodafone Cash handles for when you lead a round.
        </p>
      </div>

      <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08]">
        <form onSubmit={handleAddMember} className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            placeholder="Friend's name (e.g. Mostafa)..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 px-4 py-3 rounded-2xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
            required
          />
          <input
            type="text"
            placeholder="InstaPay / Vodafone Cash (optional)"
            value={newPaymentInfo}
            onChange={(e) => setNewPaymentInfo(e.target.value)}
            className="flex-1 px-4 py-3 rounded-2xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
          />
          <button
            type="submit"
            disabled={adding || !newName.trim()}
            className="px-6 py-3 rounded-2xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-extrabold text-sm transition-all flex items-center justify-center gap-2 shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            {adding ? 'Adding...' : 'Add Member'}
          </button>
        </form>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-zinc-300">Total Friends:</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] text-xs font-black">
            {members.length}
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search member..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-white/10 bg-[#121418] text-white placeholder-zinc-500 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
          />
        </div>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="bg-[#121418] rounded-[24px] p-10 border border-dashed border-white/15 text-center space-y-2">
          <p className="text-zinc-300 text-sm font-medium">No members found</p>
          <p className="text-xs text-zinc-500">Add group members above to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMembers.map((member) => {
            const isEditing = editingId === member.id;
            const isSelf = currentUser?.id === member.id;

            return (
              <div
                key={member.id}
                className={`bg-[#121418] rounded-[24px] p-5 border transition-all space-y-4 flex flex-col justify-between ${
                  isSelf ? 'border-[#6897FF]/50' : 'border-white/[0.08]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {member.avatar_url ? (
                        <img
                          src={member.avatar_url}
                          alt={member.name}
                          className="w-11 h-11 rounded-2xl object-cover border border-white/15 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-[#6897FF] text-white font-black text-base flex items-center justify-center shrink-0">
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                      )}

                      {isEditing ? (
                        <div className="flex-1 space-y-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-[#6897FF] bg-[#191C22] text-white text-xs font-bold focus:outline-none"
                            autoFocus
                          />
                          <input
                            type="text"
                            placeholder="InstaPay / Cash info"
                            value={editingPaymentInfo}
                            onChange={(e) => setEditingPaymentInfo(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-white/10 bg-[#191C22] text-white text-xs focus:outline-none"
                          />
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleUpdateMember(member.id)}
                              disabled={updating}
                              className="px-2 py-1 rounded bg-emerald-500 text-white hover:bg-emerald-600 text-[11px] font-bold flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" /> Save
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="px-2 py-1 rounded bg-white/10 text-zinc-300 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1"
                            >
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <h3 className="font-bold text-white text-base leading-tight flex items-center gap-1.5">
                            <span className="truncate">{member.name}</span>
                            {isSelf && (
                              <span className="text-[10px] font-bold text-[#8BB2FF] bg-[#6897FF]/20 px-1.5 py-0.5 rounded shrink-0">
                                You
                              </span>
                            )}
                            {(member.is_google_user || member.google_id) && (
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/15 px-1.5 py-0.5 rounded shrink-0">
                                Google
                              </span>
                            )}
                          </h3>
                          <span className="text-[11px] text-zinc-500 block truncate">
                            {isSelf && member.email
                              ? member.email
                              : `Joined ${new Date(member.created_at).toLocaleDateString()}`}
                          </span>
                        </div>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => startEdit(member)}
                          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
                          title="Edit member & payment handle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(member)}
                          disabled={deletingId === member.id}
                          className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors disabled:opacity-40"
                          title="Delete member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {member.payment_info && !isEditing && (
                    <div className="mt-3 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5 truncate">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{member.payment_info}</span>
                    </div>
                  )}

                  {isSelf ? (
                    <div className="mt-4 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-[#191C22] border border-white/[0.06]">
                          <span className="text-[10px] font-bold text-zinc-400 uppercase">My Orders</span>
                          <p className="text-base font-black text-white mt-0.5">
                            {member.total_orders_placed || 0}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#191C22] border border-white/[0.06]">
                          <span className="text-[10px] font-bold text-zinc-400 uppercase">My Food</span>
                          <p className="text-base font-black text-white mt-0.5">
                            {member.total_spent || 0}{' '}
                            <span className="text-[10px] font-bold text-[#6897FF]">EGP</span>
                          </p>
                        </div>
                      </div>
                      {setCurrentPage && (
                        <button
                          type="button"
                          onClick={() => setCurrentPage('profile')}
                          className="w-full py-2 px-3 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-bold transition-colors"
                        >
                          Open My Private Statistics →
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 p-2.5 rounded-xl bg-[#191C22] border border-white/[0.06] text-[11px] text-zinc-500 font-medium text-center">
                      Personal spending &amp; report are private to {member.name}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
