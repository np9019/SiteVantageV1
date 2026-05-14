import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useUser, useAuth as useClerkAuth, useSignIn, useSignUp } from '@clerk/clerk-react';
import type { Employee } from './database.types';

interface AuthContextType {
  user: ReturnType<typeof useUser>['user'];
  isSignedIn: boolean;
  employee: Employee | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isSignedIn: false,
  employee: null,
  loading: true,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, isLoaded: userLoaded } = useUser();
  const { isSignedIn, signOut: clerkSignOut, isLoaded: authLoaded, getToken } = useClerkAuth();
  const { signIn, setActive: setSignInActive } = useSignIn();
  const { signUp, setActive: setSignUpActive } = useSignUp();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [employeeLoading, setEmployeeLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!userLoaded || !authLoaded) return;

    if (!user) {
      setEmployee(null);
      setEmployeeLoading(false);
      return;
    }

    let cancelled = false;
    setEmployeeLoading(true);

    (async () => {
      try {
        const token = await getToken();
        const response = await fetch(`/api/employees/${user.id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (cancelled) return;
        if (response.ok) {
          const data = await response.json();
          setEmployee(data);
        } else {
          setEmployee(null);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to fetch employee:', error);
          setEmployee(null);
        }
      } finally {
        if (!cancelled) setEmployeeLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, userLoaded, authLoaded, getToken]);

  const handleSignIn = async (email: string, password: string) => {
    if (!signIn || !setSignInActive) return { error: 'Sign in not available' };
    try {
      const result = await signIn.create({ identifier: email, password });
      if (result.status === 'complete') {
        await setSignInActive({ session: result.createdSessionId });
        return { error: null };
      }
      return { error: `Additional steps required: ${result.status}` };
    } catch (error: unknown) {
      const message = extractClerkError(error);
      return { error: message };
    }
  };

  const handleSignUp = async (email: string, password: string) => {
    if (!signUp || !setSignUpActive) return { error: 'Sign up not available' };
    try {
      const result = await signUp.create({ emailAddress: email, password });
      if (result.status === 'complete') {
        await setSignUpActive({ session: result.createdSessionId });
        return { error: null };
      }
      // Email verification required by Clerk app settings — surface a message.
      try {
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
        return {
          error:
            'Check your email for a verification code, then sign in. (Verification UI not implemented — disable email verification in Clerk dashboard for password-only flow.)',
        };
      } catch {
        return { error: `Sign-up requires additional steps: ${result.status}` };
      }
    } catch (error: unknown) {
      return { error: extractClerkError(error) };
    }
  };

  const handleSignOut = async () => {
    await clerkSignOut();
    setEmployee(null);
  };

  const loading = !userLoaded || !authLoaded || (isSignedIn === true && employeeLoading);

  return (
    <AuthContext.Provider
      value={{
        user,
        isSignedIn: Boolean(isSignedIn),
        employee,
        loading,
        signIn: handleSignIn,
        signUp: handleSignUp,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function extractClerkError(error: unknown): string {
  if (error && typeof error === 'object') {
    const e = error as { errors?: Array<{ message?: string; longMessage?: string }>; message?: string };
    if (e.errors && e.errors.length > 0) {
      return e.errors[0].longMessage ?? e.errors[0].message ?? 'Authentication failed';
    }
    if (e.message) return e.message;
  }
  return 'Authentication failed';
}

export const useAuth = () => useContext(AuthContext);
