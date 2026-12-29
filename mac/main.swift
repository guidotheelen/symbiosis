import Cocoa
import WebKit

// Serves the bundled game over symbiosis://game/ so ES modules and localStorage work without a web server.
final class Files: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("game").standardizedFileURL
    let types = ["html": "text/html", "js": "text/javascript", "mjs": "text/javascript", "json": "application/json", "png": "image/png", "jpg": "image/jpeg"]
    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        let url = t.request.url!
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            t.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            t.didFinish(); return
        }
        let type = types[file.pathExtension] ?? "application/octet-stream"
        t.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": type, "Content-Length": "\(data.count)"])!)
        t.didReceive(data); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!, web: WKWebView!, awake: NSObjectProtocol?, pads: Pads!
    let smoke = CommandLine.arguments.firstIndex(of: "--smoke").map { CommandLine.arguments[$0 + 1] }
    func applicationDidFinishLaunching(_ n: Notification) {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(), forURLScheme: "symbiosis")
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.add(self, name: "app"); c.userContentController.add(self, name: "play")
        if smoke != nil { c.websiteDataStore = .nonPersistent() } // the self-test must never touch the player's saves
        let f = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        window = NSWindow(contentRect: f.insetBy(dx: f.width * 0.06, dy: f.height * 0.06),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false // closing must not free it: quitting still hides it
        window.title = "Symbiosis"; window.backgroundColor = .black; window.collectionBehavior = .fullScreenPrimary
        window.contentMinSize = NSSize(width: 800, height: 500)
        web = WKWebView(frame: .zero, configuration: c); web.navigationDelegate = self
        window.contentView = web; window.makeKeyAndOrderFront(nil); window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        pads = Pads { [weak self] js in self?.web.evaluateJavaScript(js) }; pads.start()
        web.load(URLRequest(url: URL(string: "symbiosis://game/index.html" + (smoke == nil ? "" : "?dev"))!))
    }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("load failed: \(e)") }
    // If WebKit's page process dies, start the page again instead of leaving a blank window.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { stayAwake(false); w.reload() }
    // --smoke <png>: self-test used by build.sh. Plays a bot for a while, prints stats, saves a snapshot, quits.
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        pads.resend()
        guard let out = smoke else { return }
        let js = """
        await new Promise(r=>setTimeout(r,1500)); const g=window.__game; if(!g) return 'NO GAME'; let raf=0; (function f(){raf++;requestAnimationFrame(f)})(); await new Promise(r=>setTimeout(r,1000));
        const before=localStorage.getItem('smoke'), wrote=String(Date.now()); localStorage.setItem('smoke',wrote); g.go(3,['cnido','spiro','vibrio','bdello','aerobe','cyano'],7); g.G.sim.god=true; g.run(1500);
        const s=g.G.sim; while(s.alive<4000){const p=s.w.open[Math.floor(Math.random()*s.w.open.length)]; s.spawn(1+Math.floor(Math.random()*2),p.x*4,p.y*4);}
        const keep=setInterval(()=>{s.pending=0; if(g.G.state!=='play') g.G.state='play';},5); await new Promise(r=>setTimeout(r,500)); g.stat.rec.reset(); await new Promise(r=>setTimeout(r,8000)); const live=g.stat.report(); clearInterval(keep);
        // one picture including the wait for the GPU: a block of 100, because WebKit rounds its clock
        const gl=g.R.g,px=new Uint8Array(4),fin=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}; fin(); const d0=performance.now(); for(let i=0;i<100;i++){g.draw();fin();} const drawGpu=(performance.now()-d0)/100;
        return JSON.stringify({live,drawGpu,internal:g.R.w+'x'+g.R.h+' x'+g.R.S,isolated:self.crossOriginIsolated,shared:typeof SharedArrayBuffer,before,wrote,raf,visibility:document.visibilityState,time:await (async()=>{const t=[];for(let i=0;i<300;i++){const a=performance.now();s.pending=0;s.step();s.events.length=0;t.push(performance.now()-a);}t.sort((a,b)=>a-b);return {simAvg:t.reduce((a,b)=>a+b)/300,simWorst:t[299]}})(),organisms:s.alive,sim:g.stat.sim,draw:g.stat.draw,fps:g.stat.fps,storage:localStorage.getItem('smoke'),state:g.G.state,pads:g.pads.list().map(p=>p.id+' '+p.mapping)});
        """
        web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
            switch r { case .success(let v): print("smoke: \(v)"); print("screen: \(self.window.screen?.maximumFramesPerSecond ?? 0) Hz at most, \(self.window.screen?.localizedName ?? "none")"); case .failure(let e): print("smoke failed: \(e)") }
            self.web.takeSnapshot(with: nil) { img, _ in
                if let t = img?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let p = b.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: out)) }
                NSApp.terminate(nil)
            }
        }
    }
    // The page says when a run is being played: only then keep the display on (a controller may not count as activity).
    func stayAwake(_ on: Bool) {
        if on, awake == nil { awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleDisplaySleepDisabled], reason: "Playing Symbiosis") }
        else if !on, let a = awake { ProcessInfo.processInfo.endActivity(a); awake = nil }
    }
    func applicationDidResignActive(_ n: Notification) { stayAwake(false); pads?.front(false) }
    func applicationDidBecomeActive(_ n: Notification) { pads?.front(true) }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        if m.name == "play" { stayAwake((m.body as? Bool) ?? false); return }
        switch m.body as? String { case "quit": NSApp.terminate(nil); case "fullscreen": window.toggleFullScreen(nil); default: break }
    }
    // WebKit writes localStorage to disk a little later; quitting at once can lose the last save. Hide, wait, then go.
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        stayAwake(false); window.orderOut(nil)
        // A timer, not DispatchQueue.main: a block on that queue never runs if quitting itself started from one.
        RunLoop.main.add(Timer(timeInterval: 1, repeats: false) { _ in s.reply(toApplicationShouldTerminate: true) }, forMode: .common)
        return .terminateLater
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
}

let app = NSApplication.shared, delegate = App()
app.delegate = delegate; app.setActivationPolicy(.regular)
let menu = NSMenu(), item = NSMenuItem(), sub = NSMenu(); menu.addItem(item); item.submenu = sub
let fs = NSMenuItem(title: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); fs.keyEquivalentModifierMask = [.command, .control]
sub.addItem(fs); sub.addItem(.separator())
sub.addItem(NSMenuItem(title: "Quit Symbiosis", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
app.mainMenu = menu; app.run()
