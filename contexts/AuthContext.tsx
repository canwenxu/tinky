import React, { createContext, ReactNode, useContext, useState } from 'react';

// Minimal in-memory auth provider for demo purposes. This auto-signs in users on signup
// and keeps a simple `user` object in state. Replace with real auth in production.
interface AuthContextType {
  user: any;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ data?: any; error?: any }>;
  signUp: (email: string, password: string, username: string) => Promise<{ data?: any; error?: any }>;
  signOut: () => Promise<{ error?: any }>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any>(null);
  const [loading] = useState(false);

  // Fake sign-in: set a simple user object
  const signIn = async (email: string, password: string) => {
    // In a real app call your auth API here. For demo, accept any credentials.
    const demoUser = { id: 'user-demo', email };
    setUser(demoUser);
    return { data: demoUser, error: null };
  };

  // Fake sign-up: create user and auto-login
  const signUp = async (email: string, password: string, username: string) => {
    // In a real app call your signup API here and handle errors.
    const demoUser = { id: 'user-demo', email, username };
    setUser(demoUser);
    return { data: demoUser, error: null };
  };

  const signOut = async () => {
    setUser(null);
    return { error: null };
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};