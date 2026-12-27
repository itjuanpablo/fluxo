// Atualização em um clique: procura no GitHub, baixa, confere e troca o app.
// A conferência e a troca em si são o atualizar-app.mjs.
//
// O pedido ao GitHub não leva nada da pessoa: nem dados, nem identificação.
import AppKit

private let releases = "https://github.com/itjuanpablo/fluxo/releases"
// Um arquivo da própria release, e não a API do GitHub: ela aceita só 60 pedidos
// por hora por conexão, e quem divide a internet com muita gente ficaria sem
// atualização. Quem cria o arquivo é o .github/workflows/anexar-app.yml.
private let enderecoDaVersao = releases + "/latest/download/atualizacao.json"
private let umDia: TimeInterval = 24 * 60 * 60

#if arch(arm64)
private let arquitetura = "arm64"
#else
private let arquitetura = "x64"
#endif

struct VersaoNova {
    let versao: String
    let endereco: URL
    let sha256: String
}

private enum Busca {
    case nova(VersaoNova)
    case preparando // publicada, mas ainda sem o arquivo deste Mac
    case emDia
    case semResposta
}

extension Fluxo {
    static var versaoAtual: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0" }

    // MARK: Procurar

    /// Ao abrir, pergunta. Com o app já aberto há dias, só avisa no menu: uma
    /// janela no meio do trabalho da pessoa seria pior que esperar.
    func procurarAoAbrir() {
        procurarSozinho(perguntando: true)
        Timer.scheduledTimer(withTimeInterval: 60 * 60, repeats: true) { [weak self] _ in
            self?.procurarSozinho(perguntando: false)
        }
    }

