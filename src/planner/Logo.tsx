import React from 'react'
import { Activity, Bot, Box, Boxes, Brain, Building2, Cable, Cloud, CloudLightning, CloudOff, Clock, Coins, Coffee, CreditCard, Database, FlaskConical, Globe, GraduationCap, HardDrive, HardHat, House, KeyRound, Layers, Lock, Megaphone, MessageSquare, Moon, Network, Plug, Radio, RadioTower, Rocket, SatelliteDish, Search, Server, ServerCog, Shield, ShieldAlert, Shuffle, Signal, SignalLow, Smartphone, Split, Sprout, TrendingUp, Unplug, UserCog, Users, Waypoints, Wifi, Wrench, Zap, ZapOff, type LucideIcon } from 'lucide-react'
import logos from './logos.json'
import { dbById, type NodeKind } from './engine'
import { conditionById, groupById, netById, type Icon } from './data/environment'
import type { Host } from './data/hosts'
import { serviceById, type ServiceGroup } from './data/services'

export const PLANNER_LOGOS = logos as Record<string, string>
export const DARK_LOGO_RE = /^(rust|denojs|django|flask|nextjs|astro|symfony|bash|lua|erlang|nimble|crystal|markdown|perl|express|fastify|goose)-|^(apachekafka)-|^(ollama|temporal|planetscale|keycloak|vercel|railway|render|flydotio|ovh|scaleway|heroku|amazonwebservices)-|^(resend|paypal|pusher|livekit|mapbox|sentry|betterstack|posthog|datadog|cloudinary|algolia)-/

const DB_ICON: Record<string, LucideIcon> = { cache: Zap, 'message-broker': Waypoints, search: Search, storage: HardDrive, vector: Brain, ai: Brain, auth: Shield, devtools: Wrench, observability: Layers, workflow: Split, baas: Cloud, 'cloud-db': Cloud }
const SERVICE_ICON: Record<ServiceGroup, LucideIcon> = { edge: Globe, gate: Split, files: HardDrive, login: KeyRound, message: MessageSquare, money: CreditCard, live: RadioTower, find: Search, watch: Activity, ship: Rocket }
const AROUND_ICON: Record<Icon, LucideIcon> = { users: Users, phone: Smartphone, office: Building2, school: GraduationCap, field: HardHat, globe: Globe, plug: Plug, sensor: Radio, bot: Bot, admin: UserCog, cable: Cable, wifi: Wifi, crowd: Coffee, signal: Signal, weak: SignalLow, satellite: SatelliteDish, mix: Shuffle, sale: Megaphone, growth: TrendingUp, clock: Clock, moon: Moon, power: ZapOff, line: Unplug, attack: ShieldAlert, coin: Coins, offline: CloudOff, lock: Lock, card: CreditCard, learn: Sprout, storm: CloudLightning }

/** Offline brand logo when bundled in `./logos/`, otherwise a line icon for the kind of part. */
export function PlannerLogo({ id, kind, size = 22 }: { id: string; kind: NodeKind | 'test' | 'layout'; size?: number }) {
  const service = kind === 'svc' ? serviceById.get(id) : undefined
  const file = service ? service.logo : PLANNER_LOGOS[id]
  if (file && (kind === 'tech' || kind === 'db' || kind === 'proxy' || kind === 'svc')) {
    return <img src={`./logos/${file}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK_LOGO_RE.test(file) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  }
  const IconComp = kind === 'users' || kind === 'net' || kind === 'env'
    ? AROUND_ICON[(kind === 'users' ? groupById : kind === 'net' ? netById : conditionById).get(id)?.icon ?? 'users']
    : kind === 'svc' ? (service ? (id === 'ai-api' ? Brain : SERVICE_ICON[service.group]) : Cloud)
      : kind === 'proxy' ? Network
        : kind === 'test' ? FlaskConical
          : kind === 'layout' ? Boxes
            : kind === 'db' ? DB_ICON[dbById.get(id)?.category || ''] || Database
              : Box
  return <IconComp size={size} strokeWidth={1.75} className="shrink-0 text-zinc-400" aria-hidden />
}

export function PlannerHostLogo({ host, size = 22 }: { host?: Host; size?: number }) {
  if (host?.logo) {
    return <img src={`./logos/${host.logo}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK_LOGO_RE.test(host.logo) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  }
  const IconComp = host?.kind === 'custom' ? ServerCog : host?.kind === 'managed' ? Database : host?.home ? House : Server
  return <IconComp size={size} strokeWidth={1.75} className="shrink-0 text-zinc-400" aria-hidden />
}
