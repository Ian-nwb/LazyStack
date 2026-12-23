/**
 * Where a stack can run. Prices are dollars a month for one server of the size given, or for a small to medium site on
 * serverless. Servers were compared in December 2026: AWS, Google, Azure, Oracle, DigitalOcean and UpCloud come from
 * price lists (github.com/skypilot-org/skypilot-catalog and cloudprice.net), Hetzner and Fly.io from their own
 * documentation, and other servers from public price round-ups. App platforms, serverless and most hosted databases are
 * estimates for a small site, and so are some cities that no list covered. Providers change all of this often, so the app
 * calls every price rough. Uptime promises are the ones providers publish; read the conditions before you rely on one.
 */
import { DATABASE_CATALOG } from '../../../src/data/databases'
import { PLACES, delay, placeById } from './places'

export type HostKind = 'custom' | 'vps' | 'paas' | 'serverless' | 'containers' | 'metal' | 'self' | 'managed'
export const HOST_KINDS: Record<HostKind, { label: string; short: string; about: string; good: string }> = {
  custom: { label: 'Custom server', short: 'Custom', about: 'A server with the cores and memory you set yourself. Everything on it is up to you, the same as with any plain server.', good: 'a machine you have already, or a size that is not in the list' },
  vps: { label: 'Rented server (VPS)', short: 'VPS', about: 'A virtual machine with a fixed number of CPU threads and memory. Cheap and simple, but updates, backups and the reverse proxy are up to you.', good: 'most first products on a budget' },
  paas: { label: 'App platform (PaaS)', short: 'PaaS', about: 'You push code, and the platform builds, runs and load-balances it. Costs more per core than a plain server.', good: 'getting live quickly without server work' },
  serverless: { label: 'Serverless', short: 'Serverless', about: 'Your code runs only when a request arrives, and the platform scales it. The first request after a quiet time is slower, and databases must live elsewhere.', good: 'uneven or low traffic, and small teams' },
  containers: { label: 'Container cluster', short: 'Cluster', about: 'You ship images, and an orchestrator spreads copies over several servers, restarts them and shares the traffic. It has the most moving parts to run.', good: 'many services, high uptime and larger teams' },
  metal: { label: 'Bare metal', short: 'Bare metal', about: 'A whole physical machine, rented by the month. The most CPU and memory for the money and no neighbours, but adding room takes longest.', good: 'steady heavy load and large databases' },
  self: { label: 'Self-hosted', short: 'Self-hosted', about: 'Your own machine at home, in the office or in a rack. You pay for power and internet, and failures, backups and security are yours to handle.', good: 'homelabs, internal tools and full control' },
  managed: { label: 'Managed database', short: 'Managed', about: 'The provider runs the database: backups, updates and a standby copy come with it. It costs more than running it yourself on a plain server.', good: 'data you cannot afford to lose' }
}
/** A server's size. Speed is GHz times work per clock, compared with the reference core. */
export interface Hardware { cores: number; ghz: number; ipc: number; smt: boolean; ramGb: number; cost: number }
/** What a city costs compared with the usual price, or its own low and high. */
export type Cities = Record<string, number | [number, number]>
export interface Host {
  id: string; name: string; kind: HostKind
  /** File in public/logos; without one it gets an icon. */
  logo?: string
  cores: number; ramMb: number
  /** Dollars a month for one server, or for a small to medium site on serverless. */
  low: number; high: number
  /** Servers it usually starts with. */
  min: number
  /** Shares traffic between copies without a proxy of your own. */
  balances: boolean
  /** Work to run it, in days during the build. */
  days: number
  /** The size when it is not an ordinary cloud core. */
  hardware?: Hardware
  /** Some cities, a network close to every user ('edge'), or wherever you put it ('any'). */
  at: Cities | 'edge' | 'any'
  /** The company behind it. Calls inside one provider and city stay on its own network. */
  by?: string
  /** Uptime in percent that the provider promises and gives credit for, and what that asks of you. */
  sla?: number
  slaFor?: string
  /** Adds copies by itself when traffic grows. */
  grows?: boolean
  /** Sends files from a network close to the reader. */
  cdn?: boolean
  /** Paid once a month on top of the servers. */
  fee?: number
  feeFor?: string
  /** Databases and services that a managed one runs. */
  runs?: string[]
  /** The standby is a second copy that you ask for and pay for. */
  pair?: boolean
  /** Stands at home or in the office, so power cuts and a broken internet line reach it. */
  home?: boolean
  /** What to know before users keep connections open here, and whether it can hold them at all. */
  sockets?: { holds: boolean; text: string }
}

