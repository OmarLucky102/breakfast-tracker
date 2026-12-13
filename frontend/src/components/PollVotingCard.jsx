import React, { useState } from 'react';
import { Vote, CheckCircle2, Trophy, Play, Crown, Phone } from 'lucide-react';
import api from '../services/api';

export default function PollVotingCard({
  session,
  poll,
  currentUser,
  onUpdated,
  showToast,
}) {
  const [votingRestId, setVotingRestId] = useState(null);
  const [closingPoll, setClosingPoll] = useState(false);

  if (!poll || !poll.options || poll.options.length === 0) {
    return null;
  }

  const totalVotes = poll.total_votes || 0;
  const userVote = currentUser
    ? poll.votes?.find((v) => v.member_id === currentUser.id)?.restaurant_id
    : null;
  const isRoundLeader = !session?.leader_id || currentUser?.id === session.leader_id;
  const maxVotes = Math.max(...poll.options.map((o) => o.votes_count), 0);

  const handleVote = async (restaurantId) => {
    try {
      setVotingRestId(restaurantId);
      await api.castVote(session.id, restaurantId);
      showToast('Your vote has been recorded!', 'success');
      onUpdated?.();
    } catch (err) {
      showToast(err.message || 'Failed to record vote', 'error');
    } finally {
      setVotingRestId(null);
    }
  };

  const handleClosePoll = async (restaurantId = null) => {
    try {
      setClosingPoll(true);
      const res = await api.closePoll(session.id, restaurantId ? { restaurant_id: restaurantId } : {});
      showToast(res.message || 'Poll closed! Ordering is now open.', 'success');
      onUpdated?.(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to close poll', 'error');
    } finally {
      setClosingPoll(false);
    }
  };

  return (
    <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-[#6897FF]/40 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-8 h-8 rounded-xl bg-[#6897FF] text-white flex items-center justify-center shrink-0">
              <Vote className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-white">Vote for Today&apos;s Restaurant</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] text-xs font-bold">
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 flex items-center gap-2 flex-wrap">
            <span>Pick your preferred spot — results sync live.</span>
            {session?.leader_name && (
              <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                <Crown className="w-3 h-3" /> Lead: {session.leader_name}
              </span>
            )}
          </p>
        </div>

        {isRoundLeader && (
          <button
            type="button"
            onClick={() => handleClosePoll()}
            disabled={closingPoll}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-all"
          >
            <Play className="w-3.5 h-3.5" />
            {closingPoll ? 'Opening...' : 'Pick Winner & Open Ordering'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {poll.options.map((opt) => {
          const isVoted = userVote === opt.restaurant_id;
          const isLeading = totalVotes > 0 && opt.votes_count === maxVotes;
          const percent = totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;

          return (
            <div
              key={opt.restaurant_id}
              className={`relative overflow-hidden rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                isVoted
                  ? 'border-[#6897FF] bg-[#191F2E]'
                  : 'border-white/[0.08] bg-[#191C22] hover:border-white/20'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#6897FF]/10 transition-all duration-300 pointer-events-none"
                style={{ width: `${percent}%` }}
              />

              <div className="relative z-10 flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-bold text-white text-base">{opt.name}</h3>
                    {isLeading && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                        <Trophy className="w-3 h-3" /> Leading
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2">
                    {opt.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#6897FF]" /> {opt.phone}
                      </span>
                    )}
                    <span>• {opt.default_delivery_fee} EGP delivery</span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-lg font-black text-white">{opt.votes_count}</span>
                  <span className="block text-[10px] font-bold text-zinc-400">{percent}%</span>
                </div>
              </div>

              {opt.voters && opt.voters.length > 0 && (
                <div className="relative z-10 flex flex-wrap gap-1">
                  {opt.voters.map((v) => (
                    <span
                      key={v.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#121418] border border-white/10 text-[10px] font-semibold text-zinc-200"
                    >
                      {v.avatar_url && (
                        <img
                          src={v.avatar_url}
                          alt={v.name}
                          className="w-3.5 h-3.5 rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      {v.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleVote(opt.restaurant_id)}
                  disabled={votingRestId === opt.restaurant_id}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    isVoted
                      ? 'bg-[#6897FF] text-white'
                      : 'bg-[#121418] border border-white/10 hover:border-[#6897FF] text-zinc-200'
                  }`}
                >
                  {isVoted ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Voted
                    </>
                  ) : votingRestId === opt.restaurant_id ? (
                    'Voting...'
                  ) : (
                    'Vote'
                  )}
                </button>

                {isRoundLeader && (
                  <button
                    type="button"
                    onClick={() => handleClosePoll(opt.restaurant_id)}
                    disabled={closingPoll}
                    className="py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-bold transition-colors shrink-0"
                    title={`Choose ${opt.name} and start ordering`}
                  >
                    Select &amp; Open
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
