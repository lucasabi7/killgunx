# Kill GunX

![Kill GunX](web/img/keyart.jpg)

FPS na vida real para celular, jogado **na horizontal**: a câmera é a mira, a arma fica na tela, tocar na tela atira.
Cada jogador usa um colete de cor forte e o app reconhece quem está na mira pela cor.

**Versão atual: v0.2.0 (teste)**

## Links de teste

- **Jogar no navegador:** https://lucasabi7.github.io/killgunx/
- **APK para Android:** https://github.com/lucasabi7/killgunx/releases/download/teste/kill-gunx-teste.apk
  (abra o arquivo no celular e permita "instalar apps desconhecidos")

## Como testar com os amigos (v0.1)

1. Abra o link da versão web no **Chrome do Android** (ou Safari do iPhone) e permita a câmera.
2. Cada um veste um colete, camiseta ou faixa de **cor forte e diferente** (neon é o ideal).
3. Uma pessoa toca em **Criar sala** e passa o código de 4 letras; os outros tocam em **Entrar**.
4. Cada um toca em **Calibrar** e aponta a câmera para o próprio colete (um amigo segura, ou use um espelho).
5. O host escolhe o modo e toca em **Começar partida**.

Precisa de internet (4G serve; um celular pode rotear para os outros). Sem internet, use o **Treino solo**.

Controles: tocar na tela = atirar (segurar = rajada no fuzil) · **MIRA** = zoom e mira mais precisa ·
**RECARREGAR** · **TROCAR** = próxima arma · ☰ = placar e sair.

### O que anotar nos testes
- A que distância o acerto ainda funciona? Com sol? Na sombra?
- Teve acerto "fantasma" (acertou alguém que não estava na mira)? Qual cor e qual fundo?
- Quais cores de colete funcionaram melhor?
- Alguma arma forte ou fraca demais?

## Estrutura

```
web/            app (HTML/CSS/JS puro, sem build)
  js/detect.js  detecção de acerto por cor
  js/host.js    regras e modos de jogo (roda no celular do host)
  js/net.js     rede (WebRTC/PeerJS; futuramente Nearby offline)
  js/main.js    telas, HUD, tiro, dano
  js/weapons.js armas e desenhos
android/        projeto Android (Capacitor) que embrulha web/ em APK
art/            arte (keyart.html) e gerador de ícones/splash (node art/render.cjs)
docs/ESTUDO-MULTIPLAYER.md   estudo: online x offline, como o dano chega
```

## Desenvolvimento

```bash
npm install
npm run serve        # http://localhost:8080
```

Testar várias abas no mesmo PC, sem servidor: `http://localhost:8080/?net=local`.

APK: `npx cap sync android` e depois `cd android && ./gradlew assembleDebug` (precisa do Android SDK).
O GitHub Actions gera o APK de teste automaticamente a cada push (`.github/workflows/apk.yml`).