/** 'oregon tokyo*1.3' is two cities, the second 30% dearer. */
export const cities = (text: string): Cities => Object.fromEntries(text.split(/\s+/).filter(Boolean).map(item => { const [id, times = '1'] = item.split('*'); return [id, +times] }))
export const AWS = cities('ashburn columbus oregon san-jose*1.17 montreal*1.11 calgary*1.11 queretaro*1.1 sao-paulo*1.6 dublin*1.11 london*1.16 paris*1.17 frankfurt*1.2 zurich*1.32 stockholm*1.06 milan*1.17 madrid*1.11 tel-aviv*1.25 dubai*1.23 manama*1.23 cape-town*1.32 mumbai*1.04 hyderabad*1.04 singapore*1.25 jakarta*1.25 kuala-lumpur*1.13 bangkok*1.13 hong-kong*1.38 taipei*1.25 tokyo*1.29 osaka*1.29 seoul*1.23 sydney*1.25 melbourne*1.25 auckland*1.25')
export const GOOGLE = cities('iowa charleston oregon columbus ashburn*1.13 dallas*1.18 los-angeles*1.2 salt-lake-city*1.2 las-vegas*1.13 montreal*1.1 toronto*1.1 queretaro*1.09 sao-paulo*1.59 santiago*1.43 london*1.29 brussels*1.1 amsterdam*1.1 frankfurt*1.29 berlin*1.29 zurich*1.31 paris*1.16 milan*1.16 madrid*1.18 warsaw*1.21 helsinki*1.1 stockholm*1.05 tel-aviv*1.1 doha*1.21 dammam*1.6 johannesburg*1.1 mumbai*1.2 delhi*1.2 singapore*1.23 jakarta*1.34 bangkok*1.05 hong-kong*1.4 taipei*1.16 tokyo*1.28 osaka*1.28 seoul*1.28 sydney*1.42 melbourne*1.21')
export const AZURE = cities('ashburn iowa*1.08 chicago san-antonio*1.15 phoenix quincy san-francisco*1.17 toronto*1.11 queretaro*1.18 sao-paulo*1.67 santiago*1.2 dublin*1.11 amsterdam*1.2 london*1.16 paris*1.15 frankfurt*1.16 zurich*1.38 oslo*1.45 stockholm*1.05 warsaw*1.24 milan*1.2 madrid*1.19 vienna brussels tel-aviv*1.02 dubai*1.25 doha*1.03 johannesburg*1.38 pune*0.79 mumbai*1.06 chennai*1.24 singapore*1.25 kuala-lumpur jakarta hong-kong*1.35 tokyo*1.29 osaka*1.37 seoul*1.28 sydney*1.25 melbourne*1.38 auckland*1.04')
const ORACLE = cities('ashburn chicago phoenix san-jose toronto montreal queretaro bogota santiago sao-paulo london paris madrid milan zurich frankfurt amsterdam stockholm tel-aviv dubai riyadh johannesburg mumbai hyderabad singapore tokyo osaka seoul sydney melbourne')
export const DIGITALOCEAN = cities('new-york san-francisco atlanta toronto london frankfurt amsterdam singapore bangalore sydney')
const LINODE = cities('new-york atlanta dallas san-jose ashburn chicago seattle los-angeles miami toronto sao-paulo*1.4 london frankfurt paris amsterdam stockholm oslo madrid milan mumbai chennai singapore jakarta*1.2 tokyo osaka sydney melbourne')
const VULTR = cities('new-york atlanta chicago dallas honolulu los-angeles miami seattle san-jose toronto mexico-city sao-paulo santiago amsterdam frankfurt london madrid paris stockholm warsaw tel-aviv johannesburg bangalore delhi mumbai singapore osaka seoul tokyo melbourne sydney')
const FLY = cities('ashburn new-york amsterdam*1.04 stockholm*1.04 toronto*1.12 london*1.13 paris*1.13 frankfurt*1.15 san-jose*1.19 los-angeles*1.2 chicago*1.25 dallas*1.25 singapore*1.27 sydney*1.27 johannesburg*1.3 tokyo*1.31 sao-paulo*1.62')
/** Services that run inside the big clouds and are priced much the same everywhere. */
export const CLOUDS = Object.fromEntries(Object.keys(AWS).map(id => [id, 1]))
const EVERY_CORE = 'in two or more zones'

