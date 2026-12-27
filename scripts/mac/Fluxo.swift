// Fluxo.app: sobe o servidor local, abre o navegador e fica na barra de menus.
//
// Não tem janela própria de propósito: a interface é a do navegador, a mesma de
// quem instala pelo Terminal. Este programa só cuida de ligar, desligar e avisar
// quando algo dá errado.
import AppKit
import Darwin
import UniformTypeIdentifiers

let espanhol = Locale.preferredLanguages.first?.hasPrefix("es") ?? false
let daEspanha = Locale.preferredLanguages.first == "es-ES"
/// `espanha` só quando a frase muda em relação ao espanhol da Argentina.
func texto(_ pt: String, _ es: String, _ espanha: String? = nil) -> String {
    !espanhol ? pt : daEspanha ? espanha ?? es : es
}

final class Fluxo: NSObject, NSApplicationDelegate {
    var item: NSStatusItem!
    private var servidor: Process?
    private var vida = Pipe() // ver inicio.mjs
    private var porta = 0
    var pronto = false
    private var saindo = false
    // Atualizacao.swift
    var itemAtualizar: NSMenuItem!
    var atualizando = false
    var progresso: NSKeyValueObservation?
    private var jaProcurou = false

    lazy var dados: URL = {
        // FLUXO_DATA_DIR só é usada nos testes do aplicativo.
        if let d = ProcessInfo.processInfo.environment["FLUXO_DATA_DIR"] { return URL(fileURLWithPath: d) }
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Fluxo")
    }()
    private lazy var registro = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Logs/Fluxo-app.log")

