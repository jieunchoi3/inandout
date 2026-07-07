/** Single-user credentials for personal app (no login UI). */
export const SINGLE_USER = {
  email: import.meta.env.VITE_USER_EMAIL || 'personal@inandout.local',
  password: import.meta.env.VITE_USER_PASSWORD || 'inandout-personal',
}
