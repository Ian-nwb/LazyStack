/**
 * Services around an app that someone else runs: a CDN, load balancers, sign-in, e-mail, payments and so on. Prices were
 * read in December 2026 from price round-ups and the providers' pages, for ordinary use in the United States or Europe.
 * Times, and how many requests use a service, are typical values. The app calls all of them rough.
 */
import { AWS, AZURE, CLOUDS, DIGITALOCEAN, GOOGLE, cities, type Host } from './hosts'
import type { LiveId } from './protocols'

/** In front of everything, in front of the servers, called by the app, or only beside it. */
export type ServiceRole = 'cdn' | 'gate' | 'api' | 'tool'
export type ServiceGroup = 'edge' | 'gate' | 'files' | 'login' | 'message' | 'money' | 'live' | 'find' | 'watch' | 'ship'
export const SERVICE_GROUPS: Record<ServiceGroup, { title: string; about: string }> = {
  edge: { title: 'CDN, DNS and protection', about: 'Machines close to every user. A CDN answers what it has stored and passes on the rest.' },
  gate: { title: 'Load balancers and API gateways', about: 'One front door at a provider, which shares the traffic between your copies.' },
  files: { title: 'Files and pictures', about: 'Uploads, exports and media, kept outside your servers.' },
  login: { title: 'Sign-in', about: 'Accounts, passwords, Google sign-in and two-step login that you do not build yourself.' },
  message: { title: 'E-mail, SMS and push', about: 'Ways to reach people outside your app. Send these from a worker, so that nobody waits for them.' },
  money: { title: 'Payments', about: 'They take the money and tell you when it has arrived.' },
  live: { title: 'Live messaging and calls', about: 'They hold the open connections of your users, so your servers do not have to.' },
  find: { title: 'Search, maps and AI', about: 'Things that are hard to run well yourself.' },
  watch: { title: 'Watching and measuring', about: 'They tell you what is slow or broken, and what people use.' },
  ship: { title: 'Building and secrets', about: 'From a commit to a running app, and a safe place for its keys.' }
}
/** What a month comes to. */
export interface Use {
  calls: number; gb: number
  /** Files kept, in GB. */
  kept: number
  /** People who come at least once. */
  people: number
  /** Connections open at the busiest time, and the minutes all of them are open. */
  open: number; minutes: number
  /** Live updates that arrive. */
  updates: number
  /** Things that people do. */
  actions: number
  servers: number
  /** Where most of them are. */
  country?: string
}
export interface Service {
  id: string; name: string; /** For the canvas. */ short: string; group: ServiceGroup; role: ServiceRole; about: string
  /** File in public/logos; without one it gets an icon. */
  logo?: string
  /** Its cities, or a network close to every user. */
  at: Host['at']
  /** Its provider does not say where it runs. */
  guess?: boolean
  by?: string
  /** Its own time for one call, in ms, without the way to it. */
  ms: number
  /** Of 1,000 requests, how many use it when you add it. */
  uses: number
  /** Calls a second that it takes from one customer at first. */
  limit?: number
  sla?: number
  /** Dollars a month, and the same in words. */
  price: (use: Use) => number
  priced: string
  /** Kinds of live connections it holds for you. */
  holds?: LiveId[]
  /** Stops floods of bad requests. */
  shields?: boolean
  /** Its price depends on the files you keep. */
  keeps?: boolean
  /** Days to build it in. */
  days: number
}
const over = (value: number, free: number, usd: number, per = 1) => (Math.max(0, value - free) / per) * usd
/** The first step that is large enough, and the last one's rate after that. */
const ladder = (value: number, steps: Array<[number, number]>) => { const step = steps.find(([most]) => value <= most); if (step) return step[1]; const [most, usd] = steps.at(-1)!; return (value / most) * usd }
const free = () => 0
type Rest = Partial<Service>
const s = (id: string, name: string, group: ServiceGroup, role: ServiceRole, logo: string | undefined, at: Host['at'], ms: number, uses: number, about: string, priced: string, price: Service['price'], days: number, more: Rest = {}): Service => ({ id, name, short: name, group, role, logo, at, ms, uses, about, priced, price, days, ...more })
const cdn = (id: string, name: string, logo: string, about: string, priced: string, price: Service['price'], more: Rest = {}) => s(id, name, 'edge', 'cdn', logo, 'edge', 1, 1000, about, priced, price, 0.5, more)
const gate = (id: string, name: string, logo: string, at: Host['at'], ms: number, about: string, priced: string, price: Service['price'], more: Rest = {}) => s(id, name, 'gate', 'gate', logo, at, ms, 1000, about, priced, price, 0.5, more)
const AMAZON = 'amazonwebservices-plain.svg'
const GCP = 'googlecloud-original.svg'
const MS = 'azure-original.svg'

