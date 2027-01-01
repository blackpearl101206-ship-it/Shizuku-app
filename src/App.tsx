import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, WifiOff, X as XIcon } from 'lucide-react';
import { TelegramButton } from './components/TelegramButton';
import { AdBanner } from './components/AdBanner';
import { CourseAdModal } from './components/CourseAdModal';
import { OwnerAdsModal } from './components/OwnerAdsModal';
import { OwnerCourseBuilderModal } from './components/OwnerCourseBuilderModal';
import { OwnerStudioModal } from './components/OwnerStudioModal';
import { OwnerSupabaseSignInModal } from './components/OwnerSupabaseSignInModal';
import { OwnerVideoModal } from './components/OwnerVideoModal';
import { PremiumModal } from './components/PremiumModal';
import { TopNav } from './components/TopNav';
import { DEFAULT_COURSES } from './data/courses';
import { ConclusionPage } from './pages/ConclusionPage';
import { CoursePage } from './pages/CoursePage';
import { LoadingPage } from './pages/LoadingPage';
import { RegisterPage } from './pages/RegisterPage';
import { SelectionPage } from './pages/SelectionPage';
import {
  CourseId,
  CourseInfo,
  CourseKey,
  CourseVideo,
  OwnerAd,
  PageId,
  RegisteredUser,
  ThemeMode,
  UserSubscription,
} from './types/app';
import { getTotalPageCount, normalizeSavedCourses } from './utils/coursePages';
import { isSavedAd, normalizeSavedCourse } from './utils/persistedData';
import {
  CourseWatchProgress,
  EMPTY_COURSE_WATCH_PROGRESS,
  getActiveOwnerAds,
  normalizeCourseWatchProgress,
  recordWatchedLesson,
  SafeActiveAd,
  toggleWatchedLesson,
} from './utils/lessonAds';
import {
  readCachedAppContent,
  readCachedSubscription,
  writeCachedAppContent,
  writeCachedSubscription,
} from './utils/contentCache';
import { isSupabaseConfigured, supabase, type ProfileRow } from './lib/supabase';
import { getNetworkErrorMessage, useOnlineStatus } from './utils/network';
import { OWNER_EMAIL } from './utils/constants';
import {
  clearBoundSession,
  getBoundSession,
  getOrCreateDeviceId,
  getPlatformName,
  saveBoundSession,
} from './utils/deviceIdentity';

const STORAGE_KEYS = {
  THEME: 'aetheris_theme_v1',
  OWNER_VIDEOS: 'aetheris_owner_videos_v1',
  OWNER_COURSES: 'aetheris_owner_courses_v1',
  OWNER_ADS: 'aetheris_owner_ads_v1',
  DELETED_VIDEOS: 'aetheris_deleted_videos_v1',
  DELETED_COURSES: 'aetheris_deleted_courses_v1',
  COMPLETED: 'aetheris_completed_v1',
  WATCHED_LESSONS: 'aetheris_watched_lessons_v1',
};

type WatchProgressMap = Record<string, CourseWatchProgress>;

function loadWatchProgressMap(): WatchProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATCHED_LESSONS);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: WatchProgressMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      result[key] = normalizeCourseWatchProgress(value);
    }
    return result;
  } catch {
    return {};
  }
}

function getWatchProgressKey(userEmail: string | undefined, courseId: CourseKey): string {
  const emailKey = (userEmail ?? 'guest').toLowerCase().trim() || 'guest';
  return `${emailKey}::${courseId}`;
}

type OwnerVideosMap = Partial<Record<CourseKey, CourseVideo[]>>;

function loadOwnerAds(): OwnerAd[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OWNER_ADS);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedAd);
  } catch {
    return [];
  }
}

function loadSavedCourses(): CourseInfo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OWNER_COURSES);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) {
      console.error('Browser storage validation failed: saved courses must be an array.');
      return [];
    }

    const savedCourses: CourseInfo[] = [];
    parsed.forEach((course, index) => {
      const normalized = normalizeSavedCourse(course);
      if (normalized) {
        savedCourses.push(normalized);
      } else {
        console.error(
          `Browser storage validation failed: saved course at index ${index} could not be normalized.`
        );
      }
    });
    return normalizeSavedCourses(savedCourses);
  } catch (error) {
    console.error('Browser storage failed while loading saved courses.', error);
    return [];
  }
}

function getVideoRecordKey(courseId: CourseKey, videoId: string): string {
  return `${courseId}:${videoId}`;
}

function buildCourses(
  savedCourses: CourseInfo[],
  ownerVideos: OwnerVideosMap,
  deletedVideoKeys: string[],
  deletedCourseIds: string[]
): CourseInfo[] {
  const savedById = new Map(savedCourses.map((course) => [course.id, course]));
  const defaultIds = new Set(DEFAULT_COURSES.map((course) => course.id));
  const defaults = DEFAULT_COURSES.map((course) => {
    if (deletedCourseIds.includes(course.id)) return null;
    const saved = savedById.get(course.id);
    if (saved) return saved;
    return {
      ...course,
      videos: [...course.videos, ...(ownerVideos[course.id] ?? [])].filter(
        (video) =>
          !deletedVideoKeys.includes(getVideoRecordKey(course.id, video.id))
      ),
    };
  }).filter((course): course is CourseInfo => course !== null);
  const customCourses = savedCourses.filter(
    (course) => !defaultIds.has(course.id as CourseId)
  );
  return [...defaults, ...customCourses];
}

function mergeSavedCourses(
  remoteCourses: CourseInfo[],
  localCourses: CourseInfo[],
  preferLocal: boolean
): CourseInfo[] {
  const merged = new Map(remoteCourses.map((course) => [course.id, course]));
  for (const course of localCourses) {
    if (preferLocal || !merged.has(course.id)) {
      merged.set(course.id, course);
    }
  }
  return normalizeSavedCourses([...merged.values()]);
}

function mergeSavedAds(remoteAds: OwnerAd[], localAds: OwnerAd[]): OwnerAd[] {
  const merged = new Map(remoteAds.map((ad) => [ad.id, ad]));
  for (const ad of localAds) {
    if (!merged.has(ad.id)) merged.set(ad.id, ad);
  }
  return [...merged.values()];
}

const COURSE_ORDER: CourseId[] = [
  'html',
  'css',
  'javascript',
  'java',
  'phyton',
  'cpp',
  'database',
];

