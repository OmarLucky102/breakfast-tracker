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

export default function Members({ currentUser, showToast }) {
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
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-500 font-medium text-sm">Loading group members...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
          <Users className="w-7 h-7 text-amber-600" />
          Breakfast Group Members
        </h1>
        <p className="text-stone-500 text-sm mt-1">
          Manage group friends and save InstaPay / Vodafone Cash handles for when you lead a round.
        </p>
      </div>

      {/* Add Member Bar */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-sm">
        <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Friend's name (e.g. Mostafa)..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 px-4 py-3 rounded-2xl border border-stone-200 bg-stone-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
            required
          />
          <input
            type="text"
            placeholder="InstaPay / Vodafone Cash (optional)"
            value={newPaymentInfo}
            onChange={(e) => setNewPaymentInfo(e.target.value)}
            className="flex-1 px-4 py-3 rounded-2xl border border-stone-200 bg-stone-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
          />
          <button
            type="submit"
            disabled={adding || !newName.trim()}
            className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            {adding ? 'Adding...' : 'Add Member'}
          </button>
        </form>
      </div>

      {/* Search and Count */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-stone-800">Total Friends:</span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-black">
            {members.length}
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search member..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-medium focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Members Grid */}
      {filteredMembers.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-dashed border-stone-300 text-center space-y-2">
          <p className="text-stone-500 text-sm font-medium">No members found</p>
          <p className="text-xs text-stone-400">Add group members above to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMembers.map((member) => {
            const isEditing = editingId === member.id;
            const isSelf = currentUser?.id === member.id;

            return (
              <div
                key={member.id}
                className={`bg-white rounded-3xl p-5 border shadow-sm hover:shadow transition-all space-y-4 flex flex-col justify-between ${
                  isSelf ? 'border-amber-300 ring-1 ring-amber-200' : 'border-stone-200/80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {member.avatar_url ? (
                        <img
                          src={member.avatar_url}
                          alt={member.name}
                          className="w-11 h-11 rounded-2xl object-cover border border-amber-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-400 text-white font-black text-base flex items-center justify-center shadow-xs shrink-0">
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                      )}

                      {isEditing ? (
                        <div className="flex-1 space-y-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-amber-400 text-xs font-bold focus:outline-none"
                            autoFocus
                          />
                          <input
                            type="text"
                            placeholder="InstaPay / Cash info"
                            value={editingPaymentInfo}
                            onChange={(e) => setEditingPaymentInfo(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-stone-200 text-xs focus:outline-none"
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
                              className="px-2 py-1 rounded bg-stone-200 text-stone-600 hover:bg-stone-300 text-[11px] font-bold flex items-center gap-1"
                            >
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-stone-900 text-base leading-tight flex items-center gap-1.5">
                            <span className="truncate">{member.name}</span>
                            {isSelf && (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded shrink-0">
                                You
                              </span>
                            )}
                            {member.google_id && (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                                Google
                              </span>
                            )}
                          </h3>
                          <span className="text-[11px] text-stone-400 block truncate">
                            {member.email || `Added ${new Date(member.created_at).toLocaleDateString()}`}
                          </span>
                        </div>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => startEdit(member)}
                          className="p-1.5 text-stone-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Edit member & payment handle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(member)}
                          disabled={deletingId === member.id}
                          className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-40"
                          title="Delete member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {member.payment_info && !isEditing && (
                    <div className="mt-3 px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-[11px] font-semibold text-emerald-900 flex items-center gap-1.5 truncate">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{member.payment_info}</span>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                      <span className="text-[10px] font-bold text-stone-400 uppercase">Orders</span>
                      <p className="text-base font-black text-stone-800 mt-0.5">
                        {member.total_orders_placed || 0}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                      <span className="text-[10px] font-bold text-stone-400 uppercase">Spent</span>
                      <p className="text-base font-black text-stone-800 mt-0.5">
                        {member.total_spent || 0}{' '}
                        <span className="text-[10px] font-bold text-amber-700">EGP</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
