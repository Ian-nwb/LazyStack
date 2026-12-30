/**
 * How users talk to an app. A group of users has one way to ask, perhaps one way to hear about news, a format for the
 * data and a version of HTTP. The figures compare each with one plain REST request. They are rules of thumb; where
 * somebody measured one, `why` says who.
 */
import { TECH_CATALOG } from '../../data/frameworks'

export type ApiId = 'rest' | 'graphql' | 'grpc' | 'link'
export type LiveId = 'none' | 'websocket' | 'socketio' | 'signalr' | 'sse' | 'subscriptions' | 'longpoll' | 'poll' | 'mqtt' | 'nats' | 'webrtc'
export type FormatId = 'json' | 'protobuf' | 'msgpack'
export type HttpId = 'h1' | 'h2' | 'h3'

export interface Api {
  id: ApiId; name: string; about: string
  /** An action that takes `n` REST requests takes this many calls here, in so many rounds one after another. */
  calls: (n: number) => number
  rounds: (n: number) => number
  /** The framework's time for one call, and for each REST request's worth of data in it. */
  head: number
  part: number
  /** Size of the same data. */
  size: number
  why: string
}
const together = (n: number) => Math.min(Math.max(1, n), 2)
const one = (n: number) => Math.min(1, n)
export const APIS: Record<ApiId, Api> = {
  rest: { id: 'rest', name: 'REST', about: 'One address for each thing, such as /orders. Easy to test and to cache, but one screen often needs several requests.', calls: n => n, rounds: together, head: 1, part: 0, size: 1, why: 'The first request of an action comes alone, and its other requests follow at the same time.' },
  graphql: { id: 'graphql', name: 'GraphQL', about: 'The app asks for exactly the fields of a screen, all in one query. The server does more work for it.', calls: one, rounds: () => 1, head: 1, part: 1, size: 0.6, why: 'In a public Node benchmark the same data took about twice the processor time: Express answered 4,989 a second with REST and 2,116 with Apollo Server, Fastify 8,247 and 4,400 with Mercurius (github.com/benawad/node-graphql-benchmarks).' },
  grpc: { id: 'grpc', name: 'gRPC', about: 'Typed calls in a small binary format over HTTP/2. Made for services and mobile apps; a browser needs gRPC-Web in between.', calls: n => n, rounds: together, head: 1, part: 0, size: 1, why: 'It counts like REST, with Protocol Buffers instead of JSON.' },
  link: { id: 'link', name: 'Over the live link', about: 'Everything goes as messages over the connection that is open anyway, so no action needs a new request.', calls: one, rounds: () => 1, head: 0.3, part: 0, size: 1, why: 'A message has no HTTP headers and no routing. That it costs a third of a request is an assumption.' }
}

export interface Live {
  id: LiveId; name: string; short: string; about: string
  /** Users can send over it too. */
  both: boolean
  /** A connection, or a request, stays open. */
  open: boolean
  /** Work to send one update to one person, in plain requests. */
  push: number
  /** Memory the server keeps for each connection, in KB. */
  kb: number
}
const l = (id: LiveId, name: string, about: string, both: boolean, open: boolean, push: number, kb: number, short = name): Live => ({ id, name, short, about, both, open, push, kb })
/** Memory: ws in Node needs about 30 KB for a connection and Socket.IO twice that; websockets in Python 64 KB with compression and 14 KB without. */
export const LIVES: Record<LiveId, Live> = {
  none: l('none', 'None', 'Users see something new when they ask for it, such as when they open the page again.', false, false, 0, 0, ''),
  websocket: l('websocket', 'WebSocket', 'One connection that stays open, for messages both ways. For chat, games and editing together.', true, true, 0.15, 30),
  socketio: l('socketio', 'Socket.IO', 'WebSocket with rooms, reconnecting and a fallback to long polling built in. Both sides need its library.', true, true, 0.25, 60),
  signalr: l('signalr', 'SignalR', 'Microsoft’s take on the same idea. It chooses WebSocket, SSE or long polling by itself. The server is .NET.', true, true, 0.25, 50),
  sse: l('sse', 'Server-Sent Events', 'An answer that never ends: the server adds a line whenever there is news. One way only, over normal HTTP, and browsers reconnect by themselves.', false, true, 0.15, 25, 'SSE'),
  subscriptions: l('subscriptions', 'GraphQL Subscriptions', 'The app subscribes to changes in GraphQL and gets them over WebSocket or SSE. The server works out the answer again for each listener.', false, true, 1, 50, 'Subscriptions'),
  longpoll: l('longpoll', 'Long Polling', 'The server holds a request until there is news, and the app asks again after each answer. It works everywhere, even through old proxies.', false, true, 1, 25),
  poll: l('poll', 'Polling', 'The app asks again every few seconds, whether there is news or not. The simplest way, and the most requests.', false, false, 0, 0),
  mqtt: l('mqtt', 'MQTT', 'Very small messages through a broker, made for sensors and weak connections. The broker can deliver later to those who were away.', true, true, 0.1, 10),
  nats: l('nats', 'NATS', 'Quick messages by subject, through a NATS server. Common between services; browsers reach it over WebSocket.', true, true, 0.1, 20),
  webrtc: l('webrtc', 'WebRTC', 'Sound, video and data straight from one user to another. Your server only introduces them, and some pairs need a relay (TURN).', false, true, 0, 30)
}

