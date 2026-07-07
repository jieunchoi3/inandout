import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { SINGLE_USER } from '../lib/auth'

interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

async function ensureSignedIn(): Promise<Session | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (session) return session

  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: SINGLE_USER.email,
    password: SINGLE_USER.password,
  })
  if (!signInError && signInData.session) return signInData.session

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: SINGLE_USER.email,
    password: SINGLE_USER.password,
  })
  if (signUpError) throw signUpError
  return signUpData.session
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ensureSignedIn()
      .then(session => {
        setSession(session)
        setUser(session?.user ?? null)
      })
      .catch(console.error)
      .finally(() => setLoading(false))

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user, session, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
