import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '../lib/firebase';
import { formatFriendlyFirebaseError } from '../lib/firestoreErrors';
import { emailToInviteId } from '../lib/validation';
import type { UserInvite, UserProfile } from '../types/models';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  isAuthorized: boolean;
  isAdmin: boolean;
  isDataEntry: boolean;
  isDisabled: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function resolveUserProfile(fbUser: FirebaseUser): Promise<{
  profile: UserProfile | null;
  error: string | null;
}> {
  if (!fbUser.email || !fbUser.emailVerified) {
    return {
      profile: null,
      error: 'Email tài khoản chưa được xác minh. Vui lòng sử dụng tài khoản Google đã xác thực.',
    };
  }

  const normalizedEmail = fbUser.email.trim().toLowerCase();
  const isBootstrap = normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  try {
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      if (existing.status === 'disabled') {
        return {
          profile: existing,
          error: 'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ Quản trị viên.',
        };
      }
      return { profile: existing, error: null };
    }

    // Bootstrapped root admin account creation
    if (isBootstrap) {
      const displayName = (fbUser.displayName || 'Quản trị viên hệ thống').slice(0, 120);
      await setDoc(userRef, {
        uid: fbUser.uid,
        displayName,
        email: normalizedEmail,
        role: 'admin',
        status: 'active',
        departmentId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created = await getDoc(userRef);
      return { profile: created.data() as UserProfile, error: null };
    }

    // Pre-authorized invite lookup for admin/data_entry accounts
    const inviteId = emailToInviteId(normalizedEmail);
    const inviteSnap = await getDoc(doc(db, 'invites', inviteId));

    if (!inviteSnap.exists()) {
      return {
        profile: null,
        error:
          'Tài khoản này chưa được Quản trị viên cấp quyền truy cập khu vực quản trị. Vui lòng liên hệ cán bộ phụ trách để được ủy quyền.',
      };
    }

    const invite = inviteSnap.data() as UserInvite;
    if (invite.status !== 'active') {
      return {
        profile: null,
        error: 'Quyền truy cập của email này đang bị vô hiệu hóa.',
      };
    }

    await setDoc(userRef, {
      uid: fbUser.uid,
      displayName: (invite.displayName || fbUser.displayName || normalizedEmail).slice(0, 120),
      email: normalizedEmail,
      role: invite.role,
      status: 'active',
      departmentId: invite.departmentId || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(userRef);
    return { profile: created.data() as UserProfile, error: null };
  } catch (error) {
    console.error('Error resolving user profile:', error);
    return {
      profile: null,
      error: formatFriendlyFirebaseError(error),
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setProfile(null);
        setAuthError(null);
        setAuthReady(true);
        return;
      }
      setAuthLoading(true);
      const res = await resolveUserProfile(fbUser);
      setProfile(res.profile);
      setAuthError(res.error);
      setAuthLoading(false);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Google Sign-In error:', error);
      setAuthError(formatFriendlyFirebaseError(error));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await firebaseSignOut(auth);
      setProfile(null);
      setAuthError(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const isDisabled = profile?.status === 'disabled';
  const isAuthorized = Boolean(profile && profile.status === 'active');
  const isAdmin = isAuthorized && profile?.role === 'admin';
  const isDataEntry = isAuthorized && profile?.role === 'data_entry';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        authLoading,
        authError,
        isAuthorized,
        isAdmin,
        isDataEntry,
        isDisabled,
        signInWithGoogle,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
