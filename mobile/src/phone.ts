/** What the Android app adds (see android/MainActivity.java). Undefined on the website. */
interface Shell { setLight: (light: boolean) => void; share: (title: string, text: string) => void }
export const shell = (window as { LazyStackShell?: Shell }).LazyStackShell

export const canShare = !!shell || 'share' in navigator
export function shareText(title: string, text: string): void {
  if (shell) shell.share(title, text)
  else void navigator.share({ title, text }).catch(() => { /* closed by the user */ })
}
