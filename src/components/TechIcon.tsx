import React, { useState } from 'react'
import { getTechIconUrl } from '../utils/techIcons'

/** Framework logo from the Devicon CDN; leaves no gap when it cannot load, such as offline. */
export const TechIcon: React.FC<{ tech: { id: string; language: string } }> = ({ tech }) => {
  const url = getTechIconUrl(tech.id, tech.language)
  const [loaded, setLoaded] = useState(false)
  if (!url) return null
  return <img key={url} src={url} alt="" className={loaded ? 'w-4 h-4 shrink-0 object-contain' : 'w-0 h-0 absolute'} onLoad={() => setLoaded(true)} onError={() => setLoaded(false)} />
}
