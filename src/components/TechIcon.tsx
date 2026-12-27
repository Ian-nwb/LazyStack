import React, { useState } from 'react'
import { getTechIconUrl } from '../utils/techIcons'
import { DARK_LOGO_RE, PLANNER_LOGOS } from '../planner/Logo'

/** Near-black logos: the dark theme shows them light, with their hue kept (`.logo-dark`). */
const DARK_LOGO = /\/(rust|denojs|django|flask|nextjs|astro|symfony|bash|lua|erlang|nimble|crystal|markdown|perl)\//

/** Framework logo bundled offline under `./logos/`, falling back to Devicon CDN when missing. */
export const TechIcon: React.FC<{ tech: { id: string; language: string } }> = ({ tech }) => {
  const localFile = PLANNER_LOGOS[tech.id]
  const url = localFile ? `./logos/${localFile}` : getTechIconUrl(tech.id, tech.language)
  const [loaded, setLoaded] = useState(Boolean(localFile))
  if (!url) return null
  const isDark = localFile ? DARK_LOGO_RE.test(localFile) : DARK_LOGO.test(url)
  return <img key={url} src={url} alt="" className={loaded ? `w-4 h-4 shrink-0 object-contain ${isDark ? 'logo-dark' : ''}` : 'w-0 h-0 absolute'} onLoad={() => setLoaded(true)} onError={() => setLoaded(false)} />
}
