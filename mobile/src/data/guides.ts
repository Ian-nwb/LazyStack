/** Short lessons. `do` is a list of steps or rules, `table` rows are label and text. */
export interface Section { h: string; p?: string[]; do?: string[]; table?: [string, string][]; code?: string }
export interface Guide { id: string; title: string; lead: string; group: 'This app' | 'Speed' | 'Architecture' | 'Running it' | 'LazyStack'; sections: Section[]; related?: string[] }

export const GUIDES: Guide[] = [
  {
    id: 'pocket', title: 'How this app works', group: 'This app', lead: 'Look something up, compare speeds, or build a stack and see how far it gets.',
    sections: [
      { h: 'The four tabs', table: [['Library', 'A numbered page for every framework, database and proxy: its history, strengths and weak spots, stats, relatives, tips and starter code. Sort them by year or speed. Layouts and testing tools are there too.'], ['Performance', 'Rank them by capacity, response time, concurrency and more.'], ['Guides', 'Short lessons, such as caching or queues.'], ['Build', 'Put a stack together and see how much it can carry, what it costs and what to improve.']] },
      { h: 'Build a stack', do: ['Tap Add part and choose a backend, then a database. Each part links itself to the right place. Or start from a template with the folder button.', 'Set your traffic. Type the exact number of users a day, or slide for a rough one. Switch to Requests/s if you know that number.', 'Tap Where will it run and choose a host and a city. For a machine of your own, choose Custom server and set its cores and RAM.', 'Tap the users to set what they do and how they talk to your app.', 'Read the numbers at the bottom: how much it can carry, and p50, p95 and p99. Tap them for the full estimate.', 'Clear all, at the top right, starts over. Undo brings everything back.'] },
      { h: 'Your users', p: ['A group of users is yours to describe. Tap it, or add another one from Add part. The examples in it, such as students or staff, only fill in the fields.'], table: [['Who they are', 'How many, what each one does in a day, the size of an answer, their city, network and device.'], ['Protocols', 'REST, GraphQL or gRPC for requests. WebSocket, Socket.IO, Server-Sent Events, Long Polling, MQTT and others for live updates. JSON or Protocol Buffers. HTTP/1.1, 2 or 3. Below that you see what your stack needs for it.'], ['What they feel', 'p50, p95 and p99 for this group, and every other protocol beside it, on any network. Tap a row to use it.']] },
      { h: 'CDN and services', p: ['Under Add part you find CDNs, load balancers, file storage, sign-in, e-mail, payments, live messaging, search and monitoring. Each one links itself, and its price goes into the cost.', 'Tap one to choose its city. It starts in the one closest to your app, and a CDN starts close to every user. You also set how many requests use it, how long it takes, and how much a CDN keeps.'] },
      { h: 'On the canvas', table: [['Move a part', 'Drag it.'], ['Look around', 'Drag the background with one finger, zoom with two.'], ['Link two parts', 'Drag from the dot under a part to another one. Or tap the dot, then the other part.'], ['Change a part', 'Tap it to set copies, cores, its name and its own host.'], ['Users and networks', 'The label above a group says how it talks to your app. Networks such as 4G, Wi-Fi or a mix stand between the users and the rest.'], ['Conditions', 'The dashed boxes, such as a sale day or power cuts. They need no links; tap one to see what it does to your stack.'], ['Change a link', 'Tap it to set queries for each request, or its share of the traffic.'], ['Colours', 'Amber is over 70% busy. Red is more than it can take.'], ['Mistakes', 'Undo is at the top, also after Clear all.']] },
      { h: 'Where it runs', p: ['Pick a city for your users and one for your servers, and the way between them counts in every number. A message to another continent and back takes 150 to 300 ms, more than most stacks need for the answer itself.', 'Delays between 40 cities are the ones Microsoft measured between its data centres in 2026. Others are worked out from the distance.'], do: ['Production shows only hosts that promise at least 99.9% uptime.', 'Set everything up for production puts your whole stack at one of five providers, with hosted databases and second copies, so you can compare price and uptime.', 'Tap one part to run it somewhere else, such as a database at a provider that looks after it.'] },
      { h: 'The estimate', table: [['Speed', 'What it can carry, p50, p95 and p99, every step of a request with its time, the busiest part, and fixes you can apply with one tap. Auto-size adds copies and cores until nothing is over 70% busy.'], ['Traffic', 'Who sends it, how users become requests, and the mix of reads and writes.'], ['Hosting', 'Cost, uptime, a check whether it is ready for production, and the servers and memory you need.'], ['Devices', 'How long each group of users waits for the first screen on its network.'], ['Plan', 'Your goals, what your conditions do, time to build, advice, and a comparison with a saved stack.']] },
      { h: 'What the words mean', table: [['Requests/s', 'How many requests arrive each second at the busiest time.'], ['p50', 'Half of the answers are quicker than this.'], ['p95 and p99', '95 of 100, or 99 of 100, are quicker than this.'], ['Copies', 'The same app running several times to share the work.'], ['Cold start', 'The extra wait when a serverless host has to start your code first.'], ['Uptime', 'The share of the year in which everything works.']] },
      { h: 'How far to trust it', p: ['Measured means a public benchmark ran it. Published means its makers or users reported it. Borrowed comes from a related framework. Assumed is a guess. Prices, memory, uptime, networks, services, protocols and build time are always rough.', 'Use it to compare ideas and find the weak part early. Then test your own app and type in your real numbers: tap a part and fill in its requests per second.'] },
      { h: 'Take it with you', do: ['Share gives you a command. Run it on your computer and LazyStack makes the whole project.', 'You can also save a report, a diagram, a load test for k6, a Docker Compose file or a project file.', 'Everything works offline, and your stacks stay on this phone.'] }
    ], related: ['latency', 'live', 'load-testing', 'lazystack-start']
  },
  {
    id: 'rps', title: 'Requests per second, explained', group: 'Speed', lead: 'What the speed numbers mean, and why your app will be slower than them.',
    sections: [
      { h: 'What RPS measures', p: ['RPS is how many requests a server finishes each second. The numbers in this app come from TechEmpower Round 23, run on 56 cores with a 40 Gbps network. The handler does almost nothing, so they show the most a framework can do and not what your app will do.'] },
      { h: 'Your own code decides', p: ['A handler that uses 5 ms of processor time can run 200 times a second on one core, in any framework. If the framework adds 0.1 ms or 0.02 ms to that, no user will notice.', 'Framework speed matters when your handlers are tiny and traffic is very high. Before that, look at queries and calls to other services.'] },
      { h: 'How much do you need?', table: [['10,000 visits a day', 'about 2 requests per second at a busy time'], ['100,000 a day', 'about 20 per second'], ['1 million a day', 'about 200 per second'], ['10 million a day', 'about 2,000 per second']], p: ['This counts 5 requests per visit, with the busy hour at 3 to 4 times the average.'] },
      { h: 'Measure your own', do: ['Test a release build on a machine like production.', 'Run the load tool on another machine.', 'Warm up for 30 seconds first.', 'Raise the load step by step until the slowest 5% become too slow. That is your real limit.'], code: 'k6 run --vus 50 --duration 60s test.js' }
    ], related: ['latency', 'concurrency', 'load-testing']
  },
  {
    id: 'concurrency', title: 'Concurrency', group: 'Speed', lead: 'How one server serves many people at once, and what happens when it cannot.',
    sections: [
      { h: 'In progress at once', p: ['Requests in progress = requests per second × seconds each one takes. At 200 per second and 0.1 seconds each, 20 are in progress.', 'If something behind you slows down to 1 second, those same 200 per second become 200 in progress. This is how a slow database takes down a healthy API.'] },
      { h: 'Four ways servers do it', table: [['Event loop', 'Node, Bun, Deno, Python async. One thread switches while requests wait. Bad at long calculations.'], ['Light threads', 'Go, Elixir, Java virtual threads. Plain code, many at once, all cores.'], ['Thread pool', 'Spring Boot, .NET. A set number of threads; await gives one back early.'], ['Worker processes', 'PHP-FPM, Gunicorn, Puma. One request holds one worker. Simple, and quickly full when requests wait.']] },
      { h: 'Waiting or working?', p: ['Waiting work (database, network) gains from more requests at once. Calculating work gains only from more cores. Find out which one you have before you change a setting.'] },
      { h: 'Rules that hold everywhere', do: ['Put a limit on everything: pool size, queue length, body size, time.', 'Refuse work early with 429 or 503 instead of letting it pile up.', 'Never do slow calculations on an event loop.', 'Do not hold a database transaction while you call another service.'] }
    ], related: ['pools', 'rps', 'queues']
  },
  {
    id: 'latency', title: 'Response time: p50, p95, p99', group: 'Speed', lead: 'Why the average lies, where the time goes, and how to measure your own.',
    sections: [
      { h: 'Percentiles', table: [['p50', 'The one in the middle. Half of the answers are quicker.'], ['p95', '95 of 100 are quicker. This is the usual goal.'], ['p99', '99 of 100 are quicker. It shows cold starts, long lines and slow queries.']], p: ['A page that makes 20 requests meets one of the slowest 5% in two visits out of three, so the slow end is what people feel. The average hides it.'] },
      { h: 'How to find yours', do: ['Before you go live: run a load test. The builder writes one for your stack under Share.', 'On the server: record the time of each request in a histogram. Prometheus, Grafana, Datadog and others draw p50, p95 and p99 from it.', 'In the browser or app: measure with real users, because only that counts their network and phone.', 'Look at each address by itself. One slow report disappears among a thousand quick pages.', 'Never average the p95 of several servers. Put their times together first.', 'For p99 you need thousands of requests. Out of 100 it is a single one.'], code: "-- PostgreSQL, with one row for each request\nSELECT path,\n  percentile_cont(ARRAY[0.5, 0.95, 0.99])\n    WITHIN GROUP (ORDER BY ms) AS p50_p95_p99\nFROM requests\nGROUP BY path;" },
      { h: 'Where the time goes', table: [['DNS lookup', 'Finds the address. Only on the first visit.'], ['TCP and TLS', 'Two trips to the server and back before the first request, or one with HTTP/3.'], ['Network and distance', 'The way there and back, on every request. Nothing you do on the server makes it shorter.'], ['Edge or CDN', 'What it has stored never travels to your server.'], ['Waiting in line', 'Grows quickly once a part is over 70% busy.'], ['App runtime and code', 'The framework, and what you wrote.'], ['Cache, database, queue', 'Each call counts, and most apps make them one after another.'], ['Serialization', 'Turning data into JSON. It matters only for large answers.'], ['Screen render', 'What the phone does with the answer.']], p: ['Speed, in the estimate of the builder, shows each of these steps for your own stack.'] },
      { h: 'The curve', p: ['Response time stays flat up to about 70% load, then climbs steeply. At 90% on a single server, a request waits about nine times as long as the work itself takes. Plan for 60 to 70% at your busiest time.'] },
      { h: 'Rough costs', table: [['Read from memory', '0.0001 ms'], ['Redis in the same data centre', '0.5 to 1 ms'], ['Database row by key', '1 to 2 ms'], ['Call to another service', '2 to 20 ms'], ['Europe to US and back', '80 to 100 ms'], ['Manila to Singapore and back', '40 ms']], p: ['These are orders of size, not measurements.'] },
      { h: 'Make it shorter', do: ['Do independent calls together, not one after another.', 'Send the first part of the page early.', 'Bring files closer with a CDN.', 'Move work the user need not wait for into a queue.'] }
    ], related: ['load-testing', 'live', 'caching', 'queues']
  },
  {
    id: 'caching', title: 'Caching', group: 'Speed', lead: 'The cheapest speed there is, as long as you know when to throw things away.',
    sections: [
      { h: 'Where to cache', table: [['Browser', 'Cache-Control on files; one year for names with a hash'], ['CDN', 'Pages and files that are equal for everybody'], ['Redis', 'Query results and sessions that all copies share'], ['In the process', 'Small settings; each copy has its own version']] },
      { h: 'Cache-aside', p: ['Look in the cache. If it is not there, read the database and store the answer with an expiry time. Delete the entry when the data changes.'], code: 'let user = await cache.get(key)\nif (!user) {\n  user = await db.user(id)\n  await cache.set(key, user, { ttl: 300 })\n}' },
      { h: 'Hit rate', p: ['The database sees only the misses. Going from 80% to 90% halves its reads. Going from 90% to 95% halves them again.'] },
      { h: 'What goes wrong', do: ['Many entries expire at once: add some random seconds.', 'A popular entry expires and a thousand requests rebuild it: let one do it while others wait.', 'Private data under a shared key: put the user id in the key.', 'The app cannot run without its cache: test a cold start.'] }
    ], related: ['pools', 'latency']
  },
  {
    id: 'pools', title: 'Database connections and queries', group: 'Speed', lead: 'Most slow apps are slow here.',
    sections: [
      { h: 'Small pools are quicker', p: ['A database with 8 cores can work on about 8 queries at a time. 200 connections only make them fight. Start with 2 × cores for the whole database, shared by all copies of your app.'] },
      { h: 'Count them', p: ['Connections = copies × processes per copy × pool size. 4 containers with 4 workers and a pool of 10 can open 160, and Postgres allows 100. Use PgBouncer when the sum is too high.'] },
      { h: 'Repeated queries (N+1)', p: ['One query for 50 orders, then 50 more for their customers. Load them together with a join or an IN list. ORMs call it include, with, preload or select_related.'] },
      { h: 'Checklist', do: ['Index the columns you filter, join and sort on.', 'Ask for the columns you need, not *.', 'Page by key instead of a big OFFSET.', 'Read the plan of each slow query.', 'Set a query timeout.', 'Keep transactions short.'] }
    ], related: ['concurrency', 'caching']
  },
  {
    id: 'load-testing', title: 'Load testing', group: 'Speed', lead: 'Replace the estimates in this app with your own numbers.',
    sections: [
      { h: 'A first test with k6', code: "import http from 'k6/http'\nimport { check } from 'k6'\n\nexport const options = {\n  stages: [\n    { duration: '30s', target: 20 },\n    { duration: '1m', target: 100 },\n    { duration: '30s', target: 0 }\n  ],\n  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'max'],\n  thresholds: { http_req_duration: ['p(95)<300', 'p(99)<800'] }\n}\nexport default () => {\n  const res = http.get('http://localhost:3000/api/items')\n  check(res, { ok: r => r.status === 200 })\n}" },
      { h: 'A test for your own stack', p: ['The builder writes a longer one. Open Share and save the load test. It sends the traffic you planned, and each group of users talks the way you set: REST, GraphQL, gRPC, WebSocket, Socket.IO and more.'], do: ['Put real paths of your app into the functions at the end of the file.', 'Run it from a machine near your users: k6 run -e BASE=https://staging.example.com my-stack-load-test.js', 'Start with a tenth of the traffic: add -e SCALE=0.1', 'Read p(50), p(95) and p(99) in the summary. A cross means slower than the estimate or your goal.'] },
      { h: 'Do it right', do: ['Test only systems that are yours.', 'Fill the database with a realistic amount of data.', 'Mix reads and writes the way users do.', 'Watch processor, memory, connections and queue length during the test.', 'Change one thing at a time.'] },
      { h: 'Put the result to work', p: ['Divide the RPS by the cores the app used. Enter that number for the part in the builder, and its estimate becomes yours.'] }
    ], related: ['rps', 'latency']
  },
  {
    id: 'microservices', title: 'Microservices', group: 'Architecture', lead: 'When to split an app, how to do it, and when to leave it alone.',
    sections: [
      { h: 'Start with one app', p: ['Splitting solves a people problem first: teams that get in each other\'s way. It costs network calls, more things to run and data that is spread out. With one team, a well-divided single app is quicker to build and quicker to run.'] },
      { h: 'Good reasons to split', do: ['A part needs very different scaling, such as image work.', 'A part must stay up when the rest fails.', 'Separate teams want to release on their own.', 'A part needs another language.'] },
      { h: 'Where to cut', p: ['Cut along the business: orders, payments, catalogue. Do not cut by layer. If two services must always be released together, they are one service.'] },
      { h: 'Rules', do: ['Each service owns its data; nobody else reads its tables.', 'Set a timeout on every call.', 'Retry only what is safe to repeat, with growing pauses.', 'Stop calling a service that keeps failing (circuit breaker).', 'Give each request an id and pass it on.', 'Give every service /health, logs, metrics and traces from day one.'] },
      { h: 'The price of a chain', p: ['Times add up and so do failures. Five services in a row, each up 99.9% of the time, are up 99.5% together: about 3.6 hours down a month. Keep chains short and use events where nobody waits.'] },
      { h: 'Try it in LazyStack', p: ['Choose the Microservices layout: each service gets its folder, its own database and shared contracts. Link apps with connections and LazyStack writes the addresses into each .env.'] }
    ], related: ['talking', 'queues', 'gateway']
  },
  {
    id: 'talking', title: 'How services talk', group: 'Architecture', lead: 'REST, gRPC, GraphQL and events side by side.',
    sections: [
      { h: 'Choose', table: [['REST', 'Public APIs and browsers. Easy to test and cache.'], ['gRPC', 'Calls between your own services. Typed, compact, quick. Browsers need a proxy.'], ['GraphQL', 'Many screens that need different data. Limit query depth and join lookups.'], ['Events', 'Others should know something happened, and you do not wait.'], ['WebSocket', 'The server must send to the client at any time.']] },
      { h: 'Contracts', do: ['Write OpenAPI or Protobuf files and generate the clients.', 'Only add fields. Never change what one means.', 'Run old and new side by side before you remove something.', 'Check contracts in CI, for example with Pact.'] },
      { h: 'Safe to repeat', p: ['Networks drop answers, so the caller will ask again. Send an Idempotency-Key with payments and orders, store it with the result and return the same answer the second time.'] }
    ], related: ['live', 'microservices', 'queues']
  },
  {
    id: 'live', title: 'Live updates', group: 'Architecture', lead: 'Chats, maps and scores: how news reaches a screen by itself.',
    sections: [
      { h: 'Choose', table: [['Polling', 'Ask every few seconds. Simple, works everywhere, and most requests find nothing new.'], ['Long Polling', 'The server holds the request until there is news. Good behind old proxies.'], ['Server-Sent Events', 'The server sends, users only listen: feeds, progress, prices. Normal HTTP, and browsers reconnect by themselves.'], ['WebSocket', 'Both sides send at any time: chat, games, editing together.'], ['Socket.IO', 'WebSocket with rooms, reconnecting and a fallback. Both sides need its library.'], ['SignalR', 'The same idea for .NET.'], ['GraphQL Subscriptions', 'When the app speaks GraphQL already.'], ['MQTT', 'Sensors and weak connections, through a broker.'], ['NATS', 'Between your own services.'], ['WebRTC', 'Sound, video and games from one user to another.']], p: ['Start with Server-Sent Events when users only listen, and with WebSocket when they also send a lot. Everything else needs a reason.'] },
      { h: 'It is as quick as the way there', p: ['Once a connection is open, all of them deliver news in about half a round trip. Only polling is slower: on average news waits half of the time between two questions.'] },
      { h: 'What open connections cost', p: ['Each one takes memory, about 30 KB with WebSocket in Node and twice that with Socket.IO. 10,000 people online are about 300 to 600 MB. Sending one message to all of them is 10,000 small pieces of work.'] },
      { h: 'Rules', do: ['Two copies of your app do not know each other’s users. Pass messages between them through Redis, Valkey or NATS.', 'Send a sign of life every 25 seconds or so. Proxies close silent connections, often after 60 seconds.', 'Reconnect with a growing, random pause, or everybody comes back in the same second.', 'Give each message a number, so that a user can ask for what was missed.', 'Check who may listen, not only who may connect.', 'Raise the limit of open files on Linux before you pass 1,000 connections.', 'Serverless functions cannot hold connections for long. Use a service such as Pusher or Ably there.'] }
    ], related: ['talking', 'queues', 'latency']
  },
  {
    id: 'queues', title: 'Queues and events', group: 'Architecture', lead: 'Answer now, do the work later, and survive busy moments.',
    sections: [
      { h: 'Why', p: ['A sign-up that sends mail, makes a thumbnail and tells the sales system takes seconds. Put those in a queue and answer in milliseconds. In a rush the queue grows, and the workers catch up afterwards.'] },
      { h: 'Which one', table: [['Redis or your database', 'Small apps; you have it already'], ['RabbitMQ', 'Jobs, priorities, routing'], ['Kafka or Redpanda', 'Streams that many read, and can read again'], ['NATS', 'Light messages between services'], ['Temporal', 'Long processes with many steps']] },
      { h: 'Rules', do: ['A message can arrive twice. Make the work safe to repeat.', 'Limit retries, then move the message to a dead-letter queue and raise an alarm.', 'Save the data and the event in one transaction with an outbox table.', 'Watch the age of the oldest message.'] },
      { h: 'How many workers', p: ['Workers = jobs per second × seconds per job, plus a third. 20 jobs a second at 0.5 seconds each need 10 busy workers, so run 13.'] }
    ], related: ['microservices', 'concurrency']
  },
  {
    id: 'gateway', title: 'Proxies and load balancing', group: 'Architecture', lead: 'One front door for all your apps.',
    sections: [
      { h: 'What it does', p: ['It ends TLS, sends each path to the right app, spreads traffic over copies, serves files and protects apps from slow clients.'] },
      { h: 'Which one', table: [['Caddy', 'HTTPS with no setup'], ['NGINX', 'Highest speed, known everywhere'], ['Traefik', 'Containers that change often'], ['Apache', 'Classic hosting and .htaccess']] },
      { h: 'Spread the traffic', do: ['Take turns (round robin) when requests are alike.', 'Use least connections when they differ much.', 'Keep sessions in Redis or a signed cookie so any copy can answer.', 'Remove a copy that fails its health check.'] },
      { h: 'Backend for frontend', p: ['Mobile and web need different data. A small service for each client joins the calls to your services, so a phone makes one request and not seven.'] }
    ], related: ['microservices', 'scaling']
  },
  {
    id: 'scaling', title: 'Scaling step by step', group: 'Architecture', lead: 'What to do first when it gets slow. The order saves money.',
    sections: [
      { h: 'The order', do: ['Measure, and find the slowest part.', 'Fix queries and add indexes.', 'Cache what is read often.', 'Move slow work into a queue.', 'Take a larger machine.', 'Run more copies of the app; it must keep no state.', 'Add read replicas for the database.', 'Split off a service, or split the data, only when all this is used up.'] },
      { h: 'Copies need a stateless app', do: ['Sessions in Redis or a cookie', 'Files in object storage', 'Scheduled jobs in one place, not in each copy', 'Logs to standard output'] },
      { h: 'Why replicas do not help writes', p: ['Every replica must repeat each write. Two replicas triple the room for reads, and leave the room for writes as it was. The builder shows this: turn the reads down and watch the database.'] }
    ], related: ['caching', 'pools', 'queues']
  },
  {
    id: 'production', title: 'Before you go live', group: 'Running it', lead: 'A short list that prevents most bad nights.',
    sections: [
      { h: 'Safety', do: ['Keep secrets out of Git and out of images.', 'Use HTTPS everywhere.', 'Do not open database ports to the internet.', 'Check every input on the server.', 'Limit logins and costly routes.', 'Update dependencies each month.'] },
      { h: 'Staying up', do: ['Run at least two copies.', 'Separate "alive" from "ready": ready also checks the database.', 'Finish open requests on SIGTERM.', 'Set memory and processor limits.', 'Restore a backup once. Only then do you have one.'] },
      { h: 'Seeing', do: ['Log as JSON with a request id.', 'Watch traffic, errors, response time and load.', 'Send traces with OpenTelemetry.', 'Alarm on what users feel, not on processor load.'] }
    ], related: ['containers', 'scaling']
  },
  {
    id: 'containers', title: 'Docker for small, quick apps', group: 'Running it', lead: 'What makes images small and builds fast.',
    sections: [
      { h: 'Images', do: ['Build in one stage and copy only the result into the last one.', 'Copy the lock file and install before you copy your code; the layer is then reused.', 'Use a .dockerignore.', 'Run as a normal user.', 'Pin versions and not :latest.'] },
      { h: 'Compose', do: ['Reach other containers by service name, not localhost.', 'Wait for the database with a health check and depends_on.', 'Keep data in named volumes.', 'Use docker compose logs -f to follow along.'] },
      { h: 'From LazyStack', p: ['Every project has Compose files for production and for development, with health checks and named volumes. docker compose down -v deletes the data as well.'], code: 'docker compose -f infra/docker-compose.yml up --build' }
    ], related: ['production', 'lazystack-start']
  },
  {
    id: 'lazystack-start', title: 'Start a project with LazyStack', group: 'LazyStack', lead: 'From this phone to a running project on your computer.',
    sections: [
      { h: 'With this app', do: ['Build a stack in the Build tab.', 'Tap Share and copy the command.', 'Run it on your computer. It needs Node.js 20 or newer.'], code: 'npx lazystack scaffold --code <your code> --name my-app' },
      { h: 'From the command line', code: 'npx lazystack presets\nnpx lazystack scaffold --preset fastapi-react --name my-app\nnpx lazystack search queue\nnpx lazystack doctor' },
      { h: 'With the desktop app', p: ['Pick apps, databases and a proxy, look at every file before it is written, then generate. The Run page starts and stops the project and shows its logs.'] },
      { h: 'What you get', do: ['A folder per app with the framework\'s own layout', 'Docker Compose for all apps and databases', 'A .env with generated passwords', 'A reverse proxy that is already set up', 'One command that starts everything in development'] }
    ], related: ['lazystack-dev', 'lazystack-existing']
  },
  {
    id: 'lazystack-dev', title: 'Daily work in a LazyStack project', group: 'LazyStack', lead: 'Start everything, see all logs, and know which mode you are in.',
    sections: [
      { h: 'One command', p: ['The dev orchestrator starts the databases in Docker and the apps on your machine in the right order, and shows status and logs in one screen.'], code: 'npx lazystack dev' },
      { h: 'Workspace modes', table: [['Unified', 'One root package.json and pnpm workspace for all JavaScript apps, with Turborepo'], ['Native only', 'Each app stands alone with its own tools and nothing shared at the root']] },
      { h: 'Links between apps', p: ['When one app needs another, add a connection. LazyStack writes the address into the .env of the first, with the service name in Docker and localhost in development.'] }
    ], related: ['lazystack-start', 'containers']
  },
  {
    id: 'lazystack-existing', title: 'Use LazyStack with a project you have', group: 'LazyStack', lead: 'Read it, add to it, and keep it up to date without losing your changes.',
    sections: [
      { h: 'Import', p: ['LazyStack reads your manifests and Compose files and works out the apps, databases and ports.'], code: 'npx lazystack import --dir .' },
      { h: 'Add an app', p: ['See what would change first, then do it. Existing app folders are never written to.'], code: 'npx lazystack add --dir . --tech go-gin --dry-run\nnpx lazystack add --dir . --tech go-gin' },
      { h: 'Upgrade', p: ['Merges the newer templates with your edits, three ways as Git does. Conflicts are marked for you to solve. Commit first, so you can go back.'], code: 'npx lazystack upgrade --dir .' }
    ], related: ['lazystack-start']
  }
]
export const guideById = new Map(GUIDES.map(guide => [guide.id, guide]))