function getPageNumber(page: PageId, courses: CourseInfo[]): number {
  if (page === 'loading') return 1;
  if (page === 'register') return 2;
  if (page === 'selection') return 3;
  if (page === 'conclusion') return getTotalPageCount(courses);
  return courses.find((c) => c.id === page)?.pageNumber ?? 4;
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'night' ? 'night' : 'light';
  });
  const [user, setUser] = useState<RegisteredUser | null>(null);


  const [ownerVideos, setOwnerVideos] = useState<OwnerVideosMap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.OWNER_VIDEOS);
      return raw ? (JSON.parse(raw) as OwnerVideosMap) : {};
    } catch {
      return {};
    }
  });

  const [savedCourses, setSavedCourses] = useState<CourseInfo[]>(loadSavedCourses);

  const [ownerAds, setOwnerAds] = useState<OwnerAd[]>(loadOwnerAds);
  const [watchProgressMap, setWatchProgressMap] = useState<WatchProgressMap>(loadWatchProgressMap);
  const [adPopupState, setAdPopupState] = useState<{
    isOpen: boolean;
    ads: SafeActiveAd[];
    courseTitle?: string;
    isPreview?: boolean;
  }>({ isOpen: false, ads: [] });

  const [deletedVideoKeys, setDeletedVideoKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DELETED_VIDEOS);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [deletedCourseIds, setDeletedCourseIds] = useState<CourseKey[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DELETED_COURSES);
      return raw ? (JSON.parse(raw) as CourseKey[]) : [];
    } catch {
      return [];
    }
  });

  const [completedCourses, setCompletedCourses] = useState<CourseKey[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.COMPLETED);
      return raw ? (JSON.parse(raw) as CourseKey[]) : [];
    } catch {
      return [];
    }
  });

  // Owner Mode always starts locked; access is verified against the Supabase profile.
  const [ownerMode, setOwnerMode] = useState<boolean>(false);
  const [isOwnerStudioOpen, setIsOwnerStudioOpen] = useState<boolean>(false);
  const [isOwnerSignInOpen, setIsOwnerSignInOpen] = useState<boolean>(false);
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState<boolean>(false);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const serverClockOffsetRef = useRef<number>(0);
  const cachedContentUpdatedAtRef = useRef<string | null>(null);
  const [accessNow, setAccessNow] = useState<number>(() => Date.now());
  const [ownerError, setOwnerError] = useState('');
  const [isAuthHydrated, setIsAuthHydrated] = useState<boolean>(
    () => !isSupabaseConfigured || !supabase
  );
  const [loadingFinished, setLoadingFinished] = useState<boolean>(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  // Always start on Page 1 (Loading animation page)
  const [currentPage, setCurrentPage] = useState<PageId>('loading');
  const [isAddVideoOpen, setIsAddVideoOpen] = useState(false);
  const [isAdManagerOpen, setIsAdManagerOpen] = useState(false);
  const [isCourseBuilderOpen, setIsCourseBuilderOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseInfo | null>(null);
  const courses: CourseInfo[] = useMemo(
    () => buildCourses(savedCourses, ownerVideos, deletedVideoKeys, deletedCourseIds),
    [deletedCourseIds, deletedVideoKeys, ownerVideos, savedCourses]
  );

  const syncServerTime = useCallback(async (): Promise<number> => {
    if (!supabase) return 0;
    try {
      const { data, error } = await supabase.rpc('get_server_time');
      if (error || typeof data !== 'string') {
        return 0;
      }
      const serverMs = new Date(data).getTime();
      if (!Number.isFinite(serverMs)) return 0;
      const offset = serverMs - Date.now();
      serverClockOffsetRef.current = offset;
      setServerClockOffsetMs(offset);
      setAccessNow(serverMs);
      return serverMs;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setIsAuthHydrated(true);
      return;
    }
    const supabaseClient = supabase;
    let active = true;

    const toRegisteredUser = (sessionUser: {
      email?: string | null;
      user_metadata?: { full_name?: string };
      created_at?: string;
    }): RegisteredUser => ({
      gmail: sessionUser.email?.toLowerCase().trim() ?? '',
      displayName:
        sessionUser.user_metadata?.full_name ||
        sessionUser.email?.split('@')[0] ||
        'Learner',
      registeredAt: sessionUser.created_at ?? new Date().toISOString(),
    });

    const hydrateSession = async () => {
      try {
        const [resolvedDeviceId] = await Promise.all([
          getOrCreateDeviceId(),
          syncServerTime(),
        ]);
        if (!active) return;
        setDeviceId(resolvedDeviceId);

        let { data, error } = await supabaseClient.auth.getSession();
        if (!active) return;
        if (error) {
          console.error('Supabase session hydration failed.', error);
        }

        let session = data?.session ?? null;

        // If default WebView/browser session is missing, attempt device-bound auto-login restore.
        if (!session) {
          const bound = await getBoundSession();
          if (!active) return;
          if (bound && bound.deviceId === resolvedDeviceId) {
            try {
              const restored = bound.accessToken
                ? await supabaseClient.auth.setSession({
                    access_token: bound.accessToken,
                    refresh_token: bound.refreshToken,
                  })
                : await supabaseClient.auth.refreshSession({
                    refresh_token: bound.refreshToken,
                  });

              if (restored.error || !restored.data.session) {
                const refreshed = await supabaseClient.auth.refreshSession({
                  refresh_token: bound.refreshToken,
                });
                if (!refreshed.error && refreshed.data.session) {
                  session = refreshed.data.session;
                } else {
                  console.warn('Bound auto-login session could not be refreshed; clearing stored token.');
                  await clearBoundSession();
                }
              } else {
                session = restored.data.session;
              }
            } catch (restoreError) {
              console.warn('Device-bound session restore failed.', restoreError);
              await clearBoundSession();
            }
          }
        }

        if (!active) return;

        if (!session?.user) {
          setUser(null);
          setSubscription(null);
          setOwnerMode(false);
          setIsOwnerStudioOpen(false);
          return;
        }

        const cleanEmail = session.user.email?.toLowerCase().trim() ?? '';
        setUser(toRegisteredUser(session.user));

        // Keep durable bound session fresh with latest rotated token.
        if (session.refresh_token && cleanEmail) {
          void saveBoundSession({
            deviceId: resolvedDeviceId,
            userId: session.user.id,
            email: cleanEmail,
            accessToken: session.access_token,
            refreshToken: session.refresh_token,
          });
          // Verify/update device binding timestamp in Supabase (best-effort).
          void supabaseClient
            .rpc('get_my_device_binding', { p_device_id: resolvedDeviceId })
            .then(({ data: bindingData, error: bindingError }) => {
              if (!bindingError && !bindingData) {
                void supabaseClient.rpc('bind_device_account', {
                  p_device_id: resolvedDeviceId,
                  p_platform: getPlatformName(),
                });
              }
            });
        }
      } catch (hydrateError) {
        console.error('Auth/device hydration failed.', hydrateError);
        if (active) {
          setUser(null);
          setSubscription(null);
          setOwnerMode(false);
          setIsOwnerStudioOpen(false);
        }
      } finally {
        if (active) {
          setIsAuthHydrated(true);
        }
      }
    };

    void hydrateSession();
    const {
      data: { subscription: authSubscription },
    } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const sessionUser = session?.user ?? null;
      if (!sessionUser) {
        setUser(null);
        setSubscription(null);
        setOwnerMode(false);
        setIsOwnerStudioOpen(false);
        if (event === 'SIGNED_OUT') {
          setCurrentPage('register');
        }
        return;
      }
      setUser(toRegisteredUser(sessionUser));
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        session?.refresh_token
      ) {
        const cleanEmail = sessionUser.email?.toLowerCase().trim() ?? '';
        if (cleanEmail) {
          void getOrCreateDeviceId().then((resolvedId) => {
            if (!active) return;
            setDeviceId(resolvedId);
            void saveBoundSession({
              deviceId: resolvedId,
              userId: sessionUser.id,
              email: cleanEmail,
              accessToken: session.access_token,
              refreshToken: session.refresh_token,
            });
          });
        }
      }
    });

    return () => {
      active = false;
      authSubscription.unsubscribe();
    };
  }, [syncServerTime]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  // Hydrate cached courses & ads asynchronously from IndexedDB (larger quota & non-blocking).
  useEffect(() => {
    let active = true;
    void readCachedAppContent().then((cached) => {
      if (!active || !cached) return;
      cachedContentUpdatedAtRef.current = cached.updatedAt ?? null;
      if (cached.courses.length > 0) {
        const normalized = normalizeSavedCourses(
          cached.courses
            .map(normalizeSavedCourse)
            .filter((course): course is CourseInfo => course !== null)
        );
        if (normalized.length > 0) {
          setSavedCourses((current) =>
            mergeSavedCourses(normalized, current, false)
          );
        }
      }
      if (cached.ads.length > 0) {
        const validAds = cached.ads.filter(isSavedAd);
        if (validAds.length > 0) {
          setOwnerAds((current) => mergeSavedAds(validAds, current));
        }
      }
      if (Array.isArray(cached.deletedCourseIds)) {
        setDeletedCourseIds(cached.deletedCourseIds);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // App is strictly linked to Supabase only (app_content is the single source of truth).
  useEffect(() => {
    if (!user || !supabase) {
      setSubscription(null);
      setOwnerMode(false);
      return;
    }

    let active = true;
    let activeUserId: string | null = null;
    let subscriptionChannel: ReturnType<typeof supabase.channel> | null = null;
    const supabaseClient = supabase;

    const refreshSubscriptionOnly = async (userId: string) => {
      try {
        const [subscriptionResult, activeRpcResult] = await Promise.all([
          supabaseClient
            .from('user_subscriptions')
            .select('id,user_id,email,status,unlocked_at,expires_at,unlocked_by,order_id,updated_at')
            .eq('user_id', userId)
            .maybeSingle(),
          supabaseClient.rpc('has_active_subscription'),
        ]);
        if (!active) return;
        if (subscriptionResult.error) {
          console.error('Supabase subscription read failed.', subscriptionResult.error);
        }
        if (activeRpcResult.error) {
          console.error('Supabase active subscription check failed.', activeRpcResult.error);
          return;
        }
        if (activeRpcResult.data === true) {
          const sub = (subscriptionResult.data as UserSubscription | null) ?? null;
          setSubscription(sub);
          void writeCachedSubscription(sub);
        } else {
          setSubscription(null);
          void writeCachedSubscription(null);
        }
      } catch (error) {
        console.error('Supabase subscription refresh failed.', error);
      }
    };

    const loadSupabaseAccess = async () => {
      try {
        const { data: sessionData, error: sessionError } =
          await supabaseClient.auth.getSession();
        if (sessionError) {
          console.error('Supabase session lookup failed while loading profile.', sessionError);
          if (active) {
            setSubscription(null);
            setOwnerMode(false);
          }
          return;
        }
        const authUser = sessionData.session?.user ?? null;
        if (!authUser) {
          if (active) {
            setSubscription(null);
            setOwnerMode(false);
          }
          return;
        }

        activeUserId = authUser.id;

        // Stale-while-revalidate: immediately paint cached subscription so paid users
        // never see a flash of "Locked" courses while network verification completes.
        void readCachedSubscription(authUser.id).then((cachedSub) => {
          if (!active || !cachedSub) return;
          setSubscription((prev) => prev ?? cachedSub);
        });

        // Subscribe to real-time subscription changes so owner unlocks apply immediately.
        if (!subscriptionChannel) {
          subscriptionChannel = supabaseClient
            .channel(`user_subscription_${authUser.id}`)
            .on(
              'postgres_changes',
              {
                event: '*',
                schema: 'public',
                table: 'user_subscriptions',
                filter: `user_id=eq.${authUser.id}`,
              },
              () => {
                if (!active) return;
                void syncServerTime();
                void refreshSubscriptionOnly(authUser.id);
              }
            )
            .subscribe();
        }

        // Parallelize profile, owner RPC, subscription row (needed columns only),
        // and active subscription RPC into a SINGLE round trip.
        const [
          profileResult,
          ownerRpcResult,
          subscriptionResult,
          activeRpcResult,
        ] = await Promise.all([
          supabaseClient
            .from('profiles')
            .select('id,email,role,created_at')
            .eq('id', authUser.id)
            .maybeSingle(),
          supabaseClient.rpc('is_owner_user'),
          supabaseClient
            .from('user_subscriptions')
            .select('id,user_id,email,status,unlocked_at,expires_at,unlocked_by,order_id,updated_at')
            .eq('user_id', authUser.id)
            .maybeSingle(),
          supabaseClient.rpc('has_active_subscription'),
        ]);

        if (!active) return;

        if (profileResult.error) {
          console.error('Supabase profiles read failed.', profileResult.error);
          setOwnerError(
            `Owner profile could not be loaded: ${getNetworkErrorMessage(profileResult.error, 'Supabase profile request failed.')}`
          );
          setOwnerMode(false);
        } else {
          const profileData = profileResult.data as ProfileRow | null;
          const sessionEmail = authUser.email?.toLowerCase().trim();
          if (ownerRpcResult.error) {
            console.error('Supabase owner check failed.', ownerRpcResult.error);
            setOwnerError(
              `Owner check failed: ${getNetworkErrorMessage(ownerRpcResult.error, 'Owner check request failed.')}`
            );
            setOwnerMode(false);
          } else if (
            sessionEmail === OWNER_EMAIL &&
            profileData?.role === 'owner' &&
            ownerRpcResult.data === true
          ) {
            setOwnerError('');
          } else {
            setOwnerMode(false);
          }
        }

        if (subscriptionResult.error) {
          console.error('Supabase subscription read failed.', subscriptionResult.error);
        }
        if (activeRpcResult.error) {
          console.error('Supabase active subscription check failed.', activeRpcResult.error);
          setSubscription(null);
          void writeCachedSubscription(null);
        } else if (activeRpcResult.data === true) {
          const sub = (subscriptionResult.data as UserSubscription | null) ?? null;
          setSubscription(sub);
          void writeCachedSubscription(sub);
        } else {
          setSubscription(null);
          void writeCachedSubscription(null);
        }
      } catch (error) {
        console.error('Supabase access check failed.', error);
        if (active) {
          setSubscription(null);
          setOwnerMode(false);
        }
      }
    };

    void loadSupabaseAccess();
    const interval = window.setInterval(
      () => setAccessNow(Date.now() + serverClockOffsetRef.current),
      1_000
    );
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncServerTime();
        if (activeUserId) {
          void refreshSubscriptionOnly(activeUserId);
        }
      }
    };
    const handleFocus = () => {
      void syncServerTime();
      if (activeUserId) {
        void refreshSubscriptionOnly(activeUserId);
      }
    };
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('focus', handleFocus);
      if (subscriptionChannel) {
        void supabaseClient.removeChannel(subscriptionChannel);
      }
    };
  }, [user, syncServerTime]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_VIDEOS, JSON.stringify(ownerVideos));
    } catch {
      // Ignore quota errors on localStorage mirror.
    }
  }, [ownerVideos]);

  useEffect(() => {
    void writeCachedAppContent({
      courses: savedCourses,
      ads: ownerAds,
      deletedCourseIds,
      updatedAt: cachedContentUpdatedAtRef.current,
    });
  }, [savedCourses, ownerAds, deletedCourseIds]);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured || !supabase || !user) return;
    const supabaseClient = supabase;

    const applyRemoteContent = (data: {
      courses?: unknown;
      ads?: unknown;
      deleted_course_ids?: unknown;
      updated_at?: string | null;
    } | null) => {
      if (!active || !data) return;
      if (typeof data.updated_at === 'string') {
        cachedContentUpdatedAtRef.current = data.updated_at;
      }
      if (Array.isArray(data.courses)) {
        const remoteCourses = normalizeSavedCourses(
          data.courses
            .map(normalizeSavedCourse)
            .filter((course): course is CourseInfo => course !== null)
        );
        setSavedCourses((localCourses) => {
          const next = mergeSavedCourses(remoteCourses, localCourses, false);
          try {
            localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(next));
          } catch {
            // IndexedDB handles larger payloads (>5 MB base64 covers).
          }
          return next;
        });
      }
      if (Array.isArray(data.ads)) {
        const remoteAds = data.ads.filter(isSavedAd);
        setOwnerAds((localAds) => {
          const next = mergeSavedAds(remoteAds, localAds);
          try {
            localStorage.setItem(STORAGE_KEYS.OWNER_ADS, JSON.stringify(next));
          } catch {
            // IndexedDB handles larger ad image payloads.
          }
          return next;
        });
      }
      if (Array.isArray(data.deleted_course_ids)) {
        setDeletedCourseIds(data.deleted_course_ids as CourseKey[]);
      }
    };

    const fetchFullAppContent = () => {
      void supabaseClient
        .from('app_content')
        .select('courses,ads,deleted_course_ids,updated_at')
        .eq('id', 'main')
        .maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          if (error) {
            console.error('Supabase app_content read failed; using local cache.', error);
            return;
          }
          applyRemoteContent(data);
        });
    };

    // Stale-while-revalidate: check lightweight metadata (~80 bytes) first so we
    // skip re-downloading the ~684 KB courses+ads blob when nothing has changed.
    const loadAppContent = async () => {
      try {
        const cached = await readCachedAppContent();
        if (!active) return;
        const knownUpdatedAt = cached?.updatedAt ?? cachedContentUpdatedAtRef.current;
        const hasWarmCache = Boolean(cached && cached.courses.length > 0);

        if (hasWarmCache && knownUpdatedAt) {
          const { data: metaData, error: metaError } = await supabaseClient.rpc(
            'get_app_content_meta',
            { p_id: 'main' }
          );
          if (!active) return;
          const metaRow = Array.isArray(metaData) ? metaData[0] : metaData;
          if (
            !metaError &&
            metaRow &&
            typeof metaRow.updated_at === 'string' &&
            new Date(metaRow.updated_at).getTime() === new Date(knownUpdatedAt).getTime()
          ) {
            cachedContentUpdatedAtRef.current = metaRow.updated_at;
            return;
          }
        }
      } catch {
        // Fall through to full fetch.
      }
      fetchFullAppContent();
    };

    void loadAppContent();

    const channel = supabaseClient
      .channel('app_content_main')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_content', filter: 'id=eq.main' },
        (payload) => {
          if (!active) return;
          if (payload.new && typeof payload.new === 'object') {
            applyRemoteContent(payload.new as {
              courses?: unknown;
              ads?: unknown;
              deleted_course_ids?: unknown;
              updated_at?: string | null;
            });
          } else {
            fetchFullAppContent();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabaseClient.removeChannel(channel);
    };
  }, [user]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.DELETED_VIDEOS,
      JSON.stringify(deletedVideoKeys)
    );
  }, [deletedVideoKeys]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.COMPLETED,
      JSON.stringify(completedCourses)
    );
  }, [completedCourses]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.DELETED_COURSES,
      JSON.stringify(deletedCourseIds)
    );
  }, [deletedCourseIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.WATCHED_LESSONS,
        JSON.stringify(watchProgressMap)
      );
    } catch {
      // Ignore storage quota errors for watch progress mirror.
    }
  }, [watchProgressMap]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'night' : 'light'));
  }, []);

  const handleLoadingComplete = useCallback(() => {
    setLoadingFinished(true);
  }, []);

  useEffect(() => {
    if (currentPage !== 'loading' || !loadingFinished || !isAuthHydrated) return;
    setCurrentPage(user ? 'selection' : 'register');
  }, [currentPage, loadingFinished, isAuthHydrated, user]);

  const handleRegister = useCallback(async (gmail: string, password: string, fullName: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return 'Authentication service is not configured. Please contact the app administrator.';
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: gmail,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });
      if (error) {
        console.error('Supabase registration failed.', error);
        return getNetworkErrorMessage(error, 'Could not register this account in Supabase.');
      }
      if (!data.user) {
        console.error('Supabase registration returned no auth user.');
        return 'Registration could not be completed. Please try again.';
      }
      setUser(null);
      return null;
    } catch (error) {
      console.error('Account registration failed.', error);
      return getNetworkErrorMessage(error, 'Could not complete registration. Please try again.');
    }
  }, []);

  const handleLogin = useCallback(async (gmail: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return 'Authentication service is not configured. Please contact the app administrator.';
    }
    try {
      setSubscription(null);
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: gmail,
        password,
      });
      if (error) {
        console.error('Supabase login failed.', error);
        return getNetworkErrorMessage(error, 'Could not sign in to Supabase.');
      }
      if (!data.session || !data.user) {
        return 'Supabase did not create a valid session. Please try again.';
      }
      const cleanEmail = data.user.email?.toLowerCase().trim() ?? gmail.toLowerCase().trim();
      setUser({
        gmail: cleanEmail,
        displayName:
          data.user.user_metadata?.full_name ||
          cleanEmail.split('@')[0],
        registeredAt: data.user.created_at ?? new Date().toISOString(),
      });

      // Bind this device + account in durable storage and Supabase for auto-login.
      try {
        const resolvedDeviceId = deviceId ?? (await getOrCreateDeviceId());
        setDeviceId(resolvedDeviceId);
        if (data.session.refresh_token) {
          await saveBoundSession({
            deviceId: resolvedDeviceId,
            userId: data.user.id,
            email: cleanEmail,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
          });
        }
        const { error: bindError } = await supabase.rpc('bind_device_account', {
          p_device_id: resolvedDeviceId,
          p_platform: getPlatformName(),
        });
        if (bindError) {
          console.warn('Supabase device binding skipped or failed.', bindError);
        }
      } catch (bindException) {
        console.warn('Could not persist device binding.', bindException);
      }

      void syncServerTime();
      setCurrentPage('selection');
      return null;
    } catch (error) {
      console.error('Account login failed.', error);
      return getNetworkErrorMessage(error, 'Could not sign in with Supabase. Please try again.');
    }
  }, [deviceId, syncServerTime]);

  const handleLogout = useCallback(() => {
    const activeDeviceId = deviceId;
    void (async () => {
      try {
        if (supabase && activeDeviceId) {
          await supabase.rpc('unbind_device_account', {
            p_device_id: activeDeviceId,
          });
        }
      } catch (unbindError) {
        console.warn('Could not unbind device on sign-out.', unbindError);
      } finally {
        await clearBoundSession();
        if (supabase) {
          try {
            await supabase.auth.signOut();
          } catch (error) {
            console.error('Supabase sign-out failed.', error);
          }
        }
      }
    })();
    setUser(null);
    setOwnerMode(false);
    setSubscription(null);
    setIsAddVideoOpen(false);
    setIsAdManagerOpen(false);
    setIsCourseBuilderOpen(false);
    setIsOwnerStudioOpen(false);
    setIsPremiumModalOpen(false);
    setCurrentPage('register');
  }, [deviceId]);

  const handleRequestOwnerToggle = useCallback(async () => {
    if (ownerMode) {
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      setIsAddVideoOpen(false);
      setIsAdManagerOpen(false);
      setIsCourseBuilderOpen(false);
      setOwnerError('');
      return;
    }

    if (!supabase) {
      setOwnerError('Supabase is unavailable. Owner access cannot be verified.');
      return;
    }

    let sessionData;
    try {
      const sessionResult = await supabase.auth.getSession();
      if (sessionResult.error) {
        console.error('Supabase session lookup failed before opening Owner Mode.', sessionResult.error);
        setOwnerError(
          `Supabase session check failed: ${getNetworkErrorMessage(sessionResult.error, 'Could not verify session.')}`
        );
        return;
      }
      sessionData = sessionResult.data;
    } catch (error) {
      console.error('Supabase session lookup threw before opening Owner Mode.', error);
      setOwnerError(getNetworkErrorMessage(error, 'Could not verify session. Please check your connection.'));
      return;
    }
    const authUser = sessionData.session?.user ?? null;
    if (!authUser) {
      setOwnerError('');
      setIsOwnerSignInOpen(true);
      return;
    }

    const { data: freshProfile, error: profileError } = await supabase
      .from('profiles')
      .select('id,email,role,created_at')
      .eq('id', authUser.id)
      .maybeSingle();
    if (profileError) {
      console.error('Supabase profiles read failed before opening Owner Mode.', profileError);
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      setOwnerError(`Owner profile could not be loaded: ${profileError.message || 'Supabase profile request failed.'}`);
      return;
    }

    const verifiedProfile = freshProfile as ProfileRow | null;
    const { data: ownerRpc, error: ownerRpcError } =
      await supabase.rpc('is_owner_user');
    if (ownerRpcError) {
      console.error('Supabase is_owner_user check failed.', ownerRpcError);
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      setOwnerError(`Owner check failed: ${ownerRpcError.message}`);
      return;
    }
    const sessionEmail = authUser.email?.toLowerCase().trim();
    if (
      sessionEmail === OWNER_EMAIL &&
      verifiedProfile?.role === 'owner' &&
      ownerRpc === true
    ) {
      setOwnerError('');
      setOwnerMode(true);
      setIsOwnerStudioOpen(true);
    } else {
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      setOwnerError('This account is not assigned the owner role in Supabase profiles.');
    }
  }, [ownerMode, user]);

  const handleOwnerSignedIn = useCallback(async (signedInEmail: string) => {
    if (!supabase) {
      setOwnerError('Supabase is unavailable. Owner access cannot be verified.');
      return;
    }

    const cleanEmail = signedInEmail.toLowerCase().trim();
    const signedInUser: RegisteredUser = {
      gmail: cleanEmail,
      displayName: user?.displayName ?? cleanEmail.split('@')[0],
      registeredAt: user?.registeredAt ?? new Date().toISOString(),
    };
    setUser(signedInUser);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) {
        console.error('Supabase session lookup failed after owner sign-in.', sessionError);
        setOwnerError(
          `Supabase session check failed: ${getNetworkErrorMessage(sessionError, 'Could not verify session.')}`
        );
        return;
      }
      const authUser = sessionData.session?.user;
      if (!authUser) {
        setOwnerError('Supabase sign-in did not create a valid session.');
        return;
      }

      const { data: signedInProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id,email,role,created_at')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profileError) {
        console.error('Supabase profile lookup failed after owner sign-in.', profileError);
        setOwnerMode(false);
        setOwnerError(
          `Owner profile could not be loaded: ${getNetworkErrorMessage(profileError, 'Profile lookup failed.')}`
        );
        return;
      }

      const verifiedProfile = signedInProfile as ProfileRow | null;
      const { data: ownerRpc, error: ownerRpcError } =
        await supabase.rpc('is_owner_user');
      if (ownerRpcError) {
        console.error('Supabase is_owner_user check failed after sign-in.', ownerRpcError);
        setOwnerMode(false);
        setIsOwnerSignInOpen(false);
        setOwnerError(
          `Owner check failed: ${getNetworkErrorMessage(ownerRpcError, 'Owner check failed.')}`
        );
        return;
      }
      const sessionEmail = authUser.email?.toLowerCase().trim();
      if (
        sessionEmail === OWNER_EMAIL &&
        verifiedProfile?.role === 'owner' &&
        ownerRpc === true
      ) {
        setOwnerError('');
        setOwnerMode(true);
        setIsOwnerSignInOpen(false);
        setIsOwnerStudioOpen(true);
        return;
      }

      setOwnerMode(false);
      setIsOwnerSignInOpen(false);
      setOwnerError('This account is not assigned the owner role in Supabase profiles.');
    } catch (error) {
      console.error('Owner verification failed after sign-in.', error);
      setOwnerMode(false);
      setIsOwnerSignInOpen(false);
      setOwnerError(getNetworkErrorMessage(error, 'Could not verify owner account.'));
    }
  }, [user]);

  const handleRequestAddVideo = useCallback(() => {
    if (ownerMode) {
      setIsAddVideoOpen(true);
    } else {
      void handleRequestOwnerToggle();
    }
  }, [handleRequestOwnerToggle, ownerMode]);

  const handleToggleComplete = useCallback((courseId: CourseKey) => {
    setCompletedCourses((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  }, []);

  // Partial column updates avoid re-uploading the ~608 KB ads blob when only courses
  // change (and vice versa), eliminating save lag and accidental cross-field overwrites.
  const syncAppContentPatch = useCallback(
    async (
      patch: {
        courses?: CourseInfo[];
        ads?: OwnerAd[];
        deleted_course_ids?: CourseKey[];
      },
      fallbackFull: {
        courses: CourseInfo[];
        ads: OwnerAd[];
        deleted_course_ids: CourseKey[];
      }
    ): Promise<boolean> => {
      if (!supabase) {
        setOwnerError('Supabase is unavailable. Changes remain in local cache.');
        return false;
      }
      const nextUpdatedAt = new Date().toISOString();
      try {
        const { data, error } = await supabase
          .from('app_content')
          .update({
            ...patch,
            updated_at: nextUpdatedAt,
          })
          .eq('id', 'main')
          .select('updated_at')
          .maybeSingle();

        if (error) {
          console.error('Supabase app_content update failed.', error);
          setOwnerError(
            `Sync failed: ${getNetworkErrorMessage(error, 'Could not save app content.')}`
          );
          return false;
        }

        // If row 'main' does not exist yet, initialize it with a full upsert.
        if (!data) {
          const { data: upserted, error: upsertError } = await supabase
            .from('app_content')
            .upsert(
              {
                id: 'main',
                ...fallbackFull,
                updated_at: nextUpdatedAt,
              },
              { onConflict: 'id' }
            )
            .select('updated_at')
            .maybeSingle();
          if (upsertError) {
            console.error('Supabase app_content upsert failed.', upsertError);
            setOwnerError(
              `Sync failed: ${getNetworkErrorMessage(upsertError, 'Could not save app content.')}`
            );
            return false;
          }
          cachedContentUpdatedAtRef.current = upserted?.updated_at ?? nextUpdatedAt;
        } else {
          cachedContentUpdatedAtRef.current = data.updated_at ?? nextUpdatedAt;
        }

        setOwnerError('');
        return true;
      } catch (error) {
        console.error('Supabase app_content sync threw.', error);
        setOwnerError(
          `Sync failed: ${getNetworkErrorMessage(error, 'Could not save app content.')}`
        );
        return false;
      }
    },
    []
  );

  const handleAddOwnerVideo = useCallback(
    async (courseId: CourseKey, video: CourseVideo): Promise<boolean> => {
      if (!ownerMode) return false;
      if (savedCourses.some((course) => course.id === courseId)) {
        const nextCourses = savedCourses.map((course) =>
          course.id === courseId
            ? { ...course, videos: [...course.videos, video] }
            : course
        );
        setSavedCourses(nextCourses);
        const fullCourses = buildCourses(
          nextCourses,
          ownerVideos,
          deletedVideoKeys,
          deletedCourseIds
        );
        return syncAppContentPatch(
          { courses: fullCourses, deleted_course_ids: deletedCourseIds },
          { courses: fullCourses, ads: ownerAds, deleted_course_ids: deletedCourseIds }
        );
      }

      const nextOwnerVideos = {
        ...ownerVideos,
        [courseId]: [...(ownerVideos[courseId] ?? []), video],
      };
      setOwnerVideos(nextOwnerVideos);
      const fullCourses = buildCourses(
        savedCourses,
        nextOwnerVideos,
        deletedVideoKeys,
        deletedCourseIds
      );
      return syncAppContentPatch(
        { courses: fullCourses, deleted_course_ids: deletedCourseIds },
        { courses: fullCourses, ads: ownerAds, deleted_course_ids: deletedCourseIds }
      );
    },
    [
      deletedCourseIds,
      deletedVideoKeys,
      ownerAds,
      ownerMode,
      ownerVideos,
      savedCourses,
      syncAppContentPatch,
    ]
  );

  const handleDeleteOwnerVideo = useCallback(
    (courseId: CourseKey, videoRecordId: string) => {
      if (!ownerMode) return;
      if (savedCourses.some((course) => course.id === courseId)) {
        const nextCourses = savedCourses.map((course) =>
          course.id === courseId
            ? {
                ...course,
                videos: course.videos.filter((video) => video.id !== videoRecordId),
              }
            : course
        );
        setSavedCourses(nextCourses);
        const fullCourses = buildCourses(
          nextCourses,
          ownerVideos,
          deletedVideoKeys,
          deletedCourseIds
        );
        void syncAppContentPatch(
          { courses: fullCourses, deleted_course_ids: deletedCourseIds },
          { courses: fullCourses, ads: ownerAds, deleted_course_ids: deletedCourseIds }
        );
        return;
      }
      const videoKey = getVideoRecordKey(courseId, videoRecordId);
      const nextDeletedVideoKeys = deletedVideoKeys.includes(videoKey)
        ? deletedVideoKeys
        : [...deletedVideoKeys, videoKey];
      const nextOwnerVideos = {
        ...ownerVideos,
        [courseId]: (ownerVideos[courseId] ?? []).filter((video) => video.id !== videoRecordId),
      };
      setDeletedVideoKeys(nextDeletedVideoKeys);
      setOwnerVideos(nextOwnerVideos);
      const fullCourses = buildCourses(
        savedCourses,
        nextOwnerVideos,
        nextDeletedVideoKeys,
        deletedCourseIds
      );
      void syncAppContentPatch(
        { courses: fullCourses, deleted_course_ids: deletedCourseIds },
        { courses: fullCourses, ads: ownerAds, deleted_course_ids: deletedCourseIds }
      );
    },
    [
      deletedCourseIds,
      deletedVideoKeys,
      ownerAds,
      ownerMode,
      ownerVideos,
      savedCourses,
      syncAppContentPatch,
    ]
  );

  const handleSaveCourse = useCallback(async (course: CourseInfo) => {
    if (!ownerMode) return false;
    const sanitized = normalizeSavedCourse(course);
    if (!sanitized) {
      setOwnerError('Course could not be saved because required fields are invalid.');
      return false;
    }

    const updatedCourses = savedCourses.some((saved) => saved.id === sanitized.id)
      ? savedCourses.map((saved) => (saved.id === sanitized.id ? sanitized : saved))
      : [...savedCourses, sanitized];
    const nextCourses = normalizeSavedCourses(updatedCourses);
    const nextDeletedIds = deletedCourseIds.filter((id) => id !== sanitized.id);

    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(nextCourses));
    } catch {
      // IndexedDB handles large base64 cover images cleanly.
    }
    setSavedCourses(nextCourses);
    setDeletedCourseIds(nextDeletedIds);

    const fullCourses = buildCourses(
      nextCourses,
      ownerVideos,
      deletedVideoKeys,
      nextDeletedIds
    );
    await writeCachedAppContent({
      courses: nextCourses,
      ads: ownerAds,
      deletedCourseIds: nextDeletedIds,
      updatedAt: cachedContentUpdatedAtRef.current,
    });
    const synced = await syncAppContentPatch(
      { courses: fullCourses, deleted_course_ids: nextDeletedIds },
      { courses: fullCourses, ads: ownerAds, deleted_course_ids: nextDeletedIds }
    );
    return synced || !supabase;
  }, [
    ownerAds,
    deletedCourseIds,
    deletedVideoKeys,
    ownerMode,
    ownerVideos,
    savedCourses,
    syncAppContentPatch,
  ]);

  const handleDeleteCourse = useCallback(async (course: CourseInfo) => {
    if (!ownerMode) return false;

    const nextCourses = savedCourses.filter((saved) => saved.id !== course.id);
    const nextDeletedIds = course.isOwnerCreated
      ? deletedCourseIds
      : [...deletedCourseIds.filter((id) => id !== course.id), course.id];

    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(nextCourses));
      localStorage.setItem(STORAGE_KEYS.DELETED_COURSES, JSON.stringify(nextDeletedIds));
    } catch {
      // IndexedDB handles persistence fallback cleanly.
    }
    setSavedCourses(nextCourses);
    setDeletedCourseIds(nextDeletedIds);

    const fullCourses = buildCourses(
      nextCourses,
      ownerVideos,
      deletedVideoKeys,
      nextDeletedIds
    );
    await writeCachedAppContent({
      courses: nextCourses,
      ads: ownerAds,
      deletedCourseIds: nextDeletedIds,
      updatedAt: cachedContentUpdatedAtRef.current,
    });
    const synced = await syncAppContentPatch(
      { courses: fullCourses, deleted_course_ids: nextDeletedIds },
      { courses: fullCourses, ads: ownerAds, deleted_course_ids: nextDeletedIds }
    );
    return synced || !supabase;
  }, [deletedCourseIds, deletedVideoKeys, ownerAds, ownerMode, ownerVideos, savedCourses, syncAppContentPatch]);

  const handleOpenCourseBuilder = useCallback((course: CourseInfo | null = null) => {
    if (!ownerMode) return;
    setEditingCourse(course);
    setIsCourseBuilderOpen(true);
  }, [ownerMode]);

  const persistOwnerAds = useCallback((nextAds: OwnerAd[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_ADS, JSON.stringify(nextAds));
    } catch {
      // IndexedDB handles large ad image payloads without throwing quota errors.
    }
    setOwnerAds(nextAds);
    void writeCachedAppContent({
      courses: savedCourses,
      ads: nextAds,
      deletedCourseIds,
      updatedAt: cachedContentUpdatedAtRef.current,
    });
    void syncAppContentPatch(
      { ads: nextAds },
      {
        courses: buildCourses(savedCourses, ownerVideos, deletedVideoKeys, deletedCourseIds),
        ads: nextAds,
        deleted_course_ids: deletedCourseIds,
      }
    );
    return true;
  }, [deletedCourseIds, deletedVideoKeys, ownerVideos, savedCourses, syncAppContentPatch]);

  const handleAddOwnerAd = useCallback((ad: OwnerAd) => {
    if (!ownerMode) return false;
    return persistOwnerAds([...ownerAds, ad]);
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleUpdateOwnerAd = useCallback((updatedAd: OwnerAd) => {
    if (!ownerMode) return false;
    return persistOwnerAds(
      ownerAds.map((ad) => (ad.id === updatedAd.id ? updatedAd : ad))
    );
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleToggleOwnerAd = useCallback((adId: string) => {
    if (!ownerMode) return false;
    return persistOwnerAds(
      ownerAds.map((ad) => (ad.id === adId ? { ...ad, active: !ad.active } : ad))
    );
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleMoveOwnerAd = useCallback((adId: string, direction: 'up' | 'down') => {
    if (!ownerMode) return false;
    const index = ownerAds.findIndex((ad) => ad.id === adId);
    if (index === -1) return false;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= ownerAds.length) return false;
    const nextAds = [...ownerAds];
    const [moved] = nextAds.splice(index, 1);
    nextAds.splice(targetIndex, 0, moved);
    return persistOwnerAds(nextAds);
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleDeleteOwnerAd = useCallback((adId: string) => {
    if (!ownerMode) return false;
    return persistOwnerAds(ownerAds.filter((ad) => ad.id !== adId));
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const activeOwnerAds = useMemo(() => getActiveOwnerAds(ownerAds), [ownerAds]);

  const handlePreviewOwnerAds = useCallback(() => {
    if (activeOwnerAds.length === 0) return;
    setAdPopupState({
      isOpen: true,
      ads: activeOwnerAds,
      isPreview: true,
    });
  }, [activeOwnerAds]);

  const handleLessonWatchedUpdate = useCallback(
    (courseId: CourseKey, lessonId: string, toggle: boolean) => {
      const progressKey = getWatchProgressKey(user?.gmail, courseId);
      const canShowAds = !ownerMode && activeOwnerAds.length > 0;
      setWatchProgressMap((prev) => {
        const current = prev[progressKey] ?? EMPTY_COURSE_WATCH_PROGRESS;
        const result = toggle
          ? toggleWatchedLesson(current, lessonId, canShowAds)
          : recordWatchedLesson(current, lessonId, canShowAds);
        if (result.shouldShowAds) {
          const courseTitle = savedCourses.find((c) => c.id === courseId)?.title
            ?? DEFAULT_COURSES.find((c) => c.id === courseId)?.title;
          window.setTimeout(() => {
            setAdPopupState({
              isOpen: true,
              ads: activeOwnerAds,
              courseTitle,
              isPreview: false,
            });
          }, 0);
        }
        return {
          ...prev,
          [progressKey]: result.nextProgress,
        };
      });
    },
    [activeOwnerAds, ownerMode, savedCourses, user?.gmail]
  );

  const handleLessonWatched = useCallback(
    (courseId: CourseKey, lessonId: string) => {
      handleLessonWatchedUpdate(courseId, lessonId, false);
    },
    [handleLessonWatchedUpdate]
  );

  const handleToggleLessonWatched = useCallback(
    (courseId: CourseKey, lessonId: string) => {
      handleLessonWatchedUpdate(courseId, lessonId, true);
    },
    [handleLessonWatchedUpdate]
  );

  const activeCourse = courses.find((c) => c.id === currentPage) ?? null;
  const defaultModalCourseId: CourseKey = activeCourse ? activeCourse.id : 'html';
  const pageNumber = getPageNumber(currentPage, courses);
  const totalPageCount = getTotalPageCount(courses);
  const freeCourseIds = useMemo(() => new Set<CourseId>(['html', 'css', 'javascript']), []);
  const hasActiveSubscription =
    subscription?.status === 'active' &&
    Boolean(subscription.expires_at) &&
    new Date(subscription.expires_at as string).getTime() > accessNow;

  useEffect(() => {
    if (!activeCourse || !user) return;
    const isFreeCourse = freeCourseIds.has(activeCourse.id as CourseId);
    if (!isFreeCourse && !hasActiveSubscription && !ownerMode) {
      setCurrentPage('selection');
    }
  }, [activeCourse, freeCourseIds, hasActiveSubscription, ownerMode, user]);

  const renderPage = () => {
    if (currentPage === 'loading') {
      return (
        <LoadingPage
          totalPageCount={totalPageCount}
          isReady={isAuthHydrated}
          onComplete={handleLoadingComplete}
        />
      );
    }

    if (currentPage === 'register' || !user) {
      return (
        <RegisterPage
          totalPageCount={totalPageCount}
          onRegister={handleRegister}
          onLogin={handleLogin}
        />
      );
    }

    if (currentPage === 'selection') {
      return (
        <SelectionPage
          user={user}
          courses={courses}
          totalPageCount={totalPageCount}
          completedCourses={completedCourses}
          ownerMode={ownerMode}
          subscriptionExpiresAt={hasActiveSubscription ? subscription?.expires_at ?? null : null}
          accessNow={accessNow}
          onSelectCourse={(courseId) => {
            const isFree = courseId === 'html' || courseId === 'css' || courseId === 'javascript';
            if (isFree || hasActiveSubscription || ownerMode) {
              setCurrentPage(courseId);
            } else {
              setIsPremiumModalOpen(true);
            }
          }}
          onNavigate={(p) => setCurrentPage(p)}
          onOpenAddVideo={handleRequestAddVideo}
          onOpenCourseBuilder={() => handleOpenCourseBuilder()}
        />
      );
    }

    if (currentPage === 'conclusion') {
      return (
        <ConclusionPage
          user={user}
          courses={courses}
          totalPageCount={totalPageCount}
          completedCourses={completedCourses}
          onNavigate={(p) => setCurrentPage(p)}
          onReplayIntro={() => setCurrentPage('loading')}
        />
      );
    }

    if (activeCourse) {
      const isFreeCourse = freeCourseIds.has(activeCourse.id as CourseId);
      if (!isFreeCourse && !hasActiveSubscription && !ownerMode) {
        return null;
      }
      const idx = COURSE_ORDER.indexOf(activeCourse.id as CourseId);
      const isOwnerCourse = activeCourse.isOwnerCreated || idx === -1;
      const prevPage: PageId =
        isOwnerCourse || idx <= 0 ? 'selection' : COURSE_ORDER[idx - 1];
      const nextPage: PageId =
        isOwnerCourse || idx >= COURSE_ORDER.length - 1
          ? 'conclusion'
          : COURSE_ORDER[idx + 1];
      const nextLabel =
        nextPage === 'conclusion'
          ? `Page ${totalPageCount}: Conclusion`
          : `Next: ${courses.find((c) => c.id === nextPage)?.title ?? 'Next'}`;

      const activeWatchKey = getWatchProgressKey(user.gmail, activeCourse.id);
      const watchedLessonIds = watchProgressMap[activeWatchKey]?.watchedLessonIds ?? [];

      return (
        <CoursePage
          course={activeCourse}
          totalPageCount={totalPageCount}
          prevPage={prevPage}
          nextPage={nextPage}
          nextLabel={nextLabel}
          isCompleted={completedCourses.includes(activeCourse.id)}
          watchedLessonIds={watchedLessonIds}
          ownerMode={ownerMode}
          onToggleComplete={handleToggleComplete}
          onLessonWatched={handleLessonWatched}
          onToggleLessonWatched={handleToggleLessonWatched}
          onNavigate={(p) => setCurrentPage(p)}
          onOpenAddVideo={handleRequestAddVideo}
          onEditCourse={() => handleOpenCourseBuilder(activeCourse)}
          onDeleteOwnerVideo={handleDeleteOwnerVideo}
        />
      );
    }

    return null;
  };

  return (
    <div className="app-shell">
      <div className="aurora-backdrop" aria-hidden="true" />
      <div className="orb orb-1" aria-hidden="true" />
      <div className="orb orb-2" aria-hidden="true" />

      {!isOnline && (
        <div className="offline-banner" role="status" aria-live="polite">
          <WifiOff size={15} />
          <span>You are offline — showing saved content</span>
        </div>
      )}

      <AdBanner ads={ownerAds} />
      {currentPage !== 'loading' && (
        <TopNav
          currentPage={currentPage}
          pageNumber={pageNumber}
          totalPageCount={totalPageCount}
          user={user}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onNavigate={(p) => setCurrentPage(p)}
          onLogout={handleLogout}
        />
      )}

      <main className={currentPage === 'loading' ? '' : 'page-container'}>
        {renderPage()}
      </main>

      <div className="floating-actions" aria-label="External links">
        <TelegramButton />
      </div>

      {currentPage !== 'loading' && currentPage !== 'register' && user && (
        <button
          type="button"
          className={`floating-owner-button${ownerMode ? ' is-active' : ''}`}
          onClick={() => void handleRequestOwnerToggle()}
          aria-label={ownerMode ? 'Close Owner Mode' : 'Open Owner Mode'}
          title={ownerMode ? 'Close Owner Mode' : 'Open Owner Mode'}
          aria-pressed={ownerMode}
        >
          <ShieldCheck size={20} />
        </button>
      )}

      {ownerError && (
        <div className="owner-error-toast" role="alert">
          {ownerError}
          <button type="button" onClick={() => setOwnerError('')} aria-label="Dismiss owner error">
            <XIcon />
          </button>
        </div>
      )}

      <OwnerSupabaseSignInModal
        isOpen={isOwnerSignInOpen}
        defaultEmail={user?.gmail ?? ''}
        onClose={() => setIsOwnerSignInOpen(false)}
        onSignedIn={handleOwnerSignedIn}
      />

      <PremiumModal
        isOpen={isPremiumModalOpen}
        onClose={() => setIsPremiumModalOpen(false)}
      />

      <OwnerStudioModal
        isOpen={isOwnerStudioOpen}
        ownerMode={ownerMode}
        ownerEmail={user?.gmail ?? null}
        serverClockOffsetMs={serverClockOffsetMs}
        courses={courses}
        ads={ownerAds}
        onClose={() => {
          setIsOwnerStudioOpen(false);
          setOwnerMode(false);
        }}
        onSyncServerTime={syncServerTime}
        onOpenCourseBuilder={(course) => handleOpenCourseBuilder(course ?? null)}
        onDeleteCourse={handleDeleteCourse}
        onAddAd={handleAddOwnerAd}
        onUpdateAd={handleUpdateOwnerAd}
        onToggleAd={handleToggleOwnerAd}
        onMoveAd={handleMoveOwnerAd}
        onDeleteAd={handleDeleteOwnerAd}
        onPreviewAds={handlePreviewOwnerAds}
      />

      <OwnerVideoModal
        isOpen={isAddVideoOpen && ownerMode}
        ownerMode={ownerMode}
        courses={courses}
        defaultCourseId={defaultModalCourseId}
        onClose={() => setIsAddVideoOpen(false)}
        onAddVideo={handleAddOwnerVideo}
      />

      <OwnerAdsModal
        isOpen={isAdManagerOpen && ownerMode}
        ownerMode={ownerMode}
        ads={ownerAds}
        onClose={() => setIsAdManagerOpen(false)}
        onAddAd={handleAddOwnerAd}
        onUpdateAd={handleUpdateOwnerAd}
        onToggleAd={handleToggleOwnerAd}
        onMoveAd={handleMoveOwnerAd}
        onDeleteAd={handleDeleteOwnerAd}
        onPreviewAds={handlePreviewOwnerAds}
      />

      <CourseAdModal
        isOpen={adPopupState.isOpen}
        ads={adPopupState.ads}
        courseTitle={adPopupState.courseTitle}
        isPreview={adPopupState.isPreview}
        onClose={() => setAdPopupState({ isOpen: false, ads: [] })}
      />

      <OwnerCourseBuilderModal
        isOpen={isCourseBuilderOpen && ownerMode}
        ownerMode={ownerMode}
        course={editingCourse}
        onClose={() => {
          setIsCourseBuilderOpen(false);
          setEditingCourse(null);
        }}
        onSave={handleSaveCourse}
        onDeleteCourse={handleDeleteCourse}
      />
    </div>
  );
}

export default App;
