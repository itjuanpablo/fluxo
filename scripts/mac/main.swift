import AppKit

let app = NSApplication.shared
let fluxo = Fluxo()
app.delegate = fluxo
app.setActivationPolicy(.accessory)
app.run()
