/** What the Android app adds (see android/MainActivity.java). Undefined on the website. */
interface Shell { setLight: (light: boolean) => void; share: (title: string, text: string) => void; save?: (name: string, type: string, text: string) => void }
export const shell = (window as { LazyStackShell?: Shell }).LazyStackShell

export const canShare = !!shell || 'share' in navigator
export function shareText(title: string, text: string): void {
  if (shell) shell.share(title, text)
  else void navigator.share({ title, text }).catch(() => { /* closed by the user */ })
}

/** Saves a text file: the system's own save screen in the app, a download on the website. */
export function saveFile(name: string, type: string, text: string): void {
  if (shell?.save) { shell.save(name, type, text); return }
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** Android's Back button asks this first. True when a sheet was open. */
function closeSheet(): boolean {
  const sheet = [...document.querySelectorAll('dialog[open]')].at(-1)
  sheet?.dispatchEvent(new Event('cancel', { cancelable: true }))
  return !!sheet
}
Object.assign(window, { closeSheet })
