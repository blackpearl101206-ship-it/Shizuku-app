import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Lock, Megaphone, Plus, Search, ShieldCheck, Trash2, Unlock, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CourseInfo, OwnerAd } from '../types/app';
import { OWNER_EMAIL } from '../utils/constants';
import { getNetworkErrorMessage } from '../utils/network';
import { OwnerAdsManager } from './OwnerAdsModal';

interface OwnerUserRow {
  id: string;
  email: string;
  role: 'user' | 'owner';
  created_at: string;
  status: 'active' | 'expired' | 'revoked' | null;
  unlocked_at: string | null;
  expires_at: string | null;
  updated_at: string | null;
}

interface OwnerStudioModalProps {
  isOpen: boolean;
  ownerMode: boolean;
  ownerEmail?: string | null;
  serverClockOffsetMs: number;
  courses: CourseInfo[];
  ads: OwnerAd[];
  onClose: () => void;
  onSyncServerTime: () => Promise<number>;
  onOpenCourseBuilder: (course?: CourseInfo) => void;
  onDeleteCourse: (course: CourseInfo) => Promise<boolean>;
  onAddAd: (ad: OwnerAd) => boolean;
  onUpdateAd: (ad: OwnerAd) => boolean;
  onToggleAd: (adId: string) => boolean;
  onMoveAd: (adId: string, direction: 'up' | 'down') => boolean;
  onDeleteAd: (adId: string) => boolean;
  onPreviewAds: () => void;
}

