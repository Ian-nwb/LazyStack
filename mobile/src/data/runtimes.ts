/** How a server handles many requests at once. `slots` feeds the builder: requests one core can hold at a time (null = no fixed limit). */
export interface Runtime {
  name: string
  /** One line: what happens when requests arrive together. */
  model: string
  how: string
  limit: string
  tips: string[]
  services: string
  slots: number | null
  /** Where `slots` comes from. Shown in the builder. */
  slotsWhy?: string
}

export const RUNTIMES = {
  node: {
    name: 'Node.js event loop', model: 'One thread takes every request and never waits for the network.',
    how: 'Node runs your JavaScript on a single thread. While a request waits for a database or another service, the thread serves others, so one process can hold thousands of open requests. Only one of them runs JavaScript at any moment.',
    limit: 'CPU work. A 50 ms loop, a large JSON.parse or a synchronous file read stops every other request for that time. One process uses one core.',
    tips: ['Run one process per core: node:cluster, PM2, or one container per core.', 'Never use the *Sync functions while serving requests.', 'Start independent queries together with Promise.all instead of awaiting them one by one.', 'Move image, PDF and hashing work to worker_threads or a queue.', 'Reuse connections: one database pool per process, created at start.'],
    services: 'Starts fast and is small, so it suits many small services. Give each one its own pool, and set a timeout on every call to another service with AbortSignal.timeout.', slots: null
  },
} satisfies Record<string, Runtime>

export type RuntimeId = keyof typeof RUNTIMES
