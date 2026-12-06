import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Edit2, 
  Trash2, 
  Check, 
  X, 
  ShoppingBag, 
  TrendingUp, 
  AlertCircle,
  Search
} from 'lucide-react';
import api from '../services/api';

export default function Members({ showToast }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add Member
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit Member Inline
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [updating, setUpdating] = useState(false);

  // Deleting Member
  const [deletingId, setDeletingId] = useState(null);

  const loadMembers = async () => {
    try {
      setLoading(true);
      const res = await api.getMembers();
      setMembers(res.data || []);
    } catch (err) {
      console.error('Failed to load members:', err);
      showToast(err.message || 'Failed to load members', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleAddMember = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    try {
      setAdding(true);
      await api.createMember(trimmed);
      setNewName('');
      showToast(`Member "${trimmed}" added to breakfast group!`, 'success');
      loadMembers();
    } catch (err) {
      showToast(err.message || 'Failed to add member', 'error');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (member) => {
    setEditingId(member.id);
    setEditingName(member.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleUpdateMember = async (id) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      showToast('Name cannot be empty', 'error');
      return;
    }

    try {
      setUpdating(true);
      await api.updateMember(id, trimmed);
      showToast('Member name updated successfully', 'success');
      setEditingId(null);
      loadMembers();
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
      loadMembers();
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
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-stone-500 font-medium text-sm">Loading group members...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
          <Users className="w-7 h-7 text-amber-600" />
          Breakfast Group Members
        </h1>
        <p className="text-stone-500 text-sm mt-1">
          Manage the group of friends ordering breakfast together.
        </p>
      </div>

      {/* Add Member Bar */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-sm">
        <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Enter new friend's name (e.g. Mostafa, Layla)..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-stone-200 bg-stone-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
              required
            />
          </div>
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

            return (
              <div
                key={member.id}
                className="bg-white rounded-3xl p-5 border border-stone-200/80 shadow-sm hover:shadow transition-all space-y-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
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
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="px-2 py-1 rounded-lg border border-amber-400 text-sm font-bold w-32 focus:outline-none"
                            autoFocus
                          />
                          <button
                            onClick={() => handleUpdateMember(member.id)}
                            disabled={updating}
                            className="p-1 rounded bg-emerald-500 text-white hover:bg-emerald-600"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="p-1 rounded bg-stone-200 text-stone-600 hover:bg-stone-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-stone-900 text-base leading-tight flex items-center gap-1.5">
                            <span className="truncate">{member.name}</span>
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
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => startEdit(member)}
                          className="p-1.5 text-stone-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Edit member name"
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

                  {/* Member Stats */}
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
                        {member.total_spent || 0} <span className="text-[10px] font-bold text-amber-700">EGP</span>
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