function formatCountdown(expiresAt: string | null, serverNowMs: number): string {
  if (!expiresAt) return 'No active access';
  const remaining = new Date(expiresAt).getTime() - serverNowMs;
  if (remaining <= 0) return 'Expired';
  const totalSeconds = Math.floor(remaining / 1_000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${hours}h ${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export const OwnerStudioModal: React.FC<OwnerStudioModalProps> = ({
  isOpen,
  ownerMode,
  ownerEmail,
  serverClockOffsetMs,
  courses,
  ads,
  onClose,
  onSyncServerTime,
  onOpenCourseBuilder,
  onDeleteCourse,
  onAddAd,
  onUpdateAd,
  onToggleAd,
  onMoveAd,
  onDeleteAd,
  onPreviewAds,
}) => {
  const [tab, setTab] = useState<'courses' | 'ads' | 'subscriptions'>('courses');
  const [users, setUsers] = useState<OwnerUserRow[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [unlockingEmail, setUnlockingEmail] = useState<string | null>(null);
  const [localClockTick, setLocalClockTick] = useState(() => Date.now());
  const [localOffsetMs, setLocalOffsetMs] = useState(serverClockOffsetMs);
  const refreshedExpiredRef = useRef<Set<string>>(new Set());

  const isAuthorizedOwner =
    ownerMode && (ownerEmail?.toLowerCase().trim() ?? '') === OWNER_EMAIL;

  useEffect(() => {
    setLocalOffsetMs(serverClockOffsetMs);
  }, [serverClockOffsetMs]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSuccessMessage('');
    refreshedExpiredRef.current.clear();
  }, [isOpen]);

  const loadUsers = useCallback(
    async (searchQuery = '') => {
      if (!supabase) {
        const message = 'Supabase is not configured. Cannot search users.';
        console.error(message);
        setError(message);
        return;
      }
      setError('');
      try {
        const [usersResult, syncedNow] = await Promise.all([
          supabase.rpc('owner_search_users', { p_query: searchQuery }),
          onSyncServerTime(),
        ]);
        if (syncedNow > 0) {
          setLocalOffsetMs(syncedNow - Date.now());
          setLocalClockTick(Date.now());
        }
        if (usersResult.error) {
          console.error('owner_search_users RPC failed.', usersResult.error);
          setError(
            `Could not search users: ${getNetworkErrorMessage(usersResult.error, 'Supabase RPC request failed.')}`
          );
          return;
        }
        setUsers(
          ((usersResult.data ?? []) as Array<Partial<OwnerUserRow> & { user_id?: string; subscription_expires_at?: string | null }>).map(
            (row) => ({
              id: row.id ?? row.user_id ?? row.email ?? '',
              email: row.email ?? '',
              role: row.role === 'owner' ? 'owner' : 'user',
              created_at: row.created_at ?? '',
              status: row.status ?? null,
              unlocked_at: row.unlocked_at ?? null,
              expires_at: row.expires_at ?? row.subscription_expires_at ?? null,
              updated_at: row.updated_at ?? null,
            })
          )
        );
      } catch (err) {
        console.error('owner_search_users request threw.', err);
        setError(getNetworkErrorMessage(err, 'Could not search users. Please try again.'));
      }
    },
    [onSyncServerTime]
  );

  useEffect(() => {
    if (!isOpen || tab !== 'subscriptions') return;
    const timer = window.setTimeout(() => void loadUsers(query), 150);
    return () => window.clearTimeout(timer);
  }, [isOpen, tab, query, loadUsers]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => setLocalClockTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isOpen]);

  const serverNowMs = localClockTick + localOffsetMs;

  // When any active subscription crosses expires_at on the client clock, re-verify with Supabase.
  useEffect(() => {
    if (!isOpen || tab !== 'subscriptions') return;
    for (const profile of users) {
      if (profile.status !== 'active' || !profile.expires_at) continue;
      const key = `${profile.email}:${profile.expires_at}`;
      const expiresMs = new Date(profile.expires_at).getTime();
      if (expiresMs <= serverNowMs && !refreshedExpiredRef.current.has(key)) {
        refreshedExpiredRef.current.add(key);
        void loadUsers(query);
        break;
      }
    }
  }, [isOpen, tab, users, serverNowMs, loadUsers, query]);

  const matches = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return users.filter(
      (profile) => !cleanQuery || profile.email.toLowerCase().includes(cleanQuery)
    );
  }, [users, query]);

  const unlockUser = async (profile: OwnerUserRow) => {
    if (!isAuthorizedOwner) {
      setError(`Only ${OWNER_EMAIL} can unlock accounts.`);
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    const expiresMs = profile.expires_at ? new Date(profile.expires_at).getTime() : 0;
    const isCurrentlyLocked = profile.status === 'active' && expiresMs > serverNowMs;
    if (isCurrentlyLocked || unlockingEmail) {
      return;
    }

    setError('');
    setSuccessMessage('');
    setUnlockingEmail(profile.email);
    try {
      const { data, error: rpcError } = await supabase.rpc('owner_unlock_subscription', {
        p_email: profile.email,
        p_order_id: null,
      });
      if (rpcError) {
        console.error('owner_unlock_subscription RPC failed.', rpcError);
        setError(
          `Could not unlock subscription: ${getNetworkErrorMessage(rpcError, 'Supabase RPC request failed.')}`
        );
        // Re-sync from DB in case the row is already locked server-side.
        await loadUsers(query);
        return;
      }
      if (!data || typeof data !== 'object') {
        const message = 'owner_unlock_subscription returned no updated subscription.';
        console.error(message);
        setError(message);
        return;
      }
      const unlocked = data as {
        email: string;
        status: 'active';
        unlocked_at: string;
        expires_at: string;
        updated_at: string;
      };
      if (unlocked.status !== 'active' || !unlocked.expires_at) {
        setError('Supabase did not confirm an active 30-day unlock. Please try again.');
        await loadUsers(query);
        return;
      }
      const syncedNow = await onSyncServerTime();
      if (syncedNow > 0) {
        setLocalOffsetMs(syncedNow - Date.now());
        setLocalClockTick(Date.now());
      }
      setUsers((previous) =>
        previous.map((user) =>
          user.email.toLowerCase() === profile.email.toLowerCase()
            ? {
                ...user,
                status: unlocked.status,
                unlocked_at: unlocked.unlocked_at,
                expires_at: unlocked.expires_at,
                updated_at: unlocked.updated_at,
              }
            : user
        )
      );
      setSuccessMessage(`Unlocked ${profile.email} for 30 days in Supabase.`);
      void loadUsers(query);
    } catch (err) {
      console.error('owner_unlock_subscription request threw.', err);
      setError(getNetworkErrorMessage(err, 'Could not unlock subscription. Please try again.'));
    } finally {
      setUnlockingEmail(null);
    }
  };

  if (!isOpen || !ownerMode) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Owner Studio">
      <div className="glass-card modal-panel owner-studio-panel">
        <div className="owner-studio-heading">
          <div className="owner-ads-title">
            <div className="brand-cube" style={{ width: 40, height: 40 }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2>Owner Studio</h2>
              <p>Manage courses, ads, and 30-day subscription access.</p>
            </div>
          </div>
          <button type="button" className="btn-glass" onClick={onClose} aria-label="Close Owner Studio">
            <X size={18} />
          </button>
        </div>

        <div className="owner-studio-tabs" role="tablist" aria-label="Owner Studio sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'courses'}
            className={tab === 'courses' ? 'is-active' : ''}
            onClick={() => setTab('courses')}
          >
            <BookOpen size={16} />
            <span>Courses</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ads'}
            className={tab === 'ads' ? 'is-active' : ''}
            onClick={() => setTab('ads')}
          >
            <Megaphone size={16} />
            <span>Ads ({ads.filter((ad) => ad.active).length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'subscriptions'}
            className={tab === 'subscriptions' ? 'is-active' : ''}
            onClick={() => setTab('subscriptions')}
          >
            <Unlock size={16} />
            <span>Subscriptions</span>
          </button>
        </div>

        {tab === 'courses' ? (
          <div className="owner-studio-content">
            <div className="owner-studio-section-heading">
              <div>
                <h3>Courses and lessons</h3>
                <p>Create, edit, and delete course content.</p>
              </div>
              <button type="button" className="btn-primary" onClick={() => onOpenCourseBuilder()}>
                <Plus size={16} />
                <span>Create Course</span>
              </button>
            </div>

            <div className="owner-course-list">
              {courses.map((course) => (
                <article key={course.id} className="glass-card owner-course-list-item">
                  <div>
                    <strong>{course.title}</strong>
                    <p>{course.videos.length} lesson{course.videos.length === 1 ? '' : 's'}</p>
                  </div>
                  <div className="owner-course-list-actions">
                    <button type="button" className="btn-glass" onClick={() => onOpenCourseBuilder(course)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-glass owner-ad-delete"
                      aria-label={`Delete ${course.title}`}
                      onClick={async () => {
                        if (!window.confirm(`Delete "${course.title}" and its lessons?`)) return;
                        if (!(await onDeleteCourse(course))) {
                          setError('Could not delete this course. Check local storage or Supabase sync.');
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {error && <div role="alert" className="ad-form-error">{error}</div>}
          </div>
        ) : tab === 'ads' ? (
          <div className="owner-studio-content">
            <OwnerAdsManager
              ownerMode={ownerMode}
              ads={ads}
              onAddAd={onAddAd}
              onUpdateAd={onUpdateAd}
              onToggleAd={onToggleAd}
              onMoveAd={onMoveAd}
              onDeleteAd={onDeleteAd}
              onPreviewAds={onPreviewAds}
              resetToken={isOpen && tab === 'ads' ? 1 : 0}
            />
          </div>
        ) : (
          <div className="owner-studio-content">
            <div className="input-wrap" style={{ marginBottom: 16 }}>
              <Search size={18} className="input-icon" />
              <input
                className="glass-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search Gmail address"
                aria-label="Search Gmail address"
              />
            </div>

            {error && <div role="alert" className="ad-form-error">{error}</div>}
            {successMessage && !error && (
              <div role="status" className="ad-form-success">{successMessage}</div>
            )}

            <div style={{ display: 'grid', gap: 10 }}>
              {matches.map((profile) => {
                const isOwnerRow = profile.email.toLowerCase().trim() === OWNER_EMAIL;
                const expiresMs = profile.expires_at ? new Date(profile.expires_at).getTime() : 0;
                const isLocked = profile.status === 'active' && expiresMs > serverNowMs;
                const isUnlocking = unlockingEmail === profile.email;
                const isDisabled = isLocked || isUnlocking || isOwnerRow || !isAuthorizedOwner;
                return (
                  <div key={profile.id} className="glass-card owner-course-list-item">
                    <div>
                      <strong>{profile.email}</strong>
                      <p>
                        {isOwnerRow
                          ? 'Owner account'
                          : isLocked
                            ? `Locked • ${formatCountdown(profile.expires_at, serverNowMs)} remaining`
                            : profile.status
                              ? `${profile.status === 'active' ? 'Expired' : profile.status} • Ready to unlock`
                              : 'No subscription'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={`btn-primary owner-unlock-btn${isLocked ? ' is-locked' : ''}`}
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      title={
                        isOwnerRow
                          ? 'Owner account does not need unlock'
                          : isLocked
                            ? `Locked until ${new Date(profile.expires_at as string).toLocaleString()}`
                            : 'Unlock for 30 days'
                      }
                      onClick={() => void unlockUser(profile)}
                    >
                      {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
                      <span>
                        {isOwnerRow
                          ? 'Owner'
                          : isUnlocking
                            ? 'Unlocking...'
                            : isLocked
                              ? 'Locked'
                              : 'Unlock'}
                      </span>
                    </button>
                  </div>
                );
              })}
              {matches.length === 0 && (
                <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>
                  No matching registered Gmail users.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