type More = Partial<Host>
const h = (id: string, name: string, kind: HostKind, logo: string | undefined, [cores, ramGb]: [number, number], [low, high]: [number, number], days: number, at: Host['at'], more: More = {}): Host => ({ id, name, kind, logo, cores, ramMb: Math.round(ramGb * 1024), low, high, min: 1, days, at, balances: !['custom', 'vps', 'metal', 'self'].includes(kind), ...(kind === 'serverless' ? { grows: true } : {}), ...(kind === 'self' ? { home: true } : {}), ...more })
const own = (cores: number, ghz: number, ipc: number, smt: boolean, ramGb: number, cost: number): More => ({ hardware: { cores, ghz, ipc, smt, ramGb, cost } })
/** A hosted database: what it runs, and the price of a small production size. */
const db = (id: string, name: string, logo: string | undefined, runs: string, [cores, ramGb]: [number, number], price: [number, number], at: Host['at'], more: More = {}): Host => h(id, name, 'managed', logo, [cores, ramGb], price, 0.3, at, { runs: runs.split(' '), ...more })

export const HOSTS: Host[] = [
  // Rented servers
  h('hetzner', 'Hetzner Cloud', 'vps', 'hetzner-simple.svg', [2, 4], [7, 24], 1.6, { ...cities('nuremberg falkenstein helsinki'), ashburn: [38, 51], oregon: [38, 51], singapore: [31, 64] }, { by: 'hetzner', sla: 99.9 }),
  h('digitalocean', 'DigitalOcean Droplet', 'vps', 'digitalocean-simple.svg', [2, 4], [24, 48], 1.6, DIGITALOCEAN, { by: 'digitalocean', sla: 99.99 }),
  h('linode', 'Linode (Akamai)', 'vps', 'akamai-simple.svg', [2, 4], [24, 36], 1.6, LINODE, { by: 'linode', sla: 99.99 }),
  h('vultr', 'Vultr', 'vps', 'vultr-simple.svg', [2, 4], [20, 48], 1.6, VULTR, { by: 'vultr', sla: 100 }),
  h('contabo', 'Contabo', 'vps', 'contabo-simple.svg', [4, 8], [7, 20], 1.6, cities('nuremberg london new-york*1.2 seattle*1.2 singapore*1.5 tokyo*1.5 mumbai*1.5 sydney*1.5'), { by: 'contabo' }),
  h('ovh-vps', 'OVHcloud VPS', 'vps', 'ovh-simple.svg', [4, 8], [9, 20], 1.6, cities('roubaix strasbourg frankfurt london warsaw montreal toronto ashburn oregon singapore sydney mumbai'), { by: 'ovh' }),
  h('hostinger', 'Hostinger VPS', 'vps', 'hostinger-simple.svg', [2, 8], [9, 15], 1.6, cities('paris frankfurt london phoenix sao-paulo mumbai jakarta kuala-lumpur'), { by: 'hostinger' }),
  h('upcloud', 'UpCloud', 'vps', 'upcloud-simple.svg', [2, 4], [15, 28], 1.6, cities('helsinki stockholm copenhagen amsterdam frankfurt london madrid warsaw new-york chicago san-jose singapore sydney'), { by: 'upcloud' }),
  h('aws-ec2', 'AWS EC2', 'vps', 'amazonwebservices-plain.svg', [2, 8], [49, 74], 2.2, { ...AWS, manila: 1.5 }, { by: 'aws', sla: 99.99, slaFor: EVERY_CORE }),
  h('aws-lightsail', 'AWS Lightsail', 'vps', 'amazonwebservices-plain.svg', [2, 4], [24, 44], 1.6, cities('ashburn columbus oregon montreal dublin london paris frankfurt stockholm mumbai singapore jakarta sydney seoul tokyo'), { by: 'aws', sla: 99.99 }),
  h('gcp-gce', 'Google Compute Engine', 'vps', 'googlecloud-original.svg', [2, 8], [49, 71], 2.2, GOOGLE, { by: 'google', sla: 99.99, slaFor: EVERY_CORE }),
  h('azure-vm', 'Azure Virtual Machines', 'vps', 'azure-original.svg', [2, 8], [49, 70], 2.2, AZURE, { by: 'azure', sla: 99.99, slaFor: EVERY_CORE }),
  h('oracle-vm', 'Oracle Cloud', 'vps', 'oracle-original.svg', [2, 8], [27, 34], 2.2, ORACLE, { by: 'oracle', sla: 99.95, slaFor: 'with servers in two fault domains' }),
  h('alibaba-ecs', 'Alibaba Cloud ECS', 'vps', 'alibabacloud-simple.svg', [2, 4], [21, 57], 2.2, cities('singapore kuala-lumpur jakarta manila bangkok hong-kong tokyo seoul shanghai beijing dubai frankfurt london ashburn san-jose mexico-city'), { by: 'alibaba', sla: 99.975 }),

  // App platforms
  h('railway', 'Railway', 'paas', 'railway-simple.svg', [2, 8], [5, 60], 0.4, cities('san-jose ashburn amsterdam singapore'), { by: 'railway' }),
  h('render', 'Render', 'paas', 'render-simple.svg', [1, 2], [7, 55], 0.4, cities('oregon columbus ashburn frankfurt singapore'), { by: 'render', cdn: true }),
  h('fly', 'Fly.io', 'paas', 'flydotio-simple.svg', [1, 1], [7, 45], 0.8, FLY, { by: 'fly' }),
  h('heroku', 'Heroku', 'paas', 'heroku-simple.svg', [1, 0.5], [7, 50], 0.4, cities('ashburn dublin'), { by: 'heroku', sockets: { holds: true, text: 'Heroku closes a connection that is silent for 55 seconds, so send a heartbeat more often than that.' } }),
  h('do-apps', 'DigitalOcean App Platform', 'paas', 'digitalocean-simple.svg', [1, 1], [12, 60], 0.4, DIGITALOCEAN, { by: 'digitalocean', sla: 99.95, grows: true, cdn: true }),
  h('azure-app-service', 'Azure App Service', 'paas', 'azure-original.svg', [1, 1.75], [13, 62], 0.8, AZURE, { by: 'azure', sla: 99.95, grows: true }),
  h('aws-beanstalk', 'AWS Elastic Beanstalk', 'paas', 'amazonwebservices-plain.svg', [2, 4], [25, 62], 1.2, AWS, { by: 'aws', sla: 99.99, slaFor: `for its servers, ${EVERY_CORE}`, grows: true, fee: 18, feeFor: 'load balancer' }),
  h('aws-express', 'AWS ECS Express Mode', 'paas', 'amazonwebservices-plain.svg', [1, 2], [29, 36], 1, AWS, { by: 'aws', sla: 99.99, slaFor: EVERY_CORE, grows: true, fee: 18, feeFor: 'load balancer' }),

  // Serverless
  h('vercel', 'Vercel', 'serverless', 'vercel-simple.svg', [1, 1], [0, 60], 0.2, cities('ashburn columbus oregon san-francisco dublin london paris frankfurt stockholm cape-town dubai mumbai singapore hong-kong seoul osaka tokyo sydney sao-paulo'), { by: 'vercel', cdn: true, sockets: { holds: true, text: 'Vercel keeps a connection open only as long as one function may run, 5 minutes unless you set more. Let the app reconnect, and pass updates on through Redis.' } }),
  h('cloudflare', 'Cloudflare Workers', 'serverless', 'cloudflareworkers-simple.svg', [1, 0.125], [0, 25], 0.3, 'edge', { by: 'cloudflare', cdn: true, sockets: { holds: true, text: 'Workers accept open connections, but two users only meet through a Durable Object.' } }),
  h('netlify', 'Netlify', 'serverless', 'netlify-simple.svg', [1, 1], [0, 40], 0.2, cities('columbus ashburn san-francisco dublin london frankfurt sao-paulo singapore tokyo sydney'), { by: 'netlify', cdn: true, sockets: { holds: false, text: 'Netlify’s functions end after their answer. Its own guide uses Ably for open connections.' } }),
  h('aws-lambda', 'AWS Lambda', 'serverless', 'amazonwebservices-plain.svg', [1, 1.73], [0, 120], 1.5, AWS, { by: 'aws', sla: 99.95, sockets: { holds: false, text: 'A Lambda function ends after its answer. Amazon API Gateway can hold WebSockets, for two hours each, and call the function for every message.' } }),
  h('aws-amplify', 'AWS Amplify Hosting', 'serverless', 'amazonwebservices-plain.svg', [1, 1], [0, 60], 0.4, AWS, { by: 'aws', cdn: true, sockets: { holds: false, text: 'Amplify’s functions end after their answer. Amazon API Gateway can hold WebSockets.' } }),
  h('gcp-run', 'Google Cloud Run', 'serverless', 'googlecloud-original.svg', [1, 2], [0, 90], 0.8, GOOGLE, { by: 'google', sla: 99.95, sockets: { holds: true, text: 'Cloud Run keeps a connection open for up to 60 minutes. Let the app reconnect after that.' } }),
  h('azure-functions', 'Azure Functions', 'serverless', 'azure-original.svg', [1, 1.5], [0, 110], 1.2, AZURE, { by: 'azure', sla: 99.95, sockets: { holds: false, text: 'Azure Functions end after their answer, so a service such as Azure SignalR has to hold the connections.' } }),
  h('azure-container-apps', 'Azure Container Apps', 'serverless', 'azure-original.svg', [1, 2], [0, 90], 0.8, AZURE, { by: 'azure', sla: 99.95 }),

  // Clusters
  h('aws-ecs', 'AWS ECS', 'containers', 'amazonwebservices-plain.svg', [2, 8], [49, 85], 2.8, AWS, { by: 'aws', min: 2, sla: 99.99, slaFor: EVERY_CORE, grows: true, fee: 18, feeFor: 'load balancer' }),
  h('aws-eks', 'AWS EKS', 'containers', 'amazonwebservices-plain.svg', [2, 8], [49, 74], 3.5, AWS, { by: 'aws', min: 2, sla: 99.95, grows: true, fee: 73, feeFor: 'control plane' }),
  h('gcp-gke', 'Google Kubernetes Engine', 'containers', 'googlecloud-original.svg', [4, 16], [98, 147], 3.5, GOOGLE, { by: 'google', min: 3, sla: 99.95, slaFor: 'for a regional cluster', grows: true, fee: 73, feeFor: 'control plane' }),
  h('azure-aks', 'Azure Kubernetes Service', 'containers', 'azure-original.svg', [2, 8], [49, 70], 3, AZURE, { by: 'azure', min: 2, sla: 99.95, slaFor: 'on the Standard tier, in two or more zones', grows: true, fee: 73, feeFor: 'control plane' }),
  h('oracle-oke', 'Oracle Kubernetes Engine', 'containers', 'oracle-original.svg', [2, 8], [27, 34], 3.5, ORACLE, { by: 'oracle', min: 2, sla: 99.95, slaFor: 'for its servers, in two fault domains', grows: true }),
  h('doks', 'DigitalOcean Kubernetes', 'containers', 'digitalocean-simple.svg', [2, 4], [24, 48], 3, DIGITALOCEAN, { by: 'digitalocean', min: 2, sla: 99.95, slaFor: 'with the high-availability control plane', grows: true, fee: 40, feeFor: 'high-availability control plane' }),
  h('lke', 'Linode Kubernetes Engine', 'containers', 'akamai-simple.svg', [2, 4], [24, 36], 3, LINODE, { by: 'linode', min: 3, sla: 99.99, slaFor: 'for its servers', grows: true, fee: 60, feeFor: 'high-availability control plane' }),
  h('vke', 'Vultr Kubernetes Engine', 'containers', 'vultr-simple.svg', [2, 4], [20, 48], 3, VULTR, { by: 'vultr', min: 3, sla: 100, slaFor: 'for its servers', grows: true }),
  h('civo', 'Civo Kubernetes', 'containers', 'civo-simple.svg', [2, 4], [22, 44], 3, cities('london frankfurt new-york phoenix mumbai'), { by: 'civo', min: 3, grows: true }),
  h('openshift', 'Red Hat OpenShift on AWS', 'containers', 'redhatopenshift-simple.svg', [4, 16], [225, 265], 4, AWS, { by: 'aws', min: 2, sla: 99.95, grows: true, fee: 183, feeFor: 'control plane' }),
  h('k3s', 'K3s on rented servers', 'containers', 'k3s-simple.svg', [2, 4], [7, 24], 4, 'any', { min: 3 }),
  h('swarm', 'Docker Swarm on rented servers', 'containers', 'docker-simple.svg', [2, 4], [7, 24], 2.2, 'any', { min: 3 }),
  h('nomad', 'HashiCorp Nomad', 'containers', 'nomad-simple.svg', [2, 4], [7, 24], 4, 'any', { min: 3 }),
  h('k8s', 'Other Kubernetes', 'containers', 'kubernetes-plain.svg', [4, 16], [50, 260], 5, 'any', { min: 3 }),

  // Bare metal
  h('hetzner-metal', 'Hetzner dedicated', 'metal', 'hetzner-simple.svg', [8, 64], [77, 117], 3, cities('falkenstein helsinki'), { by: 'hetzner' }),
  h('ovh-metal', 'OVHcloud dedicated', 'metal', 'ovh-simple.svg', [8, 64], [77, 124], 3, cities('roubaix strasbourg frankfurt london warsaw montreal ashburn oregon singapore sydney mumbai'), { by: 'ovh' }),
  h('scaleway-metal', 'Scaleway bare metal', 'metal', 'scaleway-simple.svg', [6, 32], [50, 130], 3, cities('paris amsterdam warsaw'), { by: 'scaleway' }),
  h('vultr-metal', 'Vultr bare metal', 'metal', 'vultr-simple.svg', [6, 32], [120, 185], 3, cities('new-york chicago dallas los-angeles miami seattle san-jose toronto amsterdam frankfurt london paris singapore seoul tokyo sydney'), { by: 'vultr' }),
  h('aws-metal', 'AWS EC2 bare metal', 'metal', 'amazonwebservices-plain.svg', [64, 256], [1799, 1906], 3, AWS, { by: 'aws', sla: 99.99, slaFor: EVERY_CORE }),

  // Your own
  h('oldpc', 'Old laptop or PC', 'self', undefined, [4, 8], [8, 8], 2.5, 'any', own(4, 2.5, 1, true, 8, 8)),
  h('minipc', 'Mini PC at home', 'self', undefined, [4, 16], [5, 5], 2.5, 'any', own(4, 3, 1.3, false, 16, 5)),
  h('raspberrypi', 'Raspberry Pi', 'self', 'raspberrypi-simple.svg', [4, 8], [2, 2], 2.5, 'any', own(4, 2.4, 0.9, false, 8, 2)),
  h('nas', 'NAS (Synology, TrueNAS)', 'self', undefined, [4, 16], [8, 8], 2, 'any', own(4, 2.6, 1, false, 16, 8)),
  h('proxmox', 'Proxmox server', 'self', 'proxmox-simple.svg', [8, 64], [15, 15], 3.5, 'any', own(8, 3.5, 1.3, true, 64, 15)),
  h('rack', 'Rack server in the office', 'self', undefined, [32, 128], [60, 60], 4, 'any', own(32, 2.6, 1, true, 128, 60)),
  h('colo', 'My server in a data centre', 'self', undefined, [16, 128], [100, 100], 4, 'any', { home: false, ...own(16, 3, 1.3, true, 128, 100) }),
  h('coolify', 'Coolify on my server', 'self', 'coolify-simple.svg', [4, 16], [15, 15], 1.2, 'any', { balances: true, ...own(4, 3, 1.3, false, 16, 15) }),
  h('dokploy', 'Dokploy on my server', 'self', undefined, [4, 16], [15, 15], 1.2, 'any', { balances: true, ...own(4, 3, 1.3, false, 16, 15) }),

  // Databases that someone else runs
  db('aws-rds', 'Amazon RDS', 'amazonwebservices-plain.svg', 'postgres pgvector mysql mariadb', [2, 4], [47, 123], AWS, { pair: true, by: 'aws', sla: 99.95, slaFor: 'with a standby in a second zone' }),
  db('aws-aurora', 'Amazon Aurora', 'amazonwebservices-plain.svg', 'postgres pgvector mysql', [2, 4], [53, 190], AWS, { pair: true, by: 'aws', sla: 99.99, slaFor: 'with a copy in a second zone' }),
  db('gcp-sql', 'Google Cloud SQL', 'googlecloud-original.svg', 'postgres pgvector mysql', [2, 8], [99, 129], GOOGLE, { pair: true, by: 'google', sla: 99.95, slaFor: 'with a standby in a second zone' }),
  db('azure-db', 'Azure Database', 'azure-original.svg', 'postgres pgvector mysql', [2, 4], [50, 130], AZURE, { pair: true, by: 'azure', sla: 99.99, slaFor: 'with a standby in a second zone' }),
  db('do-db', 'DigitalOcean Managed Databases', 'digitalocean-simple.svg', 'postgres pgvector mysql mongodb valkey redis kafka opensearch', [2, 4], [60, 60], DIGITALOCEAN, { pair: true, by: 'digitalocean', sla: 99.95, slaFor: 'with a standby' }),
  db('aiven', 'Aiven', undefined, 'postgres pgvector mysql valkey redis kafka opensearch clickhouse', [4, 8], [110, 110], CLOUDS, { by: 'aiven', sla: 99.99 }),
  db('atlas', 'MongoDB Atlas', 'mongodb-original.svg', 'mongodb', [2, 2], [57, 390], CLOUDS, { by: 'mongodb', sla: 99.995, slaFor: 'from size M10, which includes three copies' }),
  db('aws-documentdb', 'Amazon DocumentDB', 'amazonwebservices-plain.svg', 'mongodb', [2, 4], [55, 190], AWS, { pair: true, by: 'aws', sla: 99.9, slaFor: 'with a copy in a second zone' }),
  db('tiger', 'Tiger Cloud (Timescale)', 'timescale-simple.svg', 'timescaledb postgres pgvector', [1, 4], [30, 150], CLOUDS, { by: 'tiger' }),
  db('crdb-cloud', 'CockroachDB Cloud', 'cockroachlabs-simple.svg', 'cockroachdb', [2, 8], [0, 146], CLOUDS, { by: 'cockroach', sla: 99.99, slaFor: 'on Standard and above' }),
  db('dynamodb', 'Amazon DynamoDB', 'amazonwebservices-plain.svg', 'dynamodb-local', [1, 1], [0, 50], AWS, { by: 'aws', sla: 99.99 }),
  db('aws-elasticache', 'Amazon ElastiCache', 'amazonwebservices-plain.svg', 'redis valkey memcached', [2, 3], [19, 115], AWS, { pair: true, by: 'aws', sla: 99.99, slaFor: 'with a copy in a second zone' }),
  db('gcp-memorystore', 'Google Memorystore', 'googlecloud-original.svg', 'redis valkey memcached', [1, 1], [36, 180], GOOGLE, { pair: true, by: 'google', sla: 99.9, slaFor: 'on the Standard tier' }),
  db('redis-cloud', 'Redis Cloud', 'redis-original.svg', 'redis', [1, 1], [5, 200], CLOUDS, { by: 'redis', sla: 99.99, slaFor: 'with copies in several zones' }),
  db('confluent', 'Confluent Cloud', 'apachekafka-original.svg', 'kafka', [1, 4], [0, 385], CLOUDS, { by: 'confluent', sla: 99.99, slaFor: 'on Standard, in several zones' }),
  db('aws-msk', 'Amazon MSK', 'amazonwebservices-plain.svg', 'kafka', [2, 2], [33, 149], AWS, { by: 'aws', min: 3, sla: 99.9, slaFor: EVERY_CORE }),
  db('cloudamqp', 'CloudAMQP', 'rabbitmq-original.svg', 'rabbitmq', [2, 4], [50, 99], CLOUDS, { by: 'cloudamqp' }),
  db('aws-mq', 'Amazon MQ', 'amazonwebservices-plain.svg', 'rabbitmq', [2, 1], [21, 210], AWS, { pair: true, by: 'aws', sla: 99.9, slaFor: 'with a cluster in several zones' }),
  db('synadia', 'Synadia Cloud (NATS)', 'natsdotio-simple.svg', 'nats', [1, 1], [0, 49], CLOUDS, { by: 'synadia' }),
  db('elastic-cloud', 'Elastic Cloud', 'elasticsearch-original.svg', 'elasticsearch', [2, 4], [99, 184], CLOUDS, { by: 'elastic', sla: 99.95 }),
  db('aws-opensearch', 'Amazon OpenSearch Service', 'amazonwebservices-plain.svg', 'opensearch elasticsearch', [2, 2], [26, 100], AWS, { by: 'aws', sla: 99.9, slaFor: EVERY_CORE }),
  db('meilisearch-cloud', 'Meilisearch Cloud', 'meilisearch-simple.svg', 'meilisearch', [1, 2], [30, 300], cities('new-york san-francisco london frankfurt paris singapore'), { by: 'meilisearch' }),
  db('typesense-cloud', 'Typesense Cloud', undefined, 'typesense', [2, 2], [7, 60], CLOUDS, { by: 'typesense' }),
  db('clickhouse-cloud', 'ClickHouse Cloud', 'clickhouse-simple.svg', 'clickhouse', [2, 8], [67, 500], CLOUDS, { by: 'clickhouse' }),
  db('qdrant-cloud', 'Qdrant Cloud', 'qdrant-simple.svg', 'qdrant', [2, 4], [0, 100], CLOUDS, { by: 'qdrant' }),
  db('neo4j-aura', 'Neo4j AuraDB', 'neo4j-original.svg', 'neo4j', [1, 1], [65, 260], CLOUDS, { by: 'neo4j' }),
  db('aws-s3', 'Amazon S3', 'amazonwebservices-plain.svg', 'minio seaweedfs', [1, 1], [1, 25], AWS, { by: 'aws', sla: 99.9 }),
  db('r2', 'Cloudflare R2', 'cloudflare-simple.svg', 'minio seaweedfs', [1, 1], [0, 15], 'edge', { by: 'cloudflare' }),
  db('b2', 'Backblaze B2', 'backblaze-simple.svg', 'minio seaweedfs', [1, 1], [0, 7], cities('san-jose phoenix ashburn toronto amsterdam'), { by: 'backblaze', sla: 99.9 }),
  db('temporal-cloud', 'Temporal Cloud', 'temporal-simple.svg', 'temporal', [1, 1], [100, 200], CLOUDS, { by: 'temporal', sla: 99.9 }),
  db('grafana-cloud', 'Grafana Cloud', 'grafana-original.svg', 'otel-lgtm', [1, 1], [0, 60], CLOUDS, { by: 'grafana' }),
  db('appwrite-cloud', 'Appwrite Cloud', 'appwrite-original.svg', 'appwrite', [1, 1], [0, 25], cities('frankfurt new-york san-francisco sydney singapore toronto'), { by: 'appwrite' })
]
export const hostById = new Map(HOSTS.map(host => [host.id, host]))
/** Ids in `runs` that are not in the LazyStack catalog. Used by the tests. */
export const strayServices = () => HOSTS.flatMap(host => host.runs ?? []).filter(id => !DATABASE_CATALOG.some(item => item.id === id))