export interface Format { id: FormatId; name: string; about: string; /** Size as sent, and the time to write it, next to JSON. */ size: number; pack: number }
export const FORMATS: Record<FormatId, Format> = {
  json: { id: 'json', name: 'JSON', about: 'Text that people can read, and that every language and tool knows.', size: 1, pack: 1 },
  protobuf: { id: 'protobuf', name: 'Protocol Buffers', about: 'A small binary format with a schema that both sides share. Quick, but you cannot read it by eye.', size: 0.6, pack: 0.3 },
  msgpack: { id: 'msgpack', name: 'MessagePack', about: 'The data of JSON in binary form. It needs no schema and is a little smaller.', size: 0.85, pack: 0.7 }
}
export interface Http { id: HttpId; name: string; about: string; /** Round trips to connect: TCP and TLS 1.3, or QUIC with both in one. */ trips: number; /** KB of headers for each request. */ headers: number }
export const HTTPS: Record<HttpId, Http> = {
  h1: { id: 'h1', name: 'HTTP/1.1', about: 'One request at a time on each connection, so a browser opens up to six. Every request carries all its headers.', trips: 2, headers: 0.8 },
  h2: { id: 'h2', name: 'HTTP/2', about: 'Many requests share one connection, and repeated headers shrink to almost nothing. The usual one today.', trips: 2, headers: 0.1 },
  h3: { id: 'h3', name: 'HTTP/3', about: 'Runs over QUIC. Connecting takes one round trip less, and a lost packet holds up only its own request, which helps on mobile networks.', trips: 1, headers: 0.1 }
}
/** Time to write 1 KB of JSON on the reference core, in ms. */
export const PACK_MS = 0.008
/** Someone who stays online connects again about every ten minutes, and a held request is asked again after 30 seconds without news. */
export const RECONNECT_S = 600
export const HOLD_S = 30
export const DEFAULT_MINUTES = 30
export const DEFAULT_UPDATES = 6
export const DEFAULT_EVERY = 5

/** Databases, brokers and services from the catalog that hold the open connections instead of your app. */
export const HOLDERS: Partial<Record<string, LiveId[]>> = { mosquitto: ['mqtt'], rabbitmq: ['mqtt'], nats: ['nats'], supabase: ['websocket'], 'supabase-local': ['websocket'], firebase: ['websocket', 'sse'], convex: ['websocket'], appwrite: ['websocket'], pocketbase: ['sse'] }
/** What passes messages on between copies of an app. */
export const PUBSUB = new Set(['redis', 'valkey', 'dragonfly', 'nats', 'rabbitmq', 'kafka', 'redpanda', 'mosquitto', 'upstash'])