    func applicationDidFinishLaunching(_ n: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "Fluxo"
        let menu = NSMenu()
        menu.addItem(withTitle: texto("Abrir o Fluxo", "Abrir Fluxo"), action: #selector(abrir), keyEquivalent: "o").target = self
        menu.addItem(withTitle: texto("Mostrar meus dados no Finder", "Mostrar mis datos en Finder"), action: #selector(mostrarDados), keyEquivalent: "").target = self
        menu.addItem(withTitle: texto("Trazer dados de outra instalação…", "Traer datos de otra instalación…"), action: #selector(escolherOrigem), keyEquivalent: "").target = self
        itemAtualizar = menu.addItem(withTitle: texto("Procurar atualização…", "Buscar actualización…"), action: #selector(procurarPeloMenu), keyEquivalent: "")
        itemAtualizar.target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Fluxo \(Fluxo.versaoAtual)", action: nil, keyEquivalent: "")
        menu.addItem(withTitle: texto("Encerrar o Fluxo", "Salir de Fluxo"), action: #selector(encerrar), keyEquivalent: "q").target = self
        item.menu = menu
        oferecerDadosAntigos()
        iniciar()
    }

    // Clicar de novo no ícone, com o app já aberto, traz a página de volta.
    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows: Bool) -> Bool { abrir(); return false }

    func applicationWillTerminate(_ n: Notification) {
        saindo = true
        pararServidor()
    }

    /// Para o servidor e espera ele soltar o banco. Passado o limite, encerra à
    /// força: o SQLite aguenta, e dois programas no mesmo banco não.
    func pararServidor() {
        guard let s = servidor, s.isRunning else { return }
        s.terminationHandler = nil
        s.terminate()
        let fim = Date().addingTimeInterval(3)
        while s.isRunning && Date() < fim { usleep(50_000) }
        if s.isRunning { kill(s.processIdentifier, SIGKILL); s.waitUntilExit() }
        servidor = nil
    }

    @objc private func abrir() {
        guard pronto, let url = URL(string: "http://127.0.0.1:\(porta)") else { return }
        if ProcessInfo.processInfo.environment["FLUXO_SEM_NAVEGADOR"] == nil { NSWorkspace.shared.open(url) }
    }
    @objc private func mostrarDados() { NSWorkspace.shared.open(dados) }
    @objc private func encerrar() { NSApp.terminate(nil) }

    /// A mesma porta sempre que possível: tema, nome e PIN ficam no navegador,
    /// presos ao endereço. Só muda se outro programa já estiver usando.
    private func portaLivre() -> Int? {
        for p in 3210...3229 {
            let fd = socket(AF_INET, SOCK_STREAM, 0)
            guard fd >= 0 else { return nil }
            defer { close(fd) }
            var sim: Int32 = 1
            setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &sim, socklen_t(MemoryLayout<Int32>.size))
            var a = sockaddr_in()
            a.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
            a.sin_family = sa_family_t(AF_INET)
            a.sin_port = in_port_t(p).bigEndian
            a.sin_addr.s_addr = inet_addr("127.0.0.1")
            let ok = withUnsafePointer(to: &a) {
                $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                    Darwin.bind(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
                }
            }
            if ok == 0 { return p }
        }
        return nil
    }

    func iniciar() {
        guard let p = portaLivre() else {
            return falhar(texto("Nenhuma porta livre para abrir o Fluxo.", "No hay ningún puerto libre para abrir Fluxo."))
        }
        porta = p
        let fm = FileManager.default
        let recursos = Bundle.main.resourceURL!
        do {
            // 0700: extrato bancário não é para os outros usuários do Mac.
            try fm.createDirectory(at: dados, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            try fm.createDirectory(at: registro.deletingLastPathComponent(), withIntermediateDirectories: true)
            fm.createFile(atPath: registro.path, contents: nil, attributes: [.posixPermissions: 0o600])
            let log = try FileHandle(forWritingTo: registro)

            let s = Process()
            s.executableURL = recursos.appendingPathComponent("node")
            s.arguments = [recursos.appendingPathComponent("inicio.mjs").path]
            // Ambiente mínimo: NODE_OPTIONS e afins de quem programa não entram.
            s.environment = [
                "HOME": NSHomeDirectory(), "PATH": "/usr/bin:/bin", "TMPDIR": NSTemporaryDirectory(),
                "NODE_ENV": "production", "NODE_NO_WARNINGS": "1", "NEXT_TELEMETRY_DISABLED": "1",
                "HOSTNAME": "127.0.0.1", "PORT": String(porta), "FLUXO_DATA_DIR": dados.path,
            ]
            vida = Pipe()
            s.standardInput = vida
            s.standardOutput = log
            s.standardError = log
            s.terminationHandler = { [weak self] _ in
                DispatchQueue.main.async {
                    guard let self, !self.saindo else { return }
                    self.falhar(texto("O Fluxo parou de funcionar.", "Fluxo dejó de funcionar.", "Fluxo ha dejado de funcionar."))
                }
            }
            try s.run()
            servidor = s
        } catch {
            return falhar(error.localizedDescription)
        }
        esperar(ate: Date().addingTimeInterval(30))
    }

    private func esperar(ate fim: Date) {
        guard !saindo else { return }
        var pedido = URLRequest(url: URL(string: "http://127.0.0.1:\(porta)/api/settings")!)
        pedido.timeoutInterval = 2
        URLSession.shared.dataTask(with: pedido) { [weak self] _, r, _ in
            DispatchQueue.main.async {
                guard let self, !self.saindo else { return }
                if (r as? HTTPURLResponse)?.statusCode == 200 {
                    self.pronto = true
                    self.abrir()
                    self.apagarVersaoAnterior()
                    if !self.jaProcurou { self.jaProcurou = true; self.procurarAoAbrir() }
                } else if Date() > fim {
                    self.falhar(texto("O Fluxo demorou demais para abrir.", "Fluxo tardó demasiado en abrir.", "Fluxo ha tardado demasiado en abrirse."))
                } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.esperar(ate: fim) }
                }
            }
        }.resume()
    }

    // MARK: - Trazer dados de outra instalação (a cópia em si é o trazer-dados.mjs)

    /// Pasta do Fluxo instalado pelo Terminal, lida do serviço que o
    /// instalar-autostart.sh registra.
    private func instalacaoAntiga() -> URL? {
        let plist = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LaunchAgents/com.fluxo.dashboard.plist")
        guard let d = try? Data(contentsOf: plist),
              let p = try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any],
              let pasta = p["WorkingDirectory"] as? String else { return nil }
        return URL(fileURLWithPath: pasta)
    }

    /// Só na primeira abertura, quando o app ainda não tem banco.
    private func oferecerDadosAntigos() {
        guard !FileManager.default.fileExists(atPath: dados.appendingPathComponent("fluxo.db").path),
              let pasta = instalacaoAntiga() else { return }
        let a = NSAlert()
        a.messageText = texto("Você já usa o Fluxo neste Mac. Quer trazer seus dados?", "Ya usás Fluxo en esta Mac. ¿Querés traer tus datos?", "Ya usas Fluxo en este Mac. ¿Quieres traer tus datos?")
        a.informativeText = texto(
            "Eles serão copiados da pasta abaixo, que continua como está.\n\n",
            "Se copian de la carpeta de abajo, que queda como está.\n\n",
            "Se copian de la carpeta de abajo, que se queda como está.\n\n") + pasta.path
        a.addButton(withTitle: texto("Trazer meus dados", "Traer mis datos"))
        a.addButton(withTitle: texto("Começar vazio", "Empezar vacío"))
        if perguntar(a) { trazer(de: pasta) }
    }

    @objc private func escolherOrigem() {
        NSApp.activate(ignoringOtherApps: true)
        let p = NSOpenPanel()
        p.canChooseDirectories = true
        p.canChooseFiles = true
        p.allowedContentTypes = [UTType(filenameExtension: "db") ?? .data]
        p.message = texto("Escolha a pasta do outro Fluxo ou um backup (.db).", "Elegí la carpeta del otro Fluxo o una copia (.db).", "Elige la carpeta del otro Fluxo o una copia (.db).")
        p.prompt = texto("Trazer", "Traer")
        p.directoryURL = instalacaoAntiga()
        guard p.runModal() == .OK, let origem = p.url else { return }

        let a = NSAlert()
        a.messageText = texto("Substituir os dados deste aplicativo?", "¿Reemplazar los datos de esta aplicación?", "¿Sustituir los datos de esta aplicación?")
        a.informativeText = texto(
            "O que está aqui hoje dá lugar aos dados escolhidos. Antes, o Fluxo guarda uma cópia, que você pode restaurar em Gerenciar.",
            "Lo que hay hoy acá se reemplaza por los datos elegidos. Antes, Fluxo guarda una copia, que podés restaurar en Administrar.",
            "Lo que hay ahora aquí se sustituye por los datos elegidos. Antes, Fluxo guarda una copia, que puedes restaurar en Administrar.")
        a.addButton(withTitle: texto("Substituir", "Reemplazar", "Sustituir"))
        a.addButton(withTitle: texto("Cancelar", "Cancelar"))
        guard perguntar(a) else { return }
        pronto = false
        pararServidor()
        trazer(de: origem)
        iniciar()
    }

    func perguntar(_ a: NSAlert) -> Bool {
        NSApp.activate(ignoringOtherApps: true)
        return a.runModal() == .alertFirstButtonReturn
    }

    /// Roda um dos .mjs do pacote e devolve o JSON que ele escreve. Vazio se nem
    /// abriu, e quem chama trata como erro.
    func rodar(_ script: String, _ args: [String]) -> [String: Any] {
        let recursos = Bundle.main.resourceURL!
        let saida = Pipe()
        let s = Process()
        s.executableURL = recursos.appendingPathComponent("node")
        s.arguments = [recursos.appendingPathComponent(script).path] + args
        s.environment = ["HOME": NSHomeDirectory(), "PATH": "/usr/bin:/bin", "TMPDIR": NSTemporaryDirectory(), "NODE_NO_WARNINGS": "1"]
        s.standardOutput = saida
        s.standardError = FileHandle.nullDevice
        var r: [String: Any] = [:]
        if (try? s.run()) != nil {
            let d = saida.fileHandleForReading.readDataToEndOfFile()
            s.waitUntilExit()
            r = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
        }
        return r.isEmpty ? ["erro": "falhou"] : r
    }

    /// Com o servidor parado. Se der errado, os dados do app ficam como estavam.
    private func trazer(de origem: URL) {
        let r = rodar("trazer-dados.mjs", [origem.path, dados.path])
        let a = NSAlert()
        if let n = r["lancamentos"] as? Int {
            a.messageText = texto("Pronto: \(n) lançamentos copiados.", "Listo: \(n) movimientos copiados.")
            a.informativeText = texto(
                "A partir de agora, use só este aplicativo. O outro Fluxo continua funcionando, mas o que você lançar em um não aparece no outro.",
                "De ahora en más, usá solo esta aplicación. El otro Fluxo sigue funcionando, pero lo que cargues en uno no aparece en el otro.",
                "A partir de ahora, usa solo esta aplicación. El otro Fluxo sigue funcionando, pero lo que añadas en uno no aparece en el otro.")
        } else {
            a.alertStyle = .warning
            a.messageText = texto("Não consegui trazer os dados.", "No pude traer los datos.", "No he podido traer los datos.")
            a.informativeText = motivo(r["erro"] as? String) + texto(
                " Nada foi alterado. Você pode tentar de novo pelo menu Fluxo, no alto da tela.",
                " No se cambió nada. Podés volver a intentar desde el menú Fluxo, arriba en la pantalla.",
                " No se ha cambiado nada. Puedes volver a intentarlo desde el menú Fluxo, en la parte superior de la pantalla.")
        }
        _ = perguntar(a)
    }

    private func motivo(_ erro: String?) -> String {
        switch erro {
        case "nao-encontrado": return texto("Não há dados do Fluxo nessa pasta.", "No hay datos de Fluxo en esa carpeta.")
        case "nao-e-fluxo": return texto("Esse arquivo não é do Fluxo.", "Ese archivo no es de Fluxo.")
        case "danificado": return texto("O arquivo está danificado.", "El archivo está dañado.")
        case "mesma-pasta": return texto("Essa já é a pasta deste aplicativo.", "Esa ya es la carpeta de esta aplicación.")
        case "sem-permissao": return texto(
            "O macOS não deixou o Fluxo ler essa pasta. Libere em Ajustes > Privacidade e Segurança > Arquivos e Pastas.",
            "macOS no dejó que Fluxo leyera esa carpeta. Habilitala en Ajustes > Privacidad y seguridad > Archivos y carpetas.",
            "macOS no ha dejado que Fluxo lea esa carpeta. Permítelo en Ajustes del Sistema > Privacidad y seguridad > Archivos y carpetas.")
        default: return texto("Algo deu errado durante a cópia.", "Algo salió mal durante la copia.", "Algo ha salido mal durante la copia.")
        }
    }

    private func falhar(_ motivo: String) {
        guard !saindo else { return }
        saindo = true
        NSApp.activate(ignoringOtherApps: true)
        let a = NSAlert()
        a.alertStyle = .critical
        a.messageText = motivo
        a.informativeText = texto(
            "Seus dados continuam guardados neste Mac. Abra o Fluxo de novo; se repetir, envie este arquivo para o suporte:\n\n",
            "Tus datos siguen guardados en esta Mac. Volvé a abrir Fluxo; si se repite, enviá este archivo a soporte:\n\n",
            "Tus datos siguen guardados en este Mac. Vuelve a abrir Fluxo; si se repite, envía este archivo a soporte:\n\n") + registro.path
        a.runModal()
        NSApp.terminate(nil)
    }
}
