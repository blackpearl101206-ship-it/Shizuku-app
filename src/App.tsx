import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldCheck, X as XIcon } from 'lucide-react';
import { TelegramButton } from './components/TelegramButton';
import { AdBanner } from './components/AdBanner';
import { OwnerAdsModal } from './components/OwnerAdsModal';
import { OwnerCourseBuilderModal } from './components/OwnerCourseBuilderModal';
import { OwnerStudioModal } from './components/OwnerStudioModal';
import { OwnerSupabaseSignInModal } from './components/OwnerSupabaseSignInModal';
import { OwnerVideoModal } from './components/OwnerVideoModal';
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
import { isSavedAd, isSavedCourse } from './utils/persistedData';
import { isSupabaseConfigured, supabase, type ProfileRow } from './lib/supabase';

const STORAGE_KEYS = {
  THEME: 'aetheris_theme_v1',
  OWNER_VIDEOS: 'aetheris_owner_videos_v1',
  OWNER_COURSES: 'aetheris_owner_courses_v1',
  OWNER_ADS: 'aetheris_owner_ads_v1',
  DELETED_VIDEOS: 'aetheris_deleted_videos_v1',
  DELETED_COURSES: 'aetheris_deleted_courses_v1',
  COMPLETED: 'aetheris_completed_v1',
};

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
      if (isSavedCourse(course)) {
        savedCourses.push(course);
      } else {
        console.error(
          `Browser storage validation failed: saved course at index ${index} does not match the saved course format.`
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

const OWNER_EMAIL = 'blackpearl101206@gmail.com';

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
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [accessNow, setAccessNow] = useState(Date.now());
  const [ownerError, setOwnerError] = useState('');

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

  useEffect(() => {
    if (!supabase) return;
    const supabaseClient = supabase;
    let active = true;

    const hydrateSession = async () => {
      const { data, error } = await supabaseClient.auth.getSession();
      if (!active) return;
      if (error) {
        console.error('Supabase session hydration failed.', error);
        setUser(null);
        setSubscription(null);
        setOwnerMode(false);
        setIsOwnerStudioOpen(false);
        return;
      }
      const sessionUser = data.session?.user ?? null;
      if (!sessionUser) {
        setUser(null);
        setSubscription(null);
        setOwnerMode(false);
        setIsOwnerStudioOpen(false);
        return;
      }
      setUser({
        gmail: sessionUser.email?.toLowerCase().trim() ?? '',
        displayName:
          sessionUser.user_metadata?.full_name ||
          sessionUser.email?.split('@')[0] ||
          'Learner',
        registeredAt: sessionUser.created_at ?? new Date().toISOString(),
      });
    };

    void hydrateSession();
    const {
      data: { subscription: authSubscription },
    } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const sessionUser = session?.user ?? null;
      if (!sessionUser) {
        setUser(null);
        setSubscription(null);
        setOwnerMode(false);
        setIsOwnerStudioOpen(false);
        setCurrentPage('register');
        return;
      }
      setUser({
        gmail: sessionUser.email?.toLowerCase().trim() ?? '',
        displayName:
          sessionUser.user_metadata?.full_name ||
          sessionUser.email?.split('@')[0] ||
          'Learner',
        registeredAt: sessionUser.created_at ?? new Date().toISOString(),
      });
    });

    return () => {
      active = false;
      authSubscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  useEffect(() => {
    if (!user || !supabase) {
      setSubscription(null);
      setOwnerMode(false);
      return;
    }

    let active = true;
    const supabaseClient = supabase;
    const loadSupabaseAccess = async () => {
      const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();
      if (sessionError) {
        console.error('Supabase session lookup failed while loading profile.', sessionError);
      }
      const authUser = sessionData.session?.user ?? null;
      if (!authUser) {
        if (active) {
          setSubscription(null);
          setOwnerMode(false);
        }
        return;
      }

      const { data: existingProfile, error: profileError } = await supabaseClient
        .from('profiles')
        .select('id,email,role,created_at')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profileError) {
        console.error('Supabase profiles read failed.', profileError);
        if (active) {
          setSubscription(null);
          setOwnerError(
            `Owner profile could not be loaded: ${profileError.message || 'Supabase profile request failed.'}`
          );
          setOwnerMode(false);
        }
        return;
      }

      if (!active) return;
      const profileData = existingProfile as ProfileRow | null;
      const sessionEmail = authUser.email?.toLowerCase().trim();
      const { data: ownerRpc, error: ownerRpcError } =
        await supabaseClient.rpc('is_owner_user');
      if (ownerRpcError) {
        console.error('Supabase owner check failed.', ownerRpcError);
        setOwnerError(`Owner check failed: ${ownerRpcError.message}`);
        setOwnerMode(false);
      } else if (
        sessionEmail === OWNER_EMAIL &&
        profileData?.role === 'owner' &&
        ownerRpc === true
      ) {
        setOwnerError('');
      } else {
        setOwnerMode(false);
      }

      const { data: subscriptionData, error: subscriptionError } = await supabaseClient
        .from('user_subscriptions')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();
      if (subscriptionError) {
        console.error('Supabase subscription read failed.', subscriptionError);
      }
      const { data: hasActiveRpc, error: activeRpcError } =
        await supabaseClient.rpc('has_active_subscription');
      if (activeRpcError) {
        console.error('Supabase active subscription check failed.', activeRpcError);
        if (active) setSubscription(null);
      } else if (hasActiveRpc === true) {
        if (active) setSubscription((subscriptionData as UserSubscription | null) ?? null);
      } else {
        if (active) setSubscription(null);
      }
    };

    void loadSupabaseAccess();
    const interval = window.setInterval(() => setAccessNow(Date.now()), 1_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.OWNER_VIDEOS, JSON.stringify(ownerVideos));
  }, [ownerVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(savedCourses));
    } catch (error) {
      console.error('Browser storage failed while saving courses.', error);
    }
  }, [savedCourses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_ADS, JSON.stringify(ownerAds));
    } catch (error) {
      console.error('Browser storage failed while saving ads.', error);
    }
  }, [ownerAds]);

  useEffect(() => {
    let active = true;
    if (!supabase) return;

    void supabase
      .from('app_content')
      .select('courses,ads,deleted_course_ids')
      .eq('id', 'main')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Supabase app_content read failed; using local fallback.', error);
          return;
        }
        if (!data) {
          return;
        }
        const remoteCourses = Array.isArray(data.courses) ? data.courses as CourseInfo[] : [];
        setSavedCourses((localCourses) => mergeSavedCourses(remoteCourses, localCourses, false));
        if (Array.isArray(data.ads)) setOwnerAds((localAds) => mergeSavedAds(data.ads as OwnerAd[], localAds));
        if (Array.isArray(data.deleted_course_ids)) {
          setDeletedCourseIds(data.deleted_course_ids as CourseKey[]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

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

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'night' : 'light'));
  }, []);

  const handleLoadingComplete = useCallback(() => {
    setCurrentPage((prev) => (prev === 'loading' ? 'register' : prev));
  }, []);

  const handleRegister = useCallback(async (gmail: string, password: string, fullName: string) => {
    try {
      if (isSupabaseConfigured && supabase) {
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
          return error.message || 'Could not register this account in Supabase.';
        }
        if (!data.user) {
          console.error('Supabase registration returned no auth user.');
          return 'Registration could not be completed. Please try again.';
        }
      }
      setUser(null);
      return null;
    } catch (error) {
      console.error('Account registration failed.', error);
      return 'Could not complete Supabase registration. Please try again.';
    }
  }, []);

  const handleLogin = useCallback(async (gmail: string, password: string) => {
    try {
      setSubscription(null);
      setOwnerMode(false);
      setIsOwnerStudioOpen(false);
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: gmail,
          password,
        });
        if (error) {
          console.error('Supabase login failed.', error);
          return error.message || 'Could not sign in to Supabase.';
        }
        if (!data.session || !data.user) {
          return 'Supabase did not create a valid session. Please try again.';
        }
        setUser({
          gmail: data.user.email?.toLowerCase().trim() ?? gmail,
          displayName:
            data.user.user_metadata?.full_name ||
            gmail.split('@')[0],
          registeredAt: data.user.created_at ?? new Date().toISOString(),
        });
      } else {
        setUser({
          gmail,
          displayName: gmail.split('@')[0],
          registeredAt: new Date().toISOString(),
        });
      }
      setCurrentPage('selection');
      return null;
    } catch (error) {
      console.error('Account login failed.', error);
      return 'Could not sign in with Supabase. Please try again.';
    }
  }, []);

  const handleLogout = useCallback(() => {
    if (supabase) {
      void supabase.auth.signOut().catch((error) => {
        console.error('Supabase sign-out failed.', error);
      });
    }
    setUser(null);
    setOwnerMode(false);
    setSubscription(null);
    setIsAddVideoOpen(false);
    setIsAdManagerOpen(false);
    setIsCourseBuilderOpen(false);
    setIsOwnerStudioOpen(false);
    setCurrentPage('register');
  }, []);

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

    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();
    if (sessionError) {
      console.error('Supabase session lookup failed before opening Owner Mode.', sessionError);
      setOwnerError(`Supabase session check failed: ${sessionError.message}`);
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

    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();
    if (sessionError) {
      console.error('Supabase session lookup failed after owner sign-in.', sessionError);
      setOwnerError(`Supabase session check failed: ${sessionError.message}`);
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
      setOwnerError(`Owner profile could not be loaded: ${profileError.message}`);
      return;
    }

    const verifiedProfile = signedInProfile as ProfileRow | null;
    const { data: ownerRpc, error: ownerRpcError } =
      await supabase.rpc('is_owner_user');
    if (ownerRpcError) {
      console.error('Supabase is_owner_user check failed after sign-in.', ownerRpcError);
      setOwnerMode(false);
      setIsOwnerSignInOpen(false);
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
      setIsOwnerSignInOpen(false);
      setIsOwnerStudioOpen(true);
      return;
    }

    setOwnerMode(false);
    setIsOwnerSignInOpen(false);
    setOwnerError('This account is not assigned the owner role in Supabase profiles.');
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

  const syncAppContent = useCallback(async (
    nextCourses: CourseInfo[],
    nextAds: OwnerAd[],
    nextDeletedCourseIds: CourseKey[]
  ): Promise<boolean> => {
    if (!supabase) {
      setOwnerError('Supabase is unavailable. Changes remain in local browser storage.');
      return false;
    }
    const { error } = await supabase.from('app_content').upsert({
      id: 'main',
      courses: nextCourses,
      ads: nextAds,
      deleted_course_ids: nextDeletedCourseIds,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });
    if (error) {
      console.error('Supabase app_content sync failed; local fallback remains active.', error);
      setOwnerError(`Supabase sync failed: ${error.message || 'Could not save app content.'}`);
      return false;
    }
    setOwnerError('');
    return true;
  }, []);

  const handleAddOwnerVideo = useCallback(
    (courseId: CourseKey, video: CourseVideo) => {
      if (!ownerMode) return;
      if (savedCourses.some((course) => course.id === courseId)) {
        const nextCourses = savedCourses.map((course) =>
          course.id === courseId
            ? { ...course, videos: [...course.videos, video] }
            : course
        );
        setSavedCourses(nextCourses);
        void syncAppContent(
          buildCourses(nextCourses, ownerVideos, deletedVideoKeys, deletedCourseIds),
          ownerAds,
          deletedCourseIds
        );
      } else {
        const nextOwnerVideos = {
          ...ownerVideos,
          [courseId]: [...(ownerVideos[courseId] ?? []), video],
        };
        setOwnerVideos(nextOwnerVideos);
        void syncAppContent(
          buildCourses(savedCourses, nextOwnerVideos, deletedVideoKeys, deletedCourseIds),
          ownerAds,
          deletedCourseIds
        );
      }
    },
    [deletedCourseIds, deletedVideoKeys, ownerAds, ownerMode, ownerVideos, savedCourses, syncAppContent]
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
        void syncAppContent(
          buildCourses(nextCourses, ownerVideos, deletedVideoKeys, deletedCourseIds),
          ownerAds,
          deletedCourseIds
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
      void syncAppContent(
        buildCourses(savedCourses, nextOwnerVideos, nextDeletedVideoKeys, deletedCourseIds),
        ownerAds,
        deletedCourseIds
      );
    },
    [deletedCourseIds, deletedVideoKeys, ownerAds, ownerMode, ownerVideos, savedCourses, syncAppContent]
  );

  const handleSaveCourse = useCallback(async (course: CourseInfo) => {
    if (!ownerMode) return false;
    const updatedCourses = savedCourses.some((saved) => saved.id === course.id)
      ? savedCourses.map((saved) => (saved.id === course.id ? course : saved))
      : [...savedCourses, course];
    const nextCourses = normalizeSavedCourses(updatedCourses);
    let browserSaved = true;
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(nextCourses));
    } catch (error) {
      browserSaved = false;
      console.error('Browser storage failed while saving a course.', error);
    }
    setSavedCourses(nextCourses);
    const fullCourses = buildCourses(
      nextCourses,
      ownerVideos,
      deletedVideoKeys,
      deletedCourseIds
    );
    const synced = await syncAppContent(fullCourses, ownerAds, deletedCourseIds);
    if (!synced) {
      return browserSaved;
    }
    return true;
  }, [
    ownerAds,
    deletedCourseIds,
    deletedVideoKeys,
    ownerMode,
    ownerVideos,
    savedCourses,
    syncAppContent,
  ]);

  const handleDeleteCourse = useCallback(async (course: CourseInfo) => {
    if (!ownerMode) return false;

    const nextCourses = savedCourses.filter((saved) => saved.id !== course.id);
    const nextDeletedIds = course.isOwnerCreated
      ? deletedCourseIds
      : [...deletedCourseIds.filter((id) => id !== course.id), course.id];

    let browserSaved = true;
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_COURSES, JSON.stringify(nextCourses));
      localStorage.setItem(STORAGE_KEYS.DELETED_COURSES, JSON.stringify(nextDeletedIds));
    } catch (error) {
      browserSaved = false;
      console.error('Browser storage failed while deleting a course.', error);
    }
    setSavedCourses(nextCourses);
    setDeletedCourseIds(nextDeletedIds);

    const fullCourses = buildCourses(
      nextCourses,
      ownerVideos,
      deletedVideoKeys,
      nextDeletedIds
    );
    const synced = await syncAppContent(fullCourses, ownerAds, nextDeletedIds);
    if (!synced) {
      return browserSaved;
    }
    return true;
  }, [deletedCourseIds, deletedVideoKeys, ownerAds, ownerMode, ownerVideos, savedCourses, syncAppContent]);

  const handleOpenCourseBuilder = useCallback((course: CourseInfo | null = null) => {
    if (!ownerMode) return;
    setEditingCourse(course);
    setIsCourseBuilderOpen(true);
  }, [ownerMode]);

  const persistOwnerAds = useCallback((nextAds: OwnerAd[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.OWNER_ADS, JSON.stringify(nextAds));
      setOwnerAds(nextAds);
      void syncAppContent(
        buildCourses(savedCourses, ownerVideos, deletedVideoKeys, deletedCourseIds),
        nextAds,
        deletedCourseIds
      );
      return true;
    } catch {
      return false;
    }
  }, [deletedCourseIds, deletedVideoKeys, ownerVideos, savedCourses, syncAppContent]);

  const handleAddOwnerAd = useCallback((ad: OwnerAd) => {
    if (!ownerMode) return false;
    return persistOwnerAds([...ownerAds, ad]);
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleToggleOwnerAd = useCallback((adId: string) => {
    if (!ownerMode) return false;
    return persistOwnerAds(
      ownerAds.map((ad) => (ad.id === adId ? { ...ad, active: !ad.active } : ad))
    );
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const handleDeleteOwnerAd = useCallback((adId: string) => {
    if (!ownerMode) return false;
    return persistOwnerAds(ownerAds.filter((ad) => ad.id !== adId));
  }, [ownerAds, ownerMode, persistOwnerAds]);

  const activeCourse = courses.find((c) => c.id === currentPage) ?? null;
  const defaultModalCourseId: CourseKey = activeCourse ? activeCourse.id : 'html';
  const pageNumber = getPageNumber(currentPage, courses);
  const totalPageCount = getTotalPageCount(courses);
  const freeCourseIds = new Set<CourseId>(['html', 'css', 'javascript']);
  const hasActiveSubscription =
    subscription?.status === 'active' &&
    Boolean(subscription.expires_at) &&
    new Date(subscription.expires_at as string).getTime() > accessNow;

  const renderPage = () => {
    if (currentPage === 'loading') {
      return (
        <LoadingPage
          totalPageCount={totalPageCount}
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
            if (isFree || hasActiveSubscription || ownerMode) setCurrentPage(courseId);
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
        setCurrentPage('selection');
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

      return (
        <CoursePage
          course={activeCourse}
          totalPageCount={totalPageCount}
          prevPage={prevPage}
          nextPage={nextPage}
          nextLabel={nextLabel}
          isCompleted={completedCourses.includes(activeCourse.id)}
          ownerMode={ownerMode}
          onToggleComplete={handleToggleComplete}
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

      <OwnerStudioModal
        isOpen={isOwnerStudioOpen}
        ownerMode={ownerMode}
        courses={courses}
        onClose={() => {
          setIsOwnerStudioOpen(false);
          setOwnerMode(false);
        }}
        onOpenCourseBuilder={(course) => handleOpenCourseBuilder(course ?? null)}
        onDeleteCourse={handleDeleteCourse}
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
        onToggleAd={handleToggleOwnerAd}
        onDeleteAd={handleDeleteOwnerAd}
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