/** What one server costs in this city. */
export function priceAt({ at, low, high }: Pick<Host, 'at' | 'low' | 'high'>, place?: string): [number, number] {
  const there = typeof at === 'object' && place ? at[place] : undefined
  return Array.isArray(there) ? there : [low * (there ?? 1), high * (there ?? 1)]
}
/** Every city the host offers, closest to the users first. Without users it keeps the provider's own order. */
export function placesFor({ at }: Pick<Host, 'at'>, users: Audience): Array<{ id: string; ms?: number }> {
  const ids = at === 'any' ? PLACES.map(place => place.id) : at === 'edge' ? [] : Object.keys(at)
  if (!users.length) return ids.map(id => ({ id }))
  return ids.map(id => ({ id, ms: away(users, id) })).sort((a, b) => a.ms - b.ms)
}
export const offers = ({ at }: Pick<Host, 'at'>, place: string | undefined) => !!place && (at === 'any' ? placeById.has(place) : at !== 'edge' && place in at)

/** Cities with the share of the users in each. Empty when nobody said where they are. */
export type Audience = Array<[place: string, share: number]>
/** The host's city closest to these people. Without people it is the provider's first one, and nothing for a server you put anywhere. */
export const closest = (host: Pick<Host, 'at'>, users: Audience): string | undefined => (host.at === 'any' && !users.length ? undefined : placesFor(host, users)[0]?.id)
/** Average round trip from the users to a city. */
export const away = (users: Audience, place: string) => users.reduce((sum, [from, share]) => sum + share * delay(from, place), 0)
/** From a user to the closest machine of a network with hundreds of cities. */
export const EDGE_MS = 8