    private func procurarSozinho(perguntando: Bool) {
        let ultima = UserDefaults.standard.double(forKey: "ultimaProcura")
        guard !atualizando, Date().timeIntervalSince1970 - ultima > umDia else { return }
        buscar { [weak self] r in
            guard let self else { return }
            switch r {
            case .semResposta, .preparando: return // tenta de novo na próxima hora
            case .emDia, .nova: UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: "ultimaProcura")
            }
            guard case .nova(let v) = r else { return }
            self.anunciar(v)
            if perguntando { self.oferecer(v) }
        }
    }

    @objc func procurarPeloMenu() {
        guard !atualizando else { return }
        buscar { [weak self] r in
            guard let self else { return }
            switch r {
            case .nova(let v):
                self.anunciar(v)
                self.oferecer(v)
            case .emDia:
                self.avisar(texto("Você já usa a versão mais nova.", "Ya usás la versión más nueva.", "Ya usas la versión más reciente."), "Fluxo \(Fluxo.versaoAtual)")
            case .preparando:
                self.avisar(
                    texto("Há uma versão nova sendo preparada.", "Hay una versión nueva en preparación."),
                    texto("Tente de novo daqui a alguns minutos.", "Probá de nuevo en unos minutos.", "Prueba de nuevo en unos minutos."))
            case .semResposta:
                self.avisar(
                    texto("Não consegui procurar atualizações.", "No pude buscar actualizaciones.", "No he podido buscar actualizaciones."),
                    texto("Confira sua internet e tente de novo.", "Revisá tu conexión y probá de nuevo.", "Comprueba tu conexión y prueba de nuevo."))
            }
        }
    }

    private func buscar(_ fim: @escaping (Busca) -> Void) {
        var pedido = URLRequest(url: URL(string: enderecoDaVersao)!, cachePolicy: .reloadIgnoringLocalCacheData)
        pedido.timeoutInterval = 15
        pedido.setValue("Fluxo", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: pedido) { d, r, _ in
            let achado = Fluxo.interpretar(d, (r as? HTTPURLResponse)?.statusCode)
            DispatchQueue.main.async { fim(achado) }
        }.resume()
    }

    private static func interpretar(_ d: Data?, _ codigo: Int?) -> Busca {
        if codigo == 404 { return .preparando } // release sem o atualizacao.json
        guard codigo == 200, let d,
              let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any],
              // Só números e pontos: a versão entra no endereço do download.
              let versao = j["versao"] as? String,
              versao.range(of: #"^\d+(\.\d+)+$"#, options: .regularExpression) != nil else { return .semResposta }
        guard versao.compare(versaoAtual, options: .numeric) == .orderedDescending else { return .emDia }
        guard let soma = (j["sha256"] as? [String: String])?[arquitetura] else { return .preparando }
        return .nova(VersaoNova(
            versao: versao,
            endereco: URL(string: "\(releases)/download/v\(versao)/Fluxo-\(versao)-\(arquitetura).dmg")!,
            sha256: soma))
    }

    private func anunciar(_ v: VersaoNova) {
        itemAtualizar.title = texto("Atualizar para a versão \(v.versao)…", "Actualizar a la versión \(v.versao)…")
        item.button?.title = "Fluxo •"
    }

    // MARK: Atualizar

    private func oferecer(_ v: VersaoNova) {
        let a = NSAlert()
        a.messageText = texto("O Fluxo \(v.versao) está disponível. Atualizar agora?", "Fluxo \(v.versao) está disponible. ¿Actualizar ahora?")
        a.informativeText = texto(
            "Seus dados continuam aqui, e o Fluxo guarda uma cópia antes. Ele fecha e abre de novo sozinho no fim.",
            "Tus datos siguen acá, y Fluxo guarda una copia antes. Al terminar, se cierra y se vuelve a abrir solo.",
            "Tus datos siguen aquí, y Fluxo guarda antes una copia. Al terminar, se cierra y se vuelve a abrir solo.")
        a.addButton(withTitle: texto("Atualizar", "Actualizar"))
        a.addButton(withTitle: texto("Depois", "Después"))
        if perguntar(a) { atualizar(v) }
    }

    private func atualizar(_ v: VersaoNova) {
        guard !atualizando else { return }
        let app = Bundle.main.bundleURL
        // Aberto direto do .dmg, ou de uma pasta em que não dá para gravar.
        guard !app.path.hasPrefix("/Volumes/"), !app.path.contains("/AppTranslocation/"),
              FileManager.default.isWritableFile(atPath: app.deletingLastPathComponent().path) else {
            return avisar(
                texto("Coloque o Fluxo na pasta Aplicativos.", "Poné Fluxo en la carpeta Aplicaciones.", "Pon Fluxo en la carpeta Aplicaciones."),
                texto("Daqui ele não consegue se atualizar. Encerre o Fluxo, arraste o ícone para Aplicativos e abra por lá.",
                      "Desde acá no puede actualizarse. Salí de Fluxo, arrastrá el ícono a Aplicaciones y abrilo desde ahí.",
                      "Desde aquí no puede actualizarse. Sal de Fluxo, arrastra el icono a Aplicaciones y ábrelo desde ahí."))
        }
        atualizando = true
        item.button?.title = "Fluxo ↓"
        let baixa = URLSession.shared.downloadTask(with: v.endereco) { [weak self] temp, r, _ in
            // O arquivo temporário some quando esta função termina.
            let dmg = FileManager.default.temporaryDirectory.appendingPathComponent("Fluxo-\(UUID().uuidString).dmg")
            var chegou = false
            if let temp, (r as? HTTPURLResponse)?.statusCode == 200 {
                chegou = (try? FileManager.default.moveItem(at: temp, to: dmg)) != nil
            }
            guard let self else { return }
            let erro = chegou
                ? self.rodar("atualizar-app.mjs", ["preparar", dmg.path, v.sha256, v.versao, app.path])["erro"] as? String
                : "sem-download"
            try? FileManager.default.removeItem(at: dmg)
            DispatchQueue.main.async { self.concluir(v, app, erro) }
        }
        progresso = baixa.progress.observe(\.fractionCompleted) { [weak self] p, _ in
            let n = Int(p.fractionCompleted * 100)
            DispatchQueue.main.async {
                guard let self, self.atualizando else { return }
                self.item.button?.title = "Fluxo ↓ \(n)%"
            }
        }
        baixa.resume()
    }

    private func concluir(_ v: VersaoNova, _ app: URL, _ erro: String?) {
        progresso = nil
        if let erro { return desistir(v, erro) }
        pronto = false
        pararServidor()
        if let erro = rodar("atualizar-app.mjs", ["trocar", app.path, dados.path, Fluxo.versaoAtual])["erro"] as? String {
            iniciar()
            return desistir(v, erro)
        }
        // Só abre a nova depois que esta sair, senão as duas disputam a porta.
        let s = Process()
        s.executableURL = URL(fileURLWithPath: "/bin/sh")
        s.arguments = ["-c", "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; /usr/bin/open \"$2\"",
                       "sh", String(ProcessInfo.processInfo.processIdentifier), app.path]
        try? s.run()
        NSApp.terminate(nil)
    }

    private func desistir(_ v: VersaoNova, _ erro: String) {
        atualizando = false
        anunciar(v)
        let motivo: String
        switch erro {
        case "sem-download": motivo = texto("O download não terminou. Confira sua internet.", "La descarga no terminó. Revisá tu conexión.", "La descarga no ha terminado. Comprueba tu conexión.")
        case "nao-confere": motivo = texto("O arquivo baixado não é igual ao publicado, então não foi usado.", "El archivo descargado no es igual al publicado, así que no se usó.", "El archivo descargado no es igual al publicado, así que no se ha usado.")
        case "incompativel": motivo = texto("Essa versão não funciona neste Mac.", "Esa versión no funciona en esta Mac.", "Esa versión no funciona en este Mac.")
        case "sem-permissao": motivo = texto("O macOS não deixou trocar o aplicativo.", "macOS no dejó reemplazar la aplicación.", "macOS no ha dejado sustituir la aplicación.")
        default: motivo = texto("Algo deu errado durante a atualização.", "Algo salió mal durante la actualización.", "Algo ha salido mal durante la actualización.")
        }
        avisar(texto("O Fluxo não foi atualizado.", "Fluxo no se actualizó.", "Fluxo no se ha actualizado."),
               motivo + texto(" Você continua na versão \(Fluxo.versaoAtual), com seus dados.", " Seguís en la versión \(Fluxo.versaoAtual), con tus datos.", " Sigues en la versión \(Fluxo.versaoAtual), con tus datos."))
    }

    /// A versão nova abriu: a anterior, guardada pela troca, não é mais precisa.
    func apagarVersaoAnterior() {
        let velha = Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent(".Fluxo-anterior.app")
        DispatchQueue.global(qos: .utility).async { try? FileManager.default.removeItem(at: velha) }
    }

    private func avisar(_ titulo: String, _ detalhe: String) {
        let a = NSAlert()
        a.messageText = titulo
        a.informativeText = detalhe
        _ = perguntar(a)
    }
}
