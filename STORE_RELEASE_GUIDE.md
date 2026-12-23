# Guia de Publicação — Mosaico Puro (Google Play Store, Apple App Store & YouTube Playables)

**Bundle ID / Package Name:** `com.delltatopia.mosaicopuro`  
**Versão Inicial:** `1.0.0` (`versionCode 1`)  
**Privacidade:** 100% Offline • Zero coleta de dados • Zero rastreadores • Zero anúncios • Zero compras no app.

---

## 1. Comandos Rápidos do Repositório

```powershell
# Desenvolvimento local
npm run dev

# Validação completa (TypeScript + 11 testes Vitest + Build + Auditoria Offline < 2 MiB)
npm test
npm run build
npm run audit:bundle

# Sincronizar build web atualizada para Android e iOS
npx cap sync
```

---

## 2. Google Play Store (Android `.aab` / `.apk`)

O projeto nativo Android já está gerado e configurado em `android/` com:
- `android:screenOrientation="portrait"` e `android:appCategory="game"`;
- Permissão `INTERNET` **removida** (o app opera 100% offline, facilitando aprovação na seção *Segurança dos Dados* da Google Play como **"Nenhum dado coletado ou compartilhado"**);
- `android.permission.VIBRATE` habilitada para feedback tátil das pastilhas;
- Botão físico/gesto **Voltar** do Android integrado (fecha modal → limpa seleção → volta à Biblioteca → fecha app).

### Como gerar o `.aab` assinado para subir no Google Play Console:
1. Abra a pasta `android/` no **Android Studio** (`npx cap open android`), ou instale o Android SDK Command-Line Tools apontando `ANDROID_HOME`.
2. Gere sua chave de upload (guarde o arquivo `.jks` em local seguro fora do repositório público):
   ```powershell
   keytool -genkey -v -keystore mosaico-puro-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
3. No Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)** → selecione `release`.
4. No **Google Play Console**:
   - **Classificação indicativa (IARC):** Livre para todas as idades (puzzle puro, sem violência, sem chat, sem compras).
   - **Segurança dos dados:** Marcar *"Não, o app não coleta nem compartilha nenhum dado do usuário"*.
   - **Anúncios:** Marcar *"Não, meu app não contém anúncios"*.

---

## 3. Apple App Store (iOS `.ipa`)

O projeto Xcode nativo já está gerado e configurado em `ios/App/` com:
- `CFBundleDevelopmentRegion` = `pt-BR`;
- `ITSAppUsesNonExemptEncryption` = `false` (dispensa formulário manual de criptografia de exportação no TestFlight / App Store Connect);
- `UISupportedInterfaceOrientations` = Retrato (`Portrait`) no iPhone e suporte universal no iPad;
- **`ios/App/App/PrivacyInfo.xcprivacy` incluído** (obrigatório pela Apple: declara `NSPrivacyTracking = false`, zero coleta de dados e código `CA92.1` para `UserDefaults` do progresso local);
- Safe Areas (`env(safe-area-inset-top/bottom)`) prontas para Dynamic Island e Home Indicator.

### Como compilar e subir para o App Store Connect:
- **Em um Mac:** abra `ios/App/App.xcworkspace` no Xcode (`npx cap open ios`), selecione seu Team da Apple Developer em *Signing & Capabilities*, escolha **Product → Archive → Distribute App → App Store Connect**.
- **Sem Mac local (CI na nuvem):** o workflow `.github/workflows/ios-appstore.yml` já compila e valida o projeto iOS em `macos-15` no GitHub Actions (ou importe direto no **Codemagic** conectando sua chave da App Store Connect API para gerar e enviar o `.ipa` automaticamente ao TestFlight).

---

## 4. YouTube Playables (HTML5 Bundle Offline)

A pasta `dist/` gerada por `npm run build:playables` pesa **~126 KiB** (limite Playables: `15 MiB` inicial / `30 MiB` total), tem **zero requisições de rede externas**, não intercepta `Escape` com `preventDefault()`, desbloqueia áudio no primeiro gesto e chama todos os hooks `window.ytgame` automaticamente quando hospedada no ambiente do YouTube.

---

## 5. Ficha Sugerida de Loja (ASO `pt-BR`)

- **Título (≤ 30 caracteres):** `Mosaico Puro: Arte & Zen`
- **Subtítulo / Descrição curta (≤ 80 caracteres):** `Encaixe pastilhas coloridas, pinte no modo Zen e relaxe sem anúncios ou pressa.`
- **Diferenciais para a descrição completa:**
  - **Zero Power-Ups, Zero Pay-to-Win, Zero Anúncios Interrompendo:** prazer tátil puro de leitura espacial e encaixe.
  - **3 Modos Completos:** *Clássico* (grupos em 8 direções e bandeja inteligente), *Modo Zen* (pintura numerada relaxante deslizando o dedo) e *Partida Rápida* (*Sprint 8×8*, *Corrida 60s* e *Relâmpago por Cor*).
  - **100% Offline:** jogue no avião, no metrô ou em qualquer lugar sem gastar internet.
