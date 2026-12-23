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
  bun: {
    name: 'Bun event loop', model: 'One thread takes every request, on a faster HTTP server than Node\'s.',
    how: 'Bun works like Node: one JavaScript thread, and waiting costs nothing. Its HTTP server is native code, so less time goes into each request before your code runs.',
    limit: 'CPU work in JavaScript, as with Node. One process uses one core unless you start more.',
    tips: ['Start several processes on the same port with reusePort: true (Linux).', 'Check that your npm packages work on Bun before you commit to it, above all native ones.', 'Use the built-in SQL and SQLite clients before adding packages.', 'Keep slow CPU work in Workers.'],
    services: 'Quick to start and small in memory, which helps when services scale up and down often.', slots: null
  },
  deno: {
    name: 'Deno event loop', model: 'One thread takes every request; the HTTP server underneath is Rust.',
    how: 'Deno runs JavaScript on one thread, with the network handled by Rust code. Waiting is free and running code is not, the same as Node.',
    limit: 'CPU work in JavaScript. One process uses one core unless you run it in parallel.',
    tips: ['Use deno serve --parallel to use every core.', 'Grant only the permissions the service needs, such as --allow-net.', 'Lock dependencies with deno.lock.', 'Use Web Workers for heavy work.'],
    services: 'Permissions limit what a broken or hijacked service can reach, a good fit for small services.', slots: null
  },
  pyasync: {
    name: 'Python async (ASGI)', model: 'One thread per worker process; await frees it while you wait.',
    how: 'An ASGI server such as Uvicorn runs an event loop. Each await lets another request run. Python runs one thread of code at a time in a process, so you start several worker processes to use every core.',
    limit: 'A blocking call inside an async function, such as requests.get or a synchronous database driver, freezes the whole worker.',
    tips: ['Start about one worker per core: uvicorn main:app --workers 4.', 'Use async drivers inside async functions: asyncpg, httpx, redis.asyncio.', 'If a library is synchronous, call it from a thread pool.', 'Install uvloop for a faster event loop on Linux and macOS.', 'The database limit is workers × pool size. Count it before you raise either.'],
    services: 'Async pays off when a service mostly calls other services. Share one HTTP client per process and set its timeout.', slots: null
  },
  pysync: {
    name: 'Python sync (WSGI)', model: 'Each worker handles one request from start to finish.',
    how: 'A WSGI server such as Gunicorn starts several worker processes, optionally with threads. A worker is busy until its response is done, including the time it waits for the database.',
    limit: 'The number of workers. With 8 workers and 100 ms responses, the ninth request at the same moment waits.',
    tips: ['Start with 2 × cores + 1 workers, the figure Gunicorn suggests, then measure.', 'Add threads (gthread) when requests mostly wait: --threads 4.', 'Move email, exports and reports to Celery or RQ.', 'Never run the development server in production.', 'Look for repeated queries first. They cost more than Python does.'],
    services: 'A slow service behind this one uses up your workers quickly. Set short timeouts on every outgoing call.', slots: 3, slotsWhy: '2 × cores + 1 workers, as Gunicorn suggests'
  },
  go: {
    name: 'Go goroutines', model: 'Every request gets its own goroutine, spread over all cores.',
    how: 'Go starts a goroutine for each request. A goroutine begins with a few kilobytes of memory, so tens of thousands are fine. The scheduler moves them across every core and parks them while they wait.',
    limit: 'Memory and what is behind you. Nothing stops 50,000 goroutines from all asking the database at once.',
    tips: ['Pass context.Context everywhere, so work stops when the client leaves.', 'Set SetMaxOpenConns on sql.DB; the default has no limit.', 'Set ReadTimeout and WriteTimeout on http.Server; the defaults have none.', 'Run tests with -race.', 'Profile with pprof before you optimise.'],
    services: 'One small static binary that starts in milliseconds and uses every core: the common choice for microservices, with first-class gRPC.', slots: null
  },
  rust: {
    name: 'Rust async (Tokio)', model: 'Light tasks on one thread per core, with no garbage collector.',
    how: 'Tokio runs one worker thread per core and moves tasks between them. A task takes a few hundred bytes and gives up its thread at each .await. Without garbage collection, slow requests stay close to the typical one.',
    limit: 'Blocking code inside a task, and holding a lock across an .await.',
    tips: ['Always measure a --release build. Debug builds are many times slower.', 'Put blocking or heavy work in tokio::task::spawn_blocking.', 'Share a pool such as sqlx::PgPool through the app state.', 'Add timeouts and limits with tower layers where your framework supports them.', 'Use a multi-stage Dockerfile; compiling needs far more than running.'],
    services: 'Small binaries and low, steady memory. Best for the few services that carry most of the traffic; compile times slow down the rest.', slots: null
  },
  jvm: {
    name: 'JVM thread pool', model: 'Each request holds one thread until it is done.',
    how: 'The server keeps a pool of threads, 200 by default in Spring Boot\'s Tomcat, and uses one per request. With virtual threads (Java 21 and later) a waiting request costs almost nothing.',
    limit: 'The pool. 200 requests that each wait 1 second for something allow only 200 requests per second.',
    tips: ['Turn on virtual threads when requests mostly wait: spring.threads.virtual.enabled=true.', 'Keep the connection pool small; HikariCP starts at 10 for a reason.', 'Set the heap from the container limit with -XX:MaxRAMPercentage=75.', 'Warm up before you measure. The JVM gets faster after thousands of calls.', 'Give containers a readiness check; starting takes seconds.'],
    services: 'Rich tooling for resilience, tracing and gRPC. Each service costs a few hundred megabytes, so prefer fewer, larger ones.', slots: 200, slotsWhy: 'Tomcat\'s default of 200 threads per instance'
  },
  jvmasync: {
    name: 'JVM event loop', model: 'A few threads handle all requests and must never block.',
    how: 'Netty-style servers use about one or two event-loop threads per core. Handlers return a future or suspend instead of waiting, so a few threads hold thousands of requests.',
    limit: 'One blocking call on an event-loop thread stalls many requests at once.',
    tips: ['Use reactive or suspending drivers, not plain JDBC, on the event loop.', 'Move blocking work to a worker pool or a virtual thread.', 'Warm up before you measure.', 'Try a GraalVM native image when start time matters more than peak speed.'],
    services: 'Good for gateways and services that mostly call others. Native images start in well under a second.', slots: null
  },
  dotnet: {
    name: '.NET async thread pool', model: 'await frees the thread; the pool grows when needed.',
    how: 'ASP.NET Core runs requests on a shared thread pool. While an await is waiting, its thread serves another request. Kestrel, the built-in server, uses every core.',
    limit: 'Blocking with .Result or .Wait() ties up threads until the pool runs dry.',
    tips: ['Use async all the way down, and never call .Result on a task.', 'Create HTTP clients with IHttpClientFactory.', 'Add AsNoTracking() to read-only EF Core queries.', 'Publish in Release mode before you measure.', 'Accept a CancellationToken and pass it on.'],
    services: 'Fast, with built-in health checks, gRPC and OpenTelemetry. Containers of about 100 MB are normal.', slots: null
  },
  php: {
    name: 'PHP-FPM workers', model: 'A pool of processes; each one handles one request, then starts fresh.',
    how: 'PHP-FPM keeps a set of worker processes. Each request takes one worker, builds the app from zero and throws it away after. Nothing leaks between requests, and nothing is remembered.',
    limit: 'pm.max_children. When every worker is busy, new requests wait in a queue.',
    tips: ['Turn on OPcache; it is the biggest single gain.', 'Set pm.max_children to free memory ÷ memory per worker.', 'Keep an app booted between requests with FrankenPHP, Swoole or RoadRunner.', 'Send slow work to a queue worker.', 'Run composer install --no-dev -o for production.'],
    services: 'Each instance needs a web server and FPM, or FrankenPHP, which is both. Outgoing calls block a worker, so keep timeouts short.', slots: 5, slotsWhy: 'an assumed 5 PHP-FPM workers per core; yours is pm.max_children'
  },
  ruby: {
    name: 'Ruby threads (Puma)', model: 'Several processes with a few threads each.',
    how: 'Puma runs worker processes, each with a few threads. Ruby runs one thread at a time per process, but a waiting thread lets the others go on.',
    limit: 'Workers × threads is the most requests in progress at once.',
    tips: ['Run about one Puma worker per core and 3 to 5 threads.', 'Turn on YJIT.', 'Make the database pool at least as large as the thread count.', 'Move slow work to Sidekiq or Solid Queue.', 'Use jemalloc to keep memory in check.'],
    services: 'Ruby processes are large, so a few well-sized services work better than many tiny ones.', slots: 3, slotsWhy: 'one worker per core with 3 threads, the Rails default'
  },
  beam: {
    name: 'BEAM processes', model: 'A tiny isolated process per request, shared fairly between cores.',
    how: 'The Erlang virtual machine gives every request its own process of a few kilobytes. It switches between them by itself, so one heavy request cannot starve the rest, and a crash stays inside its process.',
    limit: 'Raw calculation is slow. Long CPU work belongs elsewhere.',
    tips: ['Let processes crash and be restarted by a supervisor.', 'Do not send all traffic through one GenServer; it handles one message at a time.', 'Use ETS for data that many processes read.', 'Millions of open WebSockets are realistic; plan memory per connection.'],
    services: 'Nodes can talk to each other directly, so you may need fewer services and no message broker.', slots: null
  },
  swift: {
    name: 'Swift concurrency on NIO', model: 'async/await on a small pool of event-loop threads.',
    how: 'SwiftNIO runs event loops, about one per core. async functions release their thread while they wait. Memory is freed by reference counting, without garbage collection pauses.',
    limit: 'Blocking calls on an event loop, and heavy reference counting in hot code.',
    tips: ['Build with -c release before you measure.', 'Use the async database drivers.', 'Protect shared state with actors.', 'Deploy on the slim Swift runtime image.'],
    services: 'Low memory and quick start. A good fit when your apps are already in Swift.', slots: null
  },
  dart: {
    name: 'Dart isolate', model: 'One event loop per isolate; isolates share nothing.',
    how: 'Dart runs code on one thread per isolate, much like Node. For more cores, start several isolates that listen on the same port with shared: true.',
    limit: 'CPU work in the main isolate stops every request there.',
    tips: ['Compile with dart compile exe for quick start and low memory.', 'Start one isolate per core.', 'Use Isolate.run for heavy work.', 'Share model classes with your Flutter app through a package.'],
    services: 'Compiled binaries are small and start fast. Few ready-made libraries for tracing and brokers, so check first.', slots: null
  },
  native: {
    name: 'Native event loop', model: 'Compiled code with one event loop per core.',
    how: 'The server compiles to machine code and usually runs one event loop per core. Very little time goes into the framework itself.',
    limit: 'Your own blocking code, and memory safety, which is up to you in C and C++.',
    tips: ['Measure a release build with optimisation turned on.', 'Run the sanitizers in CI for C and C++.', 'Set the number of threads to the number of cores.', 'Put a reverse proxy in front for TLS and slow clients.'],
    services: 'Tiny and fast, but you build tracing, retries and health checks yourself more often.', slots: null
  },
  fiber: {
    name: 'Fibers', model: 'Light fibers take turns, normally on one core.',
    how: 'Each request runs in a fiber, a very light thread that gives way while it waits. By default the fibers share one thread, so one process uses one core.',
    limit: 'CPU work holds up the other fibers.',
    tips: ['Start one process per core on the same port with reuse_port.', 'Build with --release before you measure.', 'Set the database pool size in the connection URL.'],
    services: 'Small binaries with little memory. Check that a client library exists for your broker and tracing.', slots: null
  },
  lightthread: {
    name: 'Green threads', model: 'A light thread per request, on as many cores as you allow.',
    how: 'The runtime gives every request a light thread and parks it while it waits, so plain, blocking-looking code still handles many requests.',
    limit: 'Garbage collection pauses when much live data is kept in memory.',
    tips: ['Turn on the threaded runtime and set the core count (+RTS -N for GHC).', 'Compile with optimisation on.', 'Use a connection pool such as hasql-pool or resource-pool.'],
    services: 'Strong types help keep contracts between services honest. Builds are slow, so cache them in CI.', slots: null
  },
  lwt: {
    name: 'OCaml promises (Lwt)', model: 'One thread; promises let other requests run while one waits.',
    how: 'Lwt gives cooperative concurrency on one core: a request that waits hands over to the next one.',
    limit: 'One process uses one core, and a long calculation blocks everyone.',
    tips: ['Run one process per core behind a proxy.', 'Build with the release profile.', 'Use Caqti\'s pool for the database.'],
    services: 'Small, quick binaries. Good for focused services with tricky logic.', slots: null
  },
  openresty: {
    name: 'NGINX workers with Lua', model: 'Lua coroutines inside NGINX\'s event loop, one worker per core.',
    how: 'OpenResty runs your Lua in NGINX itself. A coroutine per request gives way at every cosocket call, so code reads as blocking but is not.',
    limit: 'Any library that does its own blocking I/O stops the whole NGINX worker.',
    tips: ['Use the lua-resty-* libraries, which do not block.', 'Turn lua_code_cache on in production.', 'Keep shared counters in lua_shared_dict.', 'Reuse connections with set_keepalive.'],
    services: 'Excellent as a gateway in front of other services: routing, auth and rate limits in one place.', slots: null
  },
  single: {
    name: 'Single thread', model: 'One request at a time.',
    how: 'The process answers one request and then takes the next. While it works, everyone else waits.',
    limit: 'Everything. A 200 ms request allows 5 requests per second.',
    tips: ['Run several copies behind a load balancer.', 'Load models and data once, at start.', 'Send long jobs to a queue and return at once.', 'Cache answers that repeat.'],
    services: 'Keep it as one small service behind a queue or a cache, so its speed does not decide the speed of the rest.', slots: 1, slotsWhy: 'one request at a time per process'
  },
  perl: {
    name: 'Perl prefork', model: 'Worker processes, each with its own event loop.',
    how: 'Hypnotoad, the production server, starts several worker processes. Each one has an event loop that can hold many connections if your code does not block.',
    limit: 'A blocking database call holds its worker.',
    tips: ['Use Hypnotoad for production, not the development server.', 'Use the non-blocking Mojo::Pg helpers.', 'Set workers to about the number of cores.'],
    services: 'Fine for small internal services. Reload without downtime by starting Hypnotoad again.', slots: null
  },
  edge: {
    name: 'Edge isolates', model: 'The provider starts a copy near each user and scales it for you.',
    how: 'Your code runs in light V8 isolates in many cities. There is no server to size: each request goes to an isolate that is free or a new one.',
    limit: 'CPU time and memory per request are capped, and there is no lasting local state.',
    tips: ['Use a database that works over HTTP or a connection pooler.', 'Cache with the Cache API close to the user.', 'Check the CPU-time limit of your plan.', 'Keep the bundle small.'],
    services: 'Each Worker is a service already. Call another directly with a service binding instead of over the internet.', slots: null
  },
  browser: {
    name: 'Runs in the browser', model: 'Each visitor\'s device does the work; the server only sends files.',
    how: 'The build gives you static files. A CDN or proxy sends them, and the visitor\'s phone or laptop runs the code. More visitors hardly change your server load; the requests to your API do.',
    limit: 'The download and the visitor\'s device. Large bundles hurt slow phones most.',
    tips: ['Split code by route and load heavy parts late.', 'Serve hashed files with a one-year cache.', 'Compress images and set their width and height.', 'Measure LCP, INP and CLS on a real mid-range phone.', 'Never put a secret in frontend code; everyone can read it.'],
    services: 'Call one API gateway or backend-for-frontend instead of ten services from the browser.', slots: null
  },
  static: {
    name: 'Static files', model: 'Pages are built once and served as files.',
    how: 'All pages are made at build time. A CDN can serve them from memory near the reader, so there is no application code to slow down or crash.',
    limit: 'Build time grows with the number of pages, and content is as old as the last build.',
    tips: ['Put it on a CDN, and purge the cache when you deploy.', 'Rebuild from a webhook when content changes.', 'Send comments, search and forms to a separate service.'],
    services: 'Keep docs and marketing here, apart from the app, so they stay up when the app does not.', slots: null
  },
  device: {
    name: 'Runs on the device', model: 'Every user brings their own processor; your API carries the shared load.',
    how: 'The app is installed on the user\'s device. The main thread draws the screen and other work must stay off it. What you scale on the server is only the API it calls.',
    limit: 'The main thread: anything over 16 ms drops a frame at 60 frames per second.',
    tips: ['Keep network, files and parsing off the main thread.', 'Make it work offline: store locally and sync later.', 'Retry with growing pauses so a server restart does not bring every client back at once.', 'Old versions live for years, so never break an API they use.'],
    services: 'Give the app one API address. A gateway behind it can split into services without an app update.', slots: null
  },
  job: {
    name: 'Worker or script', model: 'Runs jobs, not web requests.',
    how: 'It takes work from a queue, a schedule or the command line. Speed is counted in jobs per second, and running more copies gives more speed.',
    limit: 'How fast the queue and the database can keep up.',
    tips: ['Make each job safe to run twice.', 'Limit retries and keep failed jobs where you can see them.', 'Finish the current job when asked to stop (SIGTERM).', 'Watch the queue length; it is the best sign that you need more workers.'],
    services: 'Put a queue between the API and the worker. The API stays fast and the worker scales by itself.', slots: null
  },
  hosted: {
    name: 'Hosted platform', model: 'The provider runs and scales it.',
    how: 'Your code runs on the provider\'s servers, within the limits of your plan.',
    limit: 'Plan quotas and execution time limits.',
    tips: ['Read the quota page before you design around it.', 'Keep a copy of your code and data outside the platform.', 'Move long jobs elsewhere.'],
    services: 'Treat it as one service with an HTTP API, so you can replace it later.', slots: null
  },
  basic: {
    name: 'Simple HTTP server', model: 'A basic server from the standard library; check how it handles parallel requests.',
    how: 'The server is small and close to the language\'s own library. It is good for learning and internal tools, and has had less testing under heavy load than the big frameworks.',
    limit: 'Few safeguards for slow clients, large bodies and many open connections.',
    tips: ['Put NGINX or Caddy in front for TLS, timeouts and size limits.', 'Load-test it yourself; there are few public results.', 'Run several copies instead of one large one.'],
    services: 'Keep it behind a gateway, and give it one small job.', slots: null
  }
} satisfies Record<string, Runtime>

export type RuntimeId = keyof typeof RUNTIMES