/** When each LazyStack layout fits. Names and folders come from the catalog. */
export const LAYOUT_NOTES: Record<string, [when: string, watch: string]> = {
  monorepo: ['One team, a few apps, shared code. The right start for most projects.', 'Keep packages/ small, or everything depends on everything.'],
  microservices: ['Several teams, or parts that scale and fail on their own.', 'Each service brings its own database, pipeline and alarms.'],
  'domain-driven': ['Complex business rules that experts explain in their own words.', 'Too much structure for simple forms over data.'],
  polyglot: ['Apps in several languages, each with its native tools.', 'Shared types need OpenAPI or Protobuf instead of a common library.'],
  'modular-monolith': ['You want clear borders now and maybe services later.', 'Enforce the borders in CI, or they fade.'],
  hexagonal: ['The core logic must not know about databases or HTTP.', 'More files for each feature.'],
  serverless: ['Traffic that comes and goes, and no servers to look after.', 'Cold starts, time limits, and database connections need a pooler.'],
  'event-driven': ['Many parts react to the same events.', 'Harder to follow; add tracing from the start.'],
  'data-platform': ['Pipelines that collect, clean and serve data.', 'Watch data quality as closely as uptime.'],
  'ai-ml-platform': ['Models, prompts and vector search next to normal apps.', 'Model calls are slow and costly: queue them and cache them.'],
  'clean-architecture': ['Long-lived products where rules outlive frameworks.', 'Mapping between layers takes work.'],
  cqrs: ['Reading and writing need very different models or scale.', 'Reads lag a little behind writes; design the screens for that.'],
  'jamstack-edge': ['Content sites that must be quick all over the world.', 'Anything personal needs an API or edge code.'],
  'mobile-crossplatform': ['One product for phone, web and desktop.', 'Keep the API stable; old app versions stay in use.'],
  custom: ['You have a structure already and want LazyStack to follow it.', 'Name the folders by what they hold.']
}

export const TESTING_NOTES: Record<string, string> = {
  unit: 'Many small, quick tests of single functions. Run them on each save.',
  api: 'Call your endpoints and check status, body and permissions. The best value for backends.',
  e2e: 'Use a real browser for the few paths that earn money: sign up, pay, search.',
  visual: 'Compare screenshots or components to catch changes nobody meant to make.',
  performance: 'Find the load your app can carry before your users do.',
  contract: 'Check that two services still agree, without starting both.',
  security: 'Look for known holes in dependencies, code and images. Test only what is yours.'
}
