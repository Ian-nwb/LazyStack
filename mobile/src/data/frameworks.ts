import type { RuntimeId } from './runtimes'

/** What the wiki says about one framework, on top of the LazyStack catalog and its runtime page. */
export interface FrameworkNote {
  runtime: RuntimeId
  use: string
  tips: string[]
  services: string
  /** Built on this framework, so that one's measured speed is the upper limit. */
  base?: string
}
const f = (runtime: RuntimeId, use: string, tips: string[], services: string, base?: string): FrameworkNote => ({ runtime, use, tips, services, base })

export const FRAMEWORK_NOTES: Record<string, FrameworkNote> = {
  // Systems languages
  'assembly-nasm': f('basic', 'To learn what a web server does at the level of system calls. Not for production.', ['Read it next to the Linux syscall table.', 'Step through with gdb and strace.'], 'Keep it as a demo. Any real service wants TLS, limits and logs.'),
  'haskell-scotty': f('lightthread', 'Small HTTP APIs in Haskell with very little setup.', ['It runs on Warp, so set Warp\'s timeout and port there.', 'Keep app state in a ReaderT around ActionM.'], 'Quick to write for a small internal service. Move to Servant when other teams depend on the API.'),
  'haskell-servant': f('lightthread', 'APIs whose routes are types. The compiler checks handlers, clients and docs against the same definition.', ['Generate the client with servant-client instead of writing it.', 'Split large APIs with NamedRoutes for readable errors.'], 'Publish the API type as a package. A changed contract then fails to compile in the services that call it.'),
  'c-microhttpd': f('native', 'Adding a small HTTP interface to an existing C program or a device.', ['Pick the thread mode on purpose: internal polling or a thread pool.', 'Free the response with MHD_destroy_response after queueing it.'], 'Best as an endpoint inside a larger C program, not as a service platform.'),
  'cpp-drogon': f('native', 'Very high request rates in C++ with routing, ORM and WebSockets included.', ['Set threads_num to the number of cores.', 'Use the async or coroutine database calls; the synchronous ones block a loop.'], 'Reserve it for the service where speed is the product, such as bidding or matching.'),
  'zig-http': f('basic', 'Learning Zig and small tools. The standard library server gives you control and few conveniences.', ['Build with -Doptimize=ReleaseSafe or ReleaseFast.', 'Use an arena per request and free it all at the end.'], 'Tiny binaries, but Zig still changes between versions. Pin the compiler.'),
  'zig-jetzig': f('basic', 'Trying a full-stack framework in Zig: file-based routes, templates and background jobs.', ['It needs an exact Zig version; install that one.', 'Put mail and slow work in its job queue.'], 'Experimental. Use it for a side project before a service others rely on.'),
  'rust-actix': f('rust', 'Fast, mature Rust APIs with a large set of middleware.', ['It runs one single-threaded runtime per worker, so handlers need not be Send.', 'Put blocking work in web::block.', 'Create shared state once, outside HttpServer::new, and clone the Data into it.'], 'A strong choice for busy core services. Note that tower middleware does not plug in directly.'),
  'rust-axum': f('rust', 'The usual first choice for a new Rust API. It is made by the Tokio team and shares middleware with tower.', ['Pass the pool with State, not Extension, so a missing one fails to compile.', 'Add TimeoutLayer and a body limit from tower-http.', 'Extractors that read the body must come last in the handler.'], 'Shares hyper and tower with tonic, so HTTP and gRPC can live in one service with the same middleware.'),
  'rust-gpui': f('device', 'Fast desktop apps drawn on the GPU, from the makers of the Zed editor.', ['Keep state in entities and call cx.notify() to redraw.', 'The API moves quickly; pin the revision.'], 'It is a desktop client. Talk to one backend API.'),
  'rust-dioxus': f('browser', 'One Rust codebase in a React-like style for web, desktop and mobile.', ['Use signals for state and keep them close to where they are read.', 'Build with dx bundle --release; debug WebAssembly is large.'], 'Share request types between this app and a Rust backend through a common crate.'),
  'rust-slint': f('device', 'Light native interfaces, also for small devices.', ['Describe the interface in .slint files and keep logic in Rust.', 'Update from other threads through invoke_from_event_loop.'], 'A client only. Put shared data behind an API.'),
  'rust-bevy': f('device', 'Games and simulations built from entities, components and systems.', ['Compile dependencies with optimisation in dev, or it feels slow.', 'Systems run in parallel when they do not write the same data.'], 'Use a separate service for accounts, scores and matchmaking.'),
  'rust-yew': f('browser', 'Browser apps in Rust with components like React\'s.', ['Build with trunk build --release and run wasm-opt.', 'Give list items keys.'], 'Share types with a Rust API so both sides agree.'),
  'rust-leptos': f('browser', 'Rust web apps with fine-grained updates and optional server rendering.', ['Read signals inside closures or they will not update.', 'Use server functions to skip writing an API by hand.'], 'Server functions tie the page to one backend. Give other clients a normal API.'),
  'rust-rocket': f('rust', 'Readable Rust web apps with forms, typed routes and guards.', ['Use request guards for auth so a route cannot forget it.', 'Set workers and limits in Rocket.toml.'], 'Good for a self-contained service. It does not use tower, so shared middleware needs its own version.'),
  'rust-loco': f('rust', 'A Rails-like start in Rust: models, jobs, mail and a generator.', ['Let the generator make models and controllers.', 'Run workers as a separate process in production.'], 'Made for one solid app first. Split a service out when a part really needs its own scaling.', 'rust-axum'),
  'rust-warp': f('rust', 'Small Rust APIs made by combining filters.', ['Call .boxed() on long filter chains to keep compile times down.', 'Handle rejections in one recover function.'], 'Works well for small services. For a new project, Axum has more momentum.'),
  'rust-salvo': f('rust', 'Fast Rust APIs with a simple handler style, OpenAPI and HTTP/3.', ['Use the affix-state middleware for shared state.', 'Let its OpenAPI support describe your endpoints.'], 'Publish the generated OpenAPI file so other services can generate clients.'),
  'rust-poem': f('rust', 'Rust APIs with an OpenAPI description made from the code.', ['Use poem-openapi types; validation and docs come from them.', 'It can wrap tower middleware through a compat feature.'], 'The generated OpenAPI contract is its best feature for microservices.'),
  'rust-topcoat': f('rust', 'Trying server-rendered Rust pages with reactivity and no WebAssembly. Early stage.', ['Pin the version; the API will change.', 'Keep business logic outside the views.'], 'Too young to build many services on.'),
  'laravel-rust': f('rust', 'Laravel\'s way of working in Rust, with routes checked at compile time.', ['Run the queue worker as its own process.', 'Measure with a release build.'], 'Use its queues before you split the app into services.', 'rust-axum'),
  'rust-rune': f('rust', 'A Rust service whose handlers are scripts you can change without compiling.', ['Give scripts a budget so a loop cannot hang the service.', 'Expose only the functions a script needs.'], 'Useful for a rules or plugin service that changes far more often than the rest.'),
  'cpp-crow': f('native', 'Small C++ web services in the style of Flask, from headers only.', ['Call .multithreaded() or it uses one thread.', 'Use CROW_ROUTE parameters so types are checked when you compile.'], 'An easy way to give an existing C++ library an HTTP interface.'),


}