/** Work done per clock cycle, compared with a server core from 2017. */
export const CPU_GENERATIONS: Array<{ label: string; ipc: number }> = [
  { label: 'Small ARM board (Raspberry Pi 4)', ipc: 0.65 }, { label: 'Older server or shared vCPU', ipc: 1 }, { label: 'Recent server (2021 to 2023)', ipc: 1.3 }, { label: 'Latest server or desktop', ipc: 1.55 }, { label: 'Apple silicon', ipc: 1.9 }
]
export const REF_GHZ = 3
/** A second hardware thread adds about a quarter of a core. */
export const SMT_GAIN = 1.25
export const CORE_SIZES = [1, 2, 4, 8, 16, 32, 64]
export const RAM_SIZES = [0.5, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]

/** A server of the user's own, with their numbers. */
export interface OwnServer { id: string; name: string; hardware: Hardware; home: boolean }
const hosts = new WeakMap<OwnServer, Host>()
/** The same thing as a host, so everything that works with a host works with it. */
export function ownHost(server: OwnServer): Host {
  let host = hosts.get(server)
  if (!host) { const { cores, ramGb, cost } = server.hardware; host = h(server.id, server.name, 'custom', undefined, [cores, ramGb], [cost, cost], 2, 'any', { hardware: server.hardware, home: server.home }); hosts.set(server, host) }
  return host
}
export const newServer = (id: string, name: string): OwnServer => ({ id, name, home: false, hardware: { cores: 4, ghz: 3, ipc: 1.3, smt: false, ramGb: 8, cost: 40 } })