// ---------------------------------------------------------------- what a backend needs for it
type Need = 'graphql' | 'grpc' | 'websocket' | 'socketio' | 'sse' | 'subscriptions' | 'mqtt' | 'nats' | 'webrtc'
type Tools = Partial<Record<Need, string>>
/** Nothing has to be added: the framework has it, or an answer that stays open is all it takes. */
const IN = 'built in'
const PLAIN = 'plain'
const LANGUAGES: Array<[RegExp, Tools]> = [
  [/^(js|typescript|javascript|node|deno|bun)/i, { graphql: 'GraphQL Yoga or Apollo Server', grpc: '@grpc/grpc-js', websocket: 'ws', socketio: 'socket.io', sse: PLAIN, subscriptions: 'graphql-ws', mqtt: 'MQTT.js', nats: '@nats-io/transport-node', webrtc: 'mediasoup' }],
  [/^python/i, { graphql: 'Strawberry', grpc: 'grpcio', websocket: 'websockets', socketio: 'python-socketio', sse: 'sse-starlette', subscriptions: 'Strawberry', mqtt: 'paho-mqtt', nats: 'nats-py', webrtc: 'aiortc' }],
  [/^go$/i, { graphql: 'gqlgen', grpc: 'grpc-go', websocket: 'coder/websocket', socketio: 'zishang520/socket.io', sse: PLAIN, subscriptions: 'gqlgen', mqtt: 'paho.mqtt.golang', nats: 'nats.go', webrtc: 'pion/webrtc' }],
  [/^rust/i, { graphql: 'async-graphql', grpc: 'tonic', websocket: 'tokio-tungstenite', socketio: 'socketioxide', subscriptions: 'async-graphql', mqtt: 'rumqttc', nats: 'async-nats', webrtc: 'webrtc-rs' }],
  [/^kotlin/i, { graphql: 'GraphQL Kotlin', grpc: 'grpc-java', socketio: 'netty-socketio', mqtt: 'Eclipse Paho', nats: 'nats.java' }],
  [/^(java|groovy)$/i, { graphql: 'GraphQL Java', grpc: 'grpc-java', socketio: 'netty-socketio', mqtt: 'Eclipse Paho', nats: 'nats.java' }],
  [/^scala/i, { graphql: 'Caliban', grpc: 'grpc-java', nats: 'nats.java' }],
  [/^(c#|f#|visual basic)/i, { graphql: 'Hot Chocolate', grpc: 'grpc-dotnet', websocket: IN, sse: IN, subscriptions: 'Hot Chocolate', mqtt: 'MQTTnet', nats: 'NATS.Net' }],
  [/^php/i, { graphql: 'webonyx/graphql-php', websocket: 'Ratchet', mqtt: 'php-mqtt/client' }],
  [/^ruby/i, { graphql: 'graphql-ruby', websocket: 'faye-websocket', mqtt: 'ruby-mqtt', nats: 'nats-pure' }],
  [/^elixir/i, { graphql: 'Absinthe', grpc: 'elixir-grpc', subscriptions: 'Absinthe', mqtt: 'emqtt', nats: 'Gnat' }],
  [/^swift/i, { graphql: 'Graphiti', grpc: 'grpc-swift' }], [/^haskell/i, { graphql: 'Morpheus GraphQL' }]
]
const FRAMEWORKS: Array<[RegExp, Tools]> = [
  [/^ts-fastify/, { graphql: 'Mercurius', websocket: '@fastify/websocket', subscriptions: 'Mercurius' }],
  [/^ts-nestjs/, { graphql: '@nestjs/graphql', grpc: '@nestjs/microservices', websocket: '@nestjs/websockets', socketio: '@nestjs/platform-socket.io', sse: IN, subscriptions: '@nestjs/graphql', mqtt: '@nestjs/microservices', nats: '@nestjs/microservices' }],
  [/^ts-hono/, { graphql: '@hono/graphql-server', websocket: IN, sse: IN }], [/^ts-elysia/, { graphql: '@elysiajs/graphql-yoga', websocket: IN }], [/^ts-adonis/, { sse: '@adonisjs/transmit' }], [/^(bun-native|deno-native|deno-fresh)/, { websocket: IN }],
  [/^node-hapi/, { websocket: '@hapi/nes' }], [/^node-feathers/, { socketio: '@feathersjs/socketio' }], [/^node-sails/, { socketio: IN }], [/^goose-plod/, { websocket: IN }], [/^ts-midway/, { websocket: '@midwayjs/ws' }], [/^(node-nitro|fullstack-nuxt)/, { websocket: 'crossws' }],
  [/^(fullstack-nextjs|nextjs-trpc|blitz|node-payload)/, { websocket: 'a small server of its own, because route handlers cannot take over a connection' }],
  [/^(python-fastapi|python-starlette|python-litestar|python-sanic|python-quart|python-aiohttp|python-tornado|python-falcon|python-robyn)/, { websocket: IN }],
  [/^python-django/, { graphql: 'Strawberry or Graphene', websocket: 'Django Channels', sse: 'django-eventstream', subscriptions: 'Strawberry with Django Channels' }], [/^python-flask/, { websocket: 'Flask-Sock', socketio: 'Flask-SocketIO' }],
  [/laravel/, { graphql: 'Lighthouse', websocket: 'Laravel Reverb', subscriptions: 'Lighthouse' }], [/^php-symfony/, { graphql: 'API Platform', sse: 'Mercure' }], [/^ruby-rails/, { websocket: IN, subscriptions: 'graphql-ruby' }],
  [/spring/, { graphql: 'Spring for GraphQL', grpc: 'Spring gRPC', websocket: IN, sse: IN, subscriptions: 'Spring for GraphQL' }], [/^java-quarkus/, { graphql: 'SmallRye GraphQL', grpc: IN, websocket: IN, sse: IN, subscriptions: 'SmallRye GraphQL' }],
  [/micronaut|^java-vertx|^java-jakarta/, { websocket: IN, sse: IN }], [/^java-javalin/, { websocket: IN, sse: IN }], [/^kotlin-ktor/, { websocket: IN, sse: IN }],
  [/^elixir-phoenix/, { websocket: IN, sse: IN }], [/^erlang-cowboy/, { websocket: IN, sse: IN }], [/^go-fiber/, { websocket: 'gofiber/contrib/websocket' }], [/^go-hertz/, { websocket: 'hertz-contrib/websocket', sse: 'hertz-contrib/sse' }], [/^go-(kitex|kratos)/, { grpc: IN }],
  [/^rust-(axum|warp|poem|salvo)/, { websocket: IN, sse: IN }], [/^rust-loco/, { websocket: 'socketioxide', sse: IN }], [/^rust-actix/, { websocket: 'actix-ws', sse: 'actix-web-lab' }], [/^rust-rocket/, { websocket: 'rocket_ws', sse: IN }],
  [/^swift-vapor/, { websocket: IN }], [/^swift-hummingbird/, { websocket: 'hummingbird-websocket' }], [/^ocaml-dream/, { graphql: IN, websocket: IN }], [/^crystal-kemal|^nim-happyx|^cpp-drogon|^cpp-crow/, { websocket: IN }],
  [/^cloudflare-workers/, { websocket: 'a Durable Object' }]
]
const techs = new Map(TECH_CATALOG.map(tech => [tech.id, tech]))
const isDotnet = (ref: string) => /^(c#|f#|visual basic)/i.test(techs.get(ref)?.language ?? '')
/** What to add to this backend for a way to talk, as a sentence about `name`. */
export function toolFor(ref: string, name: string, what: ApiId | LiveId): string {
  if (what === 'rest' || what === 'link' || what === 'none' || what === 'poll' || what === 'longpoll') return ''
  if (what === 'signalr') return isDotnet(ref) ? `${name} has SignalR built in.` : `A SignalR server is written in .NET. In ${name}, Socket.IO or a plain WebSocket does the same.`
  const own = FRAMEWORKS.find(([re]) => re.test(ref))?.[1][what]
  const tool = own ?? LANGUAGES.find(([re]) => re.test(techs.get(ref)?.language ?? ''))?.[1][what]
  const thing = what === 'graphql' || what === 'grpc' ? APIS[what].name : LIVES[what].name
  if (!tool) return `Look for a ${thing} library for ${techs.get(ref)?.language || name}.`
  return tool === PLAIN ? `${name} needs no library for ${thing}: it keeps the answer open and writes to it.` : tool === IN ? `${name} has ${thing} built in.` : `For ${thing}, ${name} needs ${tool}.`
}
/** The name for a group's way to talk: "REST + WebSocket". */
export const talkName = (api: Api, live: Live) => (api.id === 'link' ? live.short : [api.name, live.short].filter(Boolean).join(' + '))
