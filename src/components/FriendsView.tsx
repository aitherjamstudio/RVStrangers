import React, { useState, useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { api } from '../services/api';
import { Search, MessageSquare, Gamepad2, UserPlus, ArrowLeft, ShieldAlert, Copy } from 'lucide-react';

interface FriendProfile {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  status: string;
}

export const FriendsView: React.FC = () => {
  const { setScreen, isDarkMode, showToast, currentUser, isGuest, token, loginWithGoogle } = useGameStore();
  const [activeTab, setActiveTab] = useState<'list' | 'requests' | 'find'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [findHandle, setFindHandle] = useState('');
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);

  useEffect(() => {
    if (token) {
      api.getFriends(token).then((res) => {
        if (res && res.success) {
          setFriends(Array.isArray(res.friends) ? res.friends : []);
          setPendingRequests(Array.isArray(res.pendingRequests) ? res.pendingRequests : []);
        }
      });
    } else {
      setFriends([]);
      setPendingRequests([]);
    }
  }, [token]);

  const filteredFriends = friends.filter((f) => 
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    f.handle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto space-y-5 pb-28 pt-2 transition-all">
      {/* Top Header */}
      <div className="flex items-center justify-between py-2 border-b border-accent/20">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen('dashboard')}
            className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-purple-200 hover:bg-white/10 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">Friends Zone</h2>
            <p className="text-xs text-purple-300/75">Invite, connect, chat, and play with friends</p>
          </div>
        </div>
        <button
          onClick={() => {
            if (isGuest) {
              showToast('Adding friends requires a registered account. Sign in with Google!');
              return;
            }
            setActiveTab('find');
          }}
          className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-purple-200 hover:bg-white/10 transition-all"
        >
          <UserPlus className="w-4 h-4" />
        </button>
      </div>

      {/* Guest Lock Banner */}
      {isGuest && (
        <div className="p-4 rounded-3xl bg-amber-500/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-amber-300">Guest Mode (Local Play Only)</h4>
              <p className="text-[11px] text-amber-200/80 mt-0.5 leading-relaxed">
                Friends, direct chat, and game invites require a registered account. Sign in with Google to unlock full social features.
              </p>
            </div>
          </div>
          <button
            onClick={() => loginWithGoogle()}
            className="px-4 py-2 rounded-full bg-white hover:bg-gray-100 text-[#1F1726] text-xs font-bold shrink-0 shadow-md flex items-center justify-center gap-1.5 transition-transform active:scale-95"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Continue with Google
          </button>
        </div>
      )}

      {/* Persistent Search Box (always visible above Friends / Requests / Invite) */}
      <div className="relative">
        <Search className="w-4 h-4 text-purple-400 absolute left-4 top-3.5" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search friends by @username or name..."
          className="w-full py-3 pl-11 pr-4 rounded-2xl bg-[#140423] border border-accent/30 text-xs sm:text-sm text-white placeholder-purple-400/40 focus:outline-none focus:border-accent"
        />
      </div>

      {/* Sub Tabs: Friends, Requests, Invite */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex-shrink-0 ${
            activeTab === 'list' 
              ? 'bg-accent text-white shadow-md' 
              : 'bg-white/5 border border-white/10 text-purple-300 hover:text-white'
          }`}
        >
          Friends ({friends.length})
        </button>
        <button
          onClick={() => {
            if (isGuest) {
              showToast('Friend requests are reserved for registered players.');
              return;
            }
            setActiveTab('requests');
          }}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 flex-shrink-0 ${
            activeTab === 'requests' 
              ? 'bg-accent text-white shadow-md' 
              : 'bg-white/5 border border-white/10 text-purple-300 hover:text-white'
          }`}
        >
          <span>Requests</span>
          {pendingRequests.length > 0 && (
            <span className="w-4 h-4 rounded-full bg-rose-500 text-[10px] text-white flex items-center justify-center">
              {pendingRequests.length}
            </span>
          )}
        </button>
        <button
          onClick={() => {
            if (isGuest) {
              showToast('Invite is reserved for registered players.');
              return;
            }
            setActiveTab('find');
          }}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex-shrink-0 ${
            activeTab === 'find' 
              ? 'bg-accent text-white shadow-md' 
              : 'bg-white/5 border border-white/10 text-purple-300 hover:text-white'
          }`}
        >
          Invite
        </button>
      </div>

      {/* VIEW A: FRIENDS LIST (Responsive Grid: 1 col on mobile, 2 cols on tablet/desktop) */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {filteredFriends.length === 0 ? (
            <div className="p-8 rounded-3xl bg-[#230C39]/60 border border-accent/20 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-accent/20 text-accent-light flex items-center justify-center mx-auto text-xl">
                👥
              </div>
              <h4 className="text-sm font-bold text-white">No Friends Connected Yet</h4>
              <p className="text-xs text-purple-300/80 max-w-xs mx-auto">
                Connect with players worldwide! Search for community members or invite nearby friends to play.
              </p>
              {!isGuest && (
                <button
                  onClick={() => setActiveTab('find')}
                  className="px-4 py-2 rounded-full bg-accent text-white text-xs font-bold shadow-md hover:bg-accent/80 transition-all"
                >
                  Invite Friends
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredFriends.map((f) => (
                <div 
                  key={f.id}
                  className={`p-4 rounded-3xl border flex items-center justify-between ${
                    isDarkMode ? 'bg-[#230C39]/80 border-accent/25' : 'bg-white border-primary/15 shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <img 
                        src={f.avatar} 
                        alt={f.name} 
                        className="w-12 h-12 rounded-full bg-[#351057] border border-accent/40"
                      />
                      <span className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-[#1A052B] rounded-full ${
                        f.status === 'Online' ? 'bg-emerald-500' : f.status === 'In Game' ? 'bg-amber-400' : 'bg-gray-500'
                      }`} />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-white">{f.name}</h4>
                      <p className="text-[10px] sm:text-xs text-accent-light">@{f.handle}</p>
                      <span className={`text-[10px] font-bold ${
                        f.status === 'Online' ? 'text-emerald-400' : f.status === 'In Game' ? 'text-amber-300' : 'text-gray-400'
                      }`}>
                        ● {f.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        if (isGuest) {
                          loginWithGoogle();
                          return;
                        }
                        showToast(`Opened direct chat with ${f.name}`);
                      }}
                      className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors"
                      title="Send Message"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => {
                        if (isGuest) {
                          loginWithGoogle();
                          return;
                        }
                        showToast(`Sent game invite to ${f.name}!`);
                      }}
                      className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 text-accent-light transition-colors"
                      title="Invite to Game"
                    >
                      <Gamepad2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW C: FRIEND REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <h4 className="text-xs font-bold text-accent-light uppercase tracking-wider">
            Pending Requests ({pendingRequests.length})
          </h4>

          {pendingRequests.length === 0 ? (
            <div className="p-8 rounded-3xl bg-[#230C39]/60 border border-accent/20 text-center text-xs text-purple-300/70">
              No pending friend requests right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {pendingRequests.map((req) => (
                <div key={req.id} className="p-4 sm:p-5 rounded-3xl bg-[#230C39]/80 border border-accent/35 space-y-3.5 shadow-lg">
                  <div className="flex items-center gap-3">
                    <img 
                      src={req.avatar} 
                      alt={req.name} 
                      className="w-12 h-12 rounded-full bg-[#351057] border border-accent/40"
                    />
                    <div>
                      <h5 className="text-xs sm:text-sm font-bold text-white">{req.name}</h5>
                      <p className="text-xs text-accent-light">@{req.handle}</p>
                      <span className="text-xs text-gray-300">Sent you a friend request</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => {
                        setPendingRequests((prev) => prev.filter((r) => r.id !== req.id));
                        showToast(`Accepted ${req.name}'s friend request!`);
                      }}
                      className="py-2.5 rounded-full bg-gradient-to-r from-primary to-accent text-white font-bold text-xs sm:text-sm shadow-md"
                    >
                      ✓ Accept
                    </button>
                    <button 
                      onClick={() => {
                        setPendingRequests((prev) => prev.filter((r) => r.id !== req.id));
                        showToast(`Declined request from ${req.name}.`);
                      }}
                      className="py-2.5 rounded-full bg-white/5 border border-white/10 text-purple-300 text-xs sm:text-sm font-bold"
                    >
                      ✕ Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW D: INVITE FRIENDS */}
      {activeTab === 'find' && (
        <div className="space-y-4">
          <div className="p-4 rounded-3xl bg-gradient-to-r from-[#1DA89E]/25 via-[#4663B8]/25 to-[#6B43C9]/25 border border-white/15 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold text-white">Your Friend Handle</h4>
              <p className="text-xs text-purple-200/80 truncate mt-0.5">
                Share <span className="text-emerald-300 font-bold">@{currentUser?.handle || 'player'}</span> so friends can connect with you
              </p>
            </div>
            <button
              onClick={async () => {
                const handle = `@${currentUser?.handle || 'player'}`;
                try {
                  if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(handle);
                  }
                  showToast(`Copied ${handle}`);
                } catch {
                  showToast(`Handle: ${handle}`);
                }
              }}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 shrink-0 transition-all"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={findHandle}
              onChange={(e) => setFindHandle(e.target.value)}
              placeholder="Search by exact @username..."
              className="flex-1 py-3 px-4 rounded-2xl bg-[#140423] border border-accent/30 text-xs sm:text-sm text-white placeholder-purple-400/40 focus:outline-none focus:border-accent"
            />
            <button
              onClick={() => {
                const clean = findHandle.trim().replace(/^@+/, '');
                if (!clean) {
                  showToast('Enter a username to search.');
                  return;
                }
                showToast(`Friend request sent to @${clean}!`);
                setFindHandle('');
              }}
              className="px-4 py-3 rounded-2xl bg-gradient-to-r from-primary to-accent text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 shrink-0"
            >
              Send Request
            </button>
          </div>
          <p className="text-xs sm:text-sm text-purple-300/60 text-center py-6">
            Enter a handle to find and connect with conversational partners across the world.
          </p>
        </div>
      )}
    </div>
  );
};