export const SERVICES: Service[] = [
  // CDN, DNS and protection
  cdn('cloudflare-cdn', 'Cloudflare', 'cloudflare-simple.svg', 'DNS, CDN and protection in one, in front of any host. It closes a silent WebSocket after 100 seconds.', 'Free, and traffic is not counted. Pro is $25 a month.', free, { by: 'cloudflare', shields: true }),
  cdn('cloudfront', 'Amazon CloudFront', AMAZON, 'The natural choice in front of S3 or a load balancer at AWS.', '1 TB and 10 million requests a month are free, then $0.085 per GB. Asia costs more.', use => over(use.gb, 1000, 0.085) + over(use.calls, 1e7, 0.01, 1e4), { short: 'CloudFront', by: 'aws', sla: 99.9, shields: true }),
  cdn('gcp-cdn', 'Google Cloud CDN', GCP, 'Goes with Google’s load balancer and Cloud Run.', '$0.08 per GB, and $0.0075 for each 10,000 lookups.', use => use.gb * 0.08 + over(use.calls, 0, 0.0075, 1e4), { by: 'google', sla: 99.95 }),
  cdn('azure-front-door', 'Azure Front Door', MS, 'CDN, load balancing between regions and a firewall for web apps at Azure.', '$35 a month and $0.083 per GB.', use => 35 + use.gb * 0.083, { short: 'Front Door', by: 'azure', sla: 99.99, shields: true }),
  cdn('fastly', 'Fastly', 'fastly-simple.svg', 'Clears a stored page everywhere within a blink, and runs your own rules at the edge.', '$0.12 per GB after 100 GB.', use => over(use.gb, 100, 0.12) + over(use.calls, 0, 0.009, 1e4), { by: 'fastly', shields: true }),
  cdn('bunny', 'bunny.net', 'bunnydotnet-simple.svg', 'Small, simple and cheap, with storage and video beside it.', '$0.01 per GB in Europe and North America, $0.03 in Asia. At least $1 a month.', use => Math.max(1, use.gb * (use.country && /Philippines|Singapore|Malaysia|Indonesia|Thailand|Vietnam|Japan|Korea|India|Hong Kong|Taiwan/.test(use.country) ? 0.03 : 0.01)), { by: 'bunny' }),
  cdn('keycdn', 'KeyCDN', 'keycdn-simple.svg', 'A plain CDN that you pay for by use.', '$0.04 per GB, at least $4 a month.', use => Math.max(4, use.gb * 0.04), { by: 'keycdn' }),
  s('cloudflare-dns', 'Cloudflare DNS', 'edge', 'tool', 'cloudflare-simple.svg', 'edge', 0, 0, 'Turns your name into an address, from a machine near each user.', 'Free.', free, 0.1, { by: 'cloudflare' }),
  s('route53', 'Amazon Route 53', 'edge', 'tool', AMAZON, 'edge', 0, 0, 'DNS that can check your servers and send users to the ones that answer.', '$0.50 for each name and $0.40 for a million lookups.', use => 0.5 + over(use.people * 30, 0, 0.4, 1e6), 0.1, { short: 'Route 53', by: 'aws', sla: 100 }),
  s('aws-waf', 'AWS WAF', 'edge', 'tool', AMAZON, 'edge', 0, 0, 'Rules that turn bad requests away before they reach CloudFront, a load balancer or API Gateway.', '$5 a month, $1 for each rule and $0.60 for a million requests.', use => 10 + over(use.calls, 0, 0.6, 1e6), 0.5, { by: 'aws', sla: 99.95, shields: true }),

  // Load balancers and API gateways
  gate('aws-alb', 'AWS Application Load Balancer', AMAZON, AWS, 1.5, 'Checks your copies and sends each request to one that works. It closes silent connections after 60 seconds unless you raise that.', '$16 a month, and about $6 for each unit of 25 new connections a second, 3,000 open ones or 1 GB an hour.', use => 16.4 + 5.84 * Math.max(use.open / 3000, use.gb / 730, use.calls / 2.592e9), { short: 'AWS ALB', by: 'aws', sla: 99.99 }),
  gate('gcp-lb', 'Google Cloud Load Balancing', GCP, GOOGLE, 1.5, 'One address for every region, in front of Compute Engine, GKE and Cloud Run.', '$18 a month and $0.008 per GB.', use => 18.25 + use.gb * 0.008, { short: 'Google LB', by: 'google', sla: 99.99 }),
  gate('azure-lb', 'Azure Load Balancer', MS, AZURE, 1, 'Shares connections between virtual machines. For paths and certificates take Front Door or Application Gateway.', '$18 a month and $0.005 per GB.', use => 18.25 + use.gb * 0.005, { short: 'Azure LB', by: 'azure', sla: 99.99 }),
  gate('do-lb', 'DigitalOcean Load Balancer', 'digitalocean-simple.svg', DIGITALOCEAN, 1.5, 'The simple one, for Droplets and Kubernetes.', '$12 a month for each node.', use => 12 * Math.max(1, Math.ceil(Math.max(use.open / 10000, use.calls / 2.592e6 / 2500))), { short: 'DO LB', by: 'digitalocean' }),
  gate('cloudflare-lb', 'Cloudflare Load Balancing', 'cloudflare-simple.svg', 'edge', 1, 'Sends each user to the closest server that answers, at any provider.', '$5 a month for two servers.', () => 5, { short: 'Cloudflare LB', by: 'cloudflare' }),
  gate('aws-apigw', 'Amazon API Gateway', AMAZON, AWS, 8, 'Checks keys, limits callers and passes requests on, mostly to Lambda. It can also hold WebSockets, for two hours each.', '$1 for a million requests. For WebSocket, $1 for a million messages and $0.25 for a million minutes.', use => over(use.calls + use.updates, 0, 1, 1e6) + over(use.minutes, 0, 0.25, 1e6), { short: 'API Gateway', by: 'aws', sla: 99.95, limit: 10000, holds: ['websocket', 'subscriptions'], shields: true }),
  gate('azure-apim', 'Azure API Management', MS, AZURE, 8, 'Keys, limits and a page with documentation in front of your APIs.', '$3.50 for a million requests after the first million.', use => over(use.calls, 1e6, 3.5, 1e6), { short: 'API Management', by: 'azure', sla: 99.95, shields: true }),
  gate('gcp-apigw', 'Google API Gateway', GCP, cities('ashburn charleston iowa los-angeles salt-lake-city las-vegas brussels london tokyo sydney'), 8, 'Keys and limits in front of Cloud Run and Cloud Functions.', '$3 for a million requests after the first two million.', use => over(use.calls, 2e6, 3, 1e6), { by: 'google', shields: true }),

  // Files
  s('s3', 'Amazon S3', 'files', 'api', AMAZON, AWS, 40, 50, 'The original. Every tool speaks its API.', '$0.023 a month for each GB kept, and $0.09 per GB that people download after 100 GB.', use => use.kept * 0.023 + over(use.gb, 100, 0.09) + over(use.calls, 0, 0.0008, 1000), 0.4, { by: 'aws', sla: 99.9, keeps: true }),
  s('r2-files', 'Cloudflare R2', 'files', 'api', 'cloudflare-simple.svg', 'edge', 45, 50, 'Speaks the S3 API, and downloads cost nothing.', '$0.015 a month for each GB kept after 10 GB. Downloads are free.', use => over(use.kept, 10, 0.015) + over(use.calls, 1e7, 0.36, 1e6), 0.4, { by: 'cloudflare', keeps: true }),
  s('gcs', 'Google Cloud Storage', 'files', 'api', 'googlecloudstorage-simple.svg', GOOGLE, 40, 50, 'Files next to the rest at Google.', '$0.02 a month for each GB kept, and $0.12 per GB that people download.', use => use.kept * 0.02 + use.gb * 0.12, 0.4, { short: 'Cloud Storage', by: 'google', sla: 99.9, keeps: true }),
  s('azure-blob', 'Azure Blob Storage', 'files', 'api', MS, AZURE, 40, 50, 'Files next to the rest at Azure.', '$0.018 a month for each GB kept, and $0.087 per GB that people download after 100 GB.', use => use.kept * 0.018 + over(use.gb, 100, 0.087), 0.4, { short: 'Azure Blob', by: 'azure', sla: 99.9, keeps: true }),
  s('b2-files', 'Backblaze B2', 'files', 'api', 'backblaze-simple.svg', cities('san-jose phoenix ashburn toronto amsterdam'), 50, 50, 'The cheapest place for a lot of files. It speaks the S3 API.', '$0.007 a month for each GB kept. Downloads are free up to three times that, then $0.01 per GB.', use => use.kept * 0.00695 + over(use.gb, use.kept * 3, 0.01), 0.4, { by: 'backblaze', sla: 99.9, keeps: true }),
  s('do-spaces', 'DigitalOcean Spaces', 'files', 'api', 'digitalocean-simple.svg', cities('new-york san-francisco toronto london frankfurt amsterdam singapore bangalore sydney'), 45, 50, 'S3-compatible files with a CDN included.', '$5 a month with 250 GB kept and 1 TB of downloads.', use => 5 + over(use.kept, 250, 0.02) + over(use.gb, 1024, 0.01), 0.4, { short: 'Spaces', by: 'digitalocean', keeps: true }),
  s('cloudinary', 'Cloudinary', 'files', 'api', 'cloudinary-simple.svg', 'edge', 120, 50, 'Stores pictures and video, and sends each in the right size and format.', 'Free for a small site, then from $99 a month.', use => (use.kept + use.gb <= 25 ? 0 : 99), 0.6, { by: 'cloudinary', keeps: true }),

  // Sign-in
  s('auth0', 'Auth0', 'login', 'api', 'auth0-simple.svg', cities('ashburn oregon toronto london frankfurt tokyo sydney'), 150, 10, 'Every kind of sign-in, also for companies with their own accounts.', 'Free up to 25,000 people a month. Above that it costs a lot; ask before you grow into it.', use => (use.people <= 25000 ? 0 : use.people * 0.04), 0.8, { by: 'okta' }),
  s('clerk', 'Clerk', 'login', 'api', 'clerk-simple.svg', cities('ashburn'), 120, 10, 'Ready-made screens for React and Next.js, with teams and roles.', 'Free up to 50,000 people a month, then $25 and 2 cents for each one more.', use => (use.people <= 50000 ? 0 : 25 + over(use.people, 50000, 0.02)), 0.5, { by: 'clerk', guess: true }),
  s('cognito', 'Amazon Cognito', 'login', 'api', AMAZON, AWS, 150, 10, 'Accounts inside AWS. Cheap and complete, and not the easiest to set up.', 'Free up to 10,000 people a month, then 1.5 cents for each.', use => over(use.people, 10000, 0.015), 1.2, { short: 'Cognito', by: 'aws', sla: 99.9 }),
  s('firebase-auth', 'Firebase Authentication', 'login', 'api', 'firebase-original.svg', cities('iowa'), 150, 10, 'Google, Apple, phone and password sign-in for apps, with little work.', 'Free up to 50,000 people a month, then half a cent for each. Codes by SMS cost extra.', use => over(use.people, 50000, 0.0055), 0.4, { short: 'Firebase Auth', by: 'google', guess: true }),

  // E-mail, SMS and push
  s('resend', 'Resend', 'message', 'api', 'resend-simple.svg', cities('ashburn dublin sao-paulo tokyo'), 90, 5, 'E-mail with an API that developers like, and templates written in React.', 'Free up to 3,000 e-mails a month, $20 for 50,000, $35 for 100,000.', use => (use.calls <= 3000 ? 0 : use.calls <= 5e4 ? 20 : 35 + over(use.calls, 1e5, 0.9, 1000)), 0.3, { by: 'resend' }),
  s('ses', 'Amazon SES', 'message', 'api', AMAZON, AWS, 60, 5, 'The cheapest e-mail at scale. You build the templates and reports yourself.', '10 to 16 cents for 1,000 e-mails.', use => over(use.calls, 0, 0.16, 1000), 0.8, { by: 'aws', sla: 99.9 }),
  s('sendgrid', 'SendGrid', 'message', 'api', undefined, cities('ashburn frankfurt'), 100, 5, 'E-mail by Twilio, for both receipts and newsletters.', '$20 a month for 50,000 e-mails, $35 for 100,000.', use => (use.calls <= 5e4 ? 20 : 35 + over(use.calls, 1e5, 0.9, 1000)), 0.4, { by: 'twilio' }),
  s('postmark', 'Postmark', 'message', 'api', undefined, cities('chicago'), 90, 5, 'Known for e-mail that arrives within seconds. Good for codes and receipts.', '$15 a month for 10,000 e-mails, then about $1.10 for each 1,000.', use => (use.calls <= 100 ? 0 : 15 + over(use.calls, 10000, 1.1, 1000)), 0.3, { by: 'postmark', guess: true }),
  s('twilio', 'Twilio SMS', 'message', 'api', 'twilio-original.svg', cities('ashburn dublin sydney'), 180, 1, 'Text messages to nearly every country, and phone calls.', '24 cents for each SMS to the Philippines, about 1 cent in the United States.', use => use.calls * (use.country === 'Philippines' ? 0.241 : use.country === 'United States' ? 0.012 : 0.06), 0.4, { by: 'twilio' }),
  s('semaphore', 'Semaphore SMS', 'message', 'api', undefined, cities('manila singapore'), 150, 1, 'Text messages inside the Philippines, for a small part of the price abroad.', '₱0.50 for each SMS, less than 1 US cent.', use => use.calls * 0.008, 0.4, { short: 'Semaphore', by: 'semaphore', guess: true }),
  s('fcm', 'Firebase Cloud Messaging', 'message', 'api', 'firebase-original.svg', cities('iowa'), 80, 20, 'Push messages to Android, iPhone and browsers. It passes those for iPhones on to Apple.', 'Free.', free, 0.6, { short: 'FCM push', by: 'google', guess: true }),

  // Payments
  s('stripe', 'Stripe', 'money', 'api', 'stripe-simple.svg', cities('ashburn oregon dublin'), 350, 5, 'Cards, wallets and subscriptions, with the best documentation of all. A company in the Philippines cannot open an account.', '2.9% and 30 cents of each card payment in the United States.', free, 2, { by: 'stripe', limit: 100, guess: true }),
  s('paymongo', 'PayMongo', 'money', 'api', undefined, cities('singapore manila'), 400, 5, 'GCash, Maya, QR Ph and cards for companies in the Philippines.', '3.125% and ₱13.39 for a local card, 2.23% for GCash, 1.34% for QR Ph, before tax.', free, 2, { by: 'paymongo', guess: true }),
  s('xendit', 'Xendit', 'money', 'api', 'xendit-simple.svg', cities('singapore jakarta'), 400, 5, 'Payments and payouts in the Philippines, Indonesia and their neighbours.', '₱11 for each payment, and 3.5% for a local card, 3% for GCash or 1.5% for QR Ph.', free, 2, { by: 'xendit', guess: true }),
  s('paypal', 'PayPal', 'money', 'api', 'paypal-simple.svg', cities('phoenix salt-lake-city las-vegas'), 450, 5, 'For buyers abroad who already have an account.', 'About 3 to 4.5% and a fixed fee for each payment.', free, 2, { by: 'paypal', guess: true }),
  s('paddle', 'Paddle', 'money', 'api', 'paddle-simple.svg', cities('dublin'), 400, 2, 'Sells your software in its own name, so it also handles sales tax in every country.', '5% and 50 cents of each sale.', free, 1.5, { by: 'paddle', guess: true }),

  // Live messaging and calls
  s('pusher', 'Pusher Channels', 'live', 'api', 'pusher-simple.svg', cities('ashburn columbus oregon dublin singapore mumbai tokyo sydney sao-paulo'), 15, 100, 'Your app sends one request, and Pusher passes it on to everybody who listens.', 'Free for 100 connections, $49 a month for 500, $99 for 2,000, $299 for 5,000, $499 for 10,000.', use => ladder(use.open, [[100, 0], [500, 49], [2000, 99], [5000, 299], [10000, 499], [30000, 1199]]), 0.5, { short: 'Pusher', by: 'pusher', holds: ['websocket'] }),
  s('ably', 'Ably', 'live', 'api', undefined, 'edge', 15, 100, 'Like Pusher, and it keeps messages for users who were away for a moment.', 'Free for 200 connections, then $29 a month, $2.50 for a million messages and $1 for a million minutes.', use => (use.open <= 200 && use.updates <= 6e6 ? 0 : 29 + over(use.updates, 0, 2.5, 1e6) + over(use.minutes, 0, 1, 1e6)), 0.6, { by: 'ably', holds: ['websocket', 'sse', 'mqtt'] }),
  s('azure-signalr', 'Azure SignalR Service', 'live', 'api', MS, AZURE, 15, 100, 'Holds the connections of a SignalR app, so your servers only send.', 'About $49 a month for each 1,000 connections. The first 20 are free.', use => (use.open <= 20 ? 0 : 49 * Math.ceil(use.open / 1000)), 0.4, { short: 'Azure SignalR', by: 'azure', sla: 99.9, holds: ['signalr'] }),
  s('aws-iot', 'AWS IoT Core', 'live', 'api', AMAZON, AWS, 15, 100, 'An MQTT broker for millions of devices, with a certificate for each.', '$1 for a million messages and 8 cents for a million minutes of connection.', use => over(use.updates + use.calls, 0, 1, 1e6) + over(use.minutes, 0, 0.08, 1e6), 1.5, { by: 'aws', sla: 99.9, holds: ['mqtt'] }),
  s('livekit', 'LiveKit Cloud', 'live', 'api', 'livekit-simple.svg', 'edge', 20, 5, 'Rooms for sound and video calls over WebRTC. You can also run its open-source server yourself.', 'Free for 5,000 minutes a month, $50 with 150,000, then $0.50 for each 1,000.', use => (use.minutes <= 5000 ? 0 : 50 + over(use.minutes, 150000, 0.5, 1000)), 1.5, { short: 'LiveKit', by: 'livekit', holds: ['webrtc'] }),
  s('agora', 'Agora', 'live', 'api', 'agora-simple.svg', 'edge', 20, 5, 'Calls and live video with its own worldwide network.', '10,000 minutes a month are free, then $0.99 for 1,000 minutes of sound and $3.99 of HD video.', use => over(use.minutes, 10000, 3.99, 1000), 1.5, { by: 'agora', holds: ['webrtc'] }),
  s('cloudflare-turn', 'Cloudflare Realtime', 'live', 'api', 'cloudflare-simple.svg', 'edge', 10, 5, 'A relay (TURN) for the pairs that cannot reach each other directly, and a server for groups.', '1,000 GB a month are free, then 5 cents per GB.', use => over(use.gb, 1000, 0.05), 1, { short: 'Cloudflare TURN', by: 'cloudflare', holds: ['webrtc'] }),

  // Search, maps and AI
  s('algolia', 'Algolia', 'find', 'api', 'algolia-simple.svg', cities('ashburn oregon toronto sao-paulo london paris frankfurt mumbai singapore hong-kong tokyo sydney johannesburg'), 8, 100, 'Search as you type, with results in a few milliseconds.', 'Free for 10,000 searches a month, then 50 cents for each 1,000.', use => over(use.calls, 10000, 0.5, 1000), 0.8, { by: 'algolia' }),
  s('google-maps', 'Google Maps', 'find', 'api', 'googlemaps-simple.svg', 'edge', 90, 30, 'Maps, addresses and routes.', '10,000 maps a month are free, then $7 for each 1,000.', use => over(use.calls, 10000, 7, 1000), 0.8, { by: 'google' }),
  s('mapbox', 'Mapbox', 'find', 'api', 'mapbox-simple.svg', 'edge', 90, 30, 'Maps in your own style.', '50,000 maps a month are free, then $5 for each 1,000.', use => over(use.calls, 50000, 5, 1000), 0.8, { by: 'mapbox' }),
  s('ai-api', 'AI model API', 'find', 'api', undefined, cities('ashburn oregon dublin frankfurt singapore tokyo'), 2500, 10, 'A language model that someone else runs. An answer takes seconds, so show it word by word or do it in a worker.', 'By the length of question and answer: from 10 cents to $30 for 1,000 calls. Counted here as $3.', use => over(use.calls, 0, 3, 1000), 1),

  // Watching and measuring
  s('sentry', 'Sentry', 'watch', 'tool', 'sentry-simple.svg', cities('iowa frankfurt'), 0, 0, 'Collects errors from app and server, with the line that caused them.', 'Free for one person, $26 a month for a team.', () => 26, 0.2, { by: 'sentry' }),
  s('datadog', 'Datadog', 'watch', 'tool', 'datadog-simple.svg', cities('ashburn oregon frankfurt tokyo sydney'), 0, 0, 'Metrics, traces and logs of everything in one place.', '$15 a month for each server, and $31 more with traces.', use => 46 * Math.max(1, use.servers), 0.8, { by: 'datadog' }),
  s('newrelic', 'New Relic', 'watch', 'tool', 'newrelic-simple.svg', cities('chicago frankfurt'), 0, 0, 'Metrics, traces and logs, paid by data and people instead of servers.', '100 GB a month and one person are free.', free, 0.6, { by: 'newrelic' }),
  s('grafana-stack', 'Grafana Cloud', 'watch', 'tool', 'grafana-original.svg', CLOUDS, 0, 0, 'Dashboards over Prometheus, logs and traces, run for you.', 'Free to start, then $19 a month and use.', () => 19, 0.8, { by: 'grafana' }),
  s('betterstack', 'Better Stack', 'watch', 'tool', 'betterstack-simple.svg', 'edge', 0, 0, 'Asks your app every half minute whether it is alive, and phones you when it is not.', 'Free for a few checks, about $29 a month with phone calls.', () => 29, 0.1, { by: 'betterstack' }),
  s('posthog', 'PostHog', 'watch', 'tool', 'posthog-simple.svg', cities('ashburn frankfurt'), 0, 0, 'What people do in your app, replays of their visits, and feature flags.', 'A million events a month are free, then $50 for each million.', use => over(use.actions, 1e6, 50, 1e6), 0.4, { by: 'posthog' }),
  s('google-analytics', 'Google Analytics', 'watch', 'tool', 'googleanalytics-simple.svg', 'edge', 0, 0, 'Counts visits and where they come from. European users have to agree first.', 'Free.', free, 0.2, { by: 'google' }),

  // Building and secrets
  s('github-actions', 'GitHub Actions', 'ship', 'tool', 'githubactions-simple.svg', 'edge', 0, 0, 'Tests every change and puts it live.', '2,000 minutes a month are free for a private repository, then about half a cent for each.', free, 0.5, { by: 'github' }),
  s('aws-secrets', 'AWS Secrets Manager', 'ship', 'tool', AMAZON, AWS, 0, 0, 'Keeps passwords and keys out of your code, and changes them on a schedule.', '40 cents a month for each secret. Counted here for ten.', () => 4, 0.3, { short: 'AWS Secrets', by: 'aws' })
]
export const serviceById = new Map(SERVICES.map(service => [service.id, service]))
/** Of a CDN: how much of the traffic is the same for everybody and can wait in its store. */
export const DEFAULT_STORED = 0.2
/** GB of files, until you say how many. */
export const DEFAULT_KEPT = 50
